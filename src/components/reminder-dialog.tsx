'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Bell, CalendarDays, Check, ChevronDown, Clock, Loader2, Mail, MessageCircle, Pencil, Smartphone, X } from 'lucide-react';
import { api } from '@/lib/api';
import { isoToLocalInput, localInputToIso } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Reminder } from '@/lib/types';
import { formatTag, useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

const CHANNELS = ['in_app', 'push', 'sms', 'email'] as const;

/** Per-channel colours for the "Send by" cards. Decorative, page-local. */
const channelTones: Record<(typeof CHANNELS)[number], { card: string; on: string; chip: string; box: string; Icon: typeof Bell }> = {
  in_app: { card: 'from-[#faf6ff] to-[#f1e9fd]', on: 'border-[#b99af0] shadow-[0_8px_20px_-12px_rgb(124_58_237/0.6)]', chip: 'bg-[#e9dcfc] text-[#7c3aed]', box: 'border-[#7c3aed] bg-[#7c3aed]', Icon: Smartphone },
  push: { card: 'from-[#fffaf3] to-[#fdeedd]', on: 'border-[#f6b26b] shadow-[0_8px_20px_-12px_rgb(240_130_30/0.6)]', chip: 'bg-[#fde3c4] text-[#f08a1c]', box: 'border-[#f0821e] bg-[#f0821e]', Icon: Bell },
  sms: { card: 'from-[#f7fbff] to-[#e6f1fd]', on: 'border-[#86b6ee] shadow-[0_8px_20px_-12px_rgb(47_125_225/0.6)]', chip: 'bg-[#d8e9fc] text-[#2f7de1]', box: 'border-[#2f7de1] bg-[#2f7de1]', Icon: MessageCircle },
  email: { card: 'from-[#fff8fa] to-[#fde8ef]', on: 'border-[#ee9ab8] shadow-[0_8px_20px_-12px_rgb(219_39_119/0.5)]', chip: 'bg-[#fbd9e6] text-[#db2777]', box: 'border-[#db2777] bg-[#db2777]', Icon: Mail },
};

const field = 'w-full rounded-2xl border border-[#e2d8f1] bg-white text-[0.95rem] text-ink shadow-[0_2px_8px_-4px_rgb(80_50_120/0.18)]';
const pickerOverlay =
  'peer absolute inset-0 h-full w-full cursor-pointer bg-transparent text-transparent focus:outline-none [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0';

export function ReminderDialog({
  open,
  onClose,
  reminder,
  taskId,
  eventId,
  defaultTitle,
  defaultAt,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  reminder?: Reminder | null;
  taskId?: string;
  eventId?: string;
  defaultTitle?: string;
  defaultAt?: string | null;
  onSaved: () => void;
}) {
  const { t, e, locale } = useI18n();
  const { me } = useSession();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState('');
  const [at, setAt] = useState('');
  const [channels, setChannels] = useState<string[]>(['in_app', 'push']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    setTitle(reminder?.title ?? defaultTitle ?? '');
    setAt(isoToLocalInput(reminder?.fireAt ?? defaultAt ?? new Date(Date.now() + 3600_000).toISOString()));
    setChannels(reminder?.channels ?? ['in_app', 'push']);
    setError(null);
  }, [open, reminder, defaultTitle, defaultAt]);

  // `at` is a datetime-local string ("2026-12-04T17:33"); the date and time halves are edited
  // separately, each with its own native picker, and shown in the person's locale.
  const [datePart = '', timePart = ''] = at.split('T');
  const tag = formatTag(locale, me.profile.country);
  const dateText = datePart ? new Intl.DateTimeFormat(tag, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${datePart}T00:00`)) : '';
  const timeText = datePart && timePart ? new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit' }).format(new Date(`${datePart}T${timePart}`)) : '';
  const disabled = !title.trim() || !datePart || !timePart || channels.length === 0;

  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (disabled || busy) return;
    setBusy(true);
    setError(null);
    try {
      const body = { title: title.trim(), fireAt: localInputToIso(at), channels };
      if (reminder) await api.patch(`/v1/reminders/${reminder.id}`, body);
      else await api.post('/v1/reminders', { ...body, taskId, eventId });
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (c: string) => setChannels((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[40rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="relative flex max-h-[92vh] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#fbf8ff] to-[#fdfbff]">
          {/* soft wave decoration at the bottom-left */}
          <svg aria-hidden viewBox="0 0 640 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full">
            <path d="M0 40C90 70 170 110 300 104 420 98 520 110 640 120H0Z" fill="#efe4fb" fillOpacity="0.9" />
            <path d="M0 70C80 92 150 118 260 120H0Z" fill="#e6d6fa" />
          </svg>

          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-5 pb-7 sm:px-7">
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#f6effd] via-[#fbf6ff] to-[#fdf1f4]" />
            <svg aria-hidden viewBox="0 0 640 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-8 w-full">
              <path d="M0 30C150 6 330 38 470 16 560 4 610 12 640 18V40H0Z" fill="#fbf8ff" />
            </svg>
            <HeaderArt className="absolute top-3 right-12 hidden h-[6rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-[#efe6fb] text-[#241b33] hover:bg-[#e6dafa]">
              <X className="size-5" strokeWidth={2.2} />
            </button>
            <div className="relative flex items-center gap-3.5 pe-12 sm:pe-[13.5rem]">
              <span className="flex size-[3.75rem] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffeadf] to-[#fcd9e2] text-[#f07a2a] shadow-[0_8px_18px_-10px_rgb(240_122_42/0.6)]">
                <Bell className="size-8" strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="text-[1.55rem] leading-tight font-extrabold tracking-tight text-[#1f1442]">
                  {reminder ? t('reminders.dialogEdit') : t('reminders.dialogNew')}
                </h2>
                <p className="mt-0.5 text-[0.82rem] leading-snug text-[#3e3556]">{t('reminders.dialogSubtitle')}</p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="relative flex-1 space-y-4 overflow-y-auto px-6 pb-2 sm:px-7">
            <div>
              <label htmlFor={`${ids}-name`} className="text-[0.95rem] font-bold text-[#1f1442]">
                {t('common.title')} <span className="text-[#d92d4b]">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="absolute start-2.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#f3ebfd] text-[#7a3ec6]">
                  <Pencil className="size-4" strokeWidth={2} />
                </span>
                <input
                  id={`${ids}-name`}
                  value={title}
                  onChange={(ev) => setTitle(ev.target.value)}
                  maxLength={200}
                  autoFocus
                  required
                  placeholder={t('reminders.titlePlaceholder')}
                  className={cx(field, 'h-12 ps-12 pe-4 placeholder:text-[#7a7388] focus:border-[#a173dc] focus:ring-4 focus:ring-[#a173dc]/15 focus:outline-none')}
                />
              </div>
            </div>

            <div>
              <div id={`${ids}-when`} className="text-[0.95rem] font-bold text-[#1f1442]">
                {t('common.when')} <span className="text-[#d92d4b]">*</span>
              </div>
              <div role="group" aria-labelledby={`${ids}-when`} className={cx(field, 'mt-1.5 flex h-12 items-stretch sm:max-w-[23rem] focus-within:border-[#a173dc] focus-within:ring-4 focus-within:ring-[#a173dc]/15')}>
                {/* date half: native date picker kept for every browser; the friendly text sits on top
                 *  and steps aside while the field is focused so keyboard entry still shows */}
                <div className="relative flex flex-1 items-center">
                  <input type="date" aria-label={t('common.date')} value={datePart} onChange={(ev) => setAt(`${ev.target.value}T${timePart || '09:00'}`)} required className={cx(pickerOverlay, 'focus:text-ink focus:ps-12')} />
                  <span className="pointer-events-none flex items-center gap-2.5 ps-2.5 text-[0.95rem] font-medium text-[#1f1442] peer-focus:opacity-0">
                    <span className="flex size-8 items-center justify-center rounded-full bg-[#f3ebfd] text-[#7a3ec6]">
                      <CalendarDays className="size-[1.1rem]" strokeWidth={2} />
                    </span>
                    {dateText}
                  </span>
                </div>
                <div aria-hidden className="my-2.5 w-px bg-[#e4dbef]" />
                <div className="relative flex flex-1 items-center">
                  <input type="time" aria-label={t('common.time')} value={timePart} onChange={(ev) => setAt(`${datePart}T${ev.target.value}`)} required className={cx(pickerOverlay, 'focus:text-ink focus:ps-12')} />
                  <span className="pointer-events-none flex w-full items-center gap-2.5 ps-3 pe-3 text-[0.95rem] font-medium text-[#1f1442] peer-focus:opacity-0">
                    <Clock className="size-5 shrink-0 text-[#7a3ec6]" strokeWidth={2} />
                    <span className={cx('flex-1', locale === 'en' && 'uppercase')}>{timeText}</span>
                    <ChevronDown className="size-4 shrink-0 text-[#2e2640]" strokeWidth={2.4} />
                  </span>
                </div>
              </div>
            </div>

            <fieldset>
              <legend className="text-[0.95rem] font-bold text-[#1f1442]">{t('reminders.channels')}</legend>
              <p className="mt-0.5 text-[0.85rem] text-[#5a5170]">{t('reminders.sendByHint')}</p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {CHANNELS.map((c) => {
                  const on = channels.includes(c);
                  const tone = channelTones[c];
                  return (
                    <label
                      key={c}
                      className={cx(
                        'relative flex min-h-[5.6rem] cursor-pointer flex-col gap-2 rounded-2xl border-[1.5px] bg-gradient-to-br p-2.5 transition sm:p-3 focus-within:ring-4 focus-within:ring-[#a173dc]/20',
                        tone.card,
                        on ? tone.on : 'border-[#e8e0f2] hover:border-[#d7c8ee]',
                      )}
                    >
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(c)} />
                      <span className={cx('flex size-10 items-center justify-center rounded-full', tone.chip)}>
                        <tone.Icon className="size-5" strokeWidth={2} />
                      </span>
                      <span aria-hidden className={cx('absolute top-2.5 right-2.5 flex size-5 items-center justify-center rounded-md border-2', on ? tone.box : 'border-[#9c97a6] bg-white')}>
                        {on && <Check className="size-3.5 text-white" strokeWidth={3.2} />}
                      </span>
                      <span className="text-[0.85rem] leading-tight font-bold text-[#1f1442] sm:whitespace-nowrap">{e('channel', c)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <ErrorNotice error={error} />
          </div>

          {/* Footer */}
          <div className="relative flex shrink-0 justify-end gap-3 px-6 pt-8 pb-6 sm:px-7">
            <button type="button" onClick={onClose} className="h-12 shrink-0 rounded-full border-2 border-[#d6c6f1] bg-white px-5 text-[0.95rem] sm:px-8 font-bold text-[#4c1f8f] hover:bg-[#faf6ff]">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={disabled || busy}
              className="inline-flex h-12 items-center gap-2.5 rounded-full bg-gradient-to-r from-[#8d34e0] via-[#d1559e] to-[#f8a23c] px-5 text-[0.95rem] whitespace-nowrap sm:px-8 font-bold text-white shadow-[0_12px_24px_-12px_rgb(170_60_190/0.9)] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
              {t('reminders.saveReminder')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** Header art: a tent calendar with a ticked day, an alarm clock and a pot of purple flowers. */
function HeaderArt({ className }: { className?: string }) {
  const cells = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg viewBox="0 0 330 150" className={className} aria-hidden>
      <ellipse cx="160" cy="142" rx="150" ry="7" fill="#e8dcf7" />
      {/* tent calendar */}
      <path d="M20 140L72 26 92 140Z" fill="#7d3fc6" />
      <g transform="rotate(5 130 84)">
        <rect x="62" y="24" width="124" height="116" rx="10" fill="#ffffff" stroke="#e6daf3" strokeWidth="2" />
        <path d="M62 34a10 10 0 0 1 10-10h104a10 10 0 0 1 10 10v8H62z" fill="#a26ae8" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${84 + i * 26} 32v-14a7 7 0 0 1 14 0v4`} stroke="#ec4899" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        ))}
        {cells.map((i) => {
          const x = 74 + (i % 4) * 27;
          const y = 52 + Math.floor(i / 4) * 27;
          return <rect key={i} x={x} y={y} width="21" height="21" rx="4" fill="#efe7f8" />;
        })}
        <path d="M133 88l5 5 11-12" stroke="#e4467d" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* alarm clock */}
      <path d="M182 86l-9-9M230 86l9-9" stroke="#5b2aa8" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="174" cy="76" r="10" fill="#f59e1b" />
      <circle cx="238" cy="76" r="10" fill="#f59e1b" />
      <path d="M190 138l-7 8M222 138l7 8" stroke="#5b2aa8" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="206" cy="110" r="34" fill="#7d3fd6" />
      <circle cx="206" cy="110" r="26" fill="#fffaf4" />
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d="M206 87v4" stroke="#c9b6e8" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${a} 206 110)`} />
      ))}
      <path d="M206 110v-15M206 110l10 6" stroke="#e23b52" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="206" cy="110" r="3" fill="#3a1d73" />
      {/* flower pot */}
      <path d="M262 104h52l-7 40h-38z" fill="#ffffff" stroke="#ece4f4" strokeWidth="2" />
      <path d="M286 104C276 84 278 66 288 56 296 74 294 92 286 104ZM290 104C302 88 316 82 328 84 322 98 308 106 290 104ZM282 104C270 94 256 92 246 94 252 104 266 108 282 104Z" fill="#6fb35c" />
      {[
        [270, 52, 13],
        [298, 38, 15],
        [320, 62, 11],
      ].map(([cx, cy, r], i) => (
        <g key={i}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={cx} cy={cy - r * 0.55} rx={r * 0.42} ry={r * 0.62} fill={i % 2 ? '#c49af2' : '#a974e6'} transform={`rotate(${a} ${cx} ${cy})`} />
          ))}
          <circle cx={cx} cy={cy} r={r * 0.25} fill="#f6c94c" />
        </g>
      ))}
    </svg>
  );
}
