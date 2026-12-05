'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { Bell, CalendarDays, Check, ChevronDown, ClipboardList, HeartPulse, Info, Loader2, Mail, MapPin, MessageSquareText, Phone, Pill, Plus, Send, Share2, ShieldCheck, Tag, UserPlus, Users, ListChecks } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { GRANT_SCOPES, type ContactInvitation, type GrantScope } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from '@/components/ui';
import { PhoneInput, useDetectedCountry } from '@/components/phone';
import { InviteLinkNotice } from '@/components/invite-link';

/** Each sharing option as a tile: icon and short title (the long, exact wording stays in grantScope). */
const SCOPE_ICON: Record<GrantScope, LucideIcon> = {
  'checkins.view': HeartPulse,
  'checkins.suggest': Pill,
  'help.alerts': Bell,
  'help.location': MapPin,
  'calendar.view': CalendarDays,
  'checkins.alerts': ListChecks,
  'tasks.view': ClipboardList,
  'tasks.assign': Plus,
};
/** The order the design shows them in; the rest follow. */
/** The five the design shows as tiles; any others sit behind "More options". */
const MAIN_SCOPES = ['checkins.view', 'checkins.suggest', 'help.alerts', 'help.location', 'calendar.view'];
const SCOPE_ORDER: GrantScope[] = ['checkins.view', 'checkins.suggest', 'help.alerts', 'help.location', 'calendar.view', 'checkins.alerts', 'tasks.view', 'tasks.assign'].filter((s) =>
  (GRANT_SCOPES as string[]).includes(s),
) as GrantScope[];

const field = 'flex items-stretch overflow-hidden rounded-xl border border-[#5a3753] bg-[#2a1626]/80 focus-within:border-[#f37b67] focus-within:ring-3 focus-within:ring-[#f37b67]/20';
const control = 'min-w-0 flex-1 bg-transparent px-3.5 text-[0.95rem] text-white !outline-none placeholder:text-[#a8949f] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1 block text-[0.9rem] font-bold text-white';
const opt = 'ms-1 text-[0.82rem] font-normal text-[#c2b0bb]';

function toE164(value: string, country: string) {
  const p = parsePhoneNumberFromString(value.trim(), value.trim().startsWith('+') ? undefined : (country as CountryCode));
  return p?.isValid() ? p.number : null;
}

/** Renders the "**word**" part of a translated title in coral. */
function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#f6866f]">{part}</span> : part))}</>;
}

