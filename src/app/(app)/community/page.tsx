'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Check, ChevronDown, Loader2, Lock, Mail, MapPin, Plus, Rss, Search, ShieldAlert, ShieldCheck, SquarePen, TriangleAlert, Users, UsersRound } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { GroupSummary, ModerationDecision, Post } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, CardHeader, cx, EmptyState, ErrorNotice, LoadingBlock, LoadMore } from '@/components/ui';
import { Textarea } from '@/components/form';
import { FormDialog, useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';
import { PostCard, POST_KINDS } from '@/components/community';
import { GroupDialog } from '@/components/group-dialog';

type Tab = 'feed' | 'groups' | 'invitations' | 'saved' | 'safety';

function Inner() {
  const { t } = useI18n();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'feed');
  const [creating, setCreating] = useState(false);
  const invites = useQuery({ queryKey: ['community', 'invitations'], queryFn: () => api.get<{ id: string; groupId: string; groupName: string; expiresAt: string }[]>('/v1/community/groups/invitations') });
  const tabs = [
    ['feed', Rss, t('community.feed'), 0],
    ['groups', UsersRound, t('community.groups'), 0],
    ['invitations', Mail, t('contacts.incoming'), invites.data?.length ?? 0],
    ['saved', Bookmark, t('community.saved'), 0],
    ['safety', ShieldCheck, t('community.safety'), 0],
  ] as const;
  return (
    <div>
      {/* Navy banner with the neighbours photo fading in from the right and an orange swoosh */}
      <section className="relative mb-3 overflow-hidden rounded-[1.4rem] bg-gradient-to-r from-[#0d2a5c] via-[#0f3270] to-[#123a7c] shadow-[0_18px_40px_-22px_rgb(13_42_92/0.8)]">
        <img src="/images/community-hero.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-[64%] object-cover object-[60%_30%]" />
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-[#0d2a5c] from-[38%] via-[#0d2a5c]/70 via-[48%] to-transparent to-[66%] sm:block" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0d2a5c]/95 to-[#0d2a5c]/60 sm:hidden" />
        <svg aria-hidden viewBox="0 0 600 120" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-20 w-[60%]">
          <path d="M120 120C300 118 440 90 600 0L600 18C450 100 320 120 120 120Z" fill="#f59e0b" opacity="0.95" />
        </svg>
        <div className="relative max-w-[30rem] px-7 py-5">
          <div className="flex items-center gap-4">
            <span className="flex size-[3.2rem] shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff7a3d] to-[#f05a22] text-white shadow-[0_8px_18px_-8px_rgb(240_90_34/0.9)]">
              <UsersRound className="size-7" strokeWidth={2} />
            </span>
            <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.5rem]">{t('nav.community')}</h1>
          </div>
          <p className="mt-3 text-[0.98rem] leading-relaxed text-[#dbe5f7]">{t('community.heroIntro')}</p>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-white/70 p-1.5 shadow-[0_6px_20px_-14px_rgb(13_42_92/0.5)]">
        <div role="tablist" className="-mx-1.5 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {tabs.map(([v, I, label, n]) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={cx('relative inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full px-5 text-[0.95rem] font-semibold transition', tab === v ? 'bg-[#0d2a5c] text-white shadow-[0_6px_14px_-6px_rgb(13_42_92/0.8)]' : 'text-[#1d2b45] hover:bg-[#eef2f8]')}
            >
              <I className="size-[1.15rem]" strokeWidth={1.9} />
              {label}
              {n > 0 && <span aria-label={String(n)} className="absolute top-2 right-3 size-2 rounded-full bg-[#f05a22]" />}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setTab('groups')} className={cx(orangeBtn, 'h-11 w-full rounded-full sm:w-auto')}>
          <Plus className="size-5" strokeWidth={2.4} /> {t('community.joinOrCreate')}
        </button>
      </div>
      {tab === 'feed' && <Feed onTab={setTab} onCreate={() => setCreating(true)} />}
      {tab === 'groups' && <Groups onCreate={() => setCreating(true)} />}
      {tab === 'invitations' && <Invitations items={invites.data} />}
      {tab === 'saved' && <Saved />}
      {tab === 'safety' && <Safety />}
      <GroupDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

/** Real photo for a group, picked from its category or name. */
function groupPhoto(g: { category?: string | null; name?: string | null }) {
  const s = `${g.category ?? ''} ${g.name ?? ''}`.toLowerCase();
  if (/market|shop|sale|sell|buy|bazaar|swap/.test(s)) return '/images/group-market.jpg';
  if (/fit|yoga|run|walk|jog|sport|gym|health|well|cycl|cricket|football/.test(s)) return '/images/group-fitness.jpg';
  if (/pet|dog|cat|animal|paw/.test(s)) return '/images/group-pets.jpg';
  if (/civic|street|light|safety|watch|water|road|garbage/.test(s)) return '/images/group-civic.jpg';
  if (/resident|apartment|society|building|colony|block|tower|flat|rwa|housing|residency/.test(s)) return '/images/group-residents.jpg';
  return '/images/group-people.jpg';
}

function Bolds({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i} className="font-bold text-[#0f2147]">{part}</b> : part))}</>;
}

