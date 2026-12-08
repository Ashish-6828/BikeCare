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

const registerSchema = z
  .object({
    role: z.enum(['ADMIN', 'STAFF']).default('ADMIN'),
    shopName: z.string().optional(),
    shopCode: z.string().optional(),
    name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    phone: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'ADMIN' && (!data.shopName || data.shopName.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shopName'],
        message: 'Workshop / Shop name is required',
      });
    }
    if (data.role === 'STAFF' && (!data.shopCode || data.shopCode.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shopCode'],
        message: 'Shop Code or Shop Email is required to join as Staff',
      });
    }
  });

export default function Login() {
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const { login, register: registerAccount } = useAuth();
  const navigate = useNavigate();

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const regForm = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'ADMIN',
      shopName: '',
      shopCode: '',
      name: '',
      email: '',
      password: '',
      phone: '',
    },
  });

  const selectedRole = regForm.watch('role');

  const handleLogin = async (values) => {
    setSubmitting(true);
    try {
      await login(values);
      toast.success('Welcome back to MotoDesk Pro');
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
      await registerAccount(values);
      toast.success(
        values.role === 'STAFF'
          ? 'Joined workshop as Staff!'
          : 'Shop workspace & Admin account created!'
      );
      navigate('/');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <img src="/logo.svg" alt="MotoDesk" className="h-6 w-6 rounded-full" />
          <span className="text-xs font-semibold tracking-wide text-[var(--text-primary)]">
            MotoDesk Pro
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {mode === 'login' ? 'Sign in to your workshop' : 'Create your account'}
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Bike Service Center, Hero Engine Oil & Spare Parts Management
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
              Register
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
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
            <form onSubmit={regForm.handleSubmit(handleRegister)} className="space-y-3.5">
              {/* Role selector */}
              <div>
                <Label>Select Account Role</Label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => regForm.setValue('role', 'ADMIN', { shouldValidate: true })}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedRole === 'ADMIN'
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-color)]" />
                      Admin (Owner)
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      Create new workshop
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => regForm.setValue('role', 'STAFF', { shouldValidate: true })}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedRole === 'STAFF'
                        ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <UserCog className="h-3.5 w-3.5 text-[var(--accent-color)]" />
                      Staff / Mechanic
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                      Join existing workshop
                    </p>
                  </button>
                </div>
              </div>

              {selectedRole === 'ADMIN' ? (
                <div>
                  <Label>Workshop / Shop Name *</Label>
                  <Input
                    placeholder="e.g. Balaji Hero Spares & Service"
                    {...regForm.register('shopName')}
                  />
                  {regForm.formState.errors.shopName && (
                    <p className="text-xs text-red-400 mt-1">
                      {regForm.formState.errors.shopName.message}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <Label>Workshop Code (Slug) or Shop Email *</Label>
                  <Input
                    placeholder="Ask your Admin (e.g. shree-ganesh-motocare)"
                    {...regForm.register('shopCode')}
                  />
                  {regForm.formState.errors.shopCode && (
                    <p className="text-xs text-red-400 mt-1">
                      {regForm.formState.errors.shopCode.message}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{selectedRole === 'ADMIN' ? 'Owner Name *' : 'Staff Name *'}</Label>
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
                <Input type="email" placeholder="you@workshop.in" {...regForm.register('email')} />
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
                {submitting
                  ? 'Creating Account...'
                  : selectedRole === 'STAFF'
                  ? 'Register as Staff'
                  : 'Create Shop & Admin Account'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-[11px] text-[var(--text-muted)] flex items-center justify-center gap-1.5">
        <Wrench className="h-3 w-3" />
        Role-based workshop access (Admin & Staff)
      </p>
    </div>
  );
}
