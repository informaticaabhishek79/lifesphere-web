'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Loader2, Plus, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useHouseholds } from '@/lib/data';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

/** "New shopping list" dialog: illustrated header, list name, optional household share, Cancel + Create List. */
export function ListDialog({ open, onClose, onCreated, defaultHousehold = '' }: { open: boolean; onClose: () => void; onCreated: () => void; defaultHousehold?: string }) {
  const { t } = useI18n();
  const ids = useId();
  const households = useHouseholds();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [household, setHousehold] = useState(defaultHousehold);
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
    setName('');
    setHousehold(defaultHousehold);
    setError(null);
  }, [open, defaultHousehold]);

  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      document.getElementById(`${ids}-name`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/lists', { name: name.trim(), householdId: household || undefined });
      onCreated();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const fieldBox = 'flex items-center gap-3 rounded-2xl border border-[#cdb6ef] bg-white px-3 py-2 shadow-[0_2px_10px_-4px_rgb(110_60_180/0.25)] focus-within:border-[#a77bea] focus-within:ring-3 focus-within:ring-[#a77bea]/20';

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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[48rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="relative flex max-h-[92vh] flex-col overflow-hidden rounded-[1.75rem] bg-[#fcfaff]">
          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-8 pb-11 sm:px-8">
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#f3ecfd] via-[#f8f1fd] to-[#fbeef6]" />
            <svg aria-hidden viewBox="0 0 760 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
              <path d="M0 22C140 4 260 40 400 34 540 28 640 0 760 10V60H0Z" fill="#f6d9ef" fillOpacity="0.55" />
              <path d="M0 40C160 20 300 56 460 48 600 40 690 26 760 34V60H0Z" fill="#fcfaff" />
            </svg>
            <BasketArt className="absolute top-3 right-[4.5rem] hidden h-[8.6rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-5 right-5 flex size-11 items-center justify-center rounded-full bg-[#efe3f8] text-[#241b33] hover:bg-[#e6d6f6]">
              <X className="size-5" strokeWidth={2.4} />
            </button>
            <div className="relative flex items-center gap-4 pe-12 sm:pe-[14rem]">
              <span className="flex size-[4.6rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-gradient-to-br from-[#ffeee0] to-[#f3e6fd] shadow-[0_10px_22px_-12px_rgb(110_60_180/0.55)]">
                <CartGradientIcon className="size-11" />
              </span>
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="text-[1.9rem] leading-tight font-extrabold tracking-tight text-[#3a0ca3]">
                  {t('lists.dialogTitle')}
                </h2>
                <p className="mt-1 text-[0.92rem] leading-snug text-[#4a3f66]">{t('lists.dialogSubtitle')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="relative ms-[5.6rem] mt-1.5 h-3 w-36 text-[#f4b02a]">
              <path d="M3 9C50 3 120 2 177 6" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </div>

          {/* Body */}
          <div className="relative min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pt-1 pb-9 sm:px-8">
            <div>
              <label htmlFor={`${ids}-name`} className="mb-2.5 block text-[1.05rem] font-extrabold text-[#2a1454]">
                {t('lists.nameLabel')} <span className="ms-1 text-[#e11d48]">*</span>
              </label>
              <div className={fieldBox}>
                <BasketLine className="size-7 shrink-0 text-[#7c3aed]" />
                <span aria-hidden className="h-7 w-px shrink-0 bg-[#e5dcef]" />
                <input
                  id={`${ids}-name`}
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                  placeholder={t('lists.nameExamples')}
                  maxLength={80}
                  autoFocus
                  required
                  className="h-11 min-w-0 flex-1 bg-transparent text-[1.02rem] text-ink !outline-none placeholder:text-[#8e83a8] focus:outline-none focus-visible:!outline-none"
                />
              </div>
            </div>
            {(households.data?.length ?? 0) > 0 && (
              <div>
                <label htmlFor={`${ids}-share`} className="mb-2.5 block text-[1.05rem] font-extrabold text-[#2a1454]">
                  {t('lists.sharedWith')}
                </label>
                <div className={cx(fieldBox, 'relative')}>
                  <select
                    id={`${ids}-share`}
                    value={household}
                    onChange={(ev) => setHousehold(ev.target.value)}
                    className="h-11 min-w-0 flex-1 appearance-none bg-transparent ps-1 pe-8 text-[1.02rem] text-ink !outline-none"
                  >
                    <option value="">{t('lists.justMe')}</option>
                    {(households.data ?? []).map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute end-4 size-5 text-[#7c3aed]" />
                </div>
              </div>
            )}
            {error != null && <ErrorNotice error={error} />}
          </div>

          {/* Footer */}
          <div className="relative flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#ebe2f5] px-6 py-5 sm:px-8">
            <button type="button" onClick={onClose} className="inline-flex h-[3.3rem] min-w-[9.5rem] flex-1 items-center justify-center rounded-full border-2 border-[#dcc8f5] bg-white px-7 text-[1.05rem] font-extrabold text-[#6d28d9] hover:bg-[#faf6ff] sm:flex-none">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={cx(
                'inline-flex h-[3.3rem] min-w-[11rem] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#e8189a] via-[#f0436a] to-[#fb9a24] px-8 text-[1.05rem] font-extrabold text-white shadow-[0_12px_24px_-12px_rgb(232_24_154/0.85)] transition hover:brightness-95 sm:flex-none',
                busy && 'cursor-wait opacity-80',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" strokeWidth={2.4} />}
              {t('lists.createList')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

export function CartGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="lc-cart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9a23c" />
          <stop offset="1" stopColor="#e8318f" />
        </linearGradient>
      </defs>
      <path d="M4 7h5l4.5 19h17L34 13H11" stroke="url(#lc-cart)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="15" cy="32" r="2.8" fill="url(#lc-cart)" />
      <circle cx="28" cy="32" r="2.8" fill="url(#lc-cart)" />
    </svg>
  );
}

function BasketLine({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden>
      <path d="M9 11l4-6M19 11l-4-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M4 11h20l-2 10.5a2 2 0 0 1-2 1.5H8a2 2 0 0 1-2-1.5z" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinejoin="round" />
      <path d="M5 15.5h18M11 16v6M17 16v6" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Header art: a purple basket with an apple, greens, milk, bread and bananas, with sun rays. */
function BasketArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={className} aria-hidden>
      <defs>
        <linearGradient id="ba-basket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a874f7" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <ellipse cx="135" cy="170" rx="80" ry="7" fill="#e7cdeb" />
      <path d="M24 34l14 16M12 62l20 4M44 14l6 20" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      {/* bread */}
      <path d="M160 84c8-34 26-60 44-58 12 2 12 20 2 44l-14 34z" fill="#e7a352" />
      <path d="M180 46l10 6M174 62l10 6M190 32l8 5" stroke="#c97f2d" strokeWidth="3" strokeLinecap="round" />
      {/* milk */}
      <rect x="128" y="22" width="32" height="74" rx="9" fill="#f8fbff" stroke="#d3e2f4" strokeWidth="2" />
      <rect x="133" y="10" width="22" height="15" rx="4" fill="#3b8be0" />
      <rect x="130" y="46" width="28" height="16" fill="#e3eefb" />
      {/* greens + apple */}
      <path d="M66 92c-12-24 4-44 22-40 2-18 26-22 34-6 14-6 28 8 20 24 10 8 6 22-6 22z" fill="#57b84a" />
      <path d="M78 86c0-14 8-24 18-26M112 52c0 12-4 24-12 32" stroke="#2e7d32" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="98" cy="96" r="20" fill="#e53935" />
      <circle cx="91" cy="88" r="5" fill="#ff8a80" opacity="0.7" />
      <path d="M98 76c0-5 3-9 7-10" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M150 98c14 8 30 6 40-6-12 4-26 4-40-2z" fill="#fdd835" stroke="#f9a825" strokeWidth="2" />
      {/* basket */}
      <path d="M58 98h158l-14 62a10 10 0 0 1-10 8H82a10 10 0 0 1-10-8z" fill="url(#ba-basket)" />
      <rect x="52" y="92" width="170" height="16" rx="6" fill="#9b5ff5" />
      <rect x="120" y="90" width="34" height="20" rx="5" fill="#4c3b8f" />
      {[90, 112, 134, 156, 178].map((x, i) => (
        <rect key={x} x={x} y="116" width="10" height="40" rx="5" fill={i % 2 ? '#fde047' : '#f5b82e'} opacity="0.95" />
      ))}
      <path d="M210 92c10-30 22-42 34-40" stroke="#f08a3c" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M222 70l18-22" stroke="#57b84a" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