const panel = 'rounded-[1.3rem] border border-[#eef1f6] bg-white p-4 sm:px-5 shadow-[0_14px_34px_-24px_rgb(13_42_92/0.45)]';
const viewAll = 'inline-flex items-center gap-1 text-[0.88rem] font-semibold text-[#1d2b45] hover:text-[#f05a22]';

function JoinButton({ g, className }: { g: GroupSummary; className?: string }) {
  const { t } = useI18n();
  const join = useAction(() => api.post(`/v1/community/groups/${g.id}/join`), { invalidate: [['community']] });
  if (g.membership) return <StatusBadge group="membershipStatus" value={g.membership.status} />;
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.preventDefault();
        join.mutate();
      }}
      disabled={join.isPending}
      className={cx('inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#fff1e6] px-4 text-[0.9rem] font-semibold text-[#e2580f] transition hover:bg-[#ffe3cc] disabled:opacity-60', className)}
    >
      {join.isPending && <Loader2 className="size-4 animate-spin" />}
      {g.visibility === 'public' ? t('community.join') : t('community.askToJoin')}
    </button>
  );
}

function GroupCard({ g, compact }: { g: GroupSummary; compact?: boolean }) {
  const { t, e } = useI18n();
  return (
    <Link href={`/community/groups/${g.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-[#eef1f6] bg-white shadow-[0_10px_26px_-20px_rgb(13_42_92/0.55)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-18px_rgb(13_42_92/0.55)]">
      <div className="relative">
        <img src={groupPhoto(g)} alt="" className={cx('w-full object-cover', compact ? 'h-[4.6rem]' : 'h-36')} />
        {!compact && g.visibility !== 'public' && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#0d2a5c]/85 px-2.5 py-1 text-[0.75rem] font-semibold text-white">
            <Lock className="size-3.5" /> {e('groupVisibility', g.visibility)}
          </span>
        )}
      </div>
      <div className={cx('flex flex-1 flex-col', compact ? 'p-2.5' : 'p-3.5')}>
        <div className={cx('font-bold leading-snug text-[#0f2147]', compact ? 'line-clamp-2 text-[0.95rem]' : 'line-clamp-1 text-[1.05rem]')}>{g.name}</div>
        {!compact && (g.localityName || g.description) && <div className="mt-0.5 line-clamp-2 text-[0.85rem] text-[#5a6782]">{[g.localityName, g.description].filter(Boolean).join(' · ')}</div>}
        <div className="mt-1 flex items-center gap-1.5 text-[0.85rem] text-[#3a4763]">
          <Users className="size-4" strokeWidth={1.8} /> {t('households.memberCount', { count: g.memberCount })}
        </div>
        <div className={cx('mt-auto', compact ? 'pt-2' : 'pt-3')}>
          <JoinButton g={g} className={cx('w-full', compact && 'h-8')} />
        </div>
      </div>
    </Link>
  );
}

function Feed({ onTab, onCreate }: { onTab: (t: Tab) => void; onCreate: () => void }) {
  const { t, e } = useI18n();
  const { me, fmt } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const [kind, setKind] = useState('');
  const list = usePaged<Post>(['community', 'feed'], '/v1/community/feed', { kind: kind || undefined });
  const recent = usePaged<Post>(['community', 'feed', 'recent'], '/v1/community/feed', {}, { limit: 5 });
  const locality = me.profile.locality;
  const nearby = usePaged<GroupSummary>(['community', 'groups', 'popular'], '/v1/community/groups', { localityId: locality?.id }, { limit: 12 });
  const mine = usePaged<GroupSummary>(['community', 'groups', 'mine'], '/v1/community/groups', { mine: 'true' }, { limit: 1 });
  const popular = [...nearby.items].sort((a, b) => Number(!!a.membership) - Number(!!b.membership) || b.memberCount - a.memberCount).slice(0, 4);
  const actions = [
    [SquarePen, 'post', 'bg-[#eaf2ff] text-[#1d63d8]', () => (mine.items[0] ? router.push(`/community/groups/${mine.items[0].id}`) : onTab('groups'))],
    [TriangleAlert, 'issue', 'bg-[#fdecec] text-[#e03131]', () => router.push('/civic')],
    [ShieldCheck, 'safety', 'bg-[#fff4e0] text-[#e98a0c]', () => onTab('safety')],
    [UsersRound, 'create', 'bg-[#f1ebff] text-[#7048e8]', onCreate],
  ] as const;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.5fr)]">
        <div className="space-y-4">
          <button type="button" onClick={() => onTab('groups')} className="group relative block h-48 w-full overflow-hidden rounded-[1.3rem] text-start shadow-[0_14px_34px_-22px_rgb(13_42_92/0.6)]">
            <img src="/images/community-empty.jpg" alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0a1a33]/85 via-[#0a1a33]/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 p-4">
              <MapPin className="size-6 shrink-0 text-white" strokeWidth={1.8} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[1.08rem] font-bold text-white">{locality ? locality.name : t('community.setYourLocality')}</div>
                <div className="text-[0.85rem] text-white/85">{t('community.networkLabel')}</div>
              </div>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0f2147]">
                <ArrowRight className="size-5" />
              </span>
            </div>
          </button>

          <section className={panel}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[1.15rem] font-bold text-[#0f2147]">{t('community.recentActivity')}</h2>
              {recent.items.length > 0 && (
                <a href="#all-posts" className={viewAll}>
                  {t('community.viewAll')} <ArrowRight className="size-4" />
                </a>
              )}
            </div>
            {recent.isLoading && <LoadingBlock />}
            {!recent.isLoading && recent.items.length === 0 && (
              <div className="flex items-center gap-3 rounded-xl bg-[#f6f8fc] p-4">
                <Rss className="size-6 shrink-0 text-[#f05a22]" />
                <div>
                  <div className="font-semibold text-[#0f2147]">{t('community.feedEmpty')}</div>
                  <div className="text-[0.88rem] text-[#5a6782]">{t('community.feedEmptyBody')}</div>
                </div>
              </div>
            )}
            <ul className="divide-y divide-[#eef1f6]">
              {recent.items.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <Link href={`/community/groups/${p.groupId}`} className="flex items-center gap-3 py-3 hover:opacity-90">
                    <Avatar name={p.author.displayName} />
                    <div className="min-w-0 flex-1 text-[0.88rem] leading-snug text-[#3a4763]">
                      <div className="line-clamp-2">
                        <Bolds text={t(p.kind === 'civic_info' ? 'community.civicIn' : 'community.postedIn', { name: `**${p.author.displayName}**`, group: `**${p.groupName ?? ''}**` })} />
                      </div>
                      {(p.title || p.body) && <div className="line-clamp-1 text-[#1d2b45]">“{p.title || p.body}”</div>}
                      <div className="text-[0.8rem] text-[#7a86a0]">{fmt.ago(p.createdAt)}</div>
                    </div>
                    <img src={p.kind === 'civic_info' ? '/images/group-civic.jpg' : groupPhoto({ name: p.groupName })} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          <section className={panel}>
            <h2 className="mb-3 text-[1.15rem] font-bold text-[#0f2147]">{t('community.quickActions')}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {actions.map(([I, k, tone, go]) => (
                <button key={k} type="button" onClick={go} className={cx('flex h-[4.8rem] flex-col items-center justify-center gap-2 rounded-2xl text-[0.95rem] font-medium text-[#1d2b45] transition hover:brightness-[0.97]', tone.split(' ')[0])}>
                  <I className={cx('size-7', tone.split(' ')[1])} strokeWidth={1.8} />
                  {t(`community.qa.${k}`)}
                </button>
              ))}
            </div>
          </section>

          <section className={panel}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[1.15rem] font-bold text-[#0f2147]">{locality ? t('community.popularNear') : t('community.popular')}</h2>
              <button type="button" onClick={() => onTab('groups')} className={viewAll}>
                {t('community.viewAll')} <ArrowRight className="size-4" />
              </button>
            </div>
            {nearby.isLoading && <LoadingBlock />}
            <ErrorNotice error={nearby.error} onRetry={nearby.refetch} />
            {!nearby.isLoading && popular.length === 0 && (
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#f6f8fc] p-4">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[#0f2147]">{t('community.noGroups')}</div>
                  {!locality && <div className="text-[0.88rem] text-[#5a6782]">{t('community.setLocality')}</div>}
                </div>
                <button type="button" onClick={onCreate} className={cx(orangeBtn, 'h-10 px-4 text-[0.92rem]')}>
                  <Plus className="size-4" /> {t('community.qa.create')}
                </button>
              </div>
            )}
            {popular.length > 0 && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {popular.map((g) => (
                  <GroupCard key={g.id} g={g} compact />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {(list.items.length > 0 || kind) && (
        <section id="all-posts" className="mt-7 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="me-auto text-[1.3rem] font-bold text-[#0f2147]">{t('community.allPosts')}</h2>
            <div className="relative">
              <select aria-label={t('common.type')} value={kind} onChange={(ev) => setKind(ev.target.value)} className="h-11 w-64 max-w-full appearance-none rounded-xl border border-[#dbe3ee] bg-white ps-4 pe-10 text-[0.95rem] font-medium text-[#1d2b45] shadow-[0_4px_14px_-8px_rgb(13_42_92/0.35)] focus:border-[#2a6fe0] focus:outline-none">
                <option value="">{t('common.all')}</option>
                {POST_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {e('postKind', k)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-3.5 top-1/2 size-5 -translate-y-1/2 text-[#1d2b45]" />
            </div>
          </div>
          {list.isLoading && <LoadingBlock />}
          <ErrorNotice error={list.error} onRetry={list.refetch} />
          {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Rss className="size-6" />} title={t('community.feedEmpty')} />}
          <div className="space-y-3">
            {list.items.map((p) => (
              <PostCard key={p.id} post={p} showGroup onChanged={() => qc.invalidateQueries({ queryKey: ['community'] })} />
            ))}
          </div>
          <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
        </section>
      )}
    </>
  );
}

const orangeBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ff7a3d] to-[#f05a22] px-6 text-[1rem] font-bold text-white shadow-[0_10px_22px_-10px_rgb(240_90_34/0.9)] transition hover:brightness-105';

function Groups({ onCreate }: { onCreate: () => void }) {
  const { t } = useI18n();
  const { me } = useSession();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [nearby, setNearby] = useState(!!me.profile.locality);
  useEffect(() => {
    const id = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = usePaged<GroupSummary>(['community', 'groups'], '/v1/community/groups', { search: q || undefined, mine: mine ? 'true' : undefined, localityId: nearby && me.profile.locality ? me.profile.locality.id : undefined });
  const pill = (on: boolean, set: (v: boolean) => void, label: string, I: typeof Users) => (
    <button type="button" aria-pressed={on} onClick={() => set(!on)} className={cx('inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.9rem] font-semibold transition', on ? 'border-[#0d2a5c] bg-[#0d2a5c] text-white' : 'border-[#dbe3ee] bg-white text-[#1d2b45] hover:bg-[#f6f8fc]')}>
      {on ? <Check className="size-4" strokeWidth={2.6} /> : <I className="size-4" />}
      {label}
    </button>
  );
  return (
    <>
      <div className={cx(panel, 'mb-5')}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute top-1/2 start-4 size-5 -translate-y-1/2 text-[#7a86a0]" />
            <input aria-label={t('common.search')} placeholder={t('community.searchGroups')} value={search} onChange={(ev) => setSearch(ev.target.value)} className="h-12 w-full rounded-xl border border-[#dbe3ee] bg-[#f8fafd] ps-12 pe-4 text-[0.98rem] text-[#1d2b45] focus:border-[#2a6fe0] focus:bg-white focus:outline-none" />
          </div>
          <button type="button" onClick={onCreate} className={orangeBtn}>
            <Plus className="size-5" strokeWidth={2.4} /> {t('community.newGroup')}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {pill(mine, setMine, t('community.myGroups'), UsersRound)}
          {me.profile.locality && pill(nearby, setNearby, t('community.nearMe', { place: me.profile.locality.name }), MapPin)}
        </div>
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && !list.error && list.items.length === 0 && (
        <div className="grid items-center gap-6 overflow-hidden rounded-[1.4rem] border border-[#eef1f6] bg-gradient-to-r from-[#f6f8fc] to-[#fdf2ea] p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-5">
          <img src="/images/community-empty.jpg" alt="" className="h-52 w-full rounded-2xl object-cover" />
          <div className="px-2 pb-2">
            <h2 className="text-[1.6rem] leading-tight font-extrabold text-[#0f2147]">{t('community.noGroups')}</h2>
            {!me.profile.locality && <p className="mt-2 text-[1rem] text-[#2c3a55]">{t('community.setLocality')}</p>}
            <button type="button" onClick={onCreate} className={cx(orangeBtn, 'mt-5')}>
              <Plus className="size-5" strokeWidth={2.4} /> {t('community.newGroup')}
            </button>
          </div>
        </div>
      )}
      {list.items.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.items.map((g) => (
            <GroupCard key={g.id} g={g} />
          ))}
        </div>
      )}
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </>
  );
}

function Invitations({ items }: { items?: { id: string; groupId: string; groupName: string; expiresAt: string }[] }) {
  const { t } = useI18n();
  const { fmt } = useSession();
  const respond = useAction(({ id, accept }: { id: string; accept: boolean }) => api.post(`/v1/community/groups/invitations/${id}/respond`, { accept }), { invalidate: [['community']] });
  if (!items?.length) return <EmptyState title={t('contacts.noIncoming')} />;
  return (
    <div className="space-y-3">
      {items.map((i) => (
        <Card key={i.id}>
          <CardBody className="flex flex-wrap items-center gap-3 pt-4">
            <div className="flex-1">
              <Link href={`/community/groups/${i.groupId}`} className="font-semibold hover:text-brand">
                {i.groupName}
              </Link>
              <div className="text-sm text-muted">{t('invite.expires', { date: fmt.date(i.expiresAt) })}</div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => respond.mutate({ id: i.id, accept: false })}>
              {t('common.decline')}
            </Button>
            <Button size="sm" onClick={() => respond.mutate({ id: i.id, accept: true })}>
              {t('common.accept')}
            </Button>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

function Saved() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const list = usePaged<Post>(['community', 'bookmarks'], '/v1/community/bookmarks');
  return (
    <>
      {list.isLoading && <LoadingBlock />}
      {!list.isLoading && list.items.length === 0 && <EmptyState title={t('community.noSaved')} />}
      <div className="space-y-3">
        {list.items.map((p) => (
          <PostCard key={p.id} post={p} onChanged={() => qc.invalidateQueries({ queryKey: ['community'] })} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </>
  );
}

function Safety() {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const blocks = useQuery({ queryKey: ['community', 'blocks'], queryFn: () => api.get<{ userId: string; displayName: string; createdAt: string }[]>('/v1/community/blocks') });
  const reports = useQuery({ queryKey: ['community', 'reports'], queryFn: () => api.get<{ id: string; targetType: string; reason: string; status: string; createdAt: string }[]>('/v1/community/reports') });
  const decisions = useQuery({ queryKey: ['community', 'decisions'], queryFn: () => api.get<ModerationDecision[]>('/v1/community/moderation-decisions') });
  const unblock = useAction((id: string) => api.del(`/v1/community/blocks/${id}`), { invalidate: [['community']] });
  const [appealFor, setAppealFor] = useState<ModerationDecision | null>(null);
  const [statement, setStatement] = useState('');
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader icon={<ShieldAlert className="size-5" />} title={t('community.decisions')} description={t('community.decisionsHint')} />
        <CardBody>
          {decisions.data?.length === 0 && <p className="text-sm text-muted">{t('community.noDecisions')}</p>}
          <ul className="divide-y divide-line">
            {decisions.data?.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {e('moderationAction', d.action)} · {e('reportTarget', d.targetType)}
                  </div>
                  <div className="text-sm text-muted">
                    {d.reason} · {fmt.date(d.createdAt)}
                    {d.expiresAt && ` · ${t('sharing.until', { date: fmt.date(d.expiresAt) })}`}
                  </div>
                </div>
                {d.appeal ? (
                  <StatusBadge group="appealStatus" value={d.appeal.status} />
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => { setStatement(''); setAppealFor(d); }}>
                    {t('community.appeal')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t('community.myReports')} />
        <CardBody>
          {reports.data?.length === 0 && <p className="text-sm text-muted">{t('common.emptyList')}</p>}
          <ul className="divide-y divide-line">
            {reports.data?.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="flex-1">
                  {e('reportTarget', r.targetType)} · {e('reportReason', r.reason)} · {fmt.date(r.createdAt)}
                </span>
                <StatusBadge group="reportStatus" value={r.status} />
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t('community.blocked')} description={t('community.blockedHint')} />
        <CardBody>
          {blocks.data?.length === 0 && <p className="text-sm text-muted">{t('community.noBlocked')}</p>}
          <ul className="divide-y divide-line">
            {blocks.data?.map((b) => (
              <li key={b.userId} className="flex items-center gap-3 py-2.5">
                <span className="flex-1 font-medium">{b.displayName}</span>
                <Button size="sm" variant="ghost" onClick={async () => { if (await confirm({ title: t('community.unblock'), body: b.displayName })) unblock.mutate(b.userId); }}>
                  {t('community.unblock')}
                </Button>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
      <FormDialog
        open={!!appealFor}
        onClose={() => setAppealFor(null)}
        title={t('community.appeal')}
        description={t('community.appealHint')}
        submitLabel={t('common.submit')}
        disabled={statement.trim().length < 10}
        onSubmit={async () => {
          await api.post(`/v1/community/moderation-decisions/${appealFor!.id}/appeal`, { statement: statement.trim() });
          qc.invalidateQueries({ queryKey: ['community', 'decisions'] });
        }}
      >
        <Textarea label={t('community.appealStatement')} value={statement} onChange={(ev) => setStatement(ev.target.value)} rows={4} maxLength={2000} autoFocus />
      </FormDialog>
    </div>
  );
}
