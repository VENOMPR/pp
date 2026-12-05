import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input, Skeleton } from 'antd';
import { LockOutlined, MailOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useThemeMode } from '../components/ThemeProvider';
import { apiRequest, type AdminUserDTO } from '../lib/api';

interface AuthStatusResponse {
  needsBootstrap: boolean;
  authenticated: boolean;
  admin: AdminUserDTO | null;
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { mode, toggleTheme } = useThemeMode();
  const [loading, setLoading] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Admin sign-in — Kraven';
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = 'noindex, nofollow';
  }, []);

  useEffect(() => {
    let mounted = true;
    apiRequest<AuthStatusResponse>('/api/admin/auth/status')
      .then((res) => {
        if (!mounted) return;
        if (res.authenticated) {
          navigate('/admin', { replace: true });
          return;
        }
        setNeedsBootstrap(res.needsBootstrap);
      })
      .catch((err) => {
        if (mounted) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not check the sign-in status.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  const handleBootstrap = async (values: { name: string; email: string; password: string }) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiRequest<{ admin: AdminUserDTO }>('/api/admin/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not set up the administrator account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (values: { email: string; password: string }) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiRequest<{ admin: AdminUserDTO }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-neutral-100 px-4 py-8 relative transition-colors">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          {mode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span>{mode === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </div>

      <main className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 dark:bg-neutral-100 text-white dark:text-neutral-900">
                <SafetyCertificateOutlined className="text-lg" />
              </div>
              <span className="font-display text-sm font-semibold text-slate-500 dark:text-neutral-400">
                Kraven Admin
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-neutral-50 pt-2">
              {needsBootstrap ? 'Set up your administrator account' : 'Admin sign-in'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-neutral-400">
              {needsBootstrap
                ? 'Create the first super administrator account to manage Kraven.'
                : 'Sign in to review requests and view the audit log.'}
            </p>
          </div>

          {errorMsg && <Alert type="error" showIcon title={errorMsg} />}

          {loading ? (
            <Skeleton active paragraph={{ rows: 4 }} />
          ) : needsBootstrap ? (
            <Form layout="vertical" onFinish={handleBootstrap} requiredMark={false}>
              <Form.Item
                label="Full name"
                name="name"
                rules={[
                  { required: true, message: 'Enter your name.' },
                  { min: 2, message: 'Use at least 2 characters.' },
                ]}
              >
                <Input
                  prefix={<UserOutlined />}
                  placeholder="Primary administrator"
                  size="large"
                />
              </Form.Item>
              <Form.Item
                label="Administrator email"
                name="email"
                initialValue="admin@kraven.local"
                rules={[
                  { required: true, message: 'Enter your email address.' },
                  { type: 'email', message: 'Enter a valid email address.' },
                ]}
              >
                <Input prefix={<MailOutlined />} placeholder="admin@kraven.local" size="large" />
              </Form.Item>
              <Form.Item
                label="Password (at least 10 characters)"
                name="password"
                rules={[
                  { required: true, message: 'Enter your password.' },
                  { min: 10, message: 'Use at least 10 characters.' },
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="Strong password"
                  size="large"
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                Create administrator account
              </Button>
            </Form>
          ) : (
            <Form layout="vertical" onFinish={handleLogin} requiredMark={false}>
              <Form.Item
                label="Email"
                name="email"
                rules={[
                  { required: true, message: 'Enter your email address.' },
                  { type: 'email', message: 'Enter a valid email address.' },
                ]}
              >
                <Input prefix={<MailOutlined />} placeholder="admin@kraven.local" size="large" />
              </Form.Item>
              <Form.Item
                label="Password"
                name="password"
                rules={[
                  { required: true, message: 'Enter your password.' },
                  { min: 8, message: 'Use at least 8 characters.' },
                ]}
              >
                <Input.Password prefix={<LockOutlined />} placeholder="••••••••••" size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                Sign in
              </Button>
            </Form>
          )}
        </motion.div>
      </main>
    </div>
  );
}
