'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Box, CalendarDays, ChevronDown, Layers, List, Loader2, MapPin, Plus, ShieldCheck, Tag, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useHouseholds } from '@/lib/data';
import { useSession } from '@/lib/session';
import { formatTag, useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';
import { emptyInventory, INVENTORY_CATEGORIES, inventoryBody, type InventoryFormValue } from './inventory-form';

const box = 'flex h-10 items-stretch overflow-hidden rounded-xl border border-[#d6c4f1] bg-[#fbf8ff] shadow-[0_2px_8px_-4px_rgb(110_60_180/0.22)] focus-within:border-[#a77bea] focus-within:ring-3 focus-within:ring-[#a77bea]/20';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3.5 text-[0.95rem] text-ink !outline-none placeholder:text-[#8e83a8] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1 block text-[0.9rem] font-extrabold text-[#2a1454]';

function IconSeg({ Icon }: { Icon: LucideIcon }) {
  return (
    <span aria-hidden className="flex w-12 shrink-0 items-center justify-center border-e border-[#e6dbf5] bg-[#f4eefc] text-[#7c3aed]">
      <Icon className="size-5" strokeWidth={1.9} />
    </span>
  );
}

/** "Add item" dialog for Home inventory, styled to the mockup. Notes and household sit behind "More options". */
export function InventoryDialog({ open, onClose, onCreated, defaultHousehold = '' }: { open: boolean; onClose: () => void; onCreated: () => void; defaultHousehold?: string }) {
  const { t, locale } = useI18n();
  const { me } = useSession();
  const ids = useId();
  const households = useHouseholds();
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<InventoryFormValue>(emptyInventory(defaultHousehold));
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const set = <K extends keyof InventoryFormValue>(k: K, v: InventoryFormValue[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    setForm(emptyInventory(defaultHousehold));
    setMore(false);
    setError(null);
  }, [open, defaultHousehold]);

  const tag = formatTag(locale, me.profile.country);
  const dayText = (d: string) => (d ? new Intl.DateTimeFormat(tag, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${d}T00:00`)) : '');

  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (busy) return;
    if (!form.name.trim()) {
      document.getElementById(`${ids}-name`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/inventory', { ...inventoryBody(form), householdId: form.householdId || undefined });
      onCreated();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const dateField = (k: 'purchaseDate' | 'installedOn' | 'warrantyExpiresOn', text: string, Icon: LucideIcon, wide?: boolean) => (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <label htmlFor={`${ids}-${k}`} className={label}>
        {text} <span className="ms-0.5 text-[0.82rem] font-normal text-[#6b6185]">({t('common.optional')})</span>
      </label>
      <div className={box}>
        <IconSeg Icon={Icon} />
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            id={`${ids}-${k}`}
            type="date"
            value={form[k]}
            onChange={(ev) => set(k, ev.target.value)}
            className="peer absolute inset-0 h-full w-full cursor-pointer bg-transparent px-3.5 text-[0.95rem] text-transparent !outline-none focus:text-ink [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
          />
          <span aria-hidden className={cx('pointer-events-none flex-1 px-3.5 text-[0.95rem] peer-focus:opacity-0', form[k] ? 'text-ink' : 'text-[#8e83a8]')}>
            {form[k] ? dayText(form[k]) : t('inventory.datePlaceholder')}
          </span>
          <CalendarDays aria-hidden className="pointer-events-none me-3.5 size-5 shrink-0 text-[#2a1454]" strokeWidth={1.8} />
        </div>
      </div>
    </div>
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[58rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="relative flex max-h-[94vh] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#f4ecfd] to-[#f1e8fb]">
          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-5 pb-4 sm:px-7">
            <svg aria-hidden viewBox="0 0 760 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
              <path d="M0 70C140 40 260 96 420 74 560 56 650 20 760 34V120H0Z" fill="#ead9f7" fillOpacity="0.7" />
              <path d="M300 120C420 90 560 70 760 80V120Z" fill="#f2d6ef" fillOpacity="0.6" />
            </svg>
            <AppliancesArt className="absolute top-2 right-[4.6rem] hidden h-[7.6rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-[#efe3f8] text-[#241b33] hover:bg-[#e6d6f6]">
              <X className="size-5" strokeWidth={2.4} />
            </button>
            <div className="relative flex items-center gap-4 pe-12 sm:pe-[14rem]">
              <span className="flex size-[4.4rem] shrink-0 items-center justify-center rounded-[1.2rem] bg-gradient-to-br from-[#f7f0fe] to-[#ecdffb] shadow-[0_10px_22px_-12px_rgb(110_60_180/0.55)]">
                <CubeGradientIcon className="size-10" />
              </span>
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#2a0c7a]">
                  {t('inventory.dialogTitle')}
                </h2>
                <p className="mt-0.5 text-[0.9rem] leading-snug text-[#3e3556]">{t('inventory.dialogSubtitle')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="relative ms-[5.4rem] mt-1 h-3 w-36 text-[#f4d22a]">
              <path d="M3 9C50 3 120 2 177 6" stroke="currentColor" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            </svg>
          </div>

          {/* Body: a white card holding the fields */}
          <div className="relative min-h-0 flex-1 overflow-y-auto px-4 sm:px-5">
            <div className="rounded-[1.4rem] bg-white/90 px-5 pt-4 pb-4 shadow-[0_10px_30px_-20px_rgb(70_35_120/0.4)] sm:px-6">
              <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor={`${ids}-name`} className={label}>
                    {t('inventory.itemName')} <span className="text-[#e11d48]">*</span>
                  </label>
                  <div className={box}>
                    <IconSeg Icon={Box} />
                    <input id={`${ids}-name`} value={form.name} onChange={(ev) => set('name', ev.target.value)} placeholder={t('inventory.namePlaceholder')} maxLength={120} autoFocus required className={control} />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${ids}-cat`} className={label}>
                    {t('common.category')} <span className="text-[#e11d48]">*</span>
                  </label>
                  <div className={cx(box, 'relative')}>
                    <IconSeg Icon={List} />
                    <select id={`${ids}-cat`} value={form.category} onChange={(ev) => set('category', ev.target.value)} className={cx(control, 'appearance-none pe-10')}>
                      {INVENTORY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {t(`inventory.cat.${c}`)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="pointer-events-none absolute end-3.5 top-1/2 size-5 -translate-y-1/2 text-[#7c3aed]" />
                  </div>
                </div>
                {(
                  [
                    ['roomOrLocation', 'inventory.room', MapPin, 'inventory.roomPlaceholder', 60],
                    ['brand', 'inventory.brand', Tag, 'inventory.brandPlaceholder', 60],
                    ['model', 'inventory.model', Layers, 'inventory.modelPlaceholder', 80],
                  ] as const
                ).map(([k, lbl, Icon, ph, max]) => (
                  <div key={k}>
                    <label htmlFor={`${ids}-${k}`} className={label}>
                      {t(lbl)} <span className="ms-0.5 text-[0.82rem] font-normal text-[#6b6185]">({t('common.optional')})</span>
                    </label>
                    <div className={box}>
                      <IconSeg Icon={Icon} />
                      <input id={`${ids}-${k}`} value={form[k]} onChange={(ev) => set(k, ev.target.value)} placeholder={t(ph)} maxLength={max} className={control} />
                    </div>
                  </div>
                ))}
                {dateField('purchaseDate', t('inventory.purchaseDate'), CalendarDays)}
                {dateField('installedOn', t('inventory.installedOn'), CalendarDays)}
                {dateField('warrantyExpiresOn', t('inventory.warrantyUntil'), ShieldCheck, true)}
              </div>

              <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#7c3aed] hover:underline">
                {t('tasks.moreOptions')}
                <ChevronDown className={cx('size-4 transition', more && 'rotate-180')} />
              </button>
              {more && (
                <div className="mt-3 space-y-3.5">
                  {(households.data?.length ?? 0) > 0 && (
                    <div>
                      <label htmlFor={`${ids}-hh`} className={label}>
                        {t('tasks.belongsTo')}
                      </label>
                      <div className={cx(box, 'relative')}>
                        <select id={`${ids}-hh`} value={form.householdId} onChange={(ev) => set('householdId', ev.target.value)} className={cx(control, 'appearance-none pe-10')}>
                          <option value="">{t('common.personal')}</option>
                          {(households.data ?? []).map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown aria-hidden className="pointer-events-none absolute end-3.5 top-1/2 size-5 -translate-y-1/2 text-[#7c3aed]" />
                      </div>
                    </div>
                  )}
                  <div>
                    <label htmlFor={`${ids}-notes`} className={label}>
                      {t('common.notes')} <span className="ms-0.5 text-[0.82rem] font-normal text-[#6b6185]">({t('common.optional')})</span>
                    </label>
                    <textarea id={`${ids}-notes`} value={form.notes} onChange={(ev) => set('notes', ev.target.value)} rows={3} maxLength={2000} className="w-full rounded-xl border border-[#d6c4f1] bg-white px-3.5 py-2.5 text-[0.95rem] text-ink shadow-[0_2px_8px_-4px_rgb(110_60_180/0.22)] focus:border-[#a77bea] focus:ring-3 focus:ring-[#a77bea]/20 focus:outline-none" />
                  </div>
                  <p className="text-[0.82rem] text-[#6b6185]">{t('inventory.noSerials')}</p>
                </div>
              )}
              {error != null && (
                <div className="mt-4">
                  <ErrorNotice error={error} />
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="relative flex shrink-0 flex-wrap justify-end gap-3 px-6 py-4 sm:px-7">
            <button type="button" onClick={onClose} className="inline-flex h-[3.1rem] min-w-[9rem] flex-1 items-center justify-center rounded-full border-2 border-[#dcc8f5] bg-white/80 px-7 text-[1.02rem] font-extrabold text-[#5b21b6] hover:bg-white sm:flex-none">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={cx(
                'inline-flex h-[3.1rem] min-w-[12rem] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e81ca8] via-[#f2456a] to-[#fb8a24] px-8 text-[1.05rem] font-bold text-white shadow-[0_12px_24px_-12px_rgb(232_28_168/0.85)] transition hover:brightness-95 sm:flex-none',
                busy && 'cursor-wait opacity-80',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" strokeWidth={2.4} />}
              {t('common.create')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

export function CubeGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="inv-cube" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b3df5" />
          <stop offset="1" stopColor="#f0378a" />
        </linearGradient>
      </defs>
      <path d="M20 4 34 12v16l-14 8-14-8V12z" stroke="url(#inv-cube)" strokeWidth="3.2" fill="none" strokeLinejoin="round" />
      <path d="M6 12l14 8 14-8M20 20v16" stroke="url(#inv-cube)" strokeWidth="3.2" fill="none" strokeLinejoin="round" />
    </svg>
  );
}

/** Appliances art: potted plant, two-door fridge, microwave on a washing machine, floor lamp. */
export function AppliancesArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 330 170" className={className} aria-hidden>
      <defs>
        <linearGradient id="aa-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c9cde0" />
          <stop offset="0.5" stopColor="#eef0f8" />
          <stop offset="1" stopColor="#b8bcd3" />
        </linearGradient>
        <linearGradient id="aa-white" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe0ee" />
        </linearGradient>
        <radialGradient id="aa-drum" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#9fd0ff" />
          <stop offset="1" stopColor="#2563eb" />
        </radialGradient>
        <radialGradient id="aa-lamp" cx="0.5" cy="0.7" r="0.6">
          <stop offset="0" stopColor="#fff6c8" />
          <stop offset="1" stopColor="#f6c453" />
        </radialGradient>
      </defs>
      <ellipse cx="165" cy="163" rx="160" ry="6" fill="#dcc8ef" />
      {/* plant */}
      <path d="M38 132c-10-20-18-46-6-60 8 18 10 38 6 60zM40 130c4-26 16-48 34-50-4 22-16 40-34 50zM36 132c-14-14-30-22-36-14 8 10 20 14 36 14zM40 120c-2-30 2-58 16-70 4 26-2 50-16 70z" fill="#4caf50" />
      <path d="M40 126c6-18 18-30 28-30" stroke="#2e7d32" strokeWidth="2" fill="none" />
      <path d="M24 130h32l-5 32H29z" fill="#f08a3c" />
      <rect x="22" y="128" width="36" height="7" rx="3" fill="#f6a35c" />
      {/* fridge */}
      <rect x="76" y="14" width="70" height="148" rx="7" fill="url(#aa-steel)" stroke="#a3a8c4" strokeWidth="1.5" />
      <path d="M111 14v148M76 62h70" stroke="#a3a8c4" strokeWidth="1.5" />
      <rect x="104" y="30" width="3" height="22" rx="1.5" fill="#8e94b5" />
      <rect x="115" y="30" width="3" height="22" rx="1.5" fill="#8e94b5" />
      <rect x="104" y="72" width="3" height="40" rx="1.5" fill="#8e94b5" />
      <rect x="115" y="72" width="3" height="40" rx="1.5" fill="#8e94b5" />
      {/* washing machine */}
      <rect x="156" y="76" width="78" height="86" rx="7" fill="url(#aa-white)" stroke="#c7c9dd" strokeWidth="1.5" />
      <rect x="156" y="76" width="78" height="16" rx="6" fill="#eceef8" />
      <rect x="162" y="81" width="20" height="6" rx="2" fill="#93c5fd" />
      <circle cx="222" cy="84" r="4" fill="#cbd5e1" />
      <circle cx="195" cy="126" r="27" fill="#d7dbea" />
      <circle cx="195" cy="126" r="21" fill="url(#aa-drum)" />
      <path d="M182 118a16 16 0 0 1 14-10" stroke="#e0f2ff" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* microwave */}
      <rect x="160" y="40" width="70" height="36" rx="5" fill="#3b3f52" />
      <rect x="165" y="45" width="44" height="26" rx="3" fill="#1c1f2b" />
      <rect x="168" y="48" width="38" height="20" rx="2" fill="#2b3145" />
      <rect x="213" y="46" width="12" height="24" rx="2" fill="#565b72" />
      <circle cx="219" cy="52" r="2.2" fill="#c7cbe0" />
      <circle cx="219" cy="60" r="2.2" fill="#c7cbe0" />
      {/* lamp */}
      <path d="M282 72l-14 90M282 72l14 90M282 72v90" stroke="#c9782f" strokeWidth="4" strokeLinecap="round" />
      <path d="M262 30h40l8 42h-56z" fill="url(#aa-lamp)" />
      <ellipse cx="282" cy="76" rx="40" ry="10" fill="#fde68a" opacity="0.35" />
    </svg>
  );
}
