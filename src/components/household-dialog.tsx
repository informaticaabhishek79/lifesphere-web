'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Plus, UsersRound, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

/** "New household" dialog: illustrated header, one name field, Cancel + gradient Create. */
export function HouseholdDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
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
    setError(null);
  }, [open]);

  const disabled = !name.trim();
  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (busy) return;
    if (disabled) {
      document.getElementById(`${ids}-name`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('/v1/households', { name: name.trim() });
      onCreated();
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[48rem] rounded-[1.75rem] border border-white bg-transparent p-0 text-ink shadow-[0_30px_80px_-24px_rgb(70_35_110/0.45)] backdrop:bg-[#251a36]/40"
    >
      {open && (
        <form onSubmit={submit} className="relative flex max-h-[92vh] flex-col overflow-hidden rounded-[1.75rem] bg-[#fcfaff]">
          {/* Header */}
          <div className="relative shrink-0 overflow-hidden px-6 pt-7 pb-10 sm:px-8">
            <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#f3ecfd] via-[#f8f1fd] to-[#fbeef6]" />
            <svg aria-hidden viewBox="0 0 760 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
              <path d="M0 22C140 4 260 40 400 34 540 28 640 0 760 10V60H0Z" fill="#f6d9ef" fillOpacity="0.55" />
              <path d="M0 40C160 20 300 56 460 48 600 40 690 26 760 34V60H0Z" fill="#fcfaff" />
            </svg>
            <HeaderArt className="absolute top-5 right-11 hidden h-[6.7rem] w-auto sm:block" />
            <button type="button" onClick={onClose} aria-label={t('common.close')} className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-[#efe3f8] text-[#241b33] hover:bg-[#e6d6f6]">
              <X className="size-5" strokeWidth={2.4} />
            </button>
            <div className="relative flex items-center gap-4 pe-12 sm:pe-[15rem]">
              <span className="flex size-[4.2rem] shrink-0 items-center justify-center rounded-[1.2rem] bg-gradient-to-br from-[#f7f0fe] to-[#efe4fb] shadow-[0_10px_22px_-12px_rgb(110_60_180/0.55)]">
                <HomeGradientIcon className="size-10" />
              </span>
              <div className="min-w-0">
                <h2 id={`${ids}-title`} className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#3a0ca3]">
                  {t('households.dialogTitle')}
                </h2>
                <p className="mt-1 text-[0.84rem] leading-snug text-[#4a3f66]">{t('households.dialogSubtitle')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="relative ms-[5.2rem] mt-2 h-3 w-36 text-[#f4b02a]">
              <path d="M3 9C50 3 120 2 177 6" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </div>

          {/* Body */}
          <div className="relative min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-10 sm:px-8">
            <label htmlFor={`${ids}-name`} className="mb-2.5 block text-[1.02rem] font-bold text-[#2a1454]">
              {t('households.nameLabel')} <span className="text-[#e11d48]">*</span>
            </label>
            <div className="flex items-center gap-3 rounded-2xl border border-[#cdb6ef] bg-white px-2.5 py-2 shadow-[0_2px_10px_-4px_rgb(110_60_180/0.25)] focus-within:border-[#a77bea] focus-within:ring-3 focus-within:ring-[#a77bea]/20">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f1e7fc] text-[#7c3aed]">
                <UsersRound className="size-6" strokeWidth={1.9} />
              </span>
              <span aria-hidden className="h-7 w-px shrink-0 bg-[#e5dcef]" />
              <input
                id={`${ids}-name`}
                value={name}
                onChange={(ev) => setName(ev.target.value)}
                placeholder={t('households.nameExamples')}
                maxLength={80}
                autoFocus
                required
                className="h-11 min-w-0 flex-1 bg-transparent text-[1.02rem] text-ink placeholder:text-[#8e83a8] !outline-none focus:outline-none focus-visible:!outline-none"
              />
            </div>
            {error != null && (
              <div className="mt-4">
                <ErrorNotice error={error} />
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="relative flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#ebe2f5] px-6 py-5 sm:px-8">
            <button type="button" onClick={onClose} className="inline-flex h-[3.3rem] min-w-[9rem] flex-1 items-center sm:flex-none justify-center rounded-full border-2 border-[#dcc8f5] bg-white px-7 text-[1.05rem] font-extrabold text-[#5b21b6] hover:bg-[#faf6ff]">
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={cx(
                'inline-flex h-[3.3rem] flex-1 items-center justify-center gap-2 sm:flex-none rounded-full bg-gradient-to-r from-[#e8189a] via-[#f0436a] to-[#fb9a24] px-8 text-[1.05rem] font-extrabold text-white shadow-[0_12px_24px_-12px_rgb(232_24_154/0.85)] transition hover:brightness-95',
                busy && 'cursor-wait opacity-80',
              )}
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" strokeWidth={2.4} />}
              {t('households.createHousehold')}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

export function HomeGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="hh-home" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9a23c" />
          <stop offset="1" stopColor="#e8318f" />
        </linearGradient>
      </defs>
      <path d="M6 19 20 7l14 12" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 16.5V32a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V16.5" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 34v-8.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5V34" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinejoin="round" />
    </svg>
  );
}
/** Header art: a lilac cottage with a purple roof and glowing windows, a tree, bushes and sun rays. */
function HeaderArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 330 150" className={className} aria-hidden>
      <defs>
        <linearGradient id="hd-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="1" stopColor="#f8c55a" />
        </linearGradient>
      </defs>
      {/* sun rays */}
      <path d="M56 22l8 16M78 12l3 18M38 44l16 8" stroke="#f5b82e" strokeWidth="5" strokeLinecap="round" />
      {/* ground */}
      <ellipse cx="165" cy="140" rx="150" ry="8" fill="#a6d65a" />
      {/* tree (behind, right) */}
      <path d="M262 140V82M262 104l16-14M262 116l-12-10" stroke="#8a5a36" strokeWidth="5" strokeLinecap="round" />
      <circle cx="248" cy="62" r="22" fill="#8fc63f" />
      <circle cx="276" cy="50" r="24" fill="#a8d44a" />
      <circle cx="290" cy="80" r="20" fill="#86c03c" />
      <circle cx="262" cy="30" r="20" fill="#b9de5a" />
      <circle cx="240" cy="92" r="16" fill="#7cb83a" />
      {/* house */}
      <rect x="110" y="70" width="140" height="68" fill="#f3ecfb" />
      <rect x="110" y="70" width="140" height="8" fill="#e4d6f6" />
      <path d="M92 78 172 18l92 60z" fill="#7651c4" />
      <path d="M92 78 172 18l92 60" stroke="#5b37a6" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M126 78 172 42l52 36z" fill="#f6f0fd" />
      <circle cx="173" cy="58" r="7" fill="url(#hd-glow)" stroke="#7651c4" strokeWidth="2.5" />
      {/* door */}
      <rect x="128" y="92" width="24" height="46" rx="2" fill="#a9622f" />
      <rect x="125" y="89" width="30" height="5" fill="#ece2f8" />
      <circle cx="148" cy="116" r="1.8" fill="#ffd56b" />
      <rect x="158" y="96" width="7" height="10" rx="2" fill="#ffd66b" />
      {/* window with awning */}
      <rect x="176" y="92" width="50" height="32" fill="url(#hd-glow)" stroke="#6a45b8" strokeWidth="3" />
      <path d="M193 92v32M209 92v32" stroke="#6a45b8" strokeWidth="2" />
      <path d="M172 92l4-8h50l4 8z" fill="#7651c4" />
      <rect x="234" y="92" width="10" height="18" fill="url(#hd-glow)" stroke="#6a45b8" strokeWidth="2" />
      {/* bushes */}
      <path d="M60 140c-4-22 10-34 22-26 4-14 22-14 26 0 10-2 16 10 12 26z" fill="#79bd41" />
      <path d="M44 140c0-16 10-22 18-18 2-8 12-8 14 0" fill="#9ccf4e" />
      <path d="M158 140c-2-12 6-18 12-14 4-6 12-4 12 4 6 0 8 6 6 10z" fill="#8cc63f" />
      <path d="M232 140c-4-18 8-28 20-22 4-12 20-12 22 0 10-2 16 8 12 22z" fill="#79bd41" />
      <path d="M292 140c-2-14 8-20 16-16 4-8 14-6 14 4 4 2 4 8 2 12z" fill="#9ccf4e" />
    </svg>
  );
}
