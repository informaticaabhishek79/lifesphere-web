'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { ArrowLeft, Bell, CalendarCheck, CalendarDays, Check, HeartHandshake, HeartPulse, Info, LayoutGrid, LifeBuoy, Loader2, Mail, MapPin, MessageCircle, MessageCircleMore, PhoneCall, Pill, Plus, ShieldCheck, Smartphone, Trash2, UserPlus, UserRound, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CoupleArt } from '@/components/care-art';
import { api } from '@/lib/api';
import { useContacts } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { Contact, ContactInvitation, HomeMode } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Checkbox, CheckboxGroup, Input, Segmented, Switch } from '@/components/form';
import { PhoneInput, useDetectedCountry } from '@/components/phone';
import { useReauth } from '@/components/reauth';
import { InviteLinkNotice } from '@/components/invite-link';
import { Button, Card, cx, ErrorNotice, LoadingBlock, Notice } from '@/components/ui';

type Step = 'who' | 'invite' | 'alerts' | 'invited' | 'circle' | 'checkin' | 'medicines' | 'help';
const CARE_STEPS: Step[] = ['circle', 'checkin', 'medicines', 'help'];
const CAREGIVER_STEPS: Step[] = ['invite', 'alerts', 'invited'];
const ASK_DEFAULT = ['checkins.view', 'checkins.alerts', 'help.alerts', 'calendar.view'];
const ASK_ALL = ['checkins.view', 'checkins.alerts', 'help.alerts', 'help.location', 'calendar.view'];
const SLOTS = [
  { key: 'morning', time: '08:00' },
  { key: 'afternoon', time: '14:00' },
  { key: 'evening', time: '18:00' },
  { key: 'night', time: '21:00' },
] as const;

interface Medicine {
  name: string;
  times: string[];
}

function toE164(value: string, country: string) {
  const p = parsePhoneNumberFromString(value.trim(), value.trim().startsWith('+') ? undefined : (country as CountryCode));
  return p?.isValid() ? p.number : null;
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function StepShell({ title, intro, children, onBack, progress }: { title: React.ReactNode; intro?: React.ReactNode; children: React.ReactNode; onBack?: () => void; progress?: [number, number] }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-xl rise">
      <div className="mb-5 flex items-center justify-between gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
            <ArrowLeft className="flip-rtl size-4" /> {t('common.back')}
          </button>
        ) : (
          <span />
        )}
        {progress && (
          <span className="flex items-center gap-1.5" aria-label={t('care.setup.progress', { n: progress[0], total: progress[1] })}>
            {Array.from({ length: progress[1] }, (_, i) => (
              <span key={i} className={cx('h-1.5 rounded-full transition-all', i < progress[0] ? 'w-6 bg-brand' : 'w-3 bg-line-strong')} />
            ))}
          </span>
        )}
      </div>
      <h1 className="font-display text-[1.9rem] leading-tight font-semibold sm:text-[2.2rem]">{title}</h1>
      {intro && <p className="mt-2 text-[1.02rem] text-ink-2">{intro}</p>}
      <div className="mt-6 space-y-5">{children}</div>
    </div>
  );
}

function Choice({ icon, title, body, onClick, testId }: { icon: React.ReactNode; title: string; body: string; onClick: () => void; testId: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className="card flex w-full items-start gap-4 p-5 text-start transition hover:border-brand/50 hover:shadow-md">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</span>
      <span className="min-w-0">
        <span className="font-display block text-lg font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-2">{body}</span>
      </span>
    </button>
  );
}

