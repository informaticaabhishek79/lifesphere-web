'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Calendar, CheckCircle2, Globe, HeartHandshake, Mail, MapPinned, Phone, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { LoginResult, OtpChallenge } from '@/lib/types';
import { useI18n, LANGUAGE_OPTIONS, type Locale } from '@/i18n';
import { Logo } from '@/components/brand';
import { Button, ErrorNotice, Notice } from '@/components/ui';
import { Checkbox, Input } from '@/components/form';
import { PhoneInput, useDetectedCountry } from '@/components/phone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A brighter, page-local stand-in for the shared `Segmented` control — this page wants a
 *  vivid gradient-filled active tab, which isn't the right default for every other use of
 *  `Segmented` across the app, so it's kept local rather than changing the shared component. */
function BrightTabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  return (
    <div role="radiogroup" className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-[#eef6f2] p-1.5">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={
              active
                ? 'rounded-xl bg-gradient-to-r from-[#0e8f74] to-[#1fbf96] px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_12px_-4px_rgb(14_143_116/0.55)] transition-colors'
                : 'rounded-xl px-4 py-2 text-sm font-semibold text-[#2f5c4a] transition-colors hover:bg-white/70'
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function HeroPills({ t, scroll }: { t: ReturnType<typeof useI18n>['t']; scroll?: boolean }) {
  const pills: { label: string; icon: typeof Users; badge: string }[] = [
    { label: t('auth.heroPillMeetPeople'), icon: Users, badge: '#0e8f74' },
    { label: t('auth.heroPillTravelTogether'), icon: MapPinned, badge: '#1b7fb3' },
    { label: t('auth.heroPillJoinEvents'), icon: Calendar, badge: '#b9572f' },
    { label: t('auth.heroPillFindCompanions'), icon: HeartHandshake, badge: '#c24a73' },
    { label: t('auth.heroPillPursuePassions'), icon: Sparkles, badge: '#8a63c2' },
  ];
  return (
    <ul className={scroll ? 'flex w-max flex-nowrap gap-2.5' : 'flex flex-wrap gap-2.5'}>
      {pills.map(({ label, icon: Icon, badge }) => (
        <li key={label} className="flex items-center gap-2 rounded-2xl bg-white/90 py-2 pe-3.5 ps-2 text-sm font-semibold whitespace-nowrap text-[#133b32] shadow-[0_1px_2px_rgb(0_0_0/0.08)]">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: badge }}>
            <Icon className="size-3.5 text-white" aria-hidden />
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}

const POLICY_VERSION = '2026-10';
const GOOGLE_NOTICES = new Set(['signup', 'failed', 'cancelled', 'disabled', 'unavailable']);

const SIGNUP_CODES = new Set(['age_confirmation_required', 'policy_acceptance_required', 'display_name_required']);

function deviceName() {
  if (typeof navigator === 'undefined') return 'Web browser';
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

function SignInInner() {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/home';

  const [step, setStep] = useState<'start' | 'code' | 'mfa'>('start');
  const [channel, setChannel] = useState<'sms' | 'email'>('sms');
  const [destination, setDestination] = useState('');
  const [country, setCountryState] = useDetectedCountry();
  const setCountry = (c: string) => {
    setCountryState(c);
    document.cookie = `ls_region=${c}; path=/; max-age=31536000; samesite=lax`;
  };
  const [isNew, setIsNew] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  const [code, setCode] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const googleResult = params.get('google');
  const [notice, setNotice] = useState<string | null>(
    params.get('expired') ? t('auth.sessionExpired') : googleResult && GOOGLE_NOTICES.has(googleResult) ? t(`auth.google.${googleResult}` as 'auth.google.failed') : null,
  );
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<{ integrations: Record<string, string> }>('/v1/health/ready'),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const googleOn = health.data?.integrations?.googleSignIn === 'on';
  const smsByWhatsApp = (health.data?.integrations?.sms ?? '').includes('whatsapp');
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Back from Google with a second step to do: the token arrives in the address fragment, which never reaches a server.
  useEffect(() => {
    const m = /[#&]mfa=([^&]+)/.exec(window.location.hash);
    if (m) {
      setMfaToken(decodeURIComponent(m[1]));
      setStep('mfa');
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    if (googleResult === 'signup') setIsNew(true);
  }, [googleResult]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  const signupValid = !isNew || (displayName.trim().length > 0 && ageConfirmed && policyAccepted);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ch = await api.post<OtpChallenge>('/v1/auth/otp/request', { channel, destination: destination.trim(), ...(channel === 'sms' ? { country } : {}) });
      setChallenge(ch);
      setCode('');
      setStep('code');
      setCooldown(30);
      setNotice(null);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<LoginResult>('/v1/auth/otp/verify', {
        challengeId: challenge.challengeId,
        code: code.trim(),
        deviceName: deviceName(),
        platform: 'web',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined,
        locale,
        country,
        ...(isNew ? { displayName: displayName.trim(), ageConfirmed: true, acceptedPolicyVersion: POLICY_VERSION } : {}),
      });
      if (res.status === 'mfa_required') {
        setMfaToken(res.mfaToken);
        setStep('mfa');
      } else {
        // A brand-new account starts with the short "what is LifeSphere for?" setup, unless it came from an invite link.
        router.replace(res.user.isNew && safeNext === '/home' ? '/get-started' : safeNext);
        router.refresh();
      }
    } catch (err) {
      if (err instanceof ApiError && SIGNUP_CODES.has(err.code)) {
        // The code was used up proving the number; collect sign-up details and send a fresh one.
        setIsNew(true);
        setStep('start');
        setNotice(t('auth.signupNeeded'));
      } else setError(err);
    } finally {
      setBusy(false);
    }
  }

  const googleReady = !isNew || (ageConfirmed && policyAccepted);
  function continueWithGoogle() {
    const q = new URLSearchParams({ locale, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '' });
    if (safeNext !== '/home') q.set('next', safeNext);
    if (isNew) {
      q.set('new', '1');
      q.set('age', '1');
      q.set('policy', POLICY_VERSION);
    }
    setBusy(true);
    window.location.assign(`/auth/google?${q}`);
  }

  async function verifyMfa(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post<LoginResult>('/v1/auth/mfa/verify', useRecovery ? { mfaToken, recoveryCode: mfaCode.trim() } : { mfaToken, code: mfaCode.trim() });
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh grid-cols-1 bg-gradient-to-br from-[#eaf4ef] via-[#fbf3e6] to-[#fbeadb] lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:gap-9 lg:px-14 lg:pt-12 lg:pb-16">
        {/* Friends, arms raised, against a vivid sunset — the idea that life keeps opening up, at any age. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/sign-in-hero-photo.jpg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full object-cover object-[50%_40%] [filter:saturate(1.2)_contrast(1.05)]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/25" />
        <div className="relative">
          <span className="inline-flex items-center gap-2.5">
            <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
              <circle cx="20" cy="20" r="18" fill="white" fillOpacity=".16" />
              <circle cx="20" cy="20" r="8.5" fill="white" />
              <circle cx="20" cy="20" r="3.4" fill="var(--accent)" />
            </svg>
            <span className="font-display text-2xl font-semibold">LifeSphere</span>
          </span>
        </div>
        <div className="relative max-w-lg">
          <h1 className="font-display text-[2.5rem] leading-[1.1] font-semibold [text-shadow:0_2px_18px_rgb(0_0_0/0.45)]">
            {t('auth.heroHeadline')}{' '}
            <span className="font-serif italic text-[#f3c34e]">{t('auth.heroHeadlineAccent')}</span>
          </h1>
          <p className="mt-4 max-w-md text-[1.05rem] text-white/90 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)]">{t('auth.heroSubtitle')}</p>
        </div>
        <div className="relative mt-auto">
          <HeroPills t={t} />
        </div>
        <div className="relative text-xs text-white/75">© {new Date().getFullYear()} LifeSphere</div>
      </aside>

      {/* Form */}
      <main className="relative z-10 flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:-ms-14 lg:rounded-s-[2.75rem] lg:bg-gradient-to-br lg:from-white lg:via-white lg:to-[#eef6f2] lg:px-14 lg:shadow-[-24px_0_60px_-28px_rgb(29_67_53/0.35)]">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted focus-within:text-ink hover:text-ink">
            <Globe className="size-4" aria-hidden />
            <span className="sr-only">{t('common.language')}</span>
            <select value={locale} onChange={(e) => void setLocale(e.target.value as Locale)} className="cursor-pointer bg-transparent font-semibold text-ink focus:outline-none">
              {LANGUAGE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {/* Phones and tablets: a strip of the same vivid sunset scene above the form. */}
        <div aria-hidden className="relative mt-5 h-32 overflow-hidden rounded-2xl sm:h-40 lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/sign-in-hero-photo.jpg"
            alt=""
            className="absolute inset-0 size-full object-cover object-[50%_35%] [filter:saturate(1.2)_contrast(1.05)]"
          />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </div>
        <div className="-mx-5 min-w-0 overflow-x-auto px-5 pt-4 sm:-mx-10 sm:px-10 lg:hidden">
          <HeroPills t={t} scroll />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {step === 'start' && (
            <form onSubmit={sendCode} className="rise space-y-5">
              <div>
                <span aria-hidden className="mb-3 block h-1.5 w-12 rounded-full bg-gradient-to-r from-[#0e8f74] to-[#b9572f]" />
                <h2 className="font-display text-3xl font-semibold">{t('auth.title')}</h2>
                <p className="mt-2 text-muted">{t('auth.subtitle')}</p>
              </div>
              {notice && <Notice tone="info">{notice}</Notice>}
              <BrightTabs
                value={channel}
                onChange={(v) => {
                  setChannel(v);
                  setDestination('');
                }}
                options={[
                  {
                    value: 'sms',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="size-4" aria-hidden />
                        {t('auth.phoneTab')}
                      </span>
                    ),
                  },
                  {
                    value: 'email',
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="size-4" aria-hidden />
                        {t('auth.emailTab')}
                      </span>
                    ),
                  },
                ]}
              />
              {channel === 'sms' ? (
                <PhoneInput label={t('auth.phoneLabel')} hint={t('auth.phoneHint')} value={destination} onChange={setDestination} country={country} onCountryChange={setCountry} required />
              ) : (
                <div className="relative">
                  <Mail className="pointer-events-none absolute start-3.5 top-[2.6rem] size-5 text-muted" aria-hidden />
                  <Input
                    label={t('auth.emailLabel')}
                    type="email"
                    autoComplete="email"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    required
                    className="h-13 ps-11 pe-11 text-lg"
                  />
                  {EMAIL_RE.test(destination.trim()) && <CheckCircle2 className="pointer-events-none absolute end-3.5 top-[2.6rem] size-5 text-ok" aria-hidden />}
                </div>
              )}

              <div className="py-1">
                <Checkbox label={t('auth.newAccountToggle')} hint={!isNew ? t('auth.newAccountBody') : undefined} checked={isNew} onChange={setIsNew} />
                {isNew && (
                  <div className="mt-4 space-y-4 border-t border-line pt-4">
                    <Input label={t('auth.displayName')} hint={t('auth.displayNameHint')} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} autoComplete="given-name" />
                    <Checkbox label={t('auth.ageConfirm')} checked={ageConfirmed} onChange={setAgeConfirmed} />
                    <Checkbox
                      label={t('auth.policyAccept')}
                      hint={
                        <span className="flex flex-wrap gap-x-4 gap-y-1">
                          <Link href="/legal/terms" target="_blank" className="font-semibold text-brand underline">
                            {t('auth.readTerms')}
                          </Link>
                          <Link href="/legal/privacy" target="_blank" className="font-semibold text-brand underline">
                            {t('auth.readPrivacy')}
                          </Link>
                        </span>
                      }
                      checked={policyAccepted}
                      onChange={setPolicyAccepted}
                    />
                  </div>
                )}
              </div>

              <ErrorNotice error={error} />
              <Button
                type="submit"
                size="lg"
                className="w-full justify-center gap-2 border-none bg-gradient-to-r from-[#0e8f74] to-[#1fbf96] shadow-[0_8px_20px_-6px_rgb(14_143_116/0.55)] hover:from-[#0c7d65] hover:to-[#1aa884] disabled:shadow-none"
                style={{ opacity: !destination.trim() || !signupValid ? 0.85 : 1 }}
                loading={busy}
                disabled={!destination.trim() || !signupValid}
              >
                {busy ? t('auth.sending') : t('auth.sendCode')}
                {!busy && <ArrowRight className="size-4" aria-hidden />}
              </Button>
              {googleOn && (
                <>
                  <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
                    <span className="h-px flex-1 bg-line" />
                    {t('auth.google.or')}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <div className="flex items-center justify-center gap-4">
                    <SocialIconButton label={t('auth.google.button')} disabled={busy || !googleReady} onClick={continueWithGoogle}>
                      <GoogleMark />
                    </SocialIconButton>
                    <SocialIconButton label="Apple" disabled>
                      <AppleMark />
                    </SocialIconButton>
                    <SocialIconButton label="Facebook" disabled>
                      <FacebookMark />
                    </SocialIconButton>
                  </div>
                  {isNew && !googleReady && <p className="text-center text-sm text-muted">{t('auth.google.needBoxes')}</p>}
                </>
              )}
              <p className="flex items-start gap-2 text-sm text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                {t('auth.privacyPromise')}
              </p>
            </form>
          )}

          {step === 'code' && challenge && (
            <form onSubmit={verify} className="rise space-y-5">
              <div>
                <h2 className="font-display text-3xl font-semibold">{t('auth.codeLabel')}</h2>
                <p className="mt-2 text-muted">{t(channel === 'sms' && smsByWhatsApp ? 'auth.codeSentWhatsApp' : 'auth.codeSentTo', { to: challenge.sentTo })}</p>
              </div>
              {challenge.devCode && (
                <Notice tone="warn">
                  {t('auth.devCode', { code: challenge.devCode })}{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setCode(challenge.devCode!)}>
                    {t('common.add')}
                  </button>
                </Notice>
              )}
              <Input
                ref={codeRef}
                label={t('auth.codeLabel')}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="h-14 text-center text-2xl font-semibold tracking-[0.5em]"
                required
              />
              <ErrorNotice error={error} />
              <Button type="submit" size="lg" className="w-full" loading={busy} disabled={code.length < 4}>
                {busy ? t('auth.verifying') : t('auth.verify')}
              </Button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <button type="button" className="font-semibold text-brand disabled:text-muted" disabled={cooldown > 0 || busy} onClick={() => sendCode()}>
                  {cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.resend')}
                </button>
                <button
                  type="button"
                  className="font-semibold text-muted hover:text-ink"
                  onClick={() => {
                    setStep('start');
                    setError(null);
                  }}
                >
                  {t('auth.changeNumber')}
                </button>
              </div>
            </form>
          )}

          {step === 'mfa' && (
            <form onSubmit={verifyMfa} className="rise space-y-5">
              <div>
                <h2 className="font-display text-3xl font-semibold">{t('auth.mfaTitle')}</h2>
                <p className="mt-2 text-muted">{t('auth.mfaBody')}</p>
              </div>
              <Input
                label={useRecovery ? t('auth.recoveryCode') : t('auth.mfaCode')}
                inputMode={useRecovery ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="h-14 text-center text-xl font-semibold tracking-[0.3em]"
                autoFocus
                required
              />
              <ErrorNotice error={error} />
              <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!mfaCode.trim()}>
                {t('auth.verify')}
              </Button>
              <button
                type="button"
                className="text-sm font-semibold text-brand"
                onClick={() => {
                  setUseRecovery(!useRecovery);
                  setMfaCode('');
                }}
              >
                {useRecovery ? t('auth.useAuthenticator') : t('auth.useRecovery')}
              </button>
            </form>
          )}
        </div>
        <nav aria-label={t('auth.policiesLink')} className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted">
          <Link href="/guide" className="hover:text-brand hover:underline">{t('auth.guideLink')}</Link>
          <Link href="/legal/terms" className="hover:text-brand hover:underline">{t('auth.termsLink')}</Link>
          <Link href="/legal/privacy" className="hover:text-brand hover:underline">{t('auth.privacyLink')}</Link>
          <Link href="/legal/grievance" className="hover:text-brand hover:underline">{t('auth.grievanceLink')}</Link>
          <Link href="/legal" className="hover:text-brand hover:underline">{t('auth.policiesLink')}</Link>
        </nav>
      </main>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M16.365 1.43c0 1.14-.47 2.11-1.21 2.86-.81.82-2.14 1.46-3.24 1.37-.13-1.1.47-2.24 1.2-2.96.81-.81 2.22-1.43 3.25-1.27zM20.6 17.24c-.56 1.3-.83 1.88-1.55 3.03-1.01 1.62-2.43 3.64-4.19 3.65-1.56.02-1.96-1.02-4.08-1-2.11.01-2.56 1.02-4.12 1-1.76-.02-3.1-1.84-4.11-3.46-2.82-4.51-3.12-9.8-1.38-12.62 1.24-2 3.2-3.18 5.04-3.18 1.87 0 3.05 1.03 4.6 1.03 1.5 0 2.42-1.03 4.6-1.03 1.64 0 3.38.9 4.62 2.44-4.06 2.23-3.4 8.04.57 10.14z" />
    </svg>
  );
}

function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#fff"
        d="M15.5 12.3h-2.1V19h-2.8v-6.7H9.2v-2.4h1.4V8.8c0-1.9 1-2.9 2.9-2.9h1.9v2.4h-1.2c-.6 0-.7.3-.7.8v1.2h1.9l-.1 2.4z"
      />
    </svg>
  );
}

/** Apple and Facebook sign-in aren't wired up on the backend yet (only Google's
 *  `/auth/google` flow exists), so these stay visually present but disabled rather
 *  than pretending to work — matches the reference layout without a dead-end click. */
function SocialIconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={disabled ? `${label} — coming soon` : label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-12 items-center justify-center rounded-full border border-line-strong bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.06)] transition-opacity hover:bg-bg-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
    >
      {children}
    </button>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInInner />
    </Suspense>
  );
}
