'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, BellRing, BriefcaseMedical, Check, ChevronDown, ChevronRight, CircleCheck, HandHeart, Heart, History, Info, LayoutGrid, LifeBuoy, Loader2, MapPin, MessageSquareText, Phone, Send, Settings, SlidersHorizontal, UserRound, UsersRound, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, newIdempotencyKey } from '@/lib/api';
import { useServiceCategories, useContacts } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { HelpPreferences, HelpResult, IncomingHelp } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, cx, ErrorNotice, LoadingBlock } from '@/components/ui';
import { Dialog } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

type Kind = 'notify_contacts' | 'call' | 'service_request';

interface MyHelp {
  id: string;
  kind: Kind;
  message: string | null;
  status: string;
  createdAt: string;
}

export default function HelpPage() {
  const { t, e, locale } = useI18n();
  const { fmt, me } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ['help', 'prefs'], queryFn: () => api.get<HelpPreferences>('/v1/help/preferences') });
  const mine = useQuery({ queryKey: ['help', 'mine'], queryFn: () => api.get<MyHelp[]>('/v1/help/requests') });
  const incoming = useQuery({ queryKey: ['help', 'incoming'], queryFn: () => api.get<IncomingHelp[]>('/v1/help/requests/incoming'), refetchInterval: 30_000 });
  const categories = useServiceCategories();
  const [kind, setKind] = useState<Kind | null>(null);
  const [message, setMessage] = useState('');
  const [shareLocation, setShareLocation] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<HelpResult | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);
  // One key per help attempt, so a double tap or a retry after a network error never sends twice.
  const idemKey = useRef<string>(newIdempotencyKey());

  useEffect(() => {
    if (prefs.data) {
      setShareLocation(prefs.data.shareLocationByDefault);
      setMessage(prefs.data.defaultMessage ?? '');
    }
  }, [prefs.data]);

  const getLocation = () =>
    new Promise<{ lat: number; lng: number } | null>((resolve) => {
      if (!('geolocation' in navigator)) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
      );
    });

  const send = async () => {
    if (!kind) return;
    setBusy(true);
    setError(null);
    try {
      const loc = shareLocation && kind !== 'call' ? await getLocation() : null;
      const r = await api.post<HelpResult>(
        '/v1/help/requests',
        {
          kind,
          message: message.trim() || undefined,
          shareLocation: !!loc,
          lat: loc?.lat,
          lng: loc?.lng,
          serviceCategoryId: kind === 'service_request' ? categoryId : undefined,
        },
        { idempotencyKey: idemKey.current },
      );
      setResult(r);
      setKind(null);
      idemKey.current = newIdempotencyKey();
      qc.invalidateQueries({ queryKey: ['help'] });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const recipients = prefs.data?.alertRecipients ?? [];
  const emergency = prefs.data?.emergencyNumber ?? me.profile.countryDefaults?.emergency ?? '112';
  const openKind = (k: Kind) => {
    setError(null);
    setKind(k);
  };
  const cards: { kind: Kind; Icon: LucideIcon; tone: string; icon: string }[] = [
    { kind: 'notify_contacts', Icon: BellRing, tone: 'border-[#ff5a4e] bg-gradient-to-br from-[#5a1016] via-[#3d0d18] to-[#2a0a14] shadow-[0_0_28px_-6px_rgb(255_70_60/0.7)] hover:brightness-110', icon: 'text-[#ff6a5a]' },
    { kind: 'call', Icon: Phone, tone: 'border-[#2a4d86] bg-gradient-to-br from-[#0f2347] to-[#0a1830] shadow-[0_0_24px_-10px_rgb(47_140_255/0.6)] hover:border-[#3f74c4]', icon: 'text-[#ffb53c]' },
    { kind: 'service_request', Icon: HandHeart, tone: 'border-[#2a4d86] bg-gradient-to-br from-[#0f2347] to-[#0a1830] shadow-[0_0_24px_-10px_rgb(47_140_255/0.6)] hover:border-[#3f74c4]', icon: 'text-[#dfe4ef]' },
  ];
  const activeIncoming = incoming.data?.filter((h) => h.status === 'open' || h.status === 'acknowledged') ?? [];
  const pastRow = (key: string, href: string, k: Kind | null, title: string, when: string, status: string) => {
    const I = k === 'call' ? Phone : k === 'service_request' ? HandHeart : BellRing;
    return (
      <li key={key}>
        <Link href={href} className="flex items-center gap-3.5 px-4 py-3 hover:bg-white/5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#13305c] text-[#9cc7ff]">
            <I className="size-5" strokeWidth={1.9} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">{title}</span>
            <span className="text-sm text-[#c9cfdd]">{when}</span>
          </span>
          <StatusBadge group="helpStatus" value={status} />
        </Link>
      </li>
    );
  };

  return (
    <div>
      {/* Full-bleed banner: photo on the right fading into the navy page, with a glowing shield */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[21rem] overflow-hidden">
        <img src="/images/help-hero.jpg" alt="" className="absolute top-0 right-0 h-full w-[46%] object-cover object-[55%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[50%] via-[#071226]/75 via-[60%] to-transparent to-[82%]" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#071226]/85 to-transparent" />
        <GlowShield className="absolute top-14 right-[36%] hidden h-28 w-auto lg:block" />
      </div>

      <div className="relative z-10">
        <section className="relative mb-5 pt-1">
          <button type="button" onClick={() => setPrefsOpen(true)} className="absolute top-0 right-0 inline-flex h-11 items-center gap-2 rounded-xl border border-[#2f8cff]/70 bg-[#0c1a33]/85 px-4 text-[0.92rem] font-semibold text-white shadow-[0_0_16px_-6px_rgb(47_140_255/0.8)] backdrop-blur-sm hover:bg-[#13305c]">
            <SlidersHorizontal className="size-4" strokeWidth={2} /> {t('help.settings')}
          </button>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f6a623]/35 bg-[#3a2a10]/80 px-3.5 py-1.5 text-sm font-semibold text-[#ffc45a]">
            <Heart className="size-4" strokeWidth={2.2} /> {t('nav.sectionFamily')}
          </span>
          <h1 className="mt-3 text-[2.8rem] leading-[1.05] font-extrabold tracking-tight text-white sm:text-[3.2rem]">
            <Accent text={t('help.heroTitle')} />
          </h1>
          <p className="mt-2 max-w-[28rem] text-[1.05rem] leading-relaxed text-[#d6dbe8]">{t('help.intro')}</p>
        </section>

        <div className="mb-5 flex max-w-[44rem] items-center gap-3.5 rounded-2xl border border-[#c0392b]/80 bg-gradient-to-r from-[#4a0f18] to-[#2a0a14]/95 px-4 py-3 shadow-[0_0_24px_-10px_rgb(255_70_60/0.7)]">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-[#ff5a4e] text-[#ff6a5a]">
            <AlertCircle className="size-5" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 text-[0.95rem]">
            <div className="font-bold text-[#ffb53c]">{t('help.emergencyTitle', { number: emergency })}</div>
            <div className="text-[#f1dfe2]">
              {locale === 'en' && prefs.data?.disclaimer ? prefs.data.disclaimer : t('help.disclaimer')}{' '}
              <a href={`tel:${emergency}`} className="font-bold text-[#ffb53c] underline">
                {t('help.callNow', { number: emergency })}
              </a>
            </div>
          </div>
        </div>

        {activeIncoming.length > 0 && (
          <div className="mb-5 space-y-2">
            <h2 className="font-bold text-[#ff8a7a]">{t('help.someoneNeedsHelp')}</h2>
            {activeIncoming.map((h) => (
              <Link key={h.id} href={`/help/requests/${h.id}`} className="flex items-center gap-3 rounded-2xl border border-[#ff5a4e]/70 bg-[#3d0d18]/90 px-4 py-3">
                <LifeBuoy className="size-6 text-[#ff6a5a]" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-white">{t('help.needsHelp', { name: h.displayName })}</div>
                  <div className="text-sm text-[#e9d3d6]">
                    {h.message ?? e('helpKind', h.kind)} · {fmt.ago(h.createdAt)}
                  </div>
                </div>
                <StatusBadge group="helpStatus" value={h.status} />
              </Link>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {cards.map(({ kind: k, Icon, tone, icon }) => (
            <button key={k} type="button" onClick={() => openKind(k)} className={cx('flex min-h-[9.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-4 py-5 text-center transition', tone)}>
              <Icon className={cx('mb-1 size-10', icon)} strokeWidth={1.7} />
              <span className="text-[1.2rem] font-bold text-white">{e('helpKind', k)}</span>
              <span className="max-w-[15rem] text-[0.86rem] leading-snug text-[#d6dbe8]">{t(`help.cardBody.${k}`)}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-[0.9rem] text-[#c9cfdd]">
          <Info className="size-4 shrink-0 text-[#6aa8ff]" />
          <span>
            {recipients.length ? t('help.willAlert', { names: recipients.map((r) => r.displayName).join(', ') }) : t('help.noRecipients')}{' '}
            <Link href="/sharing" className="font-semibold text-[#4fd1c5] underline">
              {t('nav.sharing')}
            </Link>
          </span>
        </p>

        <section className="mt-6">
          <h2 className="mb-3 flex items-center gap-2 text-[1.15rem] font-bold text-white">
            <History className="size-5 text-[#c9cfdd]" /> {t('help.history')}
          </h2>
          {mine.isLoading && <LoadingBlock rows={2} />}
          {mine.data?.length === 0 && !(incoming.data ?? []).some((h) => h.status === 'resolved' || h.status === 'cancelled') && <p className="text-sm text-[#9aa3b8]">{t('help.noHistory')}</p>}
          <ul className="divide-y divide-[#1d3152] overflow-hidden rounded-2xl border border-[#1d3152] bg-[#0b1830]/90 empty:hidden">
            {mine.data?.map((h) => pastRow(h.id, `/help/requests/${h.id}`, h.kind, e('helpKind', h.kind), fmt.dateTime(h.createdAt), h.status))}
            {(incoming.data ?? [])
              .filter((h) => h.status === 'resolved' || h.status === 'cancelled')
              .map((h) => pastRow(h.id, `/help/requests/${h.id}`, null, t('help.needsHelp', { name: h.displayName }), fmt.dateTime(h.createdAt), h.status))}
          </ul>
        </section>
      </div>

      {/* Alert / Call / Request dialogs */}
      <NightDialog
        open={!!kind}
        onClose={() => setKind(null)}
        photo={kind === 'call' ? '/images/help-call.jpg' : kind === 'service_request' ? '/images/help-service.jpg' : '/images/help-alert.jpg'}
        photoBadge={kind === 'notify_contacts' ? <BellRing className="size-14 text-[#ff4a3d] drop-shadow-[0_0_14px_rgb(255_60_50/0.95)]" strokeWidth={1.8} /> : null}
        Icon={kind === 'call' ? Phone : kind === 'service_request' ? HandHeart : BellRing}
        iconTone={kind === 'notify_contacts' ? 'from-[#8a1a1a] to-[#4a0f18] text-[#ff8a7a] border-[#c0392b]' : 'from-[#1e3a78] to-[#162a5a] text-[#9cc7ff] border-[#3a5a9a]'}
        title={kind ? t(`help.dlg.${kind}.title`) : ''}
        subtitle={kind ? t(`help.dlg.${kind}.subtitle`) : ''}
        footer={
          <>
            <button type="button" onClick={() => setKind(null)} className={ghostBtn}>
              {t('common.cancel')}
            </button>
            {kind !== 'call' && (
              <button type="button" disabled={busy || (kind === 'service_request' && !categoryId)} onClick={send} className={cx(orangeBtn, (busy || (kind === 'service_request' && !categoryId)) && 'cursor-not-allowed opacity-60')}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" strokeWidth={2} />}
                {kind === 'service_request' ? t('help.sendRequest') : t('help.sendNowTitle')}
              </button>
            )}
          </>
        }
      >
        {kind === 'call' ? (
          <div className="space-y-3">
            <button type="button" disabled={busy} onClick={send} className={rowBtn}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#13305c] text-[#9cc7ff]">{busy ? <Loader2 className="size-5 animate-spin" /> : <UsersRound className="size-5" strokeWidth={1.9} />}</span>
              <span className="min-w-0 flex-1 text-start">
                <span className="block font-bold text-white">{t('help.callTrusted')}</span>
                <span className="block text-[0.85rem] text-[#c9cfdd]">{t('help.callTrustedBody')}</span>
              </span>
              <ChevronRight className="size-5 text-[#c9cfdd] rtl:rotate-180" />
            </button>
            <a href={`tel:${emergency}`} className={rowBtn}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#13305c] text-[#9cc7ff]">
                <BriefcaseMedical className="size-5" strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1 text-start">
                <span className="block font-bold text-white">{t('help.callEmergency')}</span>
                <span className="block text-[0.85rem] text-[#c9cfdd]">{t('help.callEmergencyBody', { number: emergency })}</span>
              </span>
              <ChevronRight className="size-5 text-[#c9cfdd] rtl:rotate-180" />
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {kind === 'notify_contacts' && recipients.length === 0 && <p className="rounded-xl border border-[#f6a623]/40 bg-[#3a2a10]/60 px-3.5 py-2.5 text-[0.86rem] text-[#ffd28a]">{t('help.noRecipients')}</p>}
            {kind === 'notify_contacts' && recipients.length > 0 && <p className="text-[0.88rem] text-[#c9cfdd]">{t('help.willAlert', { names: recipients.map((r) => r.displayName).join(', ') })}</p>}
            {kind === 'service_request' && (
              <div>
                <label htmlFor="help-cat" className={dLabel}>
                  {t('help.whatService')} <span className="text-[#ff6b6b]">*</span>
                </label>
                <div className={cx(dField, 'relative h-12')}>
                  <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#c9d6f2]">
                    <LayoutGrid className="size-5" strokeWidth={1.8} />
                  </span>
                  <select id="help-cat" value={categoryId} onChange={(ev) => setCategoryId(ev.target.value)} className={cx(dControl, 'appearance-none ps-0 pe-9')}>
                    <option value="">{t('common.selectPlaceholder')}</option>
                    {(categories.data ?? [])
                      .filter((c) => c.active)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="help-msg" className={dLabel}>
                {t('help.message')} <span className="text-[0.85rem] font-normal text-[#9aa3b8]">({t('common.optional')})</span>
              </label>
              <div className={dField}>
                <span aria-hidden className="flex w-11 shrink-0 items-start justify-center pt-3 text-[#c9d6f2]">
                  <MessageSquareText className="size-5" strokeWidth={1.8} />
                </span>
                <textarea id="help-msg" value={message} onChange={(ev) => setMessage(ev.target.value)} maxLength={300} rows={3} placeholder={kind === 'service_request' ? t('help.servicePlaceholder') : t('help.messagePlaceholder')} className={cx(dControl, 'resize-y py-2.5 ps-0')} />
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-3">
              <span className="relative mt-0.5 flex size-6 shrink-0 items-center justify-center">
                <input type="checkbox" checked={shareLocation} onChange={(ev) => setShareLocation(ev.target.checked)} className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border-2 border-[#4a6696] bg-transparent checked:border-[#2f8cff] checked:bg-[#2f8cff] focus-visible:ring-3 focus-visible:ring-[#2f8cff]/40 focus-visible:outline-none" />
                <Check className="pointer-events-none relative size-4 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
              </span>
              <MapPin className="mt-0.5 size-5 shrink-0 text-[#c9d6f2]" strokeWidth={1.8} />
              <span>
                <span className="block font-semibold text-white">{t('help.shareLocation')}</span>
                <span className="block text-[0.85rem] text-[#c9cfdd]">{t('help.shareLocationHint')}</span>
              </span>
            </label>
          </div>
        )}
        {error != null && (
          <div className="mt-3">
            <ErrorNotice error={error} />
          </div>
        )}
      </NightDialog>

      {/* Result */}
      <Dialog open={!!result} onClose={() => setResult(null)} title={t('help.sentTitle')} footer={<Button onClick={() => (result ? router.push(`/help/requests/${result.helpRequest.id}`) : null)}>{t('help.track')}</Button>}>
        {result && (
          <div className="space-y-4">
            {result.callTargets.length > 0 && (
              <div className="space-y-2">
                {result.callTargets.map((c) => (
                  <a key={c.number} href={`tel:${c.number}`} className={cx('flex items-center justify-between rounded-xl px-4 py-3 text-lg font-bold', c.kind === 'emergency' ? 'bg-danger text-white' : 'bg-brand-soft text-brand')}>
                    <span className="flex items-center gap-2">
                      <Phone className="size-5" /> {c.label}
                    </span>
                    <span className="tabular-nums" dir="ltr">{c.number}</span>
                  </a>
                ))}
              </div>
            )}
            <ul className="space-y-1.5">
              {result.actions.map((a, i) => (
                <li key={i} className="flex items-start justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                  <span>{a.detail}</span>
                  <Badge tone={a.status === 'simulated' ? 'accent' : a.status === 'failed' ? 'danger' : 'neutral'}>{a.status}</Badge>
                </li>
              ))}
            </ul>
            {result.helpRequest.location && (
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="size-4" /> {t('help.locationShared', { until: fmt.dateTime(result.helpRequest.location.visibleUntil) })}
              </p>
            )}
            <p className="text-xs text-muted">{result.disclaimer}</p>
          </div>
        )}
      </Dialog>

      {prefs.data && <PrefsDialog open={prefsOpen} onClose={() => setPrefsOpen(false)} prefs={prefs.data} meId={me.id} />}
    </div>
  );
}

function PrefsDialog({ open, onClose, prefs, meId }: { open: boolean; onClose: () => void; prefs: HelpPreferences; meId: string }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const contacts = useContacts();
  const [f, setF] = useState({
    emergencyNumber: prefs.emergencyNumber,
    primaryCallContactId: prefs.primaryCallContactId ?? '',
    notifyContacts: prefs.notifyContacts,
    shareLocationByDefault: prefs.shareLocationByDefault,
    defaultMessage: prefs.defaultMessage ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  void meId;
  const save = async () => {
    if (!f.emergencyNumber.trim()) return document.getElementById('hs-num')?.focus();
    setBusy(true);
    setError(null);
    try {
      await api.put('/v1/help/preferences', {
        emergencyNumber: f.emergencyNumber.trim(),
        primaryCallContactId: f.primaryCallContactId || null,
        notifyContacts: f.notifyContacts,
        shareLocationByDefault: f.shareLocationByDefault,
        defaultMessage: f.defaultMessage.trim() || null,
      });
      qc.invalidateQueries({ queryKey: ['help'] });
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const toggle = (k: 'notifyContacts' | 'shareLocationByDefault', I: LucideIcon, lbl: string, hint?: string) => (
    <label className="flex cursor-pointer items-center gap-3">
      <I className="size-5 shrink-0 text-[#c9d6f2]" strokeWidth={1.8} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-white">{lbl}</span>
        {hint && <span className="block text-[0.82rem] text-[#c9cfdd]">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={f[k]} onChange={(ev) => setF({ ...f, [k]: ev.target.checked })} />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-[#2a3a5c] transition peer-checked:bg-[#2f8cff] peer-focus-visible:ring-3 peer-focus-visible:ring-[#2f8cff]/40 after:absolute after:top-1 after:start-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5" />
    </label>
  );
  return (
    <NightDialog
      open={open}
      onClose={onClose}
      wide
      photo="/images/help-settings.jpg"
      panel={
        <>
          <h3 className="text-[1.5rem] leading-tight font-bold text-white">
            <Accent text={t('help.panelTitle')} />
          </h3>
          <ul className="mt-3 space-y-2">
            {(['panel1', 'panel2', 'panel3'] as const).map((k, i) => (
              <li key={k} className="flex items-center gap-2.5 text-[0.86rem] text-[#eef1f8]">
                {i === 2 ? <MapPin className="size-4 shrink-0 text-[#ffb53c]" /> : <CircleCheck className="size-4 shrink-0 text-[#ffb53c]" />}
                {t(`help.${k}`)}
              </li>
            ))}
          </ul>
        </>
      }
      Icon={Settings}
      iconTone="from-[#1e3a78] to-[#162a5a] text-[#9cc7ff] border-[#3a5a9a]"
      title={t('help.settings')}
      subtitle={t('help.settingsSubtitle')}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostBtn}>
            {t('common.cancel')}
          </button>
          <button type="button" disabled={busy} onClick={save} className={cx(orangeBtn, busy && 'cursor-wait opacity-80')}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="hs-num" className={dLabel}>
            {t('help.emergencyNumber')} <span className="text-[#ff6b6b]">*</span>
          </label>
          <div className={cx(dField, 'h-11')}>
            <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#c9d6f2]">
              <Phone className="size-5" strokeWidth={1.8} />
            </span>
            <input id="hs-num" inputMode="tel" value={f.emergencyNumber} onChange={(ev) => setF({ ...f, emergencyNumber: ev.target.value })} maxLength={20} className={cx(dControl, 'ps-0')} />
          </div>
          <p className="mt-1 text-[0.8rem] text-[#9aa3b8]">{t('help.emergencyNumberHint')}</p>
        </div>
        <div>
          <label htmlFor="hs-first" className={dLabel}>
            {t('help.callFirst')}
          </label>
          <div className={cx(dField, 'relative h-11')}>
            <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#c9d6f2]">
              <UserRound className="size-5" strokeWidth={1.8} />
            </span>
            <select id="hs-first" value={f.primaryCallContactId} onChange={(ev) => setF({ ...f, primaryCallContactId: ev.target.value })} className={cx(dControl, 'appearance-none ps-0 pe-9')}>
              <option value="">{t('common.none')}</option>
              {(contacts.data ?? []).map((c) => (
                <option key={c.contactUserId} value={c.contactUserId}>
                  {c.displayName}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
          </div>
          <p className="mt-1 text-[0.8rem] text-[#9aa3b8]">{t('help.callFirstHint')}</p>
        </div>
        <div>
          <label htmlFor="hs-msg" className={dLabel}>
            {t('help.defaultMessage')} <span className="text-[0.85rem] font-normal text-[#9aa3b8]">({t('common.optional')})</span>
          </label>
          <div className={dField}>
            <span aria-hidden className="flex w-11 shrink-0 items-start justify-center pt-3 text-[#c9d6f2]">
              <MessageSquareText className="size-5" strokeWidth={1.8} />
            </span>
            <textarea id="hs-msg" value={f.defaultMessage} onChange={(ev) => setF({ ...f, defaultMessage: ev.target.value })} maxLength={200} rows={2} placeholder={t('help.defaultMessagePlaceholder')} className={cx(dControl, 'resize-y py-2.5 ps-0')} />
          </div>
        </div>
        {toggle('notifyContacts', Bell, t('help.notifyContacts'))}
        {toggle('shareLocationByDefault', MapPin, t('help.shareByDefault'), t('help.shareByDefaultHint'))}
        <p className="flex items-start gap-2 rounded-xl border border-[#1d3152] bg-[#0c1a33]/80 px-3.5 py-2.5 text-[0.82rem] text-[#c9cfdd]">
          <UsersRound className="mt-0.5 size-4 shrink-0 text-[#9cc7ff]" />
          <span>
            <span className="font-semibold text-white">{t('help.whoGetsAlerts')}: </span>
            {prefs.alertRecipients.length ? prefs.alertRecipients.map((r) => r.displayName).join(', ') : t('help.noRecipients')}
          </span>
        </p>
        {error != null && <ErrorNotice error={error} />}
      </div>
    </NightDialog>
  );
}

const dLabel = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const dField = 'flex items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const dControl = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const ghostBtn = 'inline-flex h-12 min-w-[7rem] items-center justify-center rounded-xl border border-[#3a5480] px-6 font-semibold text-white hover:bg-white/5';
const orangeBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-6 text-[1rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105';
const rowBtn = 'flex w-full items-center gap-3.5 rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 px-4 py-3 transition hover:border-[#3f74c4] hover:bg-[#11223f] disabled:opacity-70';

/** Renders the "**word**" part of a translated title in orange. */
function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}</>;
}

/** Dark dialog with a photo panel on the left (hidden on phones), as in the Get help designs. */
function NightDialog({
  open,
  onClose,
  photo,
  photoBadge,
  panel,
  Icon,
  iconTone,
  title,
  subtitle,
  footer,
  wide,
  children,
}: {
  open: boolean;
  onClose: () => void;
  photo: string;
  photoBadge?: React.ReactNode;
  panel?: React.ReactNode;
  Icon: LucideIcon;
  iconTone: string;
  title: string;
  subtitle: string;
  footer: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(ev) => {
        ev.preventDefault();
        onClose();
      }}
      onClick={(ev) => {
        if (ev.target === ref.current) onClose();
      }}
      className={cx('m-auto w-[calc(100%-1.5rem)] rounded-[1.4rem] border border-[#2f6fd1]/70 bg-transparent p-0 text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8),0_0_36px_-14px_rgb(47_140_255/0.7)] backdrop:bg-[#020814]/70', wide ? 'max-w-[56rem]' : 'max-w-[46rem]')}
    >
      {open && (
        <div className="flex max-h-[92vh] overflow-hidden rounded-[1.4rem] bg-gradient-to-br from-[#0b1832] via-[#08142a] to-[#071226]">
          <aside className={cx('relative m-3 hidden shrink-0 overflow-hidden rounded-[1rem] border border-[#f6a623]/25 sm:block', wide ? 'w-[15rem]' : 'w-[13rem]')}>
            <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_25%]" />
            {photoBadge && <div className="absolute top-4 left-4">{photoBadge}</div>}
            {panel && (
              <>
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0a1226] from-[30%] via-[#0a1226]/70 via-[50%] to-transparent to-[70%]" />
                <svg aria-hidden viewBox="0 0 240 100" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-20 w-full">
                  <path d="M0 96C80 88 170 60 240 8" stroke="#f6a623" strokeWidth="3" fill="none" />
                </svg>
                <div className="absolute inset-x-0 bottom-0 p-4 pb-10">{panel}</div>
              </>
            )}
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-start gap-3.5 px-5 pt-5 pb-3">
              <span className={cx('flex size-12 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-br', iconTone)}>
                <Icon className="size-6" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.4rem] leading-tight font-bold">{title}</h2>
                <p className="text-[0.88rem] text-[#c9cfdd]">{subtitle}</p>
              </div>
              <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#dfe4ef] hover:bg-white/10">
                <X className="size-5" strokeWidth={2.2} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2">{children}</div>
            <div className="flex shrink-0 flex-wrap justify-end gap-3 px-5 pt-3 pb-5">{footer}</div>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** Glowing orange shield with a bell, drawn over the banner photo. */
function GlowShield({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <defs>
        <filter id="gs-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#gs-glow)" fill="none" stroke="#ffc04d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 10 102 26v32c0 30-18 50-42 62-24-12-42-32-42-62V26z" />
        <path d="M46 78h28l-4-6V60a10 10 0 0 0-20 0v12zM56 84a4 4 0 0 0 8 0" />
      </g>
    </svg>
  );
}