export default function InviteContactPage() {
  const { t, e } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [country, setCountry] = useDetectedCountry();
  const [by, setBy] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [tag, setTag] = useState('');
  const [message, setMessage] = useState('');
  const [scopes, setScopes] = useState<string[]>(['help.alerts']);
  const [moreScopes, setMoreScopes] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const back = () => router.push('/contacts');

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    const target = by === 'phone' ? toE164(phone, country) : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? email.trim() : null;
    if (!target) {
      (document.querySelector(by === 'phone' ? '#inv-target input[type=tel]' : '#inv-email') as HTMLElement | null)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<ContactInvitation>('/v1/contacts/invitations', {
        [by]: target,
        label: tag.trim() || undefined,
        message: message.trim() || undefined,
        proposedScopes: scopes,
      });
      qc.invalidateQueries({ queryKey: ['contacts'] });
      qc.invalidateQueries({ queryKey: ['grants'] });
      if (r.inviteLink) setLink(r.inviteLink);
      else router.push('/contacts?tab=sent');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-[1.6rem] border border-[#45293f] bg-[#22111e] shadow-[0_30px_70px_-30px_rgb(0_0_0/0.8)] lg:grid lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
      {/* Photo side */}
      <aside className="relative bg-[#2a1225]">
        <div className="relative h-full min-h-[22rem] overflow-hidden">
        <img src="/images/contacts-invite.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_22%] lg:h-[60%] lg:object-[50%_18%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#2a1225] from-[20%] via-[#2a1225]/75 via-[46%] to-transparent to-[72%] lg:bg-gradient-to-b lg:from-transparent lg:from-[28%] lg:via-[#2a1225]/80 lg:via-[42%] lg:to-[#2a1225] lg:to-[58%]" />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_70%,rgb(236_72_153/0.28),transparent_60%)]" />
        <div className="relative flex h-full min-h-[22rem] flex-col justify-end p-6 sm:p-7 lg:justify-start lg:pt-[19rem]">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[0.8rem] font-semibold text-white backdrop-blur-sm">
            <Plus className="size-3.5" /> {t('nav.contacts')}
          </span>
          <h1 className="mt-3 text-[2.4rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.7rem]">
            <Accent text={t('contacts.invitePage.title')} />
          </h1>
          <p className="mt-3 max-w-[22rem] text-[0.98rem] leading-relaxed text-[#eadde5]">{t('contacts.invitePage.body')}</p>
          <ul className="mt-6 grid grid-cols-3 divide-x divide-white/15 rtl:divide-x-reverse">
            {(
              [
                [ShieldCheck, 'control'],
                [Users, 'choose'],
                [Bell, 'stop'],
              ] as const
            ).map(([I, k]) => (
              <li key={k} className="flex flex-col items-center gap-2 px-2 text-center">
                <span className="flex size-11 items-center justify-center rounded-full border border-[#f37b67]/50 bg-[#f37b67]/15 text-[#f6866f]">
                  <I className="size-5" strokeWidth={1.9} />
                </span>
                <span className="text-[0.85rem] leading-snug text-[#f1e6ec]">{t(`contacts.invitePage.${k}`)}</span>
              </li>
            ))}
          </ul>
        </div>
        </div>
      </aside>

      {/* Form side */}
      <div className="p-5 sm:px-6 sm:py-5">
        <div className="mb-4 flex items-center gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#c04f9a] to-[#f37b67] text-white shadow-[0_10px_24px_-10px_rgb(243_123_103/0.8)]">
            <UserPlus className="size-7" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[1.55rem] leading-tight font-bold text-white">{t('contacts.invite')}</h2>
            <p className="text-[0.9rem] text-[#d8c9d2]">{t('contacts.inviteHint')}</p>
          </div>
        </div>

        {link ? (
          <div className="space-y-4">
            <InviteLinkNotice link={link} />
            <div className="flex justify-end">
              <button type="button" onClick={() => router.push('/contacts?tab=sent')} className={coralCta}>
                {t('common.done')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
              <div>
                <div className={label}>
                  {t('contacts.invitePage.how')} <span className="text-[#f6866f]">*</span>
                </div>
                <div role="radiogroup" className="grid h-11 grid-cols-2 gap-1 rounded-xl border border-[#5a3753] bg-[#2a1626]/80 p-1">
                  {(
                    [
                      ['phone', Phone, t('auth.phoneTab')],
                      ['email', Mail, t('auth.emailTab')],
                    ] as const
                  ).map(([v, I, l]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={by === v}
                      onClick={() => setBy(v)}
                      className={cx('inline-flex items-center justify-center gap-2 rounded-lg px-3.5 text-[0.88rem] font-semibold whitespace-nowrap transition', by === v ? 'bg-[#d9b8f2] text-[#2a1030]' : 'text-[#eadde5] hover:bg-white/5')}
                    >
                      <I className="size-4" strokeWidth={2} /> {l}
                    </button>
                  ))}
                </div>
              </div>
              <div id="inv-target">
                {by === 'phone' ? (
                  <div className="[&_label]:mb-1.5 [&_label]:text-[0.92rem] [&_label]:font-bold [&_label]:text-white [&_input]:h-11 [&_input]:rounded-xl [&_input]:border-[#5a3753] [&_input]:bg-[#2a1626]/80 [&_input]:text-[0.95rem] [&_input]:text-white [&_input]:placeholder:text-[#a8949f] [&>div>div>div:first-child]:h-11 [&>div>div>div:first-child]:rounded-xl [&>div>div>div:first-child]:border-[#5a3753] [&>div>div>div:first-child]:bg-[#2a1626]/80 [&>div>div>div:first-child_span]:text-white">
                    <PhoneInput
                      label={
                        <>
                          {t('auth.phoneLabel')} <span className="text-[#f6866f]">*</span>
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
                    <label htmlFor="inv-email" className={label}>
                      {t('auth.emailLabel')} <span className="text-[#f6866f]">*</span>
                    </label>
                    <div className={cx(field, 'h-11')}>
                      <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#d9b8f2]">
                        <Mail className="size-5" strokeWidth={1.8} />
                      </span>
                      <input id="inv-email" type="email" autoComplete="off" value={email} onChange={(ev) => setEmail(ev.target.value)} maxLength={254} required className={cx(control, 'ps-0')} />
                    </div>
                  </>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="inv-label" className={label}>
                {t('contacts.label')}
                <span className={opt}>({t('common.optional')})</span>
              </label>
              <div className={cx(field, 'h-10')}>
                <span aria-hidden className="flex w-12 shrink-0 items-center justify-center border-e border-[#5a3753] text-[#eadde5]">
                  <Tag className="size-5" strokeWidth={1.8} />
                </span>
                <input id="inv-label" value={tag} onChange={(ev) => setTag(ev.target.value)} maxLength={40} placeholder={t('contacts.invitePage.labelPlaceholder')} className={control} />
              </div>
            </div>

            <div>
              <label htmlFor="inv-msg" className={label}>
                {t('contacts.message')}
                <span className={opt}>({t('common.optional')})</span>
              </label>
              <div className={field}>
                <span aria-hidden className="flex w-12 shrink-0 items-start justify-center border-e border-[#5a3753] pt-3 text-[#eadde5]">
                  <MessageSquareText className="size-5" strokeWidth={1.8} />
                </span>
                <textarea id="inv-msg" value={message} onChange={(ev) => setMessage(ev.target.value)} maxLength={300} rows={2} placeholder={t('contacts.invitePage.messagePlaceholder')} className={cx(control, 'resize-y py-2.5 leading-relaxed')} />
              </div>
              <div className="mt-0.5 text-end text-[0.72rem] text-[#c2b0bb] tabular-nums">{message.length} / 300</div>
            </div>

            <fieldset>
              <legend className="mb-2.5 flex items-start gap-3">
                <Share2 className="mt-0.5 size-6 shrink-0 text-[#f6866f]" strokeWidth={1.9} />
                <span>
                  <span className="block text-[1.02rem] font-bold text-white">{t('contacts.offerToShare')}</span>
                  <span className="block text-[0.85rem] text-[#d8c9d2]">{t('contacts.offerToShareHint')}</span>
                </span>
              </legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                {SCOPE_ORDER.filter((sc) => moreScopes || MAIN_SCOPES.includes(sc) || scopes.includes(sc)).map((sc) => {
                  const I = SCOPE_ICON[sc];
                  const on = scopes.includes(sc);
                  const k = sc.replace('.', '_');
                  return (
                    <label
                      key={sc}
                      title={e('grantScope', sc)}
                      className={cx('relative flex cursor-pointer flex-col rounded-xl border p-2.5 transition', on ? 'border-[#f37b67]/70 bg-[#3a1c2f]' : 'border-[#5a3753] bg-[#2a1626]/70 hover:border-[#7a4c70]')}
                    >
                      <input type="checkbox" className="peer sr-only" checked={on} onChange={() => setScopes(on ? scopes.filter((x) => x !== sc) : [...scopes, sc])} />
                      <span aria-hidden className={cx('absolute top-2.5 end-2.5 flex size-5 items-center justify-center rounded-md border-2', on ? 'border-[#f37b67] bg-[#f37b67]' : 'border-[#8a6b80]')}>
                        {on && <Check className="size-3.5 text-white" strokeWidth={3.2} />}
                      </span>
                      <span className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:ring-3 peer-focus-visible:ring-[#f37b67]/40" aria-hidden />
                      <I className="size-6 text-[#f6866f]" strokeWidth={1.8} />
                      <span className="mt-1.5 pe-3 text-[0.84rem] leading-tight font-bold text-white">{t(`contacts.scopeTile.${k}`)}</span>
                      <span className="mt-1 text-[0.72rem] leading-snug text-[#d8c9d2]">{e('grantScope', sc)}</span>
                    </label>
                  );
                })}
              </div>
              {SCOPE_ORDER.some((sc) => !MAIN_SCOPES.includes(sc)) && (
                <button type="button" onClick={() => setMoreScopes((m) => !m)} aria-expanded={moreScopes} className="mt-2 inline-flex items-center gap-1 text-[0.85rem] font-semibold text-[#f6866f] hover:underline">
                  {t('tasks.moreOptions')}
                  <ChevronDown className={cx('size-4 transition', moreScopes && 'rotate-180')} />
                </button>
              )}
            </fieldset>

            <div className="flex items-center gap-3.5 rounded-xl border border-[#7a5bb0]/50 bg-[#3a2a55]/60 px-4 py-2.5">
              <Info className="size-6 shrink-0 text-[#d9c8f5]" strokeWidth={1.8} />
              <div>
                <div className="text-[0.92rem] font-bold text-white">{t('contacts.invitePage.consentTitle')}</div>
                <div className="text-[0.84rem] text-[#e3dcef]">{t('sharing.cooloff')}</div>
              </div>
            </div>

            <ErrorNotice error={error} />
            <div className="flex flex-wrap justify-end gap-3 pt-1">
              <button type="button" onClick={back} className="inline-flex h-12 min-w-[7.5rem] flex-1 items-center justify-center rounded-xl border border-[#8a6b80] bg-transparent px-6 font-semibold text-white hover:bg-white/5 sm:flex-none">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={busy} className={cx(coralCta, 'flex-1 sm:flex-none', busy && 'cursor-wait opacity-80')}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" strokeWidth={2} />}
                {t('contacts.invitePage.send')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const coralCta = 'inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#f37b67] to-[#f59a6c] px-7 text-[1rem] font-bold text-white shadow-[0_10px_24px_-10px_rgb(243_123_103/0.85)] transition hover:brightness-105';
