import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Lock, Mail, User, Phone, KeyRound, ShieldCheck } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { setUser } from '../../store/authSlice';
import { isFirebaseGoogleEnabled, signInWithGooglePopup } from '../../services/firebase';

const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email required'),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  password: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[a-z]/, 'Include a lowercase letter')
    .regex(/\d/, 'Include a number'),
});

const GoogleMark = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

function GoogleSignInSection({ label = 'Continue with Google', redirectTo = '/dashboard' }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleGoogle = async () => {
    setGoogleBusy(true);
    try {
      const idToken = await signInWithGooglePopup();
      const res = await api.post('/auth/google', { idToken });
      dispatch(setUser(res.data.data.user));
      toast.success(`Welcome, ${res.data.data.user.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Google sign-in failed'));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative flex items-center justify-center">
        <div className="h-px w-full bg-slate-200 dark:bg-slate-700" />
        <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-navy-900">
          Or
        </span>
        <div className="h-px w-full bg-slate-200 dark:bg-slate-700" />
      </div>
      <button
        type="button"
        disabled={googleBusy}
        onClick={handleGoogle}
        className="btn-secondary w-full min-h-[44px] justify-center gap-2.5 border-slate-300 dark:border-slate-700"
      >
        <GoogleMark />
        <span>{googleBusy ? 'Connecting to Google...' : label}</span>
      </button>
    </div>
  );
}

export function LoginPage({ isAdminPortal = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || (isAdminPortal ? '/admin' : '/dashboard');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const res = await api.post('/auth/login', values);
      const user = res.data.data.user;
      if (isAdminPortal && user.role !== 'admin' && user.role !== 'support_agent') {
        await api.post('/auth/logout');
        toast.error('Admin or Support Agent role required for this portal');
        return;
      }
      dispatch(setUser(user));
      toast.success(`Welcome back, ${user.name}!`);
      navigate(user.role === 'admin' ? '/admin' : fromPath, { replace: true });
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      if (code === 'EMAIL_NOT_VERIFIED') {
        toast('Please verify your email OTP first');
        navigate(`/verify-otp?email=${encodeURIComponent(values.email)}`);
        return;
      }
      toast.error(extractApiError(err, 'Sign in failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-12">
      <div className="glass-card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-royal-600 text-cyanx-400">
            {isAdminPortal ? <ShieldCheck className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
          </div>
          <h1 className="font-display text-2xl font-bold text-navy-900 dark:text-white">
            {isAdminPortal ? 'Admin Console Sign In' : 'Sign In to RailPulse'}
          </h1>
          <p className="text-xs text-slate-500">
            {isAdminPortal
              ? 'Restricted administrative access with full audit logging'
              : 'Access your bookings, saved passengers, and live PNR alerts'}
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Email</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('email')} type="email" className="input-field pl-9" placeholder="you@example.com" />
            </div>
            {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-royal-600 dark:text-cyanx-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative mt-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('password')} type="password" className="input-field pl-9" placeholder="••••••••" />
            </div>
            {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full min-h-[44px]">
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {!isAdminPortal && isFirebaseGoogleEnabled() && (
          <GoogleSignInSection label="Continue with Google" redirectTo={fromPath} />
        )}

        {!isAdminPortal && (
          <p className="text-center text-xs text-slate-500">
            New to RailPulse?{' '}
            <Link to="/register" className="font-semibold text-royal-600 dark:text-cyanx-400 hover:underline">
              Create an account
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      await api.post('/auth/register', values);
      toast.success('Account created! Enter the 6-digit OTP sent to your email.');
      navigate(`/verify-otp?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      toast.error(extractApiError(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="glass-card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-2xl font-bold text-navy-900 dark:text-white">Create Account</h1>
          <p className="text-xs text-slate-500">Set up your Tatkal traveler profile in 30 seconds</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Full Name</label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('name')} className="input-field pl-9" placeholder="Aarav Sharma" />
            </div>
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name.message}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Email</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('email')} type="email" className="input-field pl-9" placeholder="you@example.com" />
            </div>
            {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Mobile (Optional)</label>
            <div className="relative mt-1">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('phone')} className="input-field pl-9" placeholder="9876543210" maxLength={10} />
            </div>
            {errors.phone && <p className="mt-1 text-xs text-rose-500">{errors.phone.message}</p>}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Password</label>
            <div className="relative mt-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input {...register('password')} type="password" className="input-field pl-9" placeholder="Strong password" />
            </div>
            {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full min-h-[44px]">
            {submitting ? 'Creating Account...' : 'Register & Send OTP'}
          </button>
        </form>

        {isFirebaseGoogleEnabled() && (
          <GoogleSignInSection label="Sign up with Google" redirectTo="/dashboard" />
        )}

        <p className="text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-royal-600 dark:text-cyanx-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function VerifyOtpPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [email, setEmail] = useState(params.get('email') || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { email, otp });
      dispatch(setUser(res.data.data.user));
      toast.success('Email verified & signed in!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(extractApiError(err, 'Invalid or expired OTP'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      await api.post('/auth/resend-otp', { email, purpose: 'verify' });
      toast.success('Verification OTP resent');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="glass-card p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold text-center">Verify Email OTP</h1>
        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-500">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">6-Digit OTP</label>
            <input
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="input-field mt-1 text-center font-mono text-lg tracking-widest"
              placeholder="123456"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>
        <button type="button" onClick={handleResend} className="w-full text-center text-xs font-semibold text-royal-600 hover:underline">
          Resend OTP
        </button>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      toast.success('If the account exists, a reset OTP was sent');
      navigate(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="glass-card p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold">Reset Your Password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Registered email address"
            className="input-field"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Sending...' : 'Send Reset OTP'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [form, setForm] = useState({
    email: params.get('email') || '',
    otp: '',
    newPassword: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', form);
      toast.success('Password reset complete! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to reset password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="glass-card p-6 sm:p-8 space-y-5">
        <h1 className="font-display text-2xl font-bold">Set New Password</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email"
            className="input-field"
          />
          <input
            required
            maxLength={6}
            value={form.otp}
            onChange={(e) => setForm({ ...form, otp: e.target.value })}
            placeholder="6-digit OTP"
            className="input-field font-mono"
          />
          <input
            type="password"
            required
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            placeholder="New strong password"
            className="input-field"
          />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
