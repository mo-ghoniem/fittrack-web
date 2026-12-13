'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setChecking(false), 3000);
    supabase.auth.getSession().then(({ data }) => {
      clearTimeout(timeout);
      if (data.session) {
        router.replace(redirect ?? '/dashboard');
      } else {
        setChecking(false);
      }
    }).catch(() => {
      clearTimeout(timeout);
      setChecking(false);
    });
  }, [router, redirect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      router.push(redirect ?? '/dashboard');
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-surface-base flex items-center justify-center">
        <div className="w-5 h-5 rounded-full animate-spin border-2 border-surface-500 border-t-primary-400" />
      </div>
    );
  }

  const inputCls = cn(
    'w-full h-10 px-3 rounded-md text-sm bg-surface-800 text-ink placeholder:text-ink-dim',
    'border border-surface-border-strong transition-colors',
    'hover:border-ink-dim focus:outline-none focus:border-primary-400 focus:ring-1 focus:ring-primary-400',
  );

  return (
    <div className="min-h-screen bg-surface-base text-ink grid lg:grid-cols-[minmax(0,1fr)_minmax(420px,520px)]">
      {/* Left — what the product does, shown rather than sold */}
      <section className="hidden lg:flex flex-col justify-between border-r border-surface-border p-12 xl:p-16">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="block w-2.5 h-2.5 rounded-[2px] bg-primary-400" />
          <span className="text-[15px] font-semibold tracking-tight">FitTrack</span>
        </div>

        <div className="max-w-xl">
          <h2 className="text-[40px] leading-[1.08] font-semibold tracking-tight">
            Write the week.<br />Read the results.
          </h2>
          <p className="mt-4 text-[15px] text-ink-muted leading-relaxed max-w-md">
            Coaches program each athlete by day. Athletes log what they actually did and leave a note.
            You review it before the next session.
          </p>

          <div className="mt-10 rounded-lg border border-surface-border bg-surface-900">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-surface-border">
              <span className="label">Sample week</span>
              <span className="label">Athlete view</span>
            </div>
            {[
              { day: 'Mon', title: 'Back Squat', detail: '5×3 @ 80%', state: 'Logged' },
              { day: 'Tue', title: 'Conditioning', detail: 'AMRAP 12 min', state: 'Logged' },
              { day: 'Wed', title: 'Rest', detail: '', state: '' },
              { day: 'Thu', title: 'Strict Press', detail: '4×6 @ 70%', state: 'Today' },
              { day: 'Fri', title: 'Clean & Jerk', detail: 'EMOM 10 · 2 reps', state: '' },
            ].map((r) => (
              <div key={r.day} className="grid grid-cols-[44px_1fr_auto] items-baseline gap-3 px-4 py-2.5 border-b border-surface-border last:border-b-0">
                <span className="label">{r.day}</span>
                <p className={cn('text-[13px]', r.title === 'Rest' ? 'text-ink-subtle' : 'text-ink')}>
                  {r.title}
                  {r.detail && <span className="ml-2 font-mono text-xs text-ink-subtle tabular-nums">{r.detail}</span>}
                </p>
                <span className={cn('font-mono text-[11px]', r.state === 'Today' ? 'text-primary-400' : 'text-ink-subtle')}>
                  {r.state}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-ink-subtle">Built for coaches who program in advance and athletes who log honestly.</p>
      </section>

      {/* Right — the form */}
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[340px] animate-fade-in">
          <div className="flex lg:hidden items-center gap-2.5 mb-10">
            <span aria-hidden className="block w-2.5 h-2.5 rounded-[2px] bg-primary-400" />
            <span className="text-[15px] font-semibold tracking-tight">FitTrack</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="text-sm text-ink-subtle mt-1 mb-8">Enter your email and password.</p>

          {error && (
            <div role="alert" className="mb-5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[13px] text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block label mb-1.5">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gym.com"
                className={inputCls}
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block label mb-1.5">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
                autoComplete="current-password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={cn(
                'btn-lime w-full h-10 rounded-full text-sm',
                'flex items-center justify-center gap-2',
                'focus-visible:outline-2 focus-visible:outline-offset-2',
                submitting && 'opacity-70 cursor-not-allowed',
              )}
            >
              {submitting ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Signing in
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight size={15} strokeWidth={2.2} />
                </>
              )}
            </button>
          </form>

          <p className="text-[13px] text-ink-subtle mt-6">
            No account yet?{' '}
            <Link href="/register" className="text-ink underline underline-offset-4 decoration-surface-500 hover:decoration-primary-400 transition-colors">
              Create one
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
