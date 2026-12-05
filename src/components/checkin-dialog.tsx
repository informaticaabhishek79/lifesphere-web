'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Bell, BellRing, CalendarCheck, CalendarDays, Check, ChevronDown, Clock, Hourglass, Loader2, SlidersHorizontal, Tag, Users, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSession } from '@/lib/session';
import type { CheckInKind, Grant } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

export interface ScheduleForm {
  id?: string;
  label: string;
  kind: CheckInKind;
  timeLocal: string;
  daysOfWeek: string[];
  oneOffAt: string;
  reminderAfterMinutes: string;
  graceMinutes: string;
  escalate: boolean;
  escalationContactIds: string[];
  consent: boolean;
  active: boolean;
}

type Mode = 'daily' | 'weekdays' | 'weekends' | 'custom' | 'one_off' | 'visit_confirmation' | 'assistance_confirmation';
const WEEKDAYS = ['1', '2', '3', '4', '5'];
const WEEKENDS = ['0', '6'];
const sameSet = (a: string[], b: string[]) => a.length === b.length && b.every((x) => a.includes(x));
const modeOf = (f: ScheduleForm): Mode =>
  f.kind === 'weekly' ? (sameSet(f.daysOfWeek, WEEKDAYS) ? 'weekdays' : sameSet(f.daysOfWeek, WEEKENDS) ? 'weekends' : 'custom') : (f.kind as Mode);
const REMIND = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];
const GRACE = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720];

const field = 'flex h-12 items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-60 !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const Star = () => <span className="ms-0.5 text-[#ff6b6b]">*</span>;

function Icon({ I }: { I: LucideIcon }) {
  return (
    <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#c9d6f2]">
      <I className="size-5" strokeWidth={1.8} />
    </span>
  );
}

/** Renders the "**word**" part of a translated title in orange. */
function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}</>;
}

/** Neon heart with a tick, drawn over the photos as in the design. */
export function NeonHeart({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 110" className={className} aria-hidden>
      <defs>
        <filter id="nh-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#nh-glow)" fill="none" stroke="#ffc04d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M60 96S14 68 14 38a22 22 0 0 1 46-10 22 22 0 0 1 46 10c0 30-46 58-46 58z" />
        <path d="m42 54 13 13 25-26" />
      </g>
    </svg>
  );
}

