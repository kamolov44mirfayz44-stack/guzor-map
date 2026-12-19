import React from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AskAssistantWidget } from './components/AskAssistantWidget';
import { PageTransition } from './components/MotionPrimitives';
import { HomePage } from './pages/HomePage';
import { MapPage } from './pages/MapPage';
import { StoresPage } from './pages/StoresPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { StoreDetailPage } from './pages/StoreDetailPage';
import { AddStoreRequestPage } from './pages/AddStoreRequestPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { AboutContactPage } from './pages/AboutContactPage';
import { AdminPage } from './pages/AdminPage';

function AppShell() {
  const { currentPath } = useApp();
  const cleanPath = currentPath.split('?')[0] || '/';
  const isAdminRoute = cleanPath === '/admin';

  let page: React.ReactNode = <HomePage />;
  if (cleanPath === '/' || cleanPath === '') {
    page = <HomePage />;
  } else if (cleanPath === '/map') {
    page = <MapPage />;
  } else if (cleanPath === '/stores') {
    page = <StoresPage />;
  } else if (cleanPath === '/categories') {
    page = <CategoriesPage />;
  } else if (cleanPath.startsWith('/store/')) {
    const storeId = decodeURIComponent(cleanPath.slice('/store/'.length));
    page = <StoreDetailPage storeId={storeId} />;
  } else if (cleanPath === '/add-store') {
    page = <AddStoreRequestPage />;
  } else if (cleanPath === '/favorites') {
    page = <FavoritesPage />;
  } else if (cleanPath === '/about') {
    page = <AboutContactPage mode="about" />;
  } else if (cleanPath === '/contact') {
    page = <AboutContactPage mode="contact" />;
  } else if (isAdminRoute) {
    page = <AdminPage />;
  }

  if (isAdminRoute) {
    return (
      <AnimatePresence mode="wait">
        <PageTransition routeKey="/admin">{page}</PageTransition>
      </AnimatePresence>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#060A13] text-slate-900 dark:text-slate-100">
      <Navbar />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <PageTransition routeKey={cleanPath}>{page}</PageTransition>
        </AnimatePresence>
      </main>
      <Footer />
      <AskAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppProvider>
          <LoadingScreen />
          <AppShell />
        </AppProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
