import React, { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { submitErrorReport } from '../lib/db';

export function AboutContactPage({ mode }: { mode: 'about' | 'contact' }) {
  const { user, handleSignIn, navigate } = useApp();
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await handleSignIn();
      return;
    }
    if (message.trim().length < 4) {
      setError('Iltimos, xabaringizni kamida 4 ta belgidan iborat qilib yozing.');
      return;
    }
    setError(null);
    try {
      await submitErrorReport(user.uid, {
        storeId: 'general',
        storeName: 'Umumiy murojaat',
        message,
      });
      setMessage('');
      setSent(true);
    } catch {
      setError('Xabarni yuborishda xatolik yuz berdi.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 pb-24">
      {mode === 'about' ? (
        <>
          <div className="space-y-3 max-w-3xl">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              G‘uzor — hammasi bir xaritada!
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              GUZOR MAP platformasi haqida
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              GUZOR MAP — Qashqadaryo viloyati G‘uzor tumanidagi do‘konlar, supermarketlar, dorixonalar, kafelar, restoranlar va barcha xizmat ko‘rsatish shoxobchalarini yagona aqlli xaritaga jamlagan zamonaviy raqamli platforma.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-2.5">
              <Clock className="w-6 h-6 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Real vaqtda ish holati
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Tizim Asia/Tashkent vaqt mintaqasi bo‘yicha haftalik jadval, tushlik tanaffusi va 24/7 rejimini solishtirib, do‘kon hozir ochiq yoki yopiqligini aniq ko‘rsatadi.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-2.5">
              <Sparkles className="w-6 h-6 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Aqlli Qidiruv
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                O‘zbek tilidagi oddiy savollar orqali faqat bazada mavjud va tasdiqlangan manzillarni tez topishingiz mumkin.
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-2.5">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Tekshirilgan ma’lumotlar
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Har bir yangi do‘kon arizasi administrator tomonidan tekshirilib tasdiqlangandan keyingina xaritada ko‘rsatiladi.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Biznesingizni platformaga qo‘shmoqchimisiz?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Ariza yuborish bepul va bir necha daqiqa vaqt oladi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/add-store')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              Do‘kon qo‘shish
            </button>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Aloqa va murojaat
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Savollar, hamkorlik takliflari yoki xaritadagi ma’lumotlar bo‘yicha xatolik topsangiz, bizga yozing.
            </p>
            <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <p className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-emerald-600" />
                Qashqadaryo viloyati, G‘uzor tumani
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-emerald-600" />
                kamolov44mirfayz44@gmail.com
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Xabar yoki xatolik yuborish
            </h2>
            {sent ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 text-sm text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                Murojaatingiz qabul qilindi. Tez orada ko‘rib chiqamiz!
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <textarea
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Xabaringiz matnini yozing..."
                  className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
                {error && <p className="text-xs text-red-600">{error}</p>}
                <button
                  type="submit"
                  className="min-h-[44px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {user ? 'Yuborish' : 'Google bilan kirish va yuborish'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
