'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Info, Plus, Tag, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useHouseholds } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { BudgetLine } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice, LoadingBlock } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { BudgetDialog, type BudgetForm } from '@/components/budget-dialog';

const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;

const pill = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-7 text-[1rem] font-bold whitespace-nowrap transition';
const pillCta = 'bg-gradient-to-r from-[#e81ca8] via-[#f2456a] to-[#fb8a24] text-white shadow-[0_10px_22px_-10px_rgb(232_28_168/0.85)] hover:brightness-95';
const pillWhite = 'bg-white text-[#2a1454] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.28)] hover:bg-[#fbf8ff]';

function Inner() {
  const { t, tag } = useI18n();
  const { fmt } = useSession();
  const params = useSearchParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const households = useHouseholds();
  const [householdId, setHouseholdId] = useState(params.get('household') ?? '');
  const [cursor, setCursor] = useState(() => new Date());
  const [cat, setCat] = useState('');
  const month = monthOf(cursor);
  const q = useQuery({ queryKey: ['budgets', month, householdId], queryFn: () => api.get<BudgetLine[]>('/v1/budgets', { month, householdId: householdId || undefined }) });
  const [form, setForm] = useState<BudgetForm | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['budgets'] });
  const remove = useAction((id: string) => api.del(`/v1/budgets/${id}`), { onSuccess: refresh });
  const all = q.data ?? [];
  const categories = [...new Set(all.map((l) => l.category))];
  const lines = cat && categories.includes(cat) ? all.filter((l) => l.category === cat) : all;
  const planned = lines.reduce((s, l) => s + Number(l.plannedAmount), 0);
  const spent = lines.reduce((s, l) => s + Number(l.spentAmount), 0);
  const currency = all[0]?.currency ?? fmt.currency;
  const add = () => setForm({ category: '', plannedAmount: '', spentAmount: '', note: '', currency });
  const go = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const features = [
    { key: 'plan', Icon: TargetIcon, card: 'from-[#fff6f9] to-[#fde3ee]' },
    { key: 'track', Icon: BarsIcon, card: 'from-[#f8f4ff] to-[#ebe0fc]' },
    { key: 'stay', Icon: BellIcon, card: 'from-[#fffaf3] to-[#fdecd8]' },
  ] as const;

  return (
    <div>
      <BudgetBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-5 px-1 sm:px-2">
          <MoneyArt className="pointer-events-none absolute -top-[2.5rem] right-[12.5rem] hidden h-[10.3rem] w-auto xl:block" />
          <div className="relative flex items-center gap-4 xl:pe-[26rem]">
            <span className="flex size-[4.6rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-gradient-to-br from-[#fff1f1] to-[#fde0e4] shadow-[0_10px_24px_-12px_rgb(220_50_80/0.45)]">
              <ChartGradientIcon className="size-10" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-[#2a1454] sm:text-[2.6rem]">{t('nav.budgets')}</h1>
              <p className="mt-2 text-[1.05rem] leading-snug text-[#2f2547]">{t('budgets.intro')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.6rem] mt-3 h-3 w-52 text-[#f4c21a]">
            <path d="M3 9C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* What the budget does */}
        <ul className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {features.map(({ key, Icon, card }) => (
            <li key={key} className={cx('flex items-center gap-3.5 rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-4 py-3.5 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)]', card)}>
              <Icon className="size-[3rem] shrink-0" />
              <div className="min-w-0">
                <div className="text-[1.02rem] font-extrabold tracking-tight text-[#2a1454]">{t(`budgets.feature.${key}`)}</div>
                <div className="mt-0.5 text-[0.85rem] text-[#3e3556]">{t(`budgets.feature.${key}Body`)}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-white/80 bg-[#e5effc]/85 px-4 py-2.5 text-[0.98rem] text-[#1f4e94]">
          <Info className="size-5 shrink-0 text-[#2f6fd1]" strokeWidth={2} />
          {t('budgets.privacy')}
        </div>

        {/* Month + filters + add */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <button type="button" aria-label={t('common.back')} onClick={() => go(-1)} className={cx(pill, pillWhite, 'w-12 !px-0')}>
              <ChevronLeft className="flip-rtl size-5" strokeWidth={2.4} />
            </button>
            <span className={cx(pill, pillWhite, 'min-w-[12rem] gap-2.5 px-5 text-[1.05rem] font-extrabold hover:bg-white')}>
              <CalendarDays className="size-5" strokeWidth={2} />
              {new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' }).format(cursor)}
            </span>
            <button type="button" aria-label={t('common.next')} onClick={() => go(1)} className={cx(pill, pillWhite, 'w-12 !px-0')}>
              <ChevronRight className="flip-rtl size-5" strokeWidth={2.4} />
            </button>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-3">
            {(households.data?.length ?? 0) > 0 && (
              <div className="relative">
                <select aria-label={t('nav.households')} value={householdId} onChange={(e) => setHouseholdId(e.target.value)} className={cx(pill, pillWhite, 'appearance-none ps-5 pe-11 text-[0.95rem]')}>
                  <option value="">{t('common.personal')}</option>
                  {(households.data ?? []).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" />
              </div>
            )}
            <div className="relative">
              <Tag className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" strokeWidth={2} />
              <select aria-label={t('common.category')} value={cat} onChange={(e) => setCat(e.target.value)} className={cx(pill, pillWhite, 'w-56 appearance-none ps-12 pe-11 text-[0.98rem] font-semibold')}>
                <option value="">{t('tasks.allCategories')}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" />
            </div>
            <button type="button" onClick={add} className={cx(pill, pillCta)}>
              <Plus className="size-5" strokeWidth={2.2} />
              {t('budgets.addLine')}
            </button>
          </div>
        </div>

        {lines.length > 0 && (
          <div className="mb-5 grid grid-cols-3 gap-3.5">
            {[
              ['planned', planned, 'from-[#f8f4ff] to-[#ebe0fc]', 'text-[#2a1454]'],
              ['spent', spent, 'from-[#fff6f9] to-[#fde3ee]', spent > planned ? 'text-[#dc2626]' : 'text-[#2a1454]'],
              ['left', planned - spent, 'from-[#f3fbf5] to-[#dcf3e3]', planned - spent < 0 ? 'text-[#dc2626]' : 'text-[#15803d]'],
            ].map(([k, v, bg, tone]) => (
              <div key={k as string} className={cx('rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-4 py-3.5 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)]', bg as string)}>
                <div className="text-sm font-semibold text-[#4e4566]">{t(`budgets.${k}`)}</div>
                <div className={cx('mt-1 text-xl font-extrabold tabular-nums sm:text-2xl', tone as string)}>{fmt.money(v as number, currency)}</div>
              </div>
            ))}
          </div>
        )}

        {q.isLoading && <LoadingBlock />}
        <ErrorNotice error={q.error} onRetry={q.refetch} />
        {!q.isLoading && !q.error && all.length === 0 && (
          <div className="relative flex flex-col items-center gap-6 overflow-hidden rounded-[1.75rem] border border-white bg-surface/85 px-6 py-8 text-center shadow-[0_16px_40px_-22px_rgb(70_35_120/0.35)] backdrop-blur-sm md:flex-row md:gap-0 md:px-10 md:py-4 md:text-start">
            <svg aria-hidden viewBox="0 0 800 100" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-20 w-full">
              <path d="M0 70C160 30 300 90 460 64 600 42 700 30 800 44V100H0Z" fill="#f1e6fb" fillOpacity="0.8" />
            </svg>
            <PlanArt className="relative h-52 w-auto max-w-full shrink-0 md:h-[14.5rem] md:flex-1" />
            <div aria-hidden className="relative hidden h-44 w-px shrink-0 bg-[#e5dcef] md:mx-9 md:block" />
            <div className="relative flex flex-col items-center md:flex-1 md:items-start">
              <h2 className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#2a1454]">{t('budgets.empty')}</h2>
              <p className="mt-2 max-w-[26rem] text-[1.05rem] leading-relaxed text-[#3a2f57]">{t('budgets.emptyBody')}</p>
              <button type="button" onClick={add} className={cx(pill, pillCta, 'mt-6 h-[3.3rem] px-9 text-[1.05rem]')}>
                <Plus className="size-5" strokeWidth={2.2} />
                {t('budgets.addLine')}
              </button>
            </div>
          </div>
        )}
        <div className="space-y-3">
          {lines.map((l) => {
            const p = Number(l.plannedAmount);
            const s = Number(l.spentAmount);
            const pct = p > 0 ? Math.min(100, Math.round((s / p) * 100)) : 0;
            return (
              <div key={l.id} className="rounded-[1.3rem] border border-white bg-surface/90 px-4 py-3.5 shadow-[0_10px_26px_-16px_rgb(70_35_120/0.4)]">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fde3ee] to-[#f1e4fd]">
                    <Tag className="size-5 text-[#ec2f6b]" strokeWidth={2.2} />
                  </span>
                  <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setForm({ id: l.id, category: l.category, plannedAmount: String(p), spentAmount: String(s), note: l.note ?? '', currency: l.currency })}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-bold text-[#2a1454]">{l.category}</span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-[#4e4566]">
                        {fmt.money(s, l.currency)} / {fmt.money(p, l.currency)}
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#efe8f8]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className={cx('h-full rounded-full', s > p ? 'bg-[#ef4444]' : pct > 80 ? 'bg-gradient-to-r from-[#f59e0b] to-[#fb8a24]' : 'bg-gradient-to-r from-[#8b5cf6] to-[#e81ca8]')} style={{ width: `${pct}%` }} />
                    </div>
                    {l.note && <div className="mt-1.5 text-sm text-[#4e4566]">{l.note}</div>}
                  </button>
                  <button
                    type="button"
                    aria-label={t('common.delete')}
                    onClick={async () => {
                      if (await confirm({ title: t('common.delete'), body: l.category, danger: true })) remove.mutate(l.id);
                    }}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-[#8e83a8] hover:bg-[#fdecef] hover:text-[#dc2626]"
                  >
                    <Trash2 className="size-[1.1rem]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <BudgetDialog
        value={form}
        onClose={() => setForm(null)}
        onSave={async (f) => {
          const body = { category: f.category.trim(), plannedAmount: Number(f.plannedAmount), spentAmount: f.spentAmount === '' ? undefined : Number(f.spentAmount), note: f.note.trim() || undefined, currency: f.currency };
          if (f.id) await api.patch(`/v1/budgets/${f.id}`, body);
          else await api.post('/v1/budgets', { ...body, month, householdId: householdId || undefined });
          refresh();
        }}
      />
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

function BudgetBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f2e9fc] via-[#f6effc] to-[#f4eafb]" />
      <div className="absolute -top-24 right-[14%] h-[19rem] w-[32rem] rounded-full bg-[radial-gradient(ellipse,rgb(253_218_200/0.9),rgb(250_220_236/0.35)_55%,transparent_72%)]" />
      <div className="absolute top-16 -right-16 h-56 w-[28rem] rounded-full bg-[#e8dcfb]/70 blur-3xl" />
      <div className="absolute bottom-0 left-[30%] size-80 rounded-full bg-[#efdff8]/60 blur-3xl" />
    </div>
  );
}

function ChartGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="bg-bars" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f43f5e" />
          <stop offset="1" stopColor="#fb923c" />
        </linearGradient>
      </defs>
      <rect x="5" y="22" width="8" height="13" rx="2" fill="url(#bg-bars)" />
      <rect x="16" y="14" width="8" height="21" rx="2" fill="url(#bg-bars)" />
      <rect x="27" y="5" width="8" height="30" rx="2" fill="url(#bg-bars)" />
    </svg>
  );
}

function TargetIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fcd3e2" />
      <circle cx="22" cy="26" r="13" fill="#fff" stroke="#ec2f6b" strokeWidth="2.8" />
      <circle cx="22" cy="26" r="8" fill="none" stroke="#f472b6" strokeWidth="2.6" />
      <circle cx="22" cy="26" r="3" fill="#ec2f6b" />
      <path d="M22 26 35 13M31 12h5v5" stroke="#ec2f6b" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function BarsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#e4d6fb" />
      <rect x="13" y="25" width="6" height="11" rx="1.5" fill="#7c3aed" />
      <rect x="21" y="18" width="6" height="18" rx="1.5" fill="#8b5cf6" />
      <rect x="29" y="12" width="6" height="24" rx="1.5" fill="#6d28d9" />
    </svg>
  );
}
function BellIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fde2bf" />
      <path d="M15 31h18l-2-3v-7a7 7 0 0 0-14 0v7z" fill="#fff" stroke="#f59e0b" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M21 34a3 3 0 0 0 6 0M24 12v2" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** Hero art: calendar with ticks, coin stacks, a purple ₹ money bag and leaves, with sun rays. */
function MoneyArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 200" className={className} aria-hidden>
      <defs>
        <linearGradient id="ma-coin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd75a" />
          <stop offset="1" stopColor="#f2a516" />
        </linearGradient>
        <linearGradient id="ma-bag" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a46cf5" />
          <stop offset="1" stopColor="#6d3fd6" />
        </linearGradient>
        <radialGradient id="ma-glow" cx="0.5" cy="0.9" r="0.7">
          <stop offset="0" stopColor="#ffd9c2" />
          <stop offset="1" stopColor="#ffd9c2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="190" cy="190" rx="170" ry="70" fill="url(#ma-glow)" />
      <path d="M58 30l14 16M44 60l22 2M88 10l4 22" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      {/* leaves */}
      <path d="M300 120c10-40 30-66 52-70-6 34-24 60-52 70zM296 150c26-16 52-18 62-6-16 14-40 16-62 6zM282 92c-2-30 10-56 30-66 4 28-8 52-30 66z" fill="#66bb3a" />
      {/* calendar */}
      <g transform="rotate(-6 180 100)">
        <rect x="108" y="34" width="150" height="140" rx="14" fill="#fff" stroke="#ece2f6" strokeWidth="2" />
        <path d="M108 48a14 14 0 0 1 14-14h122a14 14 0 0 1 14 14v18H108z" fill="#f2557e" />
        {[136, 166, 196, 226].map((x) => (
          <rect key={x} x={x - 4} y="24" width="8" height="22" rx="4" fill="#c2185b" />
        ))}
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={122 + c * 32} y={78 + r * 30} width="22" height="20" rx="4" fill="#ede5fb" />),
        )}
        {[0, 1].map((r) => (
          <g key={r}>
            <circle cx="133" cy={88 + r * 30} r="11" fill="#22c55e" />
            <path d={`M128 ${88 + r * 30}l4 4 7-8`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ))}
      </g>
      {/* coins */}
      {[0, 1, 2, 3].map((i) => (
        <g key={`a${i}`}>
          <ellipse cx="112" cy={182 - i * 11} rx="30" ry="9.5" fill="#e19a12" />
          <ellipse cx="112" cy={178 - i * 11} rx="30" ry="9.5" fill="url(#ma-coin)" />
        </g>
      ))}
      {[0, 1].map((i) => (
        <g key={`b${i}`}>
          <ellipse cx="74" cy={186 - i * 11} rx="26" ry="8.5" fill="#e19a12" />
          <ellipse cx="74" cy={182 - i * 11} rx="26" ry="8.5" fill="url(#ma-coin)" />
        </g>
      ))}
      {/* money bag */}
      <path d="M252 96c-6-10 0-20 10-18 6 2 14 2 20 0 10-2 16 8 10 18z" fill="#8b55e8" />
      <rect x="252" y="92" width="42" height="9" rx="4.5" fill="#f2b632" />
      <path d="M248 104c-30 16-40 54-22 74 10 10 30 12 46 12s36-2 46-12c18-20 8-58-22-74z" fill="url(#ma-bag)" />
      <text x="273" y="170" textAnchor="middle" fontSize="44" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
        ₹
      </text>
    </svg>
  );
}

/** Empty-state art: checklist clipboard with ticks, gold coin stack, purple calculator and leaves. */
function PlanArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 250" className={className} aria-hidden>
      <defs>
        <linearGradient id="pa-coin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd75a" />
          <stop offset="1" stopColor="#f2a516" />
        </linearGradient>
        <linearGradient id="pa-calc" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a46cf5" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <ellipse cx="170" cy="232" rx="140" ry="18" fill="#ead9f8" />
      <path d="M44 40l16 14M30 70l22 2M76 18l4 22" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      {/* leaves */}
      <path d="M60 180c-10-40 6-76 34-86 4 34-10 66-34 86zM48 210c-24-16-34-40-26-56 20 10 30 32 26 56z" fill="#66bb3a" />
      <path d="M262 140c6-36 26-60 50-62-4 30-22 54-50 62zM270 176c22-14 46-14 56-2-14 12-36 14-56 2z" fill="#7cc84a" />
      {/* clipboard */}
      <rect x="92" y="30" width="150" height="190" rx="14" fill="#a97cf2" />
      <rect x="102" y="42" width="130" height="170" rx="8" fill="#fff" />
      <rect x="138" y="18" width="58" height="26" rx="9" fill="#8b55e8" />
      <circle cx="167" cy="22" r="7" fill="#c9b1f8" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <circle cx="124" cy={74 + i * 34} r="11" fill="#22c55e" />
          <path d={`M119 ${74 + i * 34}l4 4 7-8`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="142" y={69 + i * 34} width="70" height="5" rx="2.5" fill="#d8cbf5" />
          <rect x="142" y={79 + i * 34} width="46" height="4" rx="2" fill="#ece5fb" />
        </g>
      ))}
      {/* coins */}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <ellipse cx="86" cy={226 - i * 11} rx="30" ry="9.5" fill="#e19a12" />
          <ellipse cx="86" cy={222 - i * 11} rx="30" ry="9.5" fill="url(#pa-coin)" />
        </g>
      ))}
      {/* calculator */}
      <g transform="rotate(8 250 180)">
        <rect x="206" y="120" width="88" height="104" rx="14" fill="url(#pa-calc)" />
        <rect x="216" y="130" width="68" height="24" rx="5" fill="#ede5fb" />
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={218 + c * 22} y={162 + r * 19} width="17" height="14" rx="4" fill={r === 2 && c === 2 ? '#f6b52f' : '#c9b1f8'} />),
        )}
      </g>
    </svg>
  );
}
