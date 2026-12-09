import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Wrench, ArrowRight, ShieldCheck, UserCog } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input, Label } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const staffRegisterSchema = z.object({
  shopCode: z.string().min(2, 'Shop Invite Code is required'),
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
});

export default function Login() {
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const { login, register: registerAccount, branding } = useAuth();
  const navigate = useNavigate();

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const regForm = useForm({
    resolver: zodResolver(staffRegisterSchema),
    defaultValues: {
      shopCode: '',
      name: '',
      email: '',
      password: '',
      phone: '',
    },
  });

  const handleLogin = async (values) => {
    setSubmitting(true);
    try {
      await login(values);
      toast.success('Welcome back to MV OIL');
      navigate('/');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (values) => {
    setSubmitting(true);
    try {
      await registerAccount({ ...values, role: 'STAFF' });
      toast.success('Staff account created!');
      navigate('/');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-3">
        <div className="flex justify-center">
          <div className="p-1 rounded-2xl border border-[var(--accent-border)] bg-black shadow-lg">
            <img
              src={branding?.shopLogoUrl || '/mv-oil-logo.jpg'}
              alt="MV OIL'S & COMPANY"
              className="h-20 w-auto max-w-[180px] rounded-xl object-contain"
              onError={(e) => {
                e.currentTarget.src = '/mv-oil-logo.jpg';
              }}
            />
          </div>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]">
          <span className="h-2 w-2 rounded-full bg-[var(--accent-color)]" />
          <span className="text-xs font-bold tracking-wider text-[var(--text-primary)]">
            MV OIL'S &amp; COMPANY
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {mode === 'login' ? "Sign in to MV OIL'S & COMPANY" : "Join MV OIL'S & COMPANY as Staff"}
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Wholesale Engine Oil Stock, Supply & Distribution Management
        </p>
      </div>

      <Card className="border-[var(--border-strong)]">
        <CardContent className="p-6 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Staff Register
            </button>
          </div>

          {mode === 'login' ? (
            <form
              onSubmit={loginForm.handleSubmit(handleLogin)}
              autoComplete="off"
              className="space-y-4"
            >
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder="Enter your email"
                  {...loginForm.register('email')}
                />
                {loginForm.formState.errors.email && (
                  <p className="text-xs text-red-400 mt-1">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <div>
                <Label>Password</Label>
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  {...loginForm.register('password')}
                />
                {loginForm.formState.errors.password && (
                  <p className="text-xs text-red-400 mt-1">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          ) : (
            <form
              onSubmit={regForm.handleSubmit(handleRegister)}
              autoComplete="off"
              className="space-y-3.5"
            >
              <div className="p-2.5 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[11px] text-[var(--text-primary)] flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-color)] shrink-0 mt-0.5" />
                <span>
                  Public registration creates a <strong>Staff</strong> account only. New Admin
                  accounts can only be added by an existing Admin inside <strong>Settings</strong>.
                </span>
              </div>

              <div>
                <Label>Store Invite Code (from your Admin) *</Label>
                <Input
                  placeholder="Enter Store Invite Code"
                  {...regForm.register('shopCode')}
                />
                {regForm.formState.errors.shopCode && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.shopCode.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Staff Name *</Label>
                  <Input placeholder="Full name" {...regForm.register('name')} />
                  {regForm.formState.errors.name && (
                    <p className="text-xs text-red-400 mt-1">
                      {regForm.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input placeholder="+91 98..." {...regForm.register('phone')} />
                </div>
              </div>
              <div>
                <Label>Email Address *</Label>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder="staff@store.in"
                  {...regForm.register('email')}
                />
                {regForm.formState.errors.email && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <div>
                <Label>Password *</Label>
                <Input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min 6 characters"
                  {...regForm.register('password')}
                />
                {regForm.formState.errors.password && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                <UserCog className="h-4 w-4" />
                {submitting ? 'Creating Account...' : 'Register as Staff'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-[11px] text-[var(--text-muted)] flex items-center justify-center gap-1.5">
        <Wrench className="h-3 w-3" />
        Protected Admin & Staff Role Access
      </p>
    </div>
  );
}
