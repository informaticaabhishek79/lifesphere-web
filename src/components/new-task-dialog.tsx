'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Bell, CalendarDays, Check, ChevronDown, ChevronUp, FileText, Flag, Home, LayoutGrid, Loader2, Pencil, Repeat, Users, X } from 'lucide-react';
import type { Task } from '@/lib/types';
import { useHouseholds, usePeople, useTaskCategories } from '@/lib/data';
import { useI18n } from '@/i18n';
import { Checkbox, CheckboxGroup, Input } from './form';
import { cx, ErrorNotice } from './ui';
import type { TaskFormValue } from './task-form';

/**
 * The "New task" dialog on the Tasks page. A dedicated component (not the shared FormDialog +
 * TaskFields) so its look can follow the Tasks design without restyling every other dialog in the
 * app. It edits the same TaskFormValue and keeps every option the old form had (household,
 * reminder, all-day, chore, offer-to, custom repeat rule) — only the presentation differs.
 */
export function NewTaskDialog({
  open,
  onClose,
  value,
  onChange,
  onSubmit,
  disabled,
}: {
  open: boolean;
  onClose: () => void;
  value: TaskFormValue;
  onChange: (v: TaskFormValue) => void;
  /** May throw an ApiError (shown in the dialog). */
  onSubmit: () => Promise<unknown>;
  disabled?: boolean;
}) {
  const { t, e } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const ids = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [more, setMore] = useState(true);
  const households = useHouseholds();
  const categories = useTaskCategories();
  const { others } = usePeople();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (open) {
      setError(null);
      setMore(true);
    }
  }, [open]);

  const set = <K extends keyof TaskFormValue>(k: K, val: TaskFormValue[K]) => onChange({ ...value, [k]: val });
  const cats = (categories.data ?? []).filter((c) => (value.householdId ? c.householdId === value.householdId || !c.householdId : !c.householdId));
  const visibilities = value.householdId ? (['household', 'shared'] as const) : (['private', 'shared'] as const);
  const repeatOptions = [
    { value: '', label: t('tasks.repeatNone') },
    { value: 'DAILY', label: t('tasks.repeatDaily') },
    { value: 'WEEKLY', label: t('tasks.repeatWeekly') },
    { value: 'MONTHLY', label: t('tasks.repeatMonthly') },
    { value: 'CUSTOM', label: t('tasks.repeatCustom') },
  ];
  const reminderOptions = [
    { value: '', label: t('tasks.noReminder') },
    { value: '0', label: t('tasks.atTime') },
    { value: '15', label: t('tasks.minutesBefore', { n: 15 }) },
    { value: '60', label: t('tasks.hoursBefore', { n: 1 }) },
    { value: '1440', label: t('tasks.daysBefore', { n: 1 }) },
  ];

  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (disabled || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[50rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="flex max-h-[92vh] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#fdfbff] to-[#fcfaff]">
          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-5 pb-5 sm:px-8">
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#f5edfd] via-[#fbf6ff] to-[#fff3ea]" />
            <svg aria-hidden viewBox="0 0 700 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-9 w-full">
              <path d="M0 32C180 6 360 40 520 18 600 8 660 12 700 20V40H0Z" fill="#fdfbff" />
            </svg>
            <HeaderArt className="absolute top-0 right-14 hidden h-[7.5rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-5 right-5 flex size-10 items-center justify-center rounded-full bg-white/85 text-[#241b33] shadow-[0_4px_12px_-6px_rgb(70_35_110/0.4)] hover:bg-white">
              <X className="size-5" strokeWidth={2.2} />
            </button>
            <div className="relative flex items-center gap-4 pe-12 sm:pe-[19rem]">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#efe5fc] shadow-[inset_0_0_0_5px_rgb(255_255_255/0.6)]">
                <ClipboardArt />
              </span>
              <div className="min-w-0">
                <div className="text-[0.75rem] font-bold tracking-[0.06em] text-[#7a3ec6] uppercase">{t('tasks.new')}</div>
                <h2 id={`${ids}-title`} className="font-display text-[1.6rem] leading-tight font-bold text-[#1e1530] sm:text-[1.85rem]">
                  {t('tasks.dialogTitle')}
                </h2>
                <p className="mt-0.5 text-[0.88rem] leading-snug text-[#4b4459]">{t('tasks.dialogSubtitle')}</p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-1 sm:px-8">
            <div>
              <label htmlFor={`${ids}-name`} className="text-[0.88rem] font-bold text-[#1e1530]">
                {t('tasks.taskTitle')} <span className="text-[#d92d4b]">*</span>
              </label>
              <div className="relative mt-1.5">
                <IconChip className="absolute start-2 top-1/2 -translate-y-1/2">
                  <Pencil className="size-4" strokeWidth={2} />
                </IconChip>
                <input
                  id={`${ids}-name`}
                  value={value.title}
                  onChange={(ev) => set('title', ev.target.value)}
                  maxLength={200}
                  autoFocus
                  required
                  placeholder={t('tasks.titlePlaceholder')}
                  className={cx(field, 'ps-12 pe-4')}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_auto_1.45fr] sm:items-end">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`${ids}-due`} className="flex items-center gap-2 text-[0.88rem] font-bold text-[#1e1530]">
                    <CalendarDays className="size-[1.1rem]" strokeWidth={2} />
                    {t('tasks.dueDateTime')}
                    <span className="font-normal text-[#6b6478]">({t('common.optional')})</span>
                  </label>
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[0.8rem] font-medium text-[#4b4459]">
                    <input type="checkbox" checked={value.allDay} onChange={(ev) => set('allDay', ev.target.checked)} className="size-4 accent-[#7a3ec6]" />
                    {t('tasks.allDay')}
                  </label>
                </div>
                <div className="relative mt-1.5">
                  <IconChip className="pointer-events-none absolute start-2 top-1/2 z-10 -translate-y-1/2">
                    <CalendarDays className="size-4" strokeWidth={2} />
                  </IconChip>
                  {/* Native picker kept for every browser; when empty its "dd-mm-yyyy" mask is hidden
                   *  behind a friendly placeholder, and the whole field opens the picker. */}
                  <input
                    id={`${ids}-due`}
                    type="datetime-local"
                    value={value.dueAt}
                    onChange={(ev) => set('dueAt', ev.target.value)}
                    className={cx(
                      field,
                      'peer relative ps-12 pe-12 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0',
                      !value.dueAt && 'text-transparent focus:text-ink',
                    )}
                  />
                  {!value.dueAt && <span className="pointer-events-none absolute start-12 top-1/2 -translate-y-1/2 text-[0.9rem] text-[#7a7388] peer-focus:hidden">{t('tasks.selectDateTime')}</span>}
                  <span className="pointer-events-none absolute end-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#f6f2fb] text-[#241b33]">
                    <CalendarDays className="size-[1.15rem]" strokeWidth={2} />
                  </span>
                </div>
              </div>

              <div aria-hidden className="hidden h-12 w-px bg-[#e7e0f0] sm:block" />

              <div>
                <div id={`${ids}-prio`} className="flex items-center gap-2 text-[0.88rem] font-bold text-[#1e1530]">
                  <Flag className="size-[1.1rem] fill-[#f6a338] text-[#ef8a1f]" strokeWidth={2} />
                  {t('tasks.priority')}
                </div>
                <div role="radiogroup" aria-labelledby={`${ids}-prio`} className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(['low', 'normal', 'high', 'urgent'] as const).map((p) => {
                    const on = value.priority === p;
                    const c = priorityTones[p];
                    return (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set('priority', p as Task['priority'])}
                        className={cx('flex h-12 items-center justify-center gap-1.5 rounded-full border-2 px-1.5 text-[0.84rem] font-bold text-[#1e1530] transition-colors', on ? c.on : cx('border-transparent', c.off))}
                      >
                        <span aria-hidden className={cx('shrink-0 rounded-full bg-white', on ? cx('size-4 border-[4.5px]', c.dotOn) : cx('size-3 border-2', c.dot))} />
                        <span className="truncate">{e('taskPriority', p)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* More options */}
            <div className="rounded-3xl bg-[#f9f6fd] p-3.5 ring-1 ring-[#efe8f7]">
              <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="flex items-center gap-2 px-1 text-[0.98rem] font-semibold text-[#7a3ec6]">
                {more ? <ChevronUp className="size-5" strokeWidth={2.2} /> : <ChevronDown className="size-5" strokeWidth={2.2} />}
                {t('tasks.moreOptions')}
              </button>
              {more && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <OptionSelect
                      icon={<LayoutGrid className="size-[1.15rem]" strokeWidth={2} />}
                      label={t('common.category')}
                      value={value.categoryId}
                      onChange={(v) => set('categoryId', v)}
                      options={[{ value: '', label: t('tasks.selectCategory') }, ...cats.map((c) => ({ value: c.id, label: c.name }))]}
                    />
                    <OptionSelect
                      icon={<Users className="size-[1.15rem]" strokeWidth={2} />}
                      label={t('tasks.shareWith')}
                      value={value.visibility}
                      onChange={(v) => set('visibility', v as Task['visibility'])}
                      options={visibilities.map((v) => ({ value: v, label: v === 'private' ? t('tasks.notShared') : e('taskVisibility', v) }))}
                    />
                    <OptionSelect
                      icon={<Repeat className="size-[1.15rem]" strokeWidth={2} />}
                      label={t('tasks.repeatLabel')}
                      value={value.repeat}
                      onChange={(v) => set('repeat', v as TaskFormValue['repeat'])}
                      options={repeatOptions}
                    />
                    {(households.data?.length ?? 0) > 0 && (
                      <OptionSelect
                        icon={<Home className="size-[1.15rem]" strokeWidth={2} />}
                        label={t('tasks.belongsTo')}
                        value={value.householdId}
                        onChange={(v) => onChange({ ...value, householdId: v, visibility: v ? 'household' : 'private', categoryId: '' })}
                        options={[{ value: '', label: t('common.personal') }, ...(households.data ?? []).map((h) => ({ value: h.id, label: h.name }))]}
                      />
                    )}
                    {value.dueAt && (
                      <OptionSelect
                        icon={<Bell className="size-[1.15rem]" strokeWidth={2} />}
                        label={t('tasks.remindMe')}
                        value={value.reminderMinutesBefore}
                        onChange={(v) => set('reminderMinutesBefore', v)}
                        options={reminderOptions}
                      />
                    )}
                  </div>

                  {value.repeat === 'CUSTOM' && <Input label={t('tasks.rrule')} hint={t('tasks.rruleHint')} value={value.rrule} onChange={(ev) => set('rrule', ev.target.value)} placeholder="FREQ=WEEKLY;BYDAY=MO,TH" />}
                  {value.repeat && !value.dueAt && <p className="px-1 text-[0.82rem] font-medium text-warn">{t('tasks.repeatNeedsDue')}</p>}
                  {value.visibility === 'shared' && <p className="px-1 text-[0.82rem] text-[#5f586c]">{t('tasks.sharedHint')}</p>}

                  <label className={cx(card, 'items-start')}>
                    <IconChip>
                      <FileText className="size-[1.15rem]" strokeWidth={2} />
                    </IconChip>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.85rem] font-bold text-[#1e1530]">{t('common.notes')}</span>
                      <textarea
                        value={value.notes}
                        onChange={(ev) => set('notes', ev.target.value)}
                        rows={1}
                        placeholder={t('tasks.notesPlaceholder')}
                        className="block max-h-40 min-h-5 w-full resize-none bg-transparent text-[0.8rem] text-ink [field-sizing:content] placeholder:text-[#5f586c] focus:outline-none focus-visible:!outline-none"
                      />
                    </span>
                  </label>

                  {value.householdId && (
                    <div className="px-1 text-sm">
                      <Checkbox label={t('tasks.isChore')} checked={value.isChore} onChange={(c) => set('isChore', c)} />
                    </div>
                  )}
                  {others.length > 0 && (
                    <CheckboxGroup label={t('tasks.offerTo')} hint={t('tasks.offerToHint')} options={others.map((p) => ({ value: p.userId, label: p.displayName }))} value={value.assigneeUserIds} onChange={(v) => set('assigneeUserIds', v)} />
                  )}
                </div>
              )}
            </div>
            <ErrorNotice error={error} />
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-wrap justify-end gap-3 px-6 pt-4 pb-5 sm:px-8">
            <button type="button" onClick={onClose} className="h-12 rounded-full border-2 border-[#dccbf3] bg-white px-8 text-[0.95rem] font-semibold text-[#6a2db4] hover:bg-[#faf6ff]">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={disabled || busy}
              className="inline-flex h-12 items-center gap-2.5 rounded-full bg-gradient-to-r from-[#9b3bd6] via-[#d1559e] to-[#f6963b] px-9 text-[0.95rem] font-semibold text-white shadow-[0_12px_24px_-12px_rgb(190_70_150/0.9)] disabled:cursor-not-allowed disabled:opacity-75"
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
              {t('tasks.createTask')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

const field =
  'h-11 w-full rounded-2xl border border-[#e2d8f1] bg-white text-[0.9rem] text-ink shadow-[0_2px_8px_-4px_rgb(80_50_120/0.18)] placeholder:text-[#7a7388] focus:border-[#a173dc] focus:ring-4 focus:ring-[#a173dc]/15 focus:outline-none focus-visible:!outline-none';

const card = 'flex cursor-pointer items-center gap-3 rounded-2xl border border-[#ebe3f6] bg-white px-3 py-1.5 shadow-[0_2px_8px_-4px_rgb(80_50_120/0.15)] hover:border-[#d9c9f0] focus-within:border-[#a173dc] focus-within:ring-4 focus-within:ring-[#a173dc]/15';

const priorityTones = {
  low: { off: 'bg-[#e9f2fe]', on: 'border-[#5a97e6] bg-[#ddeafd] shadow-[0_6px_14px_-8px_rgb(60_120_210/0.7)]', dot: 'border-[#4a8be2]', dotOn: 'border-[#4a8be2]' },
  normal: { off: 'bg-[#fff3e5]', on: 'border-[#f3a44c] bg-[#ffecd6] shadow-[0_6px_14px_-8px_rgb(240_140_40/0.8)]', dot: 'border-[#f29733]', dotOn: 'border-[#f29733]' },
  high: { off: 'bg-[#fdebef]', on: 'border-[#e2768a] bg-[#fcdde3] shadow-[0_6px_14px_-8px_rgb(210_60_90/0.7)]', dot: 'border-[#d6455f]', dotOn: 'border-[#d6455f]' },
  urgent: { off: 'bg-[#fbe1e0]', on: 'border-[#c9473c] bg-[#f8d2cf] shadow-[0_6px_14px_-8px_rgb(180_35_24/0.7)]', dot: 'border-[#b42318]', dotOn: 'border-[#b42318]' },
} as const;

function IconChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cx('flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f3ebfd] text-[#7a3ec6]', className)}>{children}</span>;
}

/** A card-styled select: icon, label, current value and a chevron, with the native select laid
 *  invisibly on top so the platform's own picker opens on every device. */
export function OptionSelect({ icon, label, value, options, onChange }: { icon: React.ReactNode; label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const current = options.find((o) => o.value === value)?.label ?? options[0]?.label;
  return (
    <label className={cx(card, 'relative min-h-[3.3rem]')}>
      <IconChip>{icon}</IconChip>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.85rem] font-bold text-[#1e1530]">{label}</span>
        <span className="block truncate text-[0.8rem] text-[#5f586c]">{current}</span>
      </span>
      <ChevronDown className="size-5 shrink-0 text-[#2e2640]" strokeWidth={2} />
      <select aria-label={label} value={value} onChange={(ev) => onChange(ev.target.value)} className="absolute inset-0 cursor-pointer opacity-0 focus-visible:!outline-none">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ClipboardArt() {
  return (
    <svg viewBox="0 0 40 40" className="size-11" aria-hidden>
      <rect x="6" y="6" width="28" height="31" rx="5" fill="#8c52d8" />
      <rect x="9.5" y="10" width="21" height="23.5" rx="3" fill="#f7f0ff" />
      <rect x="14" y="3" width="12" height="7.5" rx="2.5" fill="#f2a43a" />
      <path d="M14 21.5l4 4 8.5-9" stroke="#f08a24" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Decorative header art: checklist pad, pen, latte and a lily. */
function HeaderArt({ className }: { className?: string }) {
  const petals = [0, 60, 120, 180, 240, 300];
  return (
    <svg viewBox="0 0 330 150" className={className} aria-hidden>
      {/* leaves */}
      <path d="M262 74C272 46 298 34 322 38 312 62 290 76 262 74Z" fill="#8cc46c" />
      <path d="M246 62C232 38 238 14 256 4 266 28 262 50 246 62Z" fill="#a8d47c" />
      <path d="M270 88C292 80 312 88 324 104 302 110 284 104 270 88Z" fill="#76b257" />
      {/* lily */}
      {petals.map((a) => (
        <ellipse key={a} cx="274" cy="34" rx="9" ry="22" fill={a % 120 === 0 ? '#b867e6' : '#d39af3'} transform={`rotate(${a} 274 56)`} />
      ))}
      <circle cx="274" cy="56" r="7" fill="#f5cf62" />
      <path d="M274 56l-6-10M274 56l7-9M274 56l1-12" stroke="#c98a2a" strokeWidth="1.6" strokeLinecap="round" />
      {/* checklist pad */}
      <g transform="rotate(-14 104 80)">
        <rect x="58" y="22" width="102" height="124" rx="10" fill="#efe0c2" />
        <rect x="52" y="16" width="102" height="124" rx="10" fill="#fffaf1" stroke="#ead8b8" strokeWidth="2" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${64 + i * 15} 22v-9a5 5 0 0 1 10 0`} stroke="#f08a24" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        ))}
        {[44, 72, 100].map((y, i) => (
          <g key={y}>
            <path d={`M64 ${y}l4.5 4.5 8-9`} stroke={i === 2 ? '#e0578a' : '#f08a24'} strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="84" y={y - 4} width="52" height="5" rx="2.5" fill="#ecdcc0" />
          </g>
        ))}
      </g>
      {/* pen */}
      <g transform="rotate(34 150 84)">
        <rect x="144" y="26" width="13" height="92" rx="6.5" fill="#6c3cc0" />
        <rect x="154" y="32" width="3" height="30" rx="1.5" fill="#c9a4f6" />
        <path d="M144 116h13l-6.5 17z" fill="#ead9ff" />
        <path d="M148.5 126h4l-2 7z" fill="#3a2a55" />
      </g>
      {/* latte */}
      <ellipse cx="214" cy="140" rx="48" ry="8" fill="#efe8f7" />
      <path d="M256 104c19 0 19 27 0 27" stroke="#ece4f4" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M172 96h84v18c0 21-19 32-42 32s-42-11-42-32z" fill="#ffffff" stroke="#ece4f4" strokeWidth="2" />
      <ellipse cx="214" cy="96" rx="42" ry="9.5" fill="#b07445" />
      <ellipse cx="214" cy="96" rx="35" ry="7" fill="#c98d5b" />
      <path d="M214 102c-7-4-10-7-7-10 2-2 5-1 7 1 2-2 5-3 7-1 3 3 0 6-7 10z" fill="#fbeedd" />
      <path d="M200 80c-6-8 6-12 0-21M222 78c-5-7 5-11 0-19" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
