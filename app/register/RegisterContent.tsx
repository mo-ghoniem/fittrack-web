'use client';

import { useState, FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function RegisterContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirect = searchParams.get('redirect');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [persona, setPersona] = useState<'athlete' | 'coach'>('athlete');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (!name.trim() || !email.trim() || !password.trim()) {
            setError('Please fill in all required fields.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters.');
            return;
        }

        setError('');
        setLoading(true);

        try {
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: {
                    data: {
                        name: name.trim(),
                        role: persona,
                        initialPersona: persona,
                    },
                },
            });

            if (authError) {
                setError(authError.message);
                return;
            }

            if (authData.user) {
                await supabase.from('profiles').upsert({
                    id: authData.user.id,
                    name: name.trim(),
                    email: email.trim(),
                    role: persona,
                }, { onConflict: 'id' });
            }

            router.push(redirect ?? '/dashboard');
        } catch {
            setError('An unexpected error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const personaOptions: { value: 'athlete' | 'coach'; title: string; desc: string }[] = [
        { value: 'athlete', title: 'Athlete', desc: 'See your program, log results, leave notes' },
        { value: 'coach', title: 'Coach', desc: 'Program athletes, review what they logged' },
    ];

    const inputCls = cn(
        'w-full h-10 px-3 rounded-md text-sm bg-surface-800 text-ink placeholder:text-ink-dim',
        'border border-surface-border-strong transition-colors',
        'hover:border-ink-dim focus:outline-none focus:border-primary-400 focus:ring-1 focus:ring-primary-400',
    );

    return (
        <div className="min-h-screen bg-surface-base text-ink flex items-center justify-center px-6 py-12">
            <div className="w-full max-w-[380px] animate-fade-in">
                <div className="flex items-center gap-2.5 mb-10">
                    <span aria-hidden className="block w-2.5 h-2.5 rounded-[2px] bg-primary-400" />
                    <span className="text-[15px] font-semibold tracking-tight">FitTrack</span>
                </div>

                <h1 className="text-2xl font-semibold tracking-tight">Create account</h1>
                <p className="text-sm text-ink-subtle mt-1 mb-8">Choose the role that matches how you will use FitTrack.</p>

                {error && (
                    <div role="alert" className="mb-5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[13px] text-red-300">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <fieldset>
                        <legend className="label mb-1.5">I am a</legend>
                        <div role="radiogroup" className="grid grid-cols-2 gap-2">
                            {personaOptions.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={persona === opt.value}
                                    onClick={() => setPersona(opt.value)}
                                    className={cn(
                                        'text-left rounded-md border px-3 py-2.5 transition-colors active:translate-y-px',
                                        persona === opt.value
                                            ? 'border-primary-400 bg-primary-400/10'
                                            : 'border-surface-border-strong bg-surface-800 hover:border-ink-dim',
                                    )}
                                >
                                    <span className="block text-[13px] font-medium text-ink">{opt.title}</span>
                                    <span className="block text-xs text-ink-subtle mt-0.5 leading-snug">{opt.desc}</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>

                    <div>
                        <label htmlFor="name" className="block label mb-1.5">Full name</label>
                        <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoComplete="name" required />
                    </div>

                    <div>
                        <label htmlFor="email" className="block label mb-1.5">Email</label>
                        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gym.com" className={inputCls} autoComplete="email" required />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="password" className="block label mb-1.5">Password</label>
                            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8+ characters" className={inputCls} autoComplete="new-password" required />
                        </div>
                        <div>
                            <label htmlFor="confirm" className="block label mb-1.5">Confirm</label>
                            <input id="confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} autoComplete="new-password" required />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className={cn(
                            'btn-lime w-full h-10 rounded-full text-sm mt-2',
                            'flex items-center justify-center gap-2',
                            loading && 'opacity-70 cursor-not-allowed',
                        )}
                    >
                        {loading ? (
                            <>
                                <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                                Creating account
                            </>
                        ) : (
                            <>
                                Create account
                                <ArrowRight size={15} strokeWidth={2.2} />
                            </>
                        )}
                    </button>
                </form>

                <p className="text-[13px] text-ink-subtle mt-6">
                    Already registered?{' '}
                    <Link href="/login" className="text-ink underline underline-offset-4 decoration-surface-500 hover:decoration-primary-400 transition-colors">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}
