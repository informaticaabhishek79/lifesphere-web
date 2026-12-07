'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BadgeCheck, Building2, Check, ChevronDown, Droplet, Hash, ImagePlus, Landmark, Lightbulb, Loader2, MapPin, Megaphone, MoreHorizontal, Plus, Share2, Trash2, TriangleAlert, Users, X, Zap, ShieldAlert, Waves, Road } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api, fileUrl } from '@/lib/api';
import type { Attachment, CivicIssue, Locality, OfficialChannel } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from './ui';
import { ChannelCard } from './consumer';

export const CIVIC_CATS = ['streetlight', 'garbage', 'road', 'water', 'drainage', 'electricity', 'public_safety', 'other'] as const;
export const CIVIC_STATUSES = ['draft', 'reported_by_user', 'in_progress', 'resolved', 'closed'] as const;
const MAIN_TILES = ['garbage', 'road', 'streetlight', 'water'] as const;
const MORE_TILES = ['drainage', 'electricity', 'public_safety', 'other'] as const;
const MAX_PHOTOS = 5;
const MAX_CHARS = 1000;

export const CAT_ICON: Record<string, LucideIcon> = { garbage: Trash2, road: Road, streetlight: Lightbulb, water: Droplet, drainage: Waves, electricity: Zap, public_safety: ShieldAlert, other: MoreHorizontal };
/** Real photo shown for an issue that has no photo of its own. */
export const CAT_PHOTO: Record<string, string> = {
  garbage: '/images/civic-garbage.jpg',
  road: '/images/civic-pothole.jpg',
  streetlight: '/images/civic-streetlight.jpg',
  electricity: '/images/civic-streetlight.jpg',
  water: '/images/civic-water.jpg',
  drainage: '/images/civic-drainage.jpg',
  public_safety: '/images/civic-streetlight.jpg',
  other: '/images/civic-pothole.jpg',
};
export const issuePhoto = (c: Pick<CivicIssue, 'category' | 'attachments'>) => (c.attachments?.[0] ? fileUrl(`/v1/attachments/${c.attachments[0].id}/content`) : CAT_PHOTO[c.category] ?? CAT_PHOTO.other);

const field = 'flex items-stretch overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 focus-within:border-[#2f8cff] focus-within:ring-3 focus-within:ring-[#2f8cff]/25';
const control = 'h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] text-white [color-scheme:dark] !outline-none placeholder:text-[#7f8aa6] focus:outline-none focus-visible:!outline-none';
const label = 'mb-1.5 block text-[0.92rem] font-bold text-white';
const opt = 'ms-1 text-[0.82rem] font-normal text-[#9aa3b8]';
const Star = () => <span className="ms-0.5 text-[#ff6b6b]">*</span>;
export const ghostBtn = 'inline-flex h-12 min-w-[7.5rem] items-center justify-center gap-2 rounded-xl border border-[#3a5480] px-6 font-semibold text-white hover:bg-white/5';
export const amberBtn = 'inline-flex h-12 min-w-[9rem] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-7 text-[1.02rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60';

export function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}</>;
}

function Ico({ I, top }: { I: LucideIcon; top?: boolean }) {
  return (
    <span aria-hidden className={cx('flex w-11 shrink-0 justify-center text-[#c9d6f2]', top ? 'items-start pt-3' : 'items-center')}>
      <I className="size-5" strokeWidth={1.8} />
    </span>
  );
}

