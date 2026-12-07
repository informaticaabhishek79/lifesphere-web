'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, CalendarDays, Camera, Check, ChefHat, Clapperboard, Dumbbell, Footprints, Globe, Languages, Loader2, Lock, MessageCircleMore, MessageSquareText, MoreHorizontal, Music, Plane, Sparkles, Sprout, Star, Tag, UserPlus, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import type { GroupDetail } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';
import { Accent, amberBtn, CivicFrame, ghostBtn } from './civic-dialog';

export const CLUB_CATEGORIES = ['music', 'dance', 'photography', 'gardening', 'cooking', 'books', 'yoga', 'walking', 'travel', 'theatreCinema', 'languageLearning', 'general'] as const;
const MAIN = ['music', 'photography', 'books', 'travel', 'yoga'] as const;
const MORE = ['dance', 'gardening', 'cooking', 'walking', 'theatreCinema', 'languageLearning', 'general'] as const;
const MAX_DESC = 500;

export const CLUB_ICON: Record<string, LucideIcon> = {
  music: Music,
  dance: Sparkles,
  photography: Camera,
  gardening: Sprout,
  cooking: ChefHat,
  books: BookOpen,
  yoga: Dumbbell,
  walking: Footprints,
  travel: Plane,
  theatreCinema: Clapperboard,
  languageLearning: Languages,
  general: MessageCircleMore,
};
/** Real photo for a club card, by category (clubs have no cover photo of their own). */
export const clubPhoto = (category?: string | null) => `/images/club-${category && category in CLUB_ICON ? category : 'general'}.jpg`;

const field = 'flex items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const Star_ = () => <span className="ms-0.5 text-[#ff6b6b]">*</span>;

function Ico({ I, top }: { I: LucideIcon; top?: boolean }) {
  return (
    <span aria-hidden className={cx('flex w-11 shrink-0 justify-center text-[#c9d6f2]', top ? 'items-start pt-3' : 'items-center')}>
      <I className="size-5" strokeWidth={1.8} />
    </span>
  );
}

