import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Boxes, Shield, User, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { FormField, SegmentedTabs } from '../../components/ui/Primitives';

export const AuthPage: React.FC = () => {
  const { db, mode, login, register, quickSwitchDemoUser } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab: 'login' | 'register' = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const setTab = (next: 'login' | 'register') => {
    setSearchParams(next === 'login' ? {} : { mode: 'register' }, { replace: true });
  };
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useDocumentMeta({
    title: `${tab === 'login' ? 'Đăng nhập' : 'Đăng ký'} — ${db.settings.brandName}`,
    noIndex: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res =
      tab === 'login' ? await login(email, password) : await register(fullName, email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="aurora-spotlight p-7">
        <div className="flex items-center gap-3">
          <div
            style={{ background: 'var(--accent-gradient)' }}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
          >
            <Boxes aria-hidden="true" className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div>
            <h1 translate="no" className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
              {db.settings.brandName}
            </h1>
            <p className="font-mono-code text-xs text-[var(--accent-primary-text)]">
              {mode === 'supabase' ? 'SUPABASE AUTH' : 'DEMO LOCAL AUTH'}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <SegmentedTabs
            ariaLabel="Chọn đăng nhập hoặc đăng ký"
            activeId={tab}
            onChange={(next) => {
              setTab(next);
              setError(null);
            }}
            items={[
              { id: 'login', label: 'Đăng nhập' },
              { id: 'register', label: 'Đăng ký mới' },
            ]}
          />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {tab === 'register' ? (
            <FormField label="Họ và tên" required>
              {(props) => (
                <input
                  {...props}
                  name="fullName"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A…"
                  className="aurora-input h-11 w-full px-3.5 text-sm"
                />
              )}
            </FormField>
          ) : null}

          <FormField label="Địa chỉ Email" required>
            {(props) => (
              <input
                {...props}
                name="email"
                type="email"
                inputMode="email"
                spellCheck={false}
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@domain.vn"
                className="aurora-input h-11 w-full px-3.5 text-sm"
              />
            )}
          </FormField>

          <FormField label="Mật khẩu" required>
            {(props) => (
              <input
                {...props}
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự…"
                className="aurora-input h-11 w-full px-3.5 text-sm"
              />
            )}
          </FormField>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="btn-aurora flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60"
          >
            <span>
              {submitting
                ? tab === 'login'
                  ? 'Đang đăng nhập…'
                  : 'Đang tạo tài khoản…'
                : tab === 'login'
                  ? 'Đăng nhập'
                  : 'Tạo tài khoản'}
            </span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </form>

        {mode === 'demo' ? (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
            <p className="font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
              TRUY CẬP NHANH DEMO (1 CÚ NHẤP)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  quickSwitchDemoUser('admin');
                  navigate('/admin');
                }}
                className="btn-tint flex items-center gap-2.5 rounded-xl p-3 text-left"
              >
                <Shield aria-hidden="true" className="h-5 w-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--ink-primary)]">Admin Demo</p>
                  <p className="truncate font-mono-code text-[11px] text-[var(--ink-muted)]">
                    admin@modforge.vn
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  quickSwitchDemoUser('user');
                  navigate('/');
                }}
                className="btn-boutique flex items-center gap-2.5 rounded-xl p-3 text-left"
              >
                <User aria-hidden="true" className="h-5 w-5 shrink-0 text-[#059669]" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--ink-primary)]">Khách hàng Demo</p>
                  <p className="truncate font-mono-code text-[11px] text-[var(--ink-muted)]">
                    khachhang@modforge.vn
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