export function CheckInDialog({
  value,
  alertContacts,
  onClose,
  onSave,
}: {
  value: ScheduleForm | null;
  alertContacts: Grant[];
  onClose: () => void;
  onSave: (f: ScheduleForm) => Promise<void>;
}) {
  const { t, e, tag } = useI18n();
  const { fmt } = useSession();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const open = value != null;
  const [form, setForm] = useState<ScheduleForm | null>(value);
  const [mode, setMode] = useState<Mode>('daily');
  const [moreKinds, setMoreKinds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!value) return;
    setForm(value);
    const m = modeOf(value);
    setMode(m);
    setMoreKinds(['one_off', 'visit_confirmation', 'assistance_confirmation'].includes(m));
    setError(null);
  }, [value]);

  if (!form) return <dialog ref={ref} className="hidden" />;
  const set = (patch: Partial<ScheduleForm>) => setForm({ ...form, ...patch });
  const pick = (m: Mode) => {
    setMode(m);
    if (m === 'daily') set({ kind: 'daily' });
    else if (m === 'weekdays') set({ kind: 'weekly', daysOfWeek: WEEKDAYS });
    else if (m === 'weekends') set({ kind: 'weekly', daysOfWeek: WEEKENDS });
    else if (m === 'custom') set({ kind: 'weekly', daysOfWeek: form.kind === 'weekly' ? form.daysOfWeek : ['1', '3', '5'] });
    else set({ kind: m });
  };
  const recurring = form.kind === 'daily' || form.kind === 'weekly';
  const weekday = (d: number) => new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(new Date(2026, 0, 4 + d));
  const escalateBlocked = form.escalate && (!form.consent || form.escalationContactIds.length === 0);
  const options = (list: number[], cur: string) => [...new Set([...list, Number(cur)].filter((n) => n > 0))].sort((a, b) => a - b);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (!form.label.trim()) return document.getElementById(`${ids}-name`)?.focus();
    if (recurring ? !form.timeLocal : !form.oneOffAt) return document.getElementById(`${ids}-time`)?.focus();
    if (form.kind === 'weekly' && form.daysOfWeek.length === 0) return;
    if (escalateBlocked) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const chip = (m: Mode, I: LucideIcon, text: string) => (
    <button
      key={m}
      type="button"
      role="radio"
      aria-checked={mode === m}
      onClick={() => pick(m)}
      className={cx(
        'inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-3 text-[0.92rem] font-semibold transition',
        mode === m ? 'border-[#4aa0ff] bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.8)]' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]',
      )}
    >
      <I className="size-[1.1rem]" strokeWidth={1.8} />
      {text}
      {mode === m && (
        <span className="ms-auto flex size-5 items-center justify-center rounded-full bg-white text-[#1668e3]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </button>
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${ids}-title`}
      onClose={onClose}
      onCancel={(ev) => {
        ev.preventDefault();
        onClose();
      }}
      onClick={(ev) => {
        if (ev.target === ref.current) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[68rem] rounded-[1.6rem] border border-[#2a4470] bg-transparent p-0 text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8),0_0_40px_-18px_rgb(246_166_35/0.5)] backdrop:bg-[#020814]/70"
    >
      <div className="flex max-h-[94vh] overflow-hidden rounded-[1.6rem] bg-gradient-to-br from-[#0b1832] via-[#08142a] to-[#071226]">
        {/* Photo panel */}
        <aside className="relative m-3 hidden w-[17.5rem] shrink-0 overflow-hidden rounded-[1.2rem] border border-[#f6a623]/30 md:block">
          <img src="/images/checkins-dialog.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[45%_20%]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0a1226] from-[34%] via-[#0a1226]/70 via-[52%] to-transparent to-[72%]" />
          <NeonHeart className="absolute top-5 right-4 h-20 w-auto" />
          <svg aria-hidden viewBox="0 0 280 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
            <path d="M0 110C90 100 190 70 280 10" stroke="#f6a623" strokeWidth="3" fill="none" />
            <path d="M0 118C100 110 200 84 280 30" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 p-5 pb-12">
            <h3 className="text-[1.6rem] leading-tight font-bold">
              <Accent text={t('checkins.panelTitle')} />
            </h3>
            <p className="mt-2 text-[0.88rem] leading-relaxed text-[#dbe2f0]">{t('checkins.panelBody')}</p>
            <ul className="mt-4 space-y-2.5">
              {(
                [
                  [CalendarDays, 'perkStay'],
                  [Bell, 'perkRemind'],
                  [Users, 'perkAlert'],
                ] as const
              ).map(([I, k]) => (
                <li key={k} className="flex items-center gap-3 text-[0.88rem] text-[#eef1f8]">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3a2a10]/90 text-[#ffb53c]">
                    <I className="size-[1.05rem]" strokeWidth={1.9} />
                  </span>
                  {t(`checkins.${k}`)}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Form */}
        <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-start gap-4 border-b border-[#1d3152] px-6 pt-6 pb-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-[#3a5a9a] bg-gradient-to-br from-[#1e3a78] to-[#2a1f6a] text-[#c9d6ff]">
              <CalendarCheck className="size-7" strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id={`${ids}-title`} className="text-[1.75rem] leading-tight font-bold">
                <Accent text={form.id ? t('checkins.dialogEdit') : t('checkins.dialogTitle')} />
              </h2>
              <p className="mt-0.5 text-[0.92rem] text-[#c9cfdd]">{t('checkins.dialogSubtitle')}</p>
            </div>
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#dfe4ef] hover:bg-white/10">
              <X className="size-6" strokeWidth={2} />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div>
              <label htmlFor={`${ids}-name`} className={label}>
                {t('common.name')}
                <Star />
              </label>
              <div className={field}>
                <Icon I={Tag} />
                <input id={`${ids}-name`} value={form.label} onChange={(ev) => set({ label: ev.target.value })} placeholder={t('checkins.labelPlaceholder')} maxLength={80} autoFocus required className={cx(control, 'ps-0')} />
              </div>
            </div>

            <div>
              <div className={label}>
                {t('checkins.how')}
                <Star />
              </div>
              <div role="radiogroup" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {chip('daily', CalendarDays, t('checkins.everyDay'))}
                {chip('weekdays', CalendarDays, t('checkins.weekdays'))}
                {chip('weekends', CalendarDays, t('checkins.weekends'))}
                {chip('custom', SlidersHorizontal, t('checkins.custom'))}
                {moreKinds && (['one_off', 'visit_confirmation', 'assistance_confirmation'] as const).map((k) => chip(k, CalendarCheck, e('checkInKind', k)))}
              </div>
              <button type="button" onClick={() => setMoreKinds((m) => !m)} aria-expanded={moreKinds} className="mt-2 inline-flex items-center gap-1 text-[0.85rem] font-semibold text-[#7fb6ff] hover:underline">
                {t('checkins.otherKinds')}
                <ChevronDown className={cx('size-4 transition', moreKinds && 'rotate-180')} />
              </button>
              {mode === 'custom' && (
                <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label={t('checkins.days')}>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                    const on = form.daysOfWeek.includes(String(d));
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set({ daysOfWeek: on ? form.daysOfWeek.filter((x) => x !== String(d)) : [...form.daysOfWeek, String(d)] })}
                        className={cx('h-10 min-w-[3.2rem] rounded-lg border px-3 text-sm font-semibold', on ? 'border-[#4aa0ff] bg-[#1668e3] text-white' : 'border-[#2a4470] text-[#dfe4ef] hover:bg-[#11223f]')}
                      >
                        {weekday(d)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="max-w-[20rem]">
              <label htmlFor={`${ids}-time`} className={label}>
                {recurring ? t('common.time') : t('common.when')}
                <Star />
              </label>
              <div className={field}>
                {!recurring && <Icon I={Clock} />}
                {recurring ? (
                  <input id={`${ids}-time`} type="time" step={300} value={form.timeLocal} onChange={(ev) => set({ timeLocal: ev.target.value })} required className={control} />
                ) : (
                  <input id={`${ids}-time`} type="datetime-local" value={form.oneOffAt} onChange={(ev) => set({ oneOffAt: ev.target.value })} required className={cx(control, 'ps-0')} />
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ['reminderAfterMinutes', 'remindAfter', Bell, REMIND],
                  ['graceMinutes', 'grace', Hourglass, GRACE],
                ] as const
              ).map(([k, l, I, list]) => (
                <div key={k}>
                  <label htmlFor={`${ids}-${k}`} className={label}>
                    {t(`checkins.${l}`)}
                    <Star />
                  </label>
                  <div className={cx(field, 'relative')}>
                    <Icon I={I} />
                    <select id={`${ids}-${k}`} value={form[k]} onChange={(ev) => set({ [k]: ev.target.value } as Partial<ScheduleForm>)} className={cx(control, 'appearance-none ps-0 pe-9')}>
                      {options(list, form[k]).map((n) => (
                        <option key={n} value={String(n)}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[#2a4470] bg-gradient-to-r from-[#14244a] to-[#0f1d3c] p-4">
              <label className="flex cursor-pointer items-center gap-3.5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#3a1f6a] text-[#c9a3ff]">
                  <BellRing className="size-5" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{t('checkins.escalate')}</span>
                  <span className="block text-[0.85rem] text-[#c9cfdd]">{t('checkins.escalateHint')}</span>
                </span>
                <input type="checkbox" role="switch" className="peer sr-only" checked={form.escalate} onChange={(ev) => set({ escalate: ev.target.checked })} />
                <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-[#2a3a5c] transition peer-checked:bg-[#2f8cff] peer-focus-visible:ring-3 peer-focus-visible:ring-[#2f8cff]/40 after:absolute after:top-1 after:start-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5" />
              </label>
              {form.escalate && (
                <div className="mt-4 space-y-3 border-t border-[#2a4470] pt-3.5">
                  {alertContacts.length === 0 ? (
                    <p className="text-[0.88rem] text-[#ffd28a]">
                      {t('checkins.needAlertGrant')}{' '}
                      <Link href="/sharing" className="font-semibold underline">
                        {t('nav.sharing')}
                      </Link>
                    </p>
                  ) : (
                    <>
                      <div className="text-[0.88rem] font-bold">{t('checkins.whoToAlert')}</div>
                      <div className="flex flex-wrap gap-2">
                        {alertContacts.map((g) => {
                          const on = form.escalationContactIds.includes(g.granteeId);
                          return (
                            <button
                              key={g.granteeId}
                              type="button"
                              aria-pressed={on}
                              title={g.status === 'pending_cooloff' ? t('sharing.startsAt', { when: fmt.dateTime(g.effectiveAt) }) : undefined}
                              onClick={() => set({ escalationContactIds: on ? form.escalationContactIds.filter((x) => x !== g.granteeId) : [...form.escalationContactIds, g.granteeId].slice(0, 5) })}
                              className={cx('inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold', on ? 'border-[#4aa0ff] bg-[#1668e3] text-white' : 'border-[#2a4470] text-[#dfe4ef] hover:bg-[#11223f]')}
                            >
                              {on && <Check className="size-4" />} {g.granteeName}
                            </button>
                          );
                        })}
                      </div>
                      <label className="flex cursor-pointer items-start gap-2.5 text-[0.88rem] text-[#dfe4ef]">
                        <input type="checkbox" checked={form.consent} onChange={(ev) => set({ consent: ev.target.checked })} className="mt-0.5 size-4 accent-[#2f8cff]" />
                        {t('checkins.consent')}
                      </label>
                    </>
                  )}
                </div>
              )}
            </div>
            {error != null && <ErrorNotice error={error} />}
          </div>

          <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#1d3152] px-6 py-4">
            <button type="button" onClick={onClose} className="inline-flex h-12 min-w-[7.5rem] flex-1 items-center justify-center rounded-xl border border-[#3a5480] px-6 font-semibold text-white hover:bg-white/5 sm:flex-none">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy || escalateBlocked}
              className={cx(
                'inline-flex h-12 min-w-[8.5rem] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-7 text-[1.02rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105 sm:flex-none',
                (busy || escalateBlocked) && 'cursor-not-allowed opacity-60',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
              {t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