function Panel() {
  const { t } = useI18n();
  return (
    <aside className="relative m-3 hidden w-[17rem] shrink-0 overflow-hidden rounded-[1.2rem] border border-[#f6a623]/30 bg-[#0a1226] md:block">
      <img src="/images/club-dialog.jpg" alt="" className="absolute inset-x-0 top-0 h-[48%] w-full object-cover object-[45%_40%]" />
      <div aria-hidden className="absolute inset-x-0 top-[30%] h-[19%] bg-gradient-to-b from-transparent to-[#0a1226]" />
      <UsersRound aria-hidden className="absolute top-[4%] left-1/2 size-14 -translate-x-1/2 text-[#ffc23c] drop-shadow-[0_0_14px_rgb(255_190_60/0.9)]" strokeWidth={1.6} />
      <svg aria-hidden viewBox="0 0 280 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
        <path d="M0 110C90 100 190 70 280 10" stroke="#f6a623" strokeWidth="3" fill="none" />
        <path d="M0 118C100 110 200 84 280 30" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 p-5 pb-12">
        <h3 className="text-[1.6rem] leading-tight font-bold">
          <Accent text={t('discover.dlg.panelTitle')} />
        </h3>
        <p className="mt-2 text-[0.88rem] leading-relaxed text-[#dbe2f0]">{t('discover.dlg.panelBody')}</p>
        <ul className="mt-4 space-y-2.5">
          {(
            [
              [UsersRound, 'perk1'],
              [MessageSquareText, 'perk2'],
              [CalendarDays, 'perk3'],
              [Star, 'perk4'],
            ] as const
          ).map(([I, k]) => (
            <li key={k} className="flex items-center gap-3 text-[0.88rem] text-[#eef1f8]">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3a2a10]/90 text-[#ffb53c]">
                <I className="size-[1.05rem]" strokeWidth={1.9} />
              </span>
              {t(`discover.dlg.${k}`)}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

function Tile({ on, onClick, I, text }: { on: boolean; onClick: () => void; I: LucideIcon; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cx(
        'relative flex min-h-[5.2rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center text-[0.92rem] leading-tight font-semibold transition',
        on ? 'border-[#4aa0ff] bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_22px_-8px_rgb(47_140_255/0.9)]' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#e6ebf5] hover:bg-[#11223f]',
      )}
    >
      {on && (
        <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-white text-[#1668e3]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <I className="size-6" strokeWidth={1.7} />
      {text}
    </button>
  );
}

/** "Create a Club": dark dialog with a photo panel, category tiles and who-can-join cards. */
export function ClubDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const ids = useId();
  const blank = () => ({ name: '', description: '', category: 'music', visibility: 'public' });
  const [f, setF] = useState(blank);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (open) {
      setF(blank());
      setMore(false);
      setError(null);
    }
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
        category: f.category,
        postingPolicy: 'all_members',
      });
      qc.invalidateQueries({ queryKey: ['discover'] });
      qc.invalidateQueries({ queryKey: ['recommendations'] });
      onClose();
      router.push(`/community/groups/${g.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const moreOn = (MORE as readonly string[]).includes(f.category);
  const vis: [string, LucideIcon][] = [
    ['public', Globe],
    ['invite_only', Lock],
    ['private', UserPlus],
  ];
  return (
    <CivicFrame
      open={open}
      onClose={onClose}
      title={t('discover.dlg.title')}
      subtitle={t('discover.dlg.subtitle')}
      Icon={UsersRound}
      panel={<Panel />}
      onSubmit={submit}
      footer={
        <>
          <button type="button" onClick={onClose} className={cx(ghostBtn, 'flex-1 sm:flex-none')}>
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={busy} className={cx(amberBtn, 'flex-1 sm:flex-none')}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
            {t('common.create')}
          </button>
        </>
      }
    >
      <div>
        <label htmlFor={`${ids}-name`} className={label}>
          {t('common.name')}
          <Star_ />
        </label>
        <div className={cx(field, 'h-12')}>
          <Ico I={Tag} />
          <input id={`${ids}-name`} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} maxLength={80} required autoFocus placeholder={t('discover.clubNamePlaceholder')} className={cx(control, 'ps-0')} />
        </div>
      </div>
      <div>
        <label htmlFor={`${ids}-desc`} className={label}>
          {t('common.description')}
          <span className="ms-1 text-[0.82rem] font-normal text-[#9aa3b8]">({t('common.optional')})</span>
        </label>
        <div className={field}>
          <Ico I={MessageSquareText} top />
          <textarea id={`${ids}-desc`} value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value.slice(0, MAX_DESC) })} rows={3} maxLength={MAX_DESC} placeholder={t('discover.dlg.descPlaceholder')} className={cx(control, 'resize-y py-3 ps-0')} />
        </div>
        <div className="mt-1 text-end text-[0.82rem] text-[#9aa3b8]">
          {f.description.length} / {MAX_DESC}
        </div>
      </div>
      <div>
        <div className={label}>
          {t('discover.category')}
          <Star_ />
        </div>
        <div role="radiogroup" aria-label={t('discover.category')} className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          {MAIN.map((c) => (
            <Tile key={c} on={f.category === c} onClick={() => setF({ ...f, category: c })} I={CLUB_ICON[c]} text={t(`discover.tile.${c}`)} />
          ))}
          <Tile on={moreOn || more} onClick={() => setMore((m) => !m || moreOn)} I={moreOn ? CLUB_ICON[f.category] : MoreHorizontal} text={moreOn ? t(`discover.categories.${f.category}`) : t('discover.tile.more')} />
        </div>
        {(more || moreOn) && (
          <div role="radiogroup" aria-label={t('discover.tile.more')} className="mt-2.5 flex flex-wrap gap-2">
            {MORE.map((c) => {
              const I = CLUB_ICON[c];
              const on = f.category === c;
              return (
                <button key={c} type="button" role="radio" aria-checked={on} onClick={() => setF({ ...f, category: c })} className={cx('inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.88rem] font-semibold', on ? 'border-[#4aa0ff] bg-[#1668e3] text-white' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]')}>
                  <I className="size-4" /> {t(`discover.categories.${c}`)}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div>
        <div className={label}>
          {t('discover.dlg.whoCanJoin')}
          <Star_ />
        </div>
        <div role="radiogroup" aria-label={t('discover.dlg.whoCanJoin')} className="grid gap-2.5 sm:grid-cols-3">
          {vis.map(([v, I]) => {
            const on = f.visibility === v;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setF({ ...f, visibility: v })}
                className={cx('relative flex items-start gap-3 rounded-xl border p-3.5 text-start transition', on ? 'border-[#ffc23c] bg-[#3a2a08]/70 shadow-[0_0_18px_-6px_rgb(255_194_60/0.7)]' : 'border-[#2a4470] bg-[#0c1a33]/80 hover:bg-[#11223f]')}
              >
                <I className={cx('mt-0.5 size-6 shrink-0', on ? 'text-[#ffc23c]' : 'text-[#c9d6f2]')} strokeWidth={1.7} />
                <span className="min-w-0 pe-5">
                  <span className="block font-bold text-white">{t(`discover.dlg.vis.${v}.title`)}</span>
                  <span className="mt-0.5 block text-[0.85rem] leading-snug text-[#c9cfdd]">{t(`discover.dlg.vis.${v}.body`)}</span>
                </span>
                {on && (
                  <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-[#ffc23c] text-[#1a1203]">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {error != null && <ErrorNotice error={error} />}
    </CivicFrame>
  );
}
