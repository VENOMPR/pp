import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './components/ThemeProvider';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { WidgetHostDemoPage } from './pages/WidgetHostDemoPage';

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

function AdminSuspenseFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-neutral-950 text-sm text-slate-500 dark:text-neutral-400">
      Loading the admin dashboard…
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AdminLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<AdminSuspenseFallback />}>
                <AdminDashboardPage />
              </Suspense>
            }
          />
          <Route path="/widget" element={<WidgetHostDemoPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
