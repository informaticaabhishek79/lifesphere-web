'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, Check, ChevronDown, FileText, Loader2, MapPin, Mountain, Tag, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { TripDetail } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';
import { Accent, amberBtn, CivicFrame, ghostBtn } from './civic-dialog';

const MAX_DESC = 500;
const field = 'flex items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:opacity-70 !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const opt = 'ms-1 text-[0.82rem] font-normal text-[#9aa3b8]';
const Star = () => <span className="ms-0.5 text-[#ff6b6b]">*</span>;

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
      <img src="/images/trip-dialog.jpg" alt="" className="absolute inset-x-0 top-0 h-[52%] w-full object-cover object-[35%_40%]" />
      <div aria-hidden className="absolute inset-x-0 top-[32%] h-[21%] bg-gradient-to-b from-transparent to-[#0a1226]" />
      <MapPin aria-hidden className="absolute top-[6%] right-[14%] size-14 text-[#ffc23c] drop-shadow-[0_0_14px_rgb(255_190_60/0.9)]" strokeWidth={1.6} />
      <svg aria-hidden viewBox="0 0 280 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
        <path d="M0 110C90 100 190 70 280 10" stroke="#f6a623" strokeWidth="3" fill="none" />
        <path d="M0 118C100 110 200 84 280 30" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 p-5 pb-12">
        <h3 className="text-[1.6rem] leading-tight font-bold">
          <Accent text={t('experiences.dlg.panelTitle')} />
        </h3>
        <p className="mt-2 text-[0.88rem] leading-relaxed text-[#dbe2f0]">{t('experiences.dlg.panelBody')}</p>
        <ul className="mt-4 space-y-2.5">
          {(
            [
              [Users, 'perk1'],
              [CalendarDays, 'perk2'],
              [Mountain, 'perk3'],
            ] as const
          ).map(([I, k]) => (
            <li key={k} className="flex items-center gap-3 text-[0.88rem] text-[#eef1f8]">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3a2a10]/90 text-[#ffb53c]">
                <I className="size-[1.05rem]" strokeWidth={1.9} />
              </span>
              {t(`experiences.dlg.${k}`)}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** "Plan a Trip": dark dialog with a photo panel, matching the Experiences mockup. */
export function TripDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { me } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const localities = useLocalities();
  const ids = useId();
  const blank = () => ({ title: '', destination: '', startDate: '', endDate: '', capacity: '', localityId: me.profile.locality?.id ?? '', description: '' });
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [dateError, setDateError] = useState(false);
  useEffect(() => {
    if (open) {
      setF(blank());
      setError(null);
      setDateError(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (f.title.trim().length < 2) return document.getElementById(`${ids}-title`)?.focus();
    if (f.destination.trim().length < 2) return document.getElementById(`${ids}-dest`)?.focus();
    if (!f.startDate) return document.getElementById(`${ids}-start`)?.focus();
    if (f.endDate && f.endDate < f.startDate) {
      setDateError(true);
      return document.getElementById(`${ids}-end`)?.focus();
    }
    setBusy(true);
    setError(null);
    try {
      const trip = await api.post<TripDetail>('/v1/experiences/trips', {
        title: f.title.trim(),
        description: f.description.trim() || undefined,
        destination: f.destination.trim(),
        startDate: f.startDate,
        endDate: f.endDate || undefined,
        capacity: f.capacity ? Number(f.capacity) : undefined,
        localityId: f.localityId || undefined,
      });
      qc.invalidateQueries({ queryKey: ['experiences'] });
      onClose();
      router.push(`/experiences/${trip.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <CivicFrame
      open={open}
      onClose={onClose}
      title={t('experiences.dlg.title')}
      subtitle={t('experiences.dlg.subtitle')}
      Icon={CalendarDays}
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
        <label htmlFor={`${ids}-title`} className={label}>
          {t('common.title')}
          <Star />
        </label>
        <div className={cx(field, 'h-12')}>
          <Ico I={Tag} />
          <input id={`${ids}-title`} value={f.title} onChange={(ev) => setF({ ...f, title: ev.target.value })} required minLength={2} maxLength={140} autoFocus placeholder={t('experiences.dlg.titlePlaceholder')} className={cx(control, 'ps-0')} />
        </div>
      </div>
      <div>
        <label htmlFor={`${ids}-dest`} className={label}>
          {t('experiences.destination')}
          <Star />
        </label>
        <div className={cx(field, 'h-12')}>
          <Ico I={MapPin} />
          <input id={`${ids}-dest`} value={f.destination} onChange={(ev) => setF({ ...f, destination: ev.target.value })} required minLength={2} maxLength={160} placeholder={t('experiences.dlg.destinationPlaceholder')} className={cx(control, 'ps-0')} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-start`} className={label}>
            {t('experiences.startDate')}
            <Star />
          </label>
          <div className={cx(field, 'h-12')}>
            <Ico I={CalendarPlus} />
            <input id={`${ids}-start`} type="date" value={f.startDate} onChange={(ev) => (setF({ ...f, startDate: ev.target.value }), setDateError(false))} required className={cx(control, 'relative ps-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0')} />
          </div>
        </div>
        <div>
          <label htmlFor={`${ids}-end`} className={label}>
            {t('experiences.endDate')}
            <span className={opt}>({t('common.optional')})</span>
          </label>
          <div className={cx(field, 'h-12', dateError && 'border-[#ff6b6b]')}>
            <Ico I={CalendarPlus} />
            <input id={`${ids}-end`} type="date" value={f.endDate} min={f.startDate || undefined} aria-invalid={dateError || undefined} onChange={(ev) => (setF({ ...f, endDate: ev.target.value }), setDateError(false))} className={cx(control, 'relative ps-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0')} />
          </div>
          {dateError && <p className="mt-1 text-[0.82rem] text-[#ff8a80]">{t('experiences.dlg.endBeforeStart')}</p>}
        </div>
        <div>
          <label htmlFor={`${ids}-cap`} className={label}>
            {t('experiences.capacity')}
            <span className={opt}>({t('common.optional')})</span>
          </label>
          <div className={cx(field, 'h-12')}>
            <Ico I={Users} />
            <input id={`${ids}-cap`} type="number" inputMode="numeric" min={1} max={500} value={f.capacity} onChange={(ev) => setF({ ...f, capacity: ev.target.value })} placeholder={t('experiences.dlg.capacityPlaceholder')} className={cx(control, 'ps-0')} />
          </div>
        </div>
        <div>
          <label htmlFor={`${ids}-loc`} className={label}>
            {t('settings.locality')}
          </label>
          <div className={cx(field, 'relative h-12')}>
            <Ico I={MapPin} />
            <select id={`${ids}-loc`} value={f.localityId} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} className={cx(control, 'appearance-none ps-0 pe-9')}>
              <option value="">{t('experiences.dlg.selectLocality')}</option>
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
        <label htmlFor={`${ids}-desc`} className={label}>
          {t('common.description')}
          <span className={opt}>({t('common.optional')})</span>
        </label>
        <div className={field}>
          <Ico I={FileText} top />
          <textarea id={`${ids}-desc`} value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value.slice(0, MAX_DESC) })} rows={3} maxLength={MAX_DESC} placeholder={t('experiences.dlg.descPlaceholder')} className={cx(control, 'resize-y py-3 ps-0')} />
        </div>
        <div className="mt-1 text-end text-[0.82rem] text-[#9aa3b8]">
          {f.description.length} / {MAX_DESC}
        </div>
      </div>
      {error != null && <ErrorNotice error={error} />}
    </CivicFrame>
  );
}
