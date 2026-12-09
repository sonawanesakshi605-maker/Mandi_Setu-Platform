import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, UserPlus, LogIn } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth, User } from '../context/AuthContext';

type AuthMode = 'login' | 'register' | 'otp' | 'forgot';

export function AuthPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<'farmer' | 'buyer' | 'fpo'>('farmer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [district, setDistrict] = useState('Nashik');
  const [companyName, setCompanyName] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      login(res.token, res.user);
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'Mandi@123' })
      });
      login(res.token, res.user);
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User; otpDemoHint?: string; message: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            phone,
            password,
            role,
            state,
            district,
            companyName: role === 'buyer' ? companyName : undefined
          })
        }
      );
      login(res.token, res.user);
      setInfo(res.otpDemoHint || res.message);
      setMode('otp');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp })
      });
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; otpDemoHint?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, otp: otp || undefined, newPassword: newPassword || undefined })
      });
      setInfo(res.otpDemoHint ? `${res.message} ${res.otpDemoHint}` : res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-5">
        {/* Main Auth Card */}
        <div className="ms-card p-6 sm:p-8 lg:col-span-3">
          <div className="flex flex-wrap gap-2 border-b border-[#E3E9DC] pb-4">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                mode === 'login' ? 'bg-[#123D2B] text-white' : 'bg-[#F5F7F1] text-[#18251C]'
              }`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                mode === 'register' ? 'bg-[#123D2B] text-white' : 'bg-[#F5F7F1] text-[#18251C]'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Register
            </button>
            <button
              type="button"
              onClick={() => { setMode('forgot'); setError(''); }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
                mode === 'forgot' ? 'bg-[#123D2B] text-white' : 'bg-[#F5F7F1] text-[#18251C]'
              }`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" /> Reset Password
            </button>
          </div>

          {error && (
            <div role="alert" className="mt-4 rounded-xl border border-[#D64545]/40 bg-[#D64545]/10 p-3 text-sm text-[#D64545]">
              {error}
            </div>
          )}
          {info && (
            <div role="status" className="mt-4 rounded-xl border border-[#218653]/40 bg-[#218653]/10 p-3 text-sm text-[#123D2B]">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <h1 className="font-heading text-2xl font-bold text-[#123D2B]">Welcome Back</h1>
              <div>
                <label htmlFor="login-email" className="mb-1 block text-sm font-semibold">Email</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="ms-input"
                  placeholder="farmer@mandisetu.in"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1 block text-sm font-semibold">Password</label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="ms-input"
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" disabled={loading} className="ms-btn-primary w-full">
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <h1 className="font-heading text-2xl font-bold text-[#123D2B]">Create MANDISETU Account</h1>
              <div>
                <span className="mb-1.5 block text-sm font-semibold">Account Role</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['farmer', 'buyer', 'fpo'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`min-h-[44px] rounded-xl border text-sm font-semibold uppercase ${
                        role === r
                          ? 'border-[#123D2B] bg-[#123D2B] text-white'
                          : 'border-[#CED8C5] bg-white text-[#18251C]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className="mb-1 block text-sm font-semibold">Full Name</label>
                  <input id="reg-name" required value={name} onChange={(e) => setName(e.target.value)} className="ms-input" />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="mb-1 block text-sm font-semibold">Phone</label>
                  <input id="reg-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className="ms-input" />
                </div>
              </div>
              <div>
                <label htmlFor="reg-email" className="mb-1 block text-sm font-semibold">Email</label>
                <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="ms-input" />
              </div>
              {role === 'buyer' && (
                <div>
                  <label htmlFor="reg-company" className="mb-1 block text-sm font-semibold">Company / Mandi Firm Name</label>
                  <input id="reg-company" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="ms-input" />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-state" className="mb-1 block text-sm font-semibold">State</label>
                  <input id="reg-state" value={state} onChange={(e) => setState(e.target.value)} className="ms-input" />
                </div>
                <div>
                  <label htmlFor="reg-district" className="mb-1 block text-sm font-semibold">District</label>
                  <input id="reg-district" value={district} onChange={(e) => setDistrict(e.target.value)} className="ms-input" />
                </div>
              </div>
              <div>
                <label htmlFor="reg-password" className="mb-1 block text-sm font-semibold">Password (min 6 chars)</label>
                <input id="reg-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="ms-input" />
              </div>
              <button type="submit" disabled={loading} className="ms-btn-primary w-full">
                {loading ? 'Creating account...' : 'Register & Generate OTP'}
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <h1 className="font-heading text-2xl font-bold text-[#123D2B]">Verify OTP</h1>
              <div>
                <label htmlFor="otp-code" className="mb-1 block text-sm font-semibold">6-Digit OTP</label>
                <input id="otp-code" required value={otp} onChange={(e) => setOtp(e.target.value)} className="ms-input" />
              </div>
              <button type="submit" disabled={loading} className="ms-btn-primary w-full">
                Verify & Continue to Dashboard
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="mt-6 space-y-4">
              <h1 className="font-heading text-2xl font-bold text-[#123D2B]">Reset Password</h1>
              <div>
                <label htmlFor="fp-email" className="mb-1 block text-sm font-semibold">Registered Email</label>
                <input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="ms-input" />
              </div>
              <div>
                <label htmlFor="fp-otp" className="mb-1 block text-sm font-semibold">OTP (leave empty first to request)</label>
                <input id="fp-otp" value={otp} onChange={(e) => setOtp(e.target.value)} className="ms-input" />
              </div>
              <div>
                <label htmlFor="fp-newpass" className="mb-1 block text-sm font-semibold">New Password (when OTP entered)</label>
                <input id="fp-newpass" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="ms-input" />
              </div>
              <button type="submit" disabled={loading} className="ms-btn-primary w-full">
                {otp ? 'Update Password' : 'Request Reset OTP'}
              </button>
            </form>
          )}
        </div>

        {/* Demo Accounts Panel for Evaluators */}
        <div className="ms-card bg-[#F5F7F1] p-6 lg:col-span-2">
          <div className="flex items-center gap-2 text-[#123D2B]">
            <ShieldCheck className="h-5 w-5 text-[#23834B]" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold">Quick Demo Accounts</h2>
          </div>
          <p className="mt-2 text-xs text-[#657367]">
            Seeded demo accounts (password hashed with bcrypt). Click any role to test immediately:
          </p>
          <div className="mt-4 space-y-2.5">
            {[
              { label: 'Farmer (Ramesh Patil)', email: 'farmer@mandisetu.in' },
              { label: 'Verified Buyer (Sahyadri Agro)', email: 'buyer@mandisetu.in' },
              { label: 'FPO Lead (Krishi Vikas FPO)', email: 'fpo@mandisetu.in' },
              { label: 'Platform Admin', email: 'admin@mandisetu.in' }
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => quickDemoLogin(acc.email)}
                className="w-full rounded-xl border border-[#CED8C5] bg-white px-4 py-3 text-left text-sm transition hover:border-[#23834B] hover:bg-[#B9DBA5]/20"
              >
                <span className="block font-semibold text-[#123D2B]">{acc.label}</span>
                <span className="text-xs text-[#657367]">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
