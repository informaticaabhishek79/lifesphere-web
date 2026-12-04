'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Loader2, MessageSquareText, Tag, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

export type BudgetForm = { id?: string; category: string; plannedAmount: string; spentAmount: string; note: string; currency: string };

const box = 'flex items-stretch overflow-hidden rounded-xl border border-[#d6c4f1] bg-[#fbf8ff] shadow-[0_2px_8px_-4px_rgb(110_60_180/0.22)] focus-within:border-[#a77bea] focus-within:ring-3 focus-within:ring-[#a77bea]/20';
const control = 'min-w-0 flex-1 bg-transparent px-3.5 text-[0.98rem] text-ink !outline-none placeholder:text-[#8e83a8] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.98rem] font-extrabold text-[#2a1454]';

function Seg({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden className="flex w-14 shrink-0 items-center justify-center border-e border-[#e6dbf5] bg-[#f4eefc] text-[1.15rem] font-bold text-[#7c3aed]">
      {children}
    </span>
  );
}
const Ico = ({ I }: { I: LucideIcon }) => <I className="size-5" strokeWidth={1.9} />;

/** ISO currencies with local names; the current currency first. */
export function currencyOptions(tag: string, current: string) {
  let codes: string[] = [];
  try {
    codes = (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf('currency');
  } catch {
    codes = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD', 'SAR', 'BDT'];
  }
  const names = (() => {
    try {
      return new Intl.DisplayNames([tag, 'en'], { type: 'currency' });
    } catch {
      return null;
    }
  })();
  return [current, ...codes.filter((c) => c !== current)].map((c) => ({ value: c, label: `${c} · ${names?.of(c) ?? c}` }));
}

function symbolOf(tag: string, currency: string) {
  try {
    return new Intl.NumberFormat(tag, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

/** Add / edit a budget category, styled to the mockup. */
export function BudgetDialog({ value, onClose, onSave }: { value: BudgetForm | null; onClose: () => void; onSave: (f: BudgetForm) => Promise<void> }) {
  const { t, tag } = useI18n();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const open = value != null;
  const [form, setForm] = useState<BudgetForm>(value ?? { category: '', plannedAmount: '', spentAmount: '', note: '', currency: 'INR' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    if (value) {
      setForm(value);
      setError(null);
    }
  }, [value]);

  const sym = symbolOf(tag, form.currency);
  const num = (s: string) => s.replace(/[^\d.]/g, '');
  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (busy) return;
    if (!form.category.trim()) return document.getElementById(`${ids}-cat`)?.focus();
    if (form.plannedAmount === '') return document.getElementById(`${ids}-planned`)?.focus();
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[52rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="relative flex max-h-[94vh] flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#f4ecfd] to-[#f1e8fb]">
          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-6 pb-5 sm:px-7">
            <svg aria-hidden viewBox="0 0 760 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
              <path d="M0 70C140 40 260 96 420 74 560 56 650 20 760 34V120H0Z" fill="#ead9f7" fillOpacity="0.7" />
              <path d="M380 120C480 90 600 66 760 72V120Z" fill="#f4d2ea" fillOpacity="0.6" />
            </svg>
            <WalletArt className="absolute top-3 right-[5.5rem] hidden h-[8.4rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-5 right-5 flex size-11 items-center justify-center rounded-full bg-[#efe3f8] text-[#241b33] hover:bg-[#e6d6f6]">
              <X className="size-5" strokeWidth={2.4} />
            </button>
            <div className="relative flex items-center gap-4 pe-12 sm:pe-[13rem]">
              <span className="flex size-[4.6rem] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fde3ee] to-[#f6def7] shadow-[0_10px_22px_-12px_rgb(220_50_120/0.45)]">
                <Tag className="size-9 text-[#ec2f6b]" strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="text-[2.05rem] leading-tight font-extrabold tracking-tight text-[#2a0c7a]">
                  {form.id ? t('budgets.dialogEdit') : t('budgets.dialogTitle')}
                </h2>
                <p className="mt-0.5 text-[0.98rem] leading-snug text-[#2f2547]">{t('budgets.dialogSubtitle')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="relative ms-[5.6rem] mt-3 h-3 w-44 text-[#f4c21a]">
              <path d="M3 9C50 3 120 2 177 6" stroke="currentColor" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            </svg>
          </div>

          {/* Body */}
          <div className="relative min-h-0 flex-1 overflow-y-auto px-4 sm:px-6">
            <div className="space-y-4 rounded-[1.4rem] bg-white/90 px-5 py-5 shadow-[0_10px_30px_-20px_rgb(70_35_120/0.4)] sm:px-6">
              <div>
                <label htmlFor={`${ids}-cat`} className={label}>
                  {t('common.category')} <span className="ms-0.5 text-[#e11d48]">*</span>
                </label>
                <div className={cx(box, 'h-12')}>
                  <Seg>
                    <Ico I={Tag} />
                  </Seg>
                  <input id={`${ids}-cat`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={t('budgets.categoryPlaceholder')} maxLength={40} autoFocus required className={control} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor={`${ids}-planned`} className={label}>
                    {t('budgets.planned')} <span className="ms-0.5 text-[#e11d48]">*</span>
                  </label>
                  <div className={cx(box, 'h-12')}>
                    <Seg>{sym}</Seg>
                    <input id={`${ids}-planned`} inputMode="decimal" value={form.plannedAmount} onChange={(e) => setForm({ ...form, plannedAmount: num(e.target.value) })} placeholder={t('budgets.plannedPlaceholder')} required className={control} />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${ids}-spent`} className={label}>
                    {t('budgets.spent')} <span className="ms-0.5 text-[0.85rem] font-normal text-[#6b6185]">({t('common.optional')})</span>
                  </label>
                  <div className={cx(box, 'h-12')}>
                    <Seg>{sym}</Seg>
                    <input id={`${ids}-spent`} inputMode="decimal" value={form.spentAmount} onChange={(e) => setForm({ ...form, spentAmount: num(e.target.value) })} placeholder={t('budgets.spentPlaceholder')} className={control} />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${ids}-cur`} className={label}>
                    {t('budgets.currency')}
                  </label>
                  <div className={cx(box, 'relative h-12 bg-white')}>
                    <span aria-hidden className="flex w-11 shrink-0 items-center justify-center text-[#7c3aed]">
                      <Globe className="size-5" strokeWidth={1.9} />
                    </span>
                    <select id={`${ids}-cur`} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={cx(control, 'appearance-none ps-0 pe-9')}>
                      {currencyOptions(tag, form.currency).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor={`${ids}-note`} className={label}>
                  {t('common.notes')} <span className="ms-0.5 text-[0.85rem] font-normal text-[#6b6185]">({t('common.optional')})</span>
                </label>
                <div className={box}>
                  <Seg>
                    <Ico I={MessageSquareText} />
                  </Seg>
                  <textarea id={`${ids}-note`} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t('budgets.notePlaceholder')} rows={2} maxLength={200} className={cx(control, 'resize-none py-2.5')} />
                </div>
              </div>
              {error != null && <ErrorNotice error={error} />}
            </div>
          </div>

          {/* Footer */}
          <div className="relative flex shrink-0 flex-wrap justify-end gap-3 px-6 py-5 sm:px-7">
            <button type="button" onClick={onClose} className="inline-flex h-[3.3rem] min-w-[10rem] flex-1 items-center justify-center rounded-full border-2 border-[#dcc8f5] bg-white/80 px-7 text-[1.05rem] font-extrabold text-[#5b21b6] hover:bg-white sm:flex-none">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={cx(
                'inline-flex h-[3.3rem] min-w-[12rem] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e81ca8] via-[#f2456a] to-[#fb8a24] px-8 text-[1.1rem] font-bold text-white shadow-[0_12px_24px_-12px_rgb(232_28_168/0.85)] transition hover:brightness-95 sm:flex-none',
                busy && 'cursor-wait opacity-80',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
              {t('common.save')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** Header art: a purple wallet with banknotes, gold coin stacks and sun rays. */
function WalletArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 170" className={className} aria-hidden>
      <defs>
        <linearGradient id="wa-wallet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a46cf5" />
          <stop offset="1" stopColor="#6d3fd6" />
        </linearGradient>
        <linearGradient id="wa-coin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd75a" />
          <stop offset="1" stopColor="#f2a516" />
        </linearGradient>
      </defs>
      <ellipse cx="130" cy="162" rx="92" ry="7" fill="#e6c9ec" />
      <path d="M40 34l14 14M28 64l20 2M62 14l4 20" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      {/* notes */}
      <g transform="rotate(-10 140 50)">
        <rect x="88" y="26" width="110" height="52" rx="5" fill="#52b85a" />
        <rect x="96" y="33" width="94" height="38" rx="3" fill="none" stroke="#a5e3a0" strokeWidth="2.5" />
        <circle cx="143" cy="52" r="11" fill="#83d27f" />
      </g>
      <rect x="92" y="40" width="108" height="46" rx="5" fill="#6cca6c" />
      {/* wallet */}
      <rect x="78" y="58" width="140" height="98" rx="16" fill="url(#wa-wallet)" />
      <path d="M78 74c0-9 7-16 16-16h108c9 0 16 7 16 16" fill="#b688f7" />
      <rect x="168" y="94" width="58" height="34" rx="12" fill="#8b55e8" />
      <circle cx="190" cy="111" r="8" fill="url(#wa-coin)" />
      {/* coins */}
      {[0, 1, 2].map((i) => (
        <g key={`a${i}`}>
          <ellipse cx="74" cy={144 - i * 11} rx="27" ry="9" fill="#e19a12" />
          <ellipse cx="74" cy={140 - i * 11} rx="27" ry="9" fill="url(#wa-coin)" />
        </g>
      ))}
      {[0, 1].map((i) => (
        <g key={`b${i}`}>
          <ellipse cx="118" cy={152 - i * 11} rx="25" ry="8.5" fill="#e19a12" />
          <ellipse cx="118" cy={148 - i * 11} rx="25" ry="8.5" fill="url(#wa-coin)" />
        </g>
      ))}
    </svg>
  );
}