const invLabel = 'mb-1.5 block text-[0.88rem] font-bold text-[#2a1454]';
const invBox = 'flex h-11 items-center rounded-xl border border-[#d6c4f1] bg-[#fbf8ff] shadow-[0_2px_8px_-4px_rgb(110_60_180/0.22)] focus-within:border-[#a77bea] focus-within:ring-3 focus-within:ring-[#a77bea]/20';
const invInput = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-ink !outline-none placeholder:text-[#8e83a8] focus:outline-none focus-visible:!outline-none';
const inviteCta = 'inline-flex h-[3.1rem] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e81ca8] via-[#f2456a] to-[#fb8a24] px-7 text-[1rem] font-bold text-white shadow-[0_12px_24px_-12px_rgb(232_28_168/0.85)] transition hover:brightness-95';
const ASK_ICON: Record<string, LucideIcon> = {
  'checkins.view': CalendarCheck,
  'checkins.alerts': Bell,
  'help.alerts': LifeBuoy,
  'help.location': MapPin,
  'calendar.view': CalendarDays,
};

/** The "Add Family Member" screen: lavender page, back button, couple art, privacy note. */
function InviteShell({ children, onBack, progress }: { children: React.ReactNode; onBack: () => void; progress?: [number, number] }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-[54rem] rise">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-br from-[#f2e9fc] via-[#f7f0fc] to-[#f3e8fb]">
        <div className="absolute -top-20 right-[18%] h-[18rem] w-[30rem] rounded-full bg-[radial-gradient(ellipse,rgb(252_206_228/0.8),transparent_70%)]" />
      </div>
      <div className="relative mb-4 sm:min-h-[10.5rem] sm:pt-6">
        <CoupleArt className="pointer-events-none absolute right-6 bottom-0 hidden h-[11.5rem] w-auto sm:block" />
        <div className="relative flex items-center gap-4 sm:pe-[22rem]">
          <button type="button" onClick={onBack} aria-label={t('common.back')} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-[#2a1454] shadow-[0_6px_16px_-8px_rgb(70_35_120/0.45)] hover:bg-[#fbf8ff]">
            <ArrowLeft className="flip-rtl size-5" strokeWidth={2.2} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#3a0ca3] sm:text-[2.1rem]">{t('care.invite.pageTitle')}</h1>
            <p className="mt-1 text-[0.95rem] leading-snug text-[#2f2547]">{t('care.invite.pageSubtitle')}</p>
          </div>
        </div>
        <div className="ms-16 mt-2 flex items-center gap-3">
          <svg aria-hidden viewBox="0 0 180 12" className="h-3 w-36 text-[#f4c21a]">
            <path d="M3 9C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          </svg>
          {progress && (
            <span className="flex items-center gap-1.5" aria-label={t('care.setup.progress', { n: progress[0], total: progress[1] })}>
              {Array.from({ length: progress[1] }, (_, i) => (
                <span key={i} className={cx('h-1.5 rounded-full', i < progress[0] ? 'w-6 bg-[#7c3aed]' : 'w-3 bg-[#d8c9ef]')} />
              ))}
            </span>
          )}
        </div>
      </div>
      <div className="mb-3.5 flex items-center gap-2.5 rounded-xl bg-[#e3ecfb]/90 px-4 py-2.5 text-[0.85rem] text-[#2b3a66]">
        <Info className="size-4 shrink-0 text-[#2f6fd1]" />
        {t('care.invite.info')}
      </div>
      {children}
    </div>
  );
}

function InviteSection({ id, n, Icon, title, body, children }: { id?: string; n: number; Icon: LucideIcon; title: string; body: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid gap-4 rounded-[1.3rem] border border-white bg-white/85 p-4 shadow-[0_10px_30px_-20px_rgb(70_35_120/0.4)] sm:grid-cols-[19.5rem_1fr] sm:p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#c4a6f7] to-[#9b6ef0] text-sm font-bold text-white">{n}</span>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f4ecfe] to-[#fbe6f2] text-[#b02fd1]">
          <Icon className="size-6" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[1rem] leading-tight font-extrabold text-[#2a1454]">{title}</h2>
          <p className="mt-0.5 text-[0.8rem] leading-snug text-[#4e4566]">{body}</p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function GetStarted() {
  const { t } = useI18n();
  const { me } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const withReauth = useReauth();
  const contacts = useContacts();

  const only = params.get('step') as Step | null;
  const initialAs = (params.get('as') as HomeMode | null) ?? (only === 'invite' ? 'caregiver' : null);
  const [step, setStep] = useState<Step>(only ?? (initialAs === 'cared_for' ? 'circle' : initialAs === 'caregiver' ? 'invite' : 'who'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const go = (s: Step) => {
    setError(null);
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  const finish = async () => {
    await qc.invalidateQueries({ queryKey: ['me'] });
    qc.invalidateQueries({ queryKey: ['care'] });
    router.replace('/home');
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const setMode = (mode: HomeMode) => api.post('/v1/care/mode', { mode });

  // ---------------------------------------------------------------- caregiver: invite
  const [country, setCountry] = useDetectedCountry();
  const [phone, setPhone] = useState('');
  const [inviteBy, setInviteBy] = useState<'phone' | 'email'>('phone');
  const [email, setEmail] = useState('');
  const [label, setLabel] = useState('');
  const [ask, setAsk] = useState<string[]>(ASK_DEFAULT);
  const [message, setMessage] = useState(() => t('care.invite.defaultMessage', { name: me.profile.displayName }));
  const [link, setLink] = useState<string | null>(null);
  const suggestions = t('care.invite.labelSuggestions').split(/[,،]/).map((s) => s.trim()).filter(Boolean);
  const phoneE164 = toE164(phone, country);
  const inviteTarget = inviteBy === 'phone' ? (phoneE164 ? { phone: phoneE164 } : null) : isEmail(email) ? { email: email.trim() } : null;
  const who = label.trim() || t('care.invite.them');

  // ---------------------------------------------------------------- caregiver: alerts
  const [sms, setSms] = useState(true);
  const [bypass, setBypass] = useState(true);

  // ---------------------------------------------------------------- cared-for: circle
  const [share, setShare] = useState<Record<string, string[]>>({});
  const [invitePhone, setInvitePhone] = useState('');
  const [circleBy, setCircleBy] = useState<'phone' | 'email'>('phone');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitedLink, setInvitedLink] = useState<string | null>(null);
  const [invitedNames, setInvitedNames] = useState<string[]>([]);
  const list: Contact[] = useMemo(() => contacts.data ?? [], [contacts.data]);
  useEffect(() => {
    if (!contacts.data) return;
    setShare((cur) => {
      const next = { ...cur };
      for (const c of contacts.data!) if (!next[c.contactUserId]) next[c.contactUserId] = c.iShare.map((g) => g.scope);
      return next;
    });
  }, [contacts.data]);
  const alertIds = list.filter((c) => (share[c.contactUserId] ?? []).includes('checkins.alerts')).map((c) => c.contactUserId);
  const alertNames = [...list.filter((c) => alertIds.includes(c.contactUserId)).map((c) => c.label || c.displayName), ...invitedNames];

  // ---------------------------------------------------------------- cared-for: day
  const [checkInTime, setCheckInTime] = useState<string | null>('10:00');
  const [consent, setConsent] = useState(true);
  const [meds, setMeds] = useState<Medicine[]>([{ name: '', times: ['08:00'] }]);
  const [medAlerts, setMedAlerts] = useState(true);
  // undefined = not chosen yet (defaults to the first person who gets alerts); null = only the emergency number.
  const [firstCall, setFirstCall] = useState<string | null | undefined>(undefined);
  const [larger, setLarger] = useState(true);
  const [focus, setFocus] = useState(true);
  useEffect(() => {
    if (firstCall === undefined && alertIds[0]) setFirstCall(alertIds[0]);
  }, [alertIds, firstCall]);

  const careIndex = CARE_STEPS.indexOf(step);
  const giverIndex = CAREGIVER_STEPS.indexOf(step);
  const progress: [number, number] | undefined = only ? undefined : careIndex >= 0 ? [careIndex + 1, CARE_STEPS.length] : giverIndex >= 0 ? [giverIndex + 1, CAREGIVER_STEPS.length] : undefined;
  const back = (s: Step) => (only ? () => router.back() : () => go(s));
  const cleanMeds = meds.map((m) => ({ name: m.name.trim(), times: m.times })).filter((m) => m.name && m.times.length);

  const saveCare = (extra: Record<string, unknown>) =>
    run(async () => {
      await api.post('/v1/care/setup', {
        alertContactIds: alertIds,
        consentToAlertContacts: consent && (alertIds.length > 0 || invitedNames.length > 0) ? true : undefined,
        ...extra,
      });
      await finish();
    });

  if (contacts.isLoading && (step === 'circle' || step === 'help')) return <LoadingBlock rows={3} />;

  // ================================================================ screens
  if (step === 'who') {
    return (
      <StepShell title={t('care.setup.whoTitle')} intro={t('care.setup.whoIntro')}>
        <Choice testId="mode-caregiver" icon={<HeartHandshake className="size-6" />} title={t('care.setup.caregiver')} body={t('care.setup.caregiverBody')} onClick={() => go('invite')} />
        <Choice testId="mode-cared-for" icon={<HeartPulse className="size-6" />} title={t('care.setup.caredFor')} body={t('care.setup.caredForBody')} onClick={() => go('circle')} />
        <Choice testId="mode-standard" icon={<LayoutGrid className="size-6" />} title={t('care.setup.standard')} body={t('care.setup.standardBody')} onClick={() => run(async () => { await setMode('standard'); await finish(); })} />
        <ErrorNotice error={error} />
      </StepShell>
    );
  }

  if (step === 'invite') {
    const sendInvite = () =>
      run(async () => {
        if (me.preferences.homeMode !== 'caregiver' && me.preferences.homeMode !== 'cared_for') await setMode('caregiver');
        const r = await api.post<ContactInvitation>('/v1/contacts/invitations', { ...inviteTarget, label: label.trim() || undefined, message: message.trim() || undefined, requestedScopes: ask });
        qc.invalidateQueries({ queryKey: ['me'] });
        qc.invalidateQueries({ queryKey: ['care'] });
        setLink(r.inviteLink ?? null);
        if (!r.inviteLink) go('alerts');
      });
    const leave = only ? () => router.back() : () => go('who');
    return (
      <InviteShell onBack={leave} progress={progress}>
        {link ? (
          <div className="mx-auto max-w-xl space-y-4 rounded-[1.4rem] border border-white bg-white/90 p-5 shadow-[0_10px_30px_-20px_rgb(70_35_120/0.4)]">
            <InviteLinkNotice link={link} title={t('care.invite.sent', { name: who })} />
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 font-semibold text-white hover:brightness-95"
            >
              <MessageCircle className="size-5" /> {t('care.invite.whatsapp')}
            </a>
            <button type="button" onClick={() => (only ? finish() : go('alerts'))} className={cx(inviteCta, 'w-full')}>
              {t('common.next')}
            </button>
          </div>
        ) : (
          <form
            className="space-y-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              if (!label.trim()) return document.getElementById('inv-label')?.focus();
              if (!inviteTarget) return (document.querySelector(inviteBy === 'phone' ? '#inv-contact input[type=tel]' : '#inv-email') as HTMLElement | null)?.focus();
              if (ask.length > 0) sendInvite();
            }}
          >
            <InviteSection n={1} Icon={UsersRound} title={t('care.invite.s1Title')} body={t('care.invite.s1Body')}>
              <label htmlFor="inv-label" className={invLabel}>
                {t('care.invite.labelLabel')} <span className="text-[#e11d48]">*</span>
              </label>
              <div className={invBox}>
                <UserRound className="ms-3 size-5 shrink-0 text-[#6d28d9]" strokeWidth={1.9} />
                <input id="inv-label" required value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder={t('care.invite.labelPlaceholder')} className={invInput} />
              </div>
              <div className="mt-2.5 text-[0.8rem] font-semibold text-[#2a1454]">{t('care.invite.quickPicks')}</div>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {[...suggestions, t('care.invite.other')].map((s, i) => {
                  const isOther = i === suggestions.length;
                  const on = isOther ? false : label === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        if (isOther) {
                          setLabel('');
                          document.getElementById('inv-label')?.focus();
                        } else setLabel(s);
                      }}
                      className={cx('rounded-full px-4 py-1.5 text-[0.85rem] font-semibold shadow-[0_2px_8px_-4px_rgb(110_60_180/0.35)] transition', on ? 'bg-[#7c3aed] text-white' : 'bg-[#f1ebfb] text-[#2a1454] hover:bg-[#e8defa]')}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </InviteSection>

            <InviteSection id="inv-contact" n={2} Icon={PhoneCall} title={t('care.invite.s2Title')} body={t('care.invite.s2Body')}>
              <div className="mb-3 grid max-w-[22rem] grid-cols-2 gap-2.5" role="radiogroup">
                {(
                  [
                    ['phone', Smartphone, t('care.invite.byPhone')],
                    ['email', Mail, t('care.invite.byEmail')],
                  ] as const
                ).map(([v, I, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={inviteBy === v}
                    onClick={() => setInviteBy(v)}
                    className={cx('inline-flex h-10 items-center justify-center gap-2 rounded-full border text-[0.88rem] font-semibold transition', inviteBy === v ? 'border-[#b794f4] bg-[#efe5fd] text-[#2a1454] shadow-[0_2px_10px_-4px_rgb(124_58_237/0.5)]' : 'border-[#e5dcf3] bg-[#f6f2fb] text-[#4e4566] hover:bg-[#efe8fa]')}
                  >
                    <I className="size-4" /> {lbl}
                  </button>
                ))}
              </div>
              {inviteBy === 'phone' ? (
                <div className="[&_input]:h-11 [&_input]:rounded-xl [&_input]:border-[#d6c4f1] [&_input]:text-[0.98rem] [&_label]:text-[0.88rem] [&_label]:font-bold [&_label]:text-[#2a1454] [&>div>div>div:first-child]:h-11 [&>div>div>div:first-child]:rounded-xl [&>div>div>div:first-child]:border-[#d6c4f1]">
                  <PhoneInput
                    label={
                      <>
                        {t('care.invite.theirPhone')} <span className="text-[#e11d48]">*</span>
                      </>
                    }
                    value={phone}
                    onChange={setPhone}
                    country={country}
                    onCountryChange={setCountry}
                    required
                  />
                </div>
              ) : (
                <>
                  <label htmlFor="inv-email" className={invLabel}>
                    {t('care.invite.theirEmail')} <span className="text-[#e11d48]">*</span>
                  </label>
                  <div className={invBox}>
                    <Mail className="ms-3 size-5 shrink-0 text-[#6d28d9]" strokeWidth={1.9} />
                    <input id="inv-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required className={invInput} />
                  </div>
                </>
              )}
              <p className="mt-2 flex items-center gap-1.5 text-[0.8rem] text-[#4e4566]">
                <Info className="size-4 shrink-0" />
                {inviteBy === 'phone' ? t('care.invite.phoneHint') : t('care.invite.emailHint')}
              </p>
            </InviteSection>

            <InviteSection n={3} Icon={ShieldCheck} title={t('care.invite.s3Title')} body={t('care.invite.s3Body')}>
              <ul className="space-y-2.5">
                {ASK_ALL.map((sc) => {
                  const k = sc.replace('.', '_');
                  const I = ASK_ICON[sc];
                  const on = ask.includes(sc);
                  return (
                    <li key={sc}>
                      <label className="flex cursor-pointer items-start gap-3">
                        <span className="relative mt-1 flex size-5 shrink-0 items-center justify-center">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => setAsk(on ? ask.filter((x) => x !== sc) : [...ask, sc])}
                            className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border-2 border-[#b9a3e0] bg-white checked:border-[#7c3aed] checked:bg-[#7c3aed] focus-visible:ring-3 focus-visible:ring-[#a77bea]/30 focus-visible:outline-none"
                          />
                          <Check className="pointer-events-none relative size-3.5 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3.2} />
                        </span>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f1e9fc] text-[#7c3aed]">
                          <I className="size-[1.1rem]" strokeWidth={1.9} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[0.88rem] font-bold text-[#2a1454]">{t(`care.ask.${k}`)}</span>
                          <span className="block text-[0.78rem] text-[#5b5274]">{t(`care.askDesc.${k}`)}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </InviteSection>

            <InviteSection n={4} Icon={MessageCircleMore} title={t('care.invite.s4Title')} body={t('care.invite.s4Body')}>
              <label htmlFor="inv-msg" className="sr-only">
                {t('care.invite.messageLabel')}
              </label>
              <textarea
                id="inv-msg"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={300}
                rows={3}
                className="w-full resize-none rounded-xl border border-[#d6c4f1] bg-[#fbf8ff] px-3.5 py-2.5 text-[0.92rem] text-ink shadow-[0_2px_8px_-4px_rgb(110_60_180/0.22)] focus:border-[#a77bea] focus:ring-3 focus:ring-[#a77bea]/20 focus:outline-none"
              />
              <div className="mt-0.5 text-end text-[0.75rem] text-[#6b6185] tabular-nums">{message.length} / 300</div>
            </InviteSection>

            <ErrorNotice error={error} />
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button type="button" onClick={leave} className="inline-flex h-[3.1rem] min-w-[8.5rem] flex-1 items-center justify-center rounded-full border-2 border-[#dcc8f5] bg-white/80 px-7 text-[1rem] font-extrabold text-[#5b21b6] hover:bg-white sm:flex-none">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={busy || ask.length === 0} className={cx(inviteCta, 'flex-1 sm:flex-none', ask.length === 0 && 'cursor-not-allowed opacity-60', busy && 'cursor-wait opacity-80')}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : <UserPlus className="size-5" />}
                {t('care.invite.send')}
              </button>
            </div>
          </form>
        )}
      </InviteShell>
    );
  }

  if (step === 'alerts') {
    return (
      <StepShell title={t('care.alerts.title')} intro={t('care.alerts.intro', { name: who })} onBack={back('invite')} progress={progress}>
        <Card className="space-y-4 p-5">
          <Switch label={t('care.alerts.sms')} hint={t('care.alerts.smsHint')} checked={sms} onChange={setSms} />
          <Switch label={t('care.alerts.bypass')} hint={t('care.alerts.bypassHint')} checked={bypass} onChange={setBypass} />
        </Card>
        <ErrorNotice error={error} />
        <Button
          size="lg"
          className="w-full"
          loading={busy}
          onClick={() =>
            run(async () => {
              await api.put('/v1/notifications/preferences', {
                items: ['checkins', 'help'].map((category) => ({ category, inApp: true, push: true, email: true, sms, bypassQuietHours: bypass })),
              });
              go('invited');
            })
          }
        >
          {t('common.next')}
        </Button>
      </StepShell>
    );
  }

  if (step === 'invited') {
    const steps = [t('care.next.one', { name: who }), t('care.next.two', { name: who }), t('care.next.three', { name: who })];
    return (
      <StepShell title={t('care.next.title')} progress={progress}>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="card flex items-start gap-3 p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink">{i + 1}</span>
              <span className="pt-1 text-ink-2">{s}</span>
            </li>
          ))}
        </ol>
        <Notice tone="info">{t('care.next.privacy', { name: who })}</Notice>
        <Button size="lg" className="w-full" onClick={finish}>
          {t('care.next.goHome')}
        </Button>
      </StepShell>
    );
  }

  if (step === 'circle') {
    const scopes = ['checkins.view', 'checkins.alerts', 'help.alerts'];
    const toAdd = list.flatMap((c) => (share[c.contactUserId] ?? []).filter((s) => !c.iShare.some((g) => g.scope === s)).map((s) => ({ c, s })));
    return (
      <StepShell title={t('care.circle.title')} intro={t('care.circle.intro')} onBack={only ? undefined : back('who')} progress={progress}>
        {list.map((c) => (
          <Card key={c.contactUserId} className="space-y-3 p-5">
            <div className="font-display text-lg font-semibold">{c.label || c.displayName}</div>
            {scopes.map((s) => {
              const given = c.iShare.find((g) => g.scope === s);
              const on = (share[c.contactUserId] ?? []).includes(s);
              return (
                <Checkbox
                  key={s}
                  label={t(`care.share.${s.replace('.', '_')}`, { name: c.label || c.displayName })}
                  hint={given ? (given.status === 'active' ? t('care.circle.alreadyShared') : t('care.circle.startsSoon')) : undefined}
                  checked={on}
                  disabled={!!given}
                  onChange={(v) => setShare({ ...share, [c.contactUserId]: v ? [...(share[c.contactUserId] ?? []), s] : (share[c.contactUserId] ?? []).filter((x) => x !== s) })}
                />
              );
            })}
          </Card>
        ))}

        <Card className="space-y-4 p-5">
          <div className="font-display text-lg font-semibold">{list.length ? t('care.circle.addAnother') : t('care.circle.addFirst')}</div>
          {invitedLink ? (
            <>
              <InviteLinkNotice link={invitedLink} />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setInvitedLink(null);
                  setInvitePhone('');
                  setInviteEmail('');
                  setInviteName('');
                }}
              >
                {t('care.circle.inviteMore')}
              </Button>
            </>
          ) : (
            <>
              <Input label={t('care.circle.nameLabel')} value={inviteName} onChange={(e) => setInviteName(e.target.value)} maxLength={40} />
              <Segmented
                value={circleBy}
                onChange={setCircleBy}
                options={[
                  { value: 'phone', label: t('care.invite.byPhone') },
                  { value: 'email', label: t('care.invite.byEmail') },
                ]}
              />
              {circleBy === 'phone' ? (
                <PhoneInput label={t('auth.phoneLabel')} value={invitePhone} onChange={setInvitePhone} country={country} onCountryChange={setCountry} />
              ) : (
                <Input label={t('auth.emailLabel')} type="email" autoComplete="off" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} maxLength={254} />
              )}
              <p className="text-sm text-muted">{t('care.circle.inviteHint')}</p>
              <Button
                variant="secondary"
                icon={<UserPlus className="size-4" />}
                loading={busy}
                disabled={circleBy === 'phone' ? !toE164(invitePhone, country) : !isEmail(inviteEmail)}
                onClick={() =>
                  run(async () => {
                    const r = await api.post<ContactInvitation>('/v1/contacts/invitations', { ...(circleBy === 'phone' ? { phone: toE164(invitePhone, country) } : { email: inviteEmail.trim() }), label: inviteName.trim() || undefined, proposedScopes: scopes });
                    setInvitedNames([...invitedNames, inviteName.trim() || t('care.invite.them')]);
                    setInvitedLink(r.inviteLink ?? null);
                  })
                }
              >
                {t('care.circle.invite')}
              </Button>
            </>
          )}
        </Card>
        <ErrorNotice error={error} />
        <Button
          size="lg"
          className="w-full"
          loading={busy}
          onClick={() =>
            run(async () => {
              const by = new Map<string, string[]>();
              for (const { c, s } of toAdd) by.set(c.contactUserId, [...(by.get(c.contactUserId) ?? []), s]);
              for (const [granteeId, sc] of by) await withReauth(() => api.post('/v1/grants', { granteeId, scopes: sc }));
              if (by.size) await qc.invalidateQueries({ queryKey: ['contacts'] });
              if (only) await finish();
              else go('checkin');
            })
          }
        >
          {toAdd.length ? t('care.circle.shareAndNext') : t('common.next')}
        </Button>
      </StepShell>
    );
  }

  if (step === 'checkin') {
    return (
      <StepShell title={t('care.checkin.title')} intro={t('care.checkin.intro')} onBack={back('circle')} progress={progress}>
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            {['08:00', '09:00', '10:00', '11:00', '12:00'].map((tm) => (
              <button
                key={tm}
                type="button"
                onClick={() => setCheckInTime(tm)}
                className={cx('rounded-xl border px-4 py-2.5 text-lg font-semibold tabular-nums', checkInTime === tm ? 'border-brand bg-brand text-brand-ink' : 'border-line-strong hover:bg-surface-2')}
                aria-pressed={checkInTime === tm}
              >
                {tm}
              </button>
            ))}
          </div>
          <Input type="time" label={t('care.checkin.otherTime')} value={checkInTime ?? ''} onChange={(e) => setCheckInTime(e.target.value || null)} />
          {alertNames.length > 0 ? (
            <Checkbox label={t('care.checkin.consent', { names: alertNames.join(', ') })} hint={t('care.checkin.consentHint')} checked={consent} onChange={setConsent} />
          ) : (
            <Notice tone="info">{t('care.checkin.noOneYet')}</Notice>
          )}
        </Card>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setCheckInTime(null);
              go('medicines');
            }}
          >
            {t('care.checkin.skip')}
          </Button>
          <Button size="lg" className="flex-1" disabled={!checkInTime} onClick={() => go('medicines')}>
            {t('common.next')}
          </Button>
        </div>
      </StepShell>
    );
  }

  if (step === 'medicines') {
    const update = (i: number, m: Partial<Medicine>) => setMeds(meds.map((x, j) => (j === i ? { ...x, ...m } : x)));
    return (
      <StepShell title={t('care.meds.title')} intro={t('care.meds.intro')} onBack={only ? () => router.back() : back('checkin')} progress={progress}>
        {meds.map((m, i) => (
          <Card key={i} className="space-y-3 p-5">
            <div className="flex items-end gap-2">
              <Input label={t('care.meds.nameLabel')} placeholder={t('care.meds.namePlaceholder')} value={m.name} onChange={(e) => update(i, { name: e.target.value })} maxLength={60} fieldClassName="flex-1" />
              {meds.length > 1 && (
                <button type="button" onClick={() => setMeds(meds.filter((_, j) => j !== i))} className="mb-1 rounded-lg p-2.5 text-muted hover:bg-bg-2 hover:text-danger" aria-label={t('common.remove')}>
                  <Trash2 className="size-5" />
                </button>
              )}
            </div>
            <div>
              <div className="mb-1.5 text-sm font-semibold">{t('care.meds.when')}</div>
              <div className="flex flex-wrap gap-2">
                {SLOTS.map((s) => {
                  const on = m.times.includes(s.time);
                  return (
                    <button
                      key={s.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => update(i, { times: on ? m.times.filter((x) => x !== s.time) : [...m.times, s.time].sort() })}
                      className={cx('rounded-xl border px-3.5 py-2 text-start', on ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong hover:bg-surface-2')}
                    >
                      <span className="block font-semibold">{t(`care.meds.slot.${s.key}`)}</span>
                      <span className="block text-xs tabular-nums opacity-80">{s.time}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {m.times
                  .filter((x) => !SLOTS.some((s) => s.time === x))
                  .map((x) => (
                    <button key={x} type="button" onClick={() => update(i, { times: m.times.filter((y) => y !== x) })} className="rounded-full border border-accent bg-accent-soft px-3 py-1 text-sm font-semibold text-accent tabular-nums">
                      {x} ×
                    </button>
                  ))}
                <input
                  type="time"
                  aria-label={t('care.meds.otherTime')}
                  className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-sm"
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v && !m.times.includes(v) && m.times.length < 4) update(i, { times: [...m.times, v].sort() });
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </Card>
        ))}
        {meds.length < 10 && (
          <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setMeds([...meds, { name: '', times: ['08:00'] }])}>
            {t('care.meds.addAnother')}
          </Button>
        )}
        {(alertNames.length > 0 || only) && (
          <Checkbox label={t('care.meds.alerts', { names: alertNames.join(', ') || t('care.meds.yourContacts') })} hint={t('care.meds.alertsHint')} checked={medAlerts} onChange={setMedAlerts} />
        )}
        <Notice tone="info">{t('care.meds.privacy')}</Notice>
        <ErrorNotice error={error} />
        {only ? (
          <Button size="lg" className="w-full" icon={<Pill className="size-5" />} loading={busy} disabled={!cleanMeds.length} onClick={() => saveCare({ medicines: cleanMeds, medicineAlerts: medAlerts, alertContactIds: undefined, consentToAlertContacts: medAlerts || undefined })}>
            {t('care.meds.save')}
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setMeds([{ name: '', times: ['08:00'] }]);
                go('help');
              }}
            >
              {t('care.meds.none')}
            </Button>
            <Button size="lg" className="flex-1" onClick={() => go('help')}>
              {t('common.next')}
            </Button>
          </div>
        )}
      </StepShell>
    );
  }

  // step === 'help'
  const callable = list.filter((c) => (share[c.contactUserId] ?? []).length > 0 || c.iShare.length > 0);
  return (
    <StepShell title={t('care.helpStep.title')} intro={t('care.helpStep.intro', { number: me.profile.countryDefaults.emergency })} onBack={back('medicines')} progress={progress}>
      {callable.length > 0 && (
        <Card className="space-y-2 p-5">
          <div className="mb-1 font-semibold">{t('care.helpStep.firstCall')}</div>
          {[...callable.map((c) => ({ id: c.contactUserId as string | null, name: c.label || c.displayName })), { id: null, name: t('care.helpStep.onlyEmergency', { number: me.profile.countryDefaults.emergency }) }].map((o) => (
            <label key={o.id ?? 'none'} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3', firstCall === o.id ? 'border-brand bg-brand-soft' : 'border-line')}>
              <input type="radio" name="firstCall" checked={firstCall === o.id} onChange={() => setFirstCall(o.id)} className="size-5 accent-[var(--brand)]" />
              <span className="text-lg font-medium">{o.name}</span>
            </label>
          ))}
        </Card>
      )}
      <Card className="space-y-4 p-5">
        <Switch label={t('care.helpStep.larger')} hint={t('care.helpStep.largerHint')} checked={larger} onChange={setLarger} />
        <Switch label={t('care.helpStep.focus')} hint={t('care.helpStep.focusHint')} checked={focus} onChange={setFocus} />
      </Card>
      <ErrorNotice error={error} />
      <Button
        size="xl"
        className="w-full"
        icon={<Check className="size-6" />}
        loading={busy}
        onClick={() =>
          saveCare({
            checkInTime,
            checkInLabel: t('care.checkin.label'),
            medicines: cleanMeds,
            medicineAlerts: medAlerts,
            primaryCallContactId: callable.length ? (firstCall ?? null) : undefined,
            largerText: larger,
            focus,
          })
        }
      >
        {t('care.helpStep.finish')}
      </Button>
      <p className="text-center text-sm text-muted">
        {t('care.helpStep.later')}{' '}
        <Link href="/settings" className="font-semibold text-brand">
          {t('nav.settings')}
        </Link>
      </p>
    </StepShell>
  );
}

export default function GetStartedPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={3} />}>
      <GetStarted />
    </Suspense>
  );
}
