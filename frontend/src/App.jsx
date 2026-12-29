import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ToastProvider';
import { SessionProvider } from './context/SessionContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { AppHeader } from './components/AppHeader';
import { FirebaseNoticeBanner } from './components/FirebaseNoticeBanner';
import { LandingUnlockPage } from './pages/LandingUnlockPage';
import { ExamSelectionPage } from './pages/ExamSelectionPage';
import { ExamMaterialsPage } from './pages/ExamMaterialsPage';
import { SupportPage } from './pages/SupportPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <SessionProvider>
          <AdminAuthProvider>
            <div className="min-h-screen flex flex-col">
              <AppHeader />
              <FirebaseNoticeBanner />
              <main className="flex-1 pb-10">
                <Routes>
                  <Route path="/" element={<LandingUnlockPage />} />
                  <Route path="/exams" element={<ExamSelectionPage />} />
                  <Route path="/materials/:examId" element={<ExamMaterialsPage />} />
                  <Route path="/support" element={<SupportPage />} />
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <footer className="border-t border-slate-200/80 bg-white/80 py-4 px-4 text-center text-xs text-slate-500">
                <span>TNUSRB PC &bull; TNUSRB SI &bull; TNPSC</span>
                <span className="mx-2">&bull;</span>
                <Link to="/admin" className="font-semibold text-indigo-600 hover:underline">
                  Admin
                </Link>
              </footer>
            </div>
          </AdminAuthProvider>
        </SessionProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
