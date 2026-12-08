import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Wrench, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { Input, Label } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z.object({
  shopName: z.string().min(2, 'Shop name is required'),
  name: z.string().min(2, 'Owner name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
});

export default function Login() {
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const { login, register: registerShop } = useAuth();
  const navigate = useNavigate();

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const regForm = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { shopName: '', name: '', email: '', password: '', phone: '' },
  });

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
      await registerShop(values);
      toast.success('Shop workspace created!');
      navigate('/');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email, password) => {
    setMode('login');
    loginForm.setValue('email', email);
    loginForm.setValue('password', password);
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <img src="/logo.svg" alt="MotoDesk" className="h-6 w-6 rounded-md" />
          <span className="text-xs font-semibold tracking-wide text-[var(--text-primary)]">
            MotoDesk Pro
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {mode === 'login' ? 'Sign in to your workshop' : 'Create your service center'}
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
              Register Shop
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  placeholder="rajesh@motodesk.in"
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
              <div>
                <Label>Workshop / Shop Name</Label>
                <Input placeholder="e.g. Balaji Hero Spares & Service" {...regForm.register('shopName')} />
                {regForm.formState.errors.shopName && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.shopName.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Owner Name</Label>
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
                <Label>Email Address</Label>
                <Input type="email" placeholder="owner@shop.in" {...regForm.register('email')} />
                {regForm.formState.errors.email && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <div>
                <Label>Password</Label>
                <Input type="password" placeholder="Min 6 characters" {...regForm.register('password')} />
                {regForm.formState.errors.password && (
                  <p className="text-xs text-red-400 mt-1">
                    {regForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? 'Creating Shop...' : 'Create Shop Account'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}

          {/* Quick Demo Credentials */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <p className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-color)]" />
              Seeded Demo Credentials (click to autofill):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('rajesh@motodesk.in', 'Admin@123')}
                className="text-left p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-semibold text-[var(--text-primary)]">Owner (Admin)</p>
                <p className="text-[10px] text-[var(--text-muted)] truncate">rajesh@motodesk.in</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('amit@motodesk.in', 'Staff@123')}
                className="text-left p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-border)] transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-semibold text-[var(--text-primary)]">Advisor (Staff)</p>
                <p className="text-[10px] text-[var(--text-muted)] truncate">amit@motodesk.in</p>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      <p className="text-center text-[11px] text-[var(--text-muted)] flex items-center justify-center gap-1.5">
        <Wrench className="h-3 w-3" />
        Shop-isolated PostgreSQL multi-tenant architecture
      </p>
    </div>
  );
}
