import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// --- Server-side Admin Passcode & Session Token Utilities ---
// Signing secret uses env var with ephemeral CSPRNG fallback (not stored in .env.example)
const ADMIN_TOKEN_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// In-memory claimed scrypt hash (used only when process.env.ADMIN_PASSWORD is not configured)
let claimedAdminHash: { salt: string; hash: string } | null = null;

// Simple in-memory rate limiter for /api/admin/login (per IP)
const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPasscode(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function safeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasscodeAgainstEnv(input: string): boolean {
  const envPass = process.env.ADMIN_PASSWORD?.trim() || '';
  if (!envPass) return false;
  const hashA = crypto.createHash('sha256').update(input, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(envPass, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasscodeAgainstClaimed(input: string): boolean {
  if (!claimedAdminHash) return false;
  const derived = hashPasscode(input, claimedAdminHash.salt).hash;
  return safeEqualStr(derived, claimedAdminHash.hash);
}

function signAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: expiresAt }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payload).digest('base64url');
  if (!safeEqualStr(sig, expectedSig)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return data.role === 'admin' && typeof data.exp === 'number' && data.exp > Date.now();
  } catch {
    return false;
  }
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = adminLoginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    adminLoginAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(errorMessage)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

interface StoreSearchCandidate {
  id: string;
  name: string;
  categoryName: string;
  address: string;
  phone: string;
  description: string;
  services: string[];
  statusLabel: string;
  hoursSummary: string;
  lat: number;
  lng: number;
  distanceKm?: number | null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      googleMapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
      adminPasswordConfigured: Boolean(process.env.ADMIN_PASSWORD?.trim()),
    });
  });

  // --- Admin Passcode Authentication Routes ---
  app.get('/api/admin/status', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    const claimed = Boolean(claimedAdminHash);
    const authenticated = verifyAdminToken(req.headers.authorization);
    res.json({
      envConfigured,
      claimed,
      needsSetup: !envConfigured && !claimed,
      authenticated,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    if (envConfigured || claimedAdminHash) {
      res.status(409).json({
        error: 'Admin paroli allaqachon sozlangan. Iltimos, parol bilan kiring.',
      });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({
        error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.',
      });
      return;
    }
    claimedAdminHash = hashPasscode(password);
    const session = signAdminToken();
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      message: 'Admin paroli muvaffaqiyatli o‘rnatildi.',
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Juda ko‘p urinish. Iltimos, 1 daqiqadan keyin qayta urinib ko‘ring.',
      });
      return;
    }

    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    if (!envConfigured && !claimedAdminHash) {
      res.status(409).json({
        error: 'Admin paroli hali o‘rnatilmagan. Avval parol yarating.',
        needsSetup: true,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || password.length > 100) {
      res.status(400).json({ error: 'Iltimos, parolni kiriting.' });
      return;
    }

    // process.env.ADMIN_PASSWORD always overrides any claimed fallback hash
    const isValid = envConfigured
      ? verifyPasscodeAgainstEnv(password)
      : verifyPasscodeAgainstClaimed(password);

    if (!isValid) {
      res.status(401).json({ error: 'Parol noto‘g‘ri. Qayta urinib ko‘ring.' });
      return;
    }

    const session = signAdminToken();
    res.json({
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/verify', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true });
  });

  app.post('/api/admin/change-password', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      res.status(401).json({ error: 'Ruxsat yo‘q. Qayta tizimga kiring.' });
      return;
    }
    if (process.env.ADMIN_PASSWORD?.trim()) {
      res.status(400).json({
        error: 'Parol server muhitida (ADMIN_PASSWORD) sozlangan. Uni Settings → Secrets bo‘limida o‘zgartiring.',
      });
      return;
    }
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({ error: 'Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }
    claimedAdminHash = hashPasscode(newPassword);
    res.json({ ok: true, message: 'Admin paroli yangilandi.' });
  });

  app.post('/api/ai-search', async (req, res) => {
    try {
      const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!rawQuery || rawQuery.length > 400) {
        res.status(400).json({
          error: 'Iltimos, qidiruv so‘rovini kiriting (1 dan 400 belgigacha).',
        });
        return;
      }

      const rawStores = Array.isArray(req.body?.stores) ? req.body.stores : [];
      const stores: StoreSearchCandidate[] = rawStores
        .slice(0, 200)
        .filter((s: unknown): s is StoreSearchCandidate => Boolean(s && typeof s === 'object' && typeof (s as StoreSearchCandidate).id === 'string'))
        .map((s: StoreSearchCandidate) => ({
          id: String(s.id).slice(0, 128),
          name: String(s.name || '').slice(0, 120),
          categoryName: String(s.categoryName || '').slice(0, 80),
          address: String(s.address || '').slice(0, 240),
          phone: String(s.phone || '').slice(0, 40),
          description: String(s.description || '').slice(0, 400),
          services: Array.isArray(s.services) ? s.services.slice(0, 15).map((x) => String(x).slice(0, 60)) : [],
          statusLabel: String(s.statusLabel || '').slice(0, 40),
          hoursSummary: String(s.hoursSummary || '').slice(0, 140),
          lat: Number(s.lat) || 0,
          lng: Number(s.lng) || 0,
          distanceKm: typeof s.distanceKm === 'number' ? Number(s.distanceKm.toFixed(2)) : null,
        }));

      if (stores.length === 0) {
        res.json({
          summary:
            'Hozircha ma’lumotlar bazasida tasdiqlangan do‘konlar mavjud emas. Yangi do‘konlar qo‘shilib tasdiqlangach, AI aqlli qidiruv ular orasidan aniq natijalarni topib beradi.',
          matchedStoreIds: [],
          reasoning: 'Bazadagi tasdiqlangan do‘konlar ro‘yxati hozircha bo‘sh.',
        });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY sozlanmagan. AI aqlli qidiruv ishlashi uchun server muhitida Gemini API kalitini kiriting.',
        });
        return;
      }

      const validIds = new Set(stores.map((s) => s.id));

      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          generation_config: { thinking_level: 'minimal' },
          system_instruction:
          'Sen GUZOR MAP (Qashqadaryo viloyati, G‘uzor tumani) platformasining rasmiy AI aqlli qidiruv yordamchisisiz. ' +
          'Foydalanuvchi o‘zbek tilida savol beradi. Senga faqat bazadagi tasdiqlangan do‘konlar ro‘yxati beriladi. ' +
          'QAT’IY QOIDA: Hech qachon ro‘yxatda bo‘lmagan do‘konni o‘ylab topma, taxminiy manzil yoki telefon yozma. ' +
          'Faqat berilgan "stores" ro‘yxatidagi "id" qiymatlarini tanla. Agar mos do‘kon topilmasa, matchedStoreIds bo‘sh [] qaytar va buni halol tushuntir. ' +
          'Agar foydalanuvchi "hozir ochiq" deb so‘rasa, statusLabel === "HOZIR OCHIQ" bo‘lganlarni tanla. ' +
          'Agar "eng yaqin" deb so‘rasa va distanceKm mavjud bo‘lsa, distanceKm kichikligiga qarab tartibla. ' +
          'Javobing faqat o‘zbek tilida (lotin yozuvida), aniq, samimiy va ixcham bo‘lsin.',
        input: JSON.stringify({
          userQuery: rawQuery,
          stores,
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Foydalanuvchi savoliga qisqa, tushunarli o‘zbekcha javob.',
              },
              matchedStoreIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'Faqat berilgan stores ro‘yxatidagi mos do‘konlar ID lari.',
              },
              reasoning: {
                type: 'string',
                description: 'Nima uchun shu natijalar tanlangani haqida qisqa izoh.',
              },
            },
            required: ['summary', 'matchedStoreIds', 'reasoning'],
          },
        },
        }),
        20_000,
        'So‘rov vaqti tugadi. Qayta urinib ko‘ring.',
      );

      const rawText = interaction.output_text?.trim() || '{}';
      let parsed: { summary?: string; matchedStoreIds?: string[]; reasoning?: string } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          summary: rawText,
          matchedStoreIds: [],
          reasoning: '',
        };
      }

      const safeIds = Array.isArray(parsed.matchedStoreIds)
        ? parsed.matchedStoreIds.filter((id) => typeof id === 'string' && validIds.has(id))
        : [];

      res.json({
        summary: typeof parsed.summary === 'string' ? parsed.summary : 'Qidiruv yakunlandi.',
        matchedStoreIds: safeIds,
        reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
      });
    } catch (error: unknown) {
      console.error('AI search error:', error);
      const message =
        error instanceof Error ? error.message : 'AI qidiruv xizmatida xatolik yuz berdi.';
      res.status(500).json({
        error: `AI qidiruv vaqtinchalik ishlamayapti: ${message}`,
      });
    }
  });

  app.post('/api/ask', async (req, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question || question.length > 500) {
        res.status(400).json({
          error: 'Iltimos, savolingizni kiriting (1 dan 500 belgigacha).',
        });
        return;
      }

      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY sozlanmagan. Yordamchi ishlashi uchun server muhitida Gemini API kalitini kiriting.',
        });
        return;
      }

      const rawStores = Array.isArray(req.body?.stores) ? req.body.stores : [];
      const stores = rawStores
        .slice(0, 200)
        .filter((s: unknown): s is StoreSearchCandidate =>
          Boolean(s && typeof s === 'object' && typeof (s as StoreSearchCandidate).id === 'string'),
        )
        .map((s: StoreSearchCandidate) =>
          `${s.id} | ${s.name} (${s.categoryName}) | ${s.statusLabel} | ${s.hoursSummary} | ${s.address} | tel: ${s.phone}`,
        )
        .join('\n');

      const importantContext =
        typeof req.body?.importantContext === 'string'
          ? req.body.importantContext.slice(0, 1800)
          : '';

      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history = rawHistory
        .slice(-4)
        .filter(
          (m: unknown): m is { role: string; text: string } =>
            Boolean(m && typeof m === 'object' && typeof (m as { text: string }).text === 'string'),
        )
        .map((m: { role: string; text: string }) => `${m.role === 'assistant' ? 'AI' : 'User'}: ${String(m.text).slice(0, 220)}`)
        .join('\n');

      const validIds = new Set<string>(
        rawStores
          .slice(0, 200)
          .filter((s: unknown): s is { id: string } => Boolean(s && typeof s === 'object' && typeof (s as { id: string }).id === 'string'))
          .map((s: { id: string }) => String(s.id).slice(0, 128)),
      );

      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          generation_config: { thinking_level: 'minimal', max_output_tokens: 350 },
          system_instruction:
          'Sen GUZOR MAP (Qashqadaryo viloyati, G‘uzor tumani) platformasining rasmiy «Savol bering» AI yordamchisisiz. ' +
          'Foydalanuvchi bilan faqat o‘zbek tilida (lotin yozuvida), samimiy, qisqa va aniq javob ber. ' +
          'Senga bazadagi tasdiqlangan do‘konlar ("stores"), G‘uzorning muhim manzillari va favqulodda raqamlar ("importantContext") beriladi. ' +
          'QAT’IY QOIDA: Hech qachon ro‘yxatda bo‘lmagan do‘kon, manzil, ish vaqti yoki telefon raqamini o‘ylab topma! ' +
          'Agar biror joyning yopilish vaqti yoki telefoni "Aniqlanmoqda" yoki noma’lum bo‘lsa, buni ochiq va halol ayt. ' +
          'Javobingda tilga olingan do‘konlarning ID larini matchedStoreIds massivida qaytar (faqat "stores" ro‘yxatidagi ID lardan). ' +
          'Agar savol umumiy bo‘lsa (masalan, salomlashish yoki favqulodda raqamlar haqida), matchedStoreIds bo‘sh [] bo‘lishi mumkin.',
          input:
            `MUHIM MANZILLAR:\n${importantContext}\n\n` +
            `DOKONLAR (id | nomi | holat | soat | manzil | tel):\n${stores}\n\n` +
            (history ? `OLDINGI SUHBAT:\n${history}\n\n` : '') +
            `SAVOL: ${question}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                answer: { type: 'string' },
                matchedStoreIds: { type: 'array', items: { type: 'string' } },
              },
              required: ['answer', 'matchedStoreIds'],
            },
          },
        }),
        25_000,
        'AI javob berishga ulgurmadi. Iltimos, qayta urinib ko‘ring.',
      );

      const rawText = interaction.output_text?.trim() || '{}';
      let parsed: { answer?: string; matchedStoreIds?: string[] } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { answer: rawText, matchedStoreIds: [] };
      }

      const safeIds = Array.isArray(parsed.matchedStoreIds)
        ? parsed.matchedStoreIds.filter((id) => typeof id === 'string' && validIds.has(id))
        : [];

      res.json({
        answer: typeof parsed.answer === 'string' ? parsed.answer : 'Javob tayyorlandi.',
        matchedStoreIds: safeIds,
      });
    } catch (error: unknown) {
      console.error('Ask assistant error:', error);
      const message =
        error instanceof Error ? error.message : 'Yordamchi xizmatida xatolik yuz berdi.';
      res.status(500).json({
        error: `Savol yuborishda xatolik: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GUZOR MAP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