/** Dark navy dialog frame: optional photo panel on the left, header with icon, scrolling body, footer. */
export function CivicFrame({
  open,
  onClose,
  title,
  subtitle,
  Icon = Landmark,
  panel,
  footer,
  children,
  onSubmit,
  wide = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  Icon?: LucideIcon;
  panel?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  onSubmit?: (ev: React.FormEvent) => void;
  wide?: boolean;
}) {
  const { t } = useI18n();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const Body = onSubmit ? 'form' : 'div';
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
      className={cx(
        'm-auto w-[calc(100%-1.5rem)] rounded-[1.6rem] border border-[#2a4470] bg-transparent p-0 text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8),0_0_40px_-16px_rgb(47_140_255/0.6)] backdrop:bg-[#020814]/75',
        panel ? 'max-w-[62rem]' : wide ? 'max-w-[46rem]' : 'max-w-[34rem]',
      )}
    >
      {open && (
        <div className="flex max-h-[94vh] overflow-hidden rounded-[1.6rem] bg-gradient-to-br from-[#0b1832] via-[#08142a] to-[#071226]">
          {panel}
          <Body onSubmit={onSubmit} className="flex min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-start gap-4 border-b border-[#1d3152] px-6 pt-6 pb-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-[#4b3a9a] bg-gradient-to-br from-[#2a1f6a] to-[#1e2a6a] text-[#c4b5ff] shadow-[0_0_18px_-6px_rgb(124_92_255/0.8)]">
                <Icon className="size-7" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id={`${ids}-title`} className="text-[1.75rem] leading-tight font-bold">
                  <Accent text={title} />
                </h2>
                {subtitle && <p className="mt-0.5 text-[0.92rem] text-[#c9cfdd]">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label={t('common.close')} className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#dfe4ef] hover:bg-white/10">
                <X className="size-6" strokeWidth={2} />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-[#1d3152] px-6 py-4">{footer}</div>}
          </Body>
        </div>
      )}
    </dialog>
  );
}

function PhotoPanel() {
  const { t } = useI18n();
  return (
    <aside className="relative m-3 hidden w-[17rem] shrink-0 overflow-hidden rounded-[1.2rem] border border-[#f6a623]/30 bg-[#0a1226] md:block">
      <img src="/images/civic-dialog.jpg" alt="" className="absolute inset-x-0 top-0 h-[64%] w-full object-cover object-[45%_50%]" />
      <div aria-hidden className="absolute inset-x-0 top-[40%] h-[25%] bg-gradient-to-b from-transparent to-[#0a1226]" />
      <TriangleAlert aria-hidden className="absolute top-[14%] left-1/2 size-20 -translate-x-1/2 text-[#ffc23c] drop-shadow-[0_0_14px_rgb(255_190_60/0.9)]" strokeWidth={1.6} />
      <svg aria-hidden viewBox="0 0 280 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full">
        <path d="M0 110C90 100 190 70 280 10" stroke="#f6a623" strokeWidth="3" fill="none" />
        <path d="M0 118C100 110 200 84 280 30" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 p-5 pb-12">
        <h3 className="text-[1.6rem] leading-tight font-bold">
          <Accent text={t('civic.dlg.panelTitle')} />
        </h3>
        <p className="mt-2 text-[0.88rem] leading-relaxed text-[#dbe2f0]">{t('civic.dlg.panelBody')}</p>
        <ul className="mt-4 space-y-2.5">
          {(
            [
              [MapPin, 'perk1'],
              [Users, 'perk2'],
              [BadgeCheck, 'perk3'],
            ] as const
          ).map(([I, k]) => (
            <li key={k} className="flex items-center gap-3 text-[0.88rem] text-[#eef1f8]">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3a2a10]/90 text-[#ffb53c]">
                <I className="size-[1.05rem]" strokeWidth={1.9} />
              </span>
              {t(`civic.dlg.${k}`)}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

type Photo = Pick<Attachment, 'id' | 'mimeType'>;

/** Upload area + thumbnails. Uploads straight away; the list is what gets saved with the issue. */
export function PhotoPicker({ value, onChange }: { value: Photo[]; onChange: (v: Photo[]) => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const latest = useRef(value);
  latest.current = value;
  const add = async (files: File[]) => {
    const room = MAX_PHOTOS - latest.current.length;
    const take = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, Math.max(0, room));
    if (!take.length) return;
    setError(null);
    setBusy((n) => n + take.length);
    for (const file of take) {
      try {
        const form = new FormData();
        form.append('file', file);
        const a = await api.upload<Attachment>('/v1/attachments?purpose=civic', form);
        onChange([...latest.current, { id: a.id, mimeType: a.mimeType }]);
      } catch (err) {
        setError(err);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  const full = value.length + busy >= MAX_PHOTOS;
  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(ev) => {
          const files = Array.from(ev.target.files ?? []);
          ev.target.value = '';
          add(files);
        }}
      />
      <div className="flex flex-wrap items-stretch gap-3">
        <button
          type="button"
          disabled={full}
          onClick={() => input.current?.click()}
          onDragOver={(ev) => {
            ev.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(ev) => {
            ev.preventDefault();
            setDrag(false);
            add(Array.from(ev.dataTransfer.files));
          }}
          className={cx(
            'flex min-h-[8.5rem] min-w-[14rem] flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 text-center transition disabled:cursor-not-allowed disabled:opacity-50',
            drag ? 'border-[#4aa0ff] bg-[#13305c]/60' : 'border-[#2f5a96] bg-[#0c1a33]/60 hover:bg-[#11223f]',
          )}
        >
          <ImagePlus className="size-8 text-[#4aa0ff]" strokeWidth={1.7} />
          <span className="text-[0.95rem] font-semibold text-white">{t('civic.dlg.uploadHint')}</span>
          <span className="text-[0.8rem] text-[#9aa3b8]">{t('civic.dlg.uploadTypes')}</span>
        </button>
        {value.map((p) => (
          <div key={p.id} className="relative size-[8.5rem] shrink-0 overflow-hidden rounded-xl border border-[#2a4470]">
            <img src={fileUrl(`/v1/attachments/${p.id}/content`)} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(value.filter((x) => x.id !== p.id))} aria-label={t('civic.dlg.removePhoto')} className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-[#0a1226]/90 text-white ring-1 ring-white/30 hover:bg-black">
              <X className="size-4" strokeWidth={2.4} />
            </button>
          </div>
        ))}
        {Array.from({ length: busy }).map((_, i) => (
          <div key={`b${i}`} className="flex size-[8.5rem] shrink-0 items-center justify-center rounded-xl border border-[#2a4470] bg-[#0c1a33]/80">
            <Loader2 className="size-6 animate-spin text-[#4aa0ff]" />
          </div>
        ))}
        {value.length > 0 && !full && (
          <button type="button" onClick={() => input.current?.click()} className="flex size-[8.5rem] shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-[#2f5a96] bg-[#0c1a33]/80 text-[0.9rem] font-semibold text-white hover:bg-[#11223f]">
            <Plus className="size-7 text-[#4aa0ff]" strokeWidth={2} />
            {t('civic.dlg.addPhoto')}
          </button>
        )}
      </div>
      {error != null && <ErrorNotice error={error} className="mt-2" />}
    </div>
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
        'relative flex min-h-[5.6rem] flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center text-[0.95rem] leading-tight font-semibold transition',
        on ? 'border-[#4aa0ff] bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_22px_-8px_rgb(47_140_255/0.9)]' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#e6ebf5] hover:bg-[#11223f]',
      )}
    >
      {on && (
        <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-white text-[#1668e3]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <I className="size-7" strokeWidth={1.7} />
      {text}
    </button>
  );
}

export interface RecordForm {
  category: string;
  description: string;
  locationText: string;
  localityId: string;
  photos: Photo[];
}

/** "Record an Issue" — the mockup's dark dialog with a photo panel, category tiles and photo upload. */
export function RecordIssueDialog({ open, onClose, onCreated, localities, defaultLocality }: { open: boolean; onClose: () => void; onCreated: (c: CivicIssue) => void; localities: Locality[]; defaultLocality?: string }) {
  const { t, e } = useI18n();
  const ids = useId();
  const blank = (): RecordForm => ({ category: 'garbage', description: '', locationText: '', localityId: defaultLocality ?? '', photos: [] });
  const [f, setF] = useState<RecordForm>(blank);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (open) {
      setF(blank());
      setMore(false);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const needLocality = localities.length > 0;
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy) return;
    if (f.description.trim().length < 5) return document.getElementById(`${ids}-desc`)?.focus();
    if (needLocality && !f.localityId) return document.getElementById(`${ids}-loc`)?.focus();
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<CivicIssue>('/v1/civic-issues', {
        category: f.category,
        description: f.description.trim(),
        locationText: f.locationText.trim() || undefined,
        localityId: f.localityId || undefined,
        attachmentIds: f.photos.length ? f.photos.map((p) => p.id) : undefined,
      });
      onCreated(r);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const moreOn = (MORE_TILES as readonly string[]).includes(f.category);
  return (
    <CivicFrame
      open={open}
      onClose={onClose}
      title={t('civic.dlg.title')}
      subtitle={t('civic.dlg.subtitle')}
      panel={<PhotoPanel />}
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
        <div className={label}>
          {t('common.category')}
          <Star />
        </div>
        <div role="radiogroup" aria-label={t('common.category')} className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {MAIN_TILES.map((c) => (
            <Tile key={c} on={f.category === c} onClick={() => setF({ ...f, category: c })} I={CAT_ICON[c]} text={t(`civic.tile.${c}`)} />
          ))}
          <Tile on={moreOn || more} onClick={() => setMore((m) => !m || moreOn)} I={MoreHorizontal} text={moreOn ? e('civicCategory', f.category) : t('civic.tile.more')} />
        </div>
        {(more || moreOn) && (
          <div role="radiogroup" aria-label={t('civic.tile.more')} className="mt-2.5 flex flex-wrap gap-2">
            {MORE_TILES.map((c) => {
              const I = CAT_ICON[c];
              const on = f.category === c;
              return (
                <button key={c} type="button" role="radio" aria-checked={on} onClick={() => setF({ ...f, category: c })} className={cx('inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.88rem] font-semibold', on ? 'border-[#4aa0ff] bg-[#1668e3] text-white' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]')}>
                  <I className="size-4" /> {e('civicCategory', c)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <label htmlFor={`${ids}-desc`} className={label}>
          {t('civic.dlg.question')}
          <Star />
        </label>
        <div className={field}>
          <textarea id={`${ids}-desc`} value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value.slice(0, MAX_CHARS) })} rows={4} maxLength={MAX_CHARS} required autoFocus placeholder={t('civic.dlg.descPlaceholder')} className={cx(control, 'resize-y py-3')} />
        </div>
        <div className="mt-1 text-end text-[0.82rem] text-[#9aa3b8]">
          {f.description.length} / {MAX_CHARS}
        </div>
      </div>

      <div>
        <div className={label}>
          {t('civic.dlg.addPhotos')}
          <span className={opt}>({t('common.optional')})</span>
        </div>
        <PhotoPicker value={f.photos} onChange={(photos) => setF((prev) => ({ ...prev, photos }))} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-lm`} className={label}>
            {t('civic.landmark')}
            <span className={opt}>({t('common.optional')})</span>
          </label>
          <div className={cx(field, 'h-12')}>
            <Ico I={MapPin} />
            <input id={`${ids}-lm`} value={f.locationText} onChange={(ev) => setF({ ...f, locationText: ev.target.value })} maxLength={200} placeholder={t('civic.dlg.landmarkPlaceholder')} className={cx(control, 'ps-0')} />
          </div>
          <p className="mt-1 text-[0.8rem] text-[#9aa3b8]">{t('civic.dlg.notHome')}</p>
        </div>
        <div>
          <label htmlFor={`${ids}-loc`} className={label}>
            {t('settings.locality')}
            {needLocality && <Star />}
          </label>
          <div className={cx(field, 'relative h-12')}>
            <Ico I={Building2} />
            <select id={`${ids}-loc`} value={f.localityId} required={needLocality} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} className={cx(control, 'appearance-none ps-0 pe-9')}>
              <option value="">{t('civic.dlg.selectLocality')}</option>
              {localities.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}, {l.city}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
          </div>
        </div>
      </div>
      {error != null && <ErrorNotice error={error} />}
    </CivicFrame>
  );
}

/** After saving: where to report it officially. */
export function SavedDialog({ issue, onClose }: { issue: CivicIssue | null; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <CivicFrame
      open={!!issue}
      onClose={onClose}
      title={t('civic.savedTitle')}
      subtitle={issue?.notice}
      Icon={Megaphone}
      footer={
        <button type="button" onClick={onClose} className={amberBtn}>
          <Check className="size-5" strokeWidth={2.6} /> {t('common.done')}
        </button>
      }
    >
      {(issue?.suggestedChannels?.length ?? 0) > 0 ? (
        <div className="space-y-3">
          <div className="text-[0.95rem] font-bold">{t('civic.whereToReport')}</div>
          {/* the channel cards use the app's own (dark-aware) tokens */}
          {issue!.suggestedChannels!.map((c) => (
            <ChannelCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <p className="text-[#c9cfdd]">{t('civic.notice')}</p>
      )}
    </CivicFrame>
  );
}

/** Details of one issue: photos, status, where it was reported, the official reference, and sharing. */
export function IssueDialog({
  issue,
  onClose,
  onSaved,
  onDelete,
  channels,
  groups,
}: {
  issue: CivicIssue | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete: (c: CivicIssue) => void;
  channels: OfficialChannel[];
  groups: { id: string; name: string }[];
}) {
  const { t, e } = useI18n();
  const ids = useId();
  const [u, setU] = useState({ status: '', externalReference: '', officialChannelId: '', photos: [] as Photo[] });
  const [shareTo, setShareTo] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'share'>('');
  const [error, setError] = useState<unknown>(null);
  const [sharedNow, setSharedNow] = useState(false);
  useEffect(() => {
    if (issue) {
      setU({ status: issue.status, externalReference: issue.externalReference ?? '', officialChannelId: issue.officialChannelId ?? '', photos: issue.attachments ?? [] });
      setShareTo('');
      setError(null);
      setSharedNow(false);
    }
  }, [issue]);
  if (!issue) return <CivicFrame open={false} onClose={onClose} title="">{null}</CivicFrame>;
  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy('save');
    setError(null);
    try {
      const before = (issue.attachments ?? []).map((p) => p.id).join();
      const after = u.photos.map((p) => p.id).join();
      await api.patch(`/v1/civic-issues/${issue.id}`, {
        status: u.status,
        externalReference: u.externalReference.trim() || undefined,
        officialChannelId: u.officialChannelId || undefined,
        attachmentIds: before !== after ? u.photos.map((p) => p.id) : undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy('');
    }
  };
  const share = async () => {
    setBusy('share');
    setError(null);
    try {
      await api.post(`/v1/civic-issues/${issue.id}/share`, { groupId: shareTo });
      setSharedNow(true);
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setBusy('');
    }
  };
  const selectBox = (id: string, value: string, set: (v: string) => void, I: LucideIcon, options: { value: string; label: string }[], placeholder?: string) => (
    <div className={cx(field, 'relative h-12')}>
      <Ico I={I} />
      <select id={id} value={value} onChange={(ev) => set(ev.target.value)} className={cx(control, 'appearance-none ps-0 pe-9')}>
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#c9d6f2]" />
    </div>
  );
  return (
    <CivicFrame
      open
      onClose={onClose}
      title={e('civicCategory', issue.category)}
      subtitle={issue.locationText ?? undefined}
      Icon={CAT_ICON[issue.category] ?? Landmark}
      onSubmit={save}
      footer={
        <>
          <button type="button" onClick={() => onDelete(issue)} className="me-auto inline-flex h-12 items-center gap-2 rounded-xl px-3 font-semibold text-[#ff8a80] hover:bg-[#ff5a4e]/10">
            <Trash2 className="size-5" /> {t('common.delete')}
          </button>
          <button type="button" onClick={onClose} className={ghostBtn}>
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={!!busy} className={amberBtn}>
            {busy === 'save' ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.6} />}
            {t('common.save')}
          </button>
        </>
      }
    >
      <p className="whitespace-pre-wrap text-[0.98rem] leading-relaxed text-[#e6ebf5]">{issue.description}</p>
      <div>
        <div className={label}>{t('civic.photos')}</div>
        <PhotoPicker value={u.photos} onChange={(photos) => setU((prev) => ({ ...prev, photos }))} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-st`} className={label}>
            {t('common.status')}
          </label>
          {selectBox(`${ids}-st`, u.status, (status) => setU({ ...u, status }), BadgeCheck, CIVIC_STATUSES.map((s) => ({ value: s, label: e('civicStatus', s) })))}
        </div>
        <div>
          <label htmlFor={`${ids}-ch`} className={label}>
            {t('consumer.whereToSubmit')}
          </label>
          {selectBox(`${ids}-ch`, u.officialChannelId, (officialChannelId) => setU({ ...u, officialChannelId }), Landmark, channels.map((c) => ({ value: c.id, label: c.name })), t('common.none'))}
        </div>
      </div>
      <div>
        <label htmlFor={`${ids}-ref`} className={label}>
          {t('consumer.refLabel')}
          <span className={opt}>({t('common.optional')})</span>
        </label>
        <div className={cx(field, 'h-12')}>
          <Ico I={Hash} />
          <input id={`${ids}-ref`} value={u.externalReference} onChange={(ev) => setU({ ...u, externalReference: ev.target.value })} maxLength={80} className={cx(control, 'ps-0')} />
        </div>
        <p className="mt-1 text-[0.8rem] text-[#9aa3b8]">{t('civic.refHint')}</p>
      </div>
      {issue.reportedAt && <p className="text-[0.88rem] text-[#9aa3b8]">{t('civic.reportedOn')}: {new Date(issue.reportedAt).toLocaleDateString()}</p>}
      {groups.length > 0 && !issue.postId && !sharedNow && (
        <div className="rounded-xl border border-[#2a4470] bg-[#0c1a33]/70 p-3">
          <label htmlFor={`${ids}-share`} className={label}>
            {t('civic.shareToGroup')}
          </label>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-[12rem] flex-1">{selectBox(`${ids}-share`, shareTo, setShareTo, Users, groups.map((g) => ({ value: g.id, label: g.name })), t('common.selectPlaceholder'))}</div>
            <button type="button" disabled={!shareTo || !!busy} onClick={share} className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#4aa0ff]/70 px-5 font-semibold text-white hover:bg-[#13305c] disabled:opacity-50">
              {busy === 'share' ? <Loader2 className="size-5 animate-spin" /> : <Share2 className="size-5" />} {t('common.share')}
            </button>
          </div>
        </div>
      )}
      {(issue.postId || sharedNow) && (
        <p className="inline-flex items-center gap-2 rounded-full bg-[#123a2a] px-3 py-1.5 text-[0.88rem] font-semibold text-[#7ee2a8]">
          <Check className="size-4" /> {sharedNow ? t('civic.shared') : t('civic.sharedBadge')}
        </p>
      )}
      {error != null && <ErrorNotice error={error} />}
    </CivicFrame>
  );
}
