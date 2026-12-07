'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Globe, LayoutGrid, Loader2, Lock, Mail, MapPin, Megaphone, MessageSquareText, ScrollText, Tag, UsersRound, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { GroupDetail } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';

const field = 'flex items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const opt = 'ms-1 text-[0.82rem] font-normal text-[#9aa3b8]';

function Ico({ I, top }: { I: LucideIcon; top?: boolean }) {
  return (
    <span aria-hidden className={cx('flex w-11 shrink-0 justify-center text-[#c9d6f2]', top ? 'items-start pt-3' : 'items-center')}>
      <I className="size-5" strokeWidth={1.8} />
    </span>
  );
}

function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}</>;
}

/** "Create group" as a dark dialog with a photo panel, in the style of the New check-in design. */
export function GroupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, e } = useI18n();
  const { me } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const localities = useLocalities();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const blank = () => ({ name: '', description: '', visibility: 'public', category: '', localityId: me.profile.locality?.id ?? '', postingPolicy: 'all_members', rules: '' });
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setF(blank());
      setError(null);
      d.showModal();
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (!f.name.trim()) return document.getElementById(`${ids}-name`)?.focus();
    setBusy(true);
    setError(null);
    try {
      const g = await api.post<GroupDetail>('/v1/community/groups', {
        name: f.name.trim(),
        description: f.description.trim() || undefined,
        visibility: f.visibility,
        category: f.category.trim() || undefined,
        localityId: f.localityId || undefined,
        postingPolicy: f.postingPolicy,
        rules: f.rules.trim() || undefined,
      });
      qc.invalidateQueries({ queryKey: ['community'] });
      onClose();
      router.push(`/community/groups/${g.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const chip = (on: boolean, onClick: () => void, I: LucideIcon, text: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-[0.88rem] font-semibold transition',
        on ? 'border-[#4aa0ff] bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.8)]' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]',
      )}
    >
      <I className="size-4 shrink-0" strokeWidth={1.9} />
      <span className="truncate">{text}</span>
      {on && (
        <span className="ms-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[#1668e3]">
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-[66rem] rounded-[1.6rem] border border-[#2a4470] bg-transparent p-0 text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8),0_0_40px_-18px_rgb(246_166_35/0.5)] backdrop:bg-[#020814]/70"
    >
      {open && (
        <div className="flex max-h-[94vh] overflow-hidden rounded-[1.6rem] bg-gradient-to-br from-[#0b1832] via-[#08142a] to-[#071226]">
          <aside className="relative m-3 hidden w-[17rem] shrink-0 overflow-hidden rounded-[1.2rem] border border-[#f6a623]/30 md:block">
            <img src="/images/community-dialog.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_20%]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0a1226] from-[34%] via-[#0a1226]/70 via-[52%] to-transparent to-[72%]" />
            <svg aria-hidden viewBox="0 0 280 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
              <path d="M0 110C90 100 190 70 280 10" stroke="#f6a623" strokeWidth="3" fill="none" />
              <path d="M0 118C100 110 200 84 280 30" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
            </svg>
            <div className="absolute inset-x-0 bottom-0 p-5 pb-12">
              <h3 className="text-[1.6rem] leading-tight font-bold">
                <Accent text={t('community.dlg.panelTitle')} />
              </h3>
              <p className="mt-2 text-[0.88rem] leading-relaxed text-[#dbe2f0]">{t('community.dlg.panelBody')}</p>
              <ul className="mt-4 space-y-2.5">
                {(
                  [
                    [Megaphone, 'perk1'],
                    [UsersRound, 'perk2'],
                    [Lock, 'perk3'],
                  ] as const
                ).map(([I, k]) => (
                  <li key={k} className="flex items-center gap-3 text-[0.88rem] text-[#eef1f8]">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3a2a10]/90 text-[#ffb53c]">
                      <I className="size-[1.05rem]" strokeWidth={1.9} />
                    </span>
                    {t(`community.dlg.${k}`)}
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-start gap-4 border-b border-[#1d3152] px-6 pt-6 pb-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-[#3a5a9a] bg-gradient-to-br from-[#1e3a78] to-[#2a1f6a] text-[#c9d6ff]">
                <UsersRound className="size-7" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={`${ids}-title`} className="text-[1.75rem] leading-tight font-bold">
                  <Accent text={t('community.dlg.title')} />
                </h2>
                <p className="mt-0.5 text-[0.92rem] text-[#c9cfdd]">{t('community.dlg.subtitle')}</p>
              </div>
              <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#dfe4ef] hover:bg-white/10">
                <X className="size-6" strokeWidth={2} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div>
                <label htmlFor={`${ids}-name`} className={label}>
                  {t('common.name')} <span className="text-[#ff6b6b]">*</span>
                </label>
                <div className={cx(field, 'h-12')}>
                  <Ico I={Tag} />
                  <input id={`${ids}-name`} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} placeholder={t('community.groupNamePlaceholder')} maxLength={80} autoFocus required className={cx(control, 'ps-0')} />
                </div>
              </div>
              <div>
                <label htmlFor={`${ids}-desc`} className={label}>
                  {t('common.description')}
                  <span className={opt}>({t('common.optional')})</span>
                </label>
                <div className={field}>
                  <Ico I={MessageSquareText} top />
                  <textarea id={`${ids}-desc`} value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} rows={2} maxLength={500} placeholder={t('community.dlg.descPlaceholder')} className={cx(control, 'resize-y py-2.5 ps-0')} />
                </div>
              </div>
              <div>
                <div className={label}>{t('community.visibility')}</div>
                <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-3">
                  {chip(f.visibility === 'public', () => setF({ ...f, visibility: 'public' }), Globe, e('groupVisibility', 'public'))}
                  {chip(f.visibility === 'private', () => setF({ ...f, visibility: 'private' }), Lock, e('groupVisibility', 'private'))}
                  {chip(f.visibility === 'invite_only', () => setF({ ...f, visibility: 'invite_only' }), Mail, e('groupVisibility', 'invite_only'))}
                </div>
              </div>
              <div>
                <div className={label}>{t('community.whoCanPost')}</div>
                <div role="radiogroup" className="grid gap-2.5 sm:grid-cols-2">
                  {chip(f.postingPolicy === 'all_members', () => setF({ ...f, postingPolicy: 'all_members' }), UsersRound, e('postingPolicy', 'all_members'))}
                  {chip(f.postingPolicy === 'admins_only', () => setF({ ...f, postingPolicy: 'admins_only' }), Megaphone, e('postingPolicy', 'admins_only'))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor={`${ids}-cat`} className={label}>
                    {t('common.category')}
                    <span className={opt}>({t('common.optional')})</span>
                  </label>
                  <div className={cx(field, 'h-12')}>
                    <Ico I={LayoutGrid} />
                    <input id={`${ids}-cat`} value={f.category} onChange={(ev) => setF({ ...f, category: ev.target.value })} placeholder={t('community.categoryPlaceholder')} maxLength={40} className={cx(control, 'ps-0')} />
                  </div>
                </div>
                <div>
                  <label htmlFor={`${ids}-loc`} className={label}>
                    {t('settings.locality')}
                  </label>
                  <div className={cx(field, 'relative h-12')}>
                    <Ico I={MapPin} />
                    <select id={`${ids}-loc`} value={f.localityId} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} className={cx(control, 'appearance-none ps-0 pe-9')}>
                      <option value="">{t('common.none')}</option>
                      {(localities.data ?? []).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}, {l.city}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor={`${ids}-rules`} className={label}>
                  {t('community.rules')}
                  <span className={opt}>({t('common.optional')})</span>
                </label>
                <div className={field}>
                  <Ico I={ScrollText} top />
                  <textarea id={`${ids}-rules`} value={f.rules} onChange={(ev) => setF({ ...f, rules: ev.target.value })} rows={3} maxLength={2000} placeholder={t('community.dlg.rulesPlaceholder')} className={cx(control, 'resize-y py-2.5 ps-0')} />
                </div>
              </div>
              {error != null && <ErrorNotice error={error} />}
            </div>

            <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#1d3152] px-6 py-4">
              <button type="button" onClick={onClose} className="inline-flex h-12 min-w-[7.5rem] flex-1 items-center justify-center rounded-xl border border-[#3a5480] px-6 font-semibold text-white hover:bg-white/5 sm:flex-none">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={busy} className={cx('inline-flex h-12 min-w-[9rem] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-7 text-[1.02rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105 sm:flex-none', busy && 'cursor-wait opacity-80')}>
                {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
                {t('community.dlg.create')}
              </button>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}
