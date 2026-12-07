'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Compass, Loader2, MessageCircle, MessageCircleMore, Plus, Rss, Search, Send, Star, UserRound, Users, UsersRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { ClubRecommendation, GroupSummary, SocialPersonSummary, SocialPost } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, cx, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { Input, Textarea } from '@/components/form';
import { StatusBadge } from '@/components/status';
import { SocialPostCard } from '@/components/social';
import { RecommendedPeople } from '@/components/recommendations';
import { CLUB_CATEGORIES, CLUB_ICON, ClubDialog, clubPhoto } from '@/components/club-dialog';

// Clubs reuse Community's existing groups/posts/moderation infrastructure wholesale (same
// /v1/community/groups API, same group detail page) rather than a parallel schema — Discover is a
// different browsing surface and a deliberate, separate opt-in (socialEnabled), not a new backend.
// Clubs are interest-based, not neighbourhood-based, so they're never filtered by locality here.

export default function DiscoverPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();
  const enable = api.patch<{ socialEnabled: boolean }>;

  if (!me.preferences.socialEnabled) {
    return (
      <div className="max-w-xl">
        <PageHeader title={t('nav.discover')} />
        <Card>
          <CardBody className="space-y-4 py-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Compass className="size-6" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t('discover.enableTitle')}</h2>
            <p className="mx-auto max-w-sm text-sm text-muted">{t('discover.enableBody')}</p>
            <Button
              onClick={async () => {
                await enable('/v1/me/preferences', { socialEnabled: true });
                qc.invalidateQueries({ queryKey: ['me'] });
              }}
            >
              {t('discover.enableButton')}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <DiscoverTabs />;
}

type Tab = 'clubs' | 'feed' | 'people';

function DiscoverTabs() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('clubs');
  const tabs: [Tab, LucideIcon, string][] = [
    ['clubs', UsersRound, t('social.tabClubs')],
    ['feed', Rss, t('social.tabFeed')],
    ['people', UserRound, t('social.tabPeople')],
  ];
  return (
    <div>
      {/* Full-bleed banner: neighbours photo on the right fading into the navy page, with an amber swoosh */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[17rem] overflow-hidden">
        <img src="/images/discover-hero.jpg" alt="" className="absolute top-0 right-0 hidden h-full w-[46%] object-cover object-[50%_28%] sm:block" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[54%] via-[#071226]/70 via-[60%] to-transparent to-[76%] max-sm:from-[#071226]/90 max-sm:via-[#071226]/85" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#071226]/85 to-transparent" />
        <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="absolute top-24 right-[36%] hidden h-36 w-[16%] lg:block">
          <path d="M0 190C220 180 420 120 600 0" stroke="#f6a623" strokeWidth="6" fill="none" />
          <path d="M40 198C260 186 440 132 600 24" stroke="#ffcf6e" strokeWidth="2" fill="none" opacity="0.5" />
        </svg>
      </div>

      <div className="relative z-10">
        <section className="flex items-start gap-4 pt-2">
          <span className="flex size-[4rem] shrink-0 items-center justify-center rounded-2xl border border-[#5a46b8] bg-gradient-to-br from-[#2d1f74] to-[#1d2a6e] text-[#cbbcff] shadow-[0_0_22px_-6px_rgb(124_92_255/0.9)]">
            <Compass className="size-9" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[2.5rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.8rem]">{t('nav.discover')}</h1>
            <p className="mt-3 max-w-[30rem] text-[1.02rem] leading-relaxed text-[#d6dbe8]">{t('discover.heroIntro')}</p>
            <span aria-hidden className="mt-3 block h-1 w-28 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#ffcf6e]" />
          </div>
        </section>

        <div role="tablist" aria-label={t('nav.discover')} className="mt-6 inline-flex max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-[#2a4470] bg-[#0c1a33]/85 p-1.5 shadow-[0_0_24px_-12px_rgb(47_140_255/0.7)] backdrop-blur-sm [scrollbar-width:none]">
          {tabs.map(([v, I, text]) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={cx(
                'inline-flex h-12 shrink-0 items-center gap-2 rounded-xl px-4 text-[1.02rem] font-semibold transition sm:gap-2.5 sm:px-8',
                tab === v ? 'bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.9)]' : 'text-[#dfe4ef] hover:bg-white/5',
              )}
            >
              <I className="size-5" strokeWidth={1.9} />
              {text}
            </button>
          ))}
        </div>
        <div className="mt-4 mb-6 h-px bg-gradient-to-r from-[#2a4470] via-[#2a4470]/50 to-transparent" />

        {tab === 'clubs' && <Clubs />}
        {tab === 'feed' && (
          <div className="max-w-3xl">
            <Feed />
          </div>
        )}
        {tab === 'people' && (
          <div className="max-w-3xl">
            <People />
          </div>
        )}
      </div>
    </div>
  );
}

function Feed() {
  const { t } = useI18n();
  const { me } = useSession();
  const [body, setBody] = useState('');
  const list = usePaged<SocialPost>(['social', 'feed'], '/v1/social/feed');
  const post = async () => {
    if (!body.trim()) return;
    await api.post('/v1/social/posts', { body: body.trim() });
    setBody('');
    list.refetch();
  };
  return (
    <div className="space-y-4">
      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-start gap-3">
            <Avatar name={me.profile.displayName} size="sm" />
            <Textarea
              aria-label={t('social.composerPlaceholder')}
              placeholder={t('social.composerPlaceholder')}
              value={body}
              onChange={(ev) => setBody(ev.target.value)}
              rows={2}
              maxLength={5000}
              fieldClassName="flex-1"
            />
          </div>
          <div className="flex justify-end">
            <Button icon={<Send className="size-4" />} disabled={!body.trim()} onClick={post}>
              {t('social.post')}
            </Button>
          </div>
        </CardBody>
      </Card>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('social.emptyFeed')} />}
      <div className="space-y-3">
        {list.items.map((p) => (
          <SocialPostCard key={p.id} post={p} onChanged={() => list.refetch()} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function People() {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = usePaged<SocialPersonSummary>(['social', 'people', q], '/v1/social/people', { search: q || undefined });
  return (
    <div>
      <RecommendedPeople onFollowed={() => list.refetch()} />
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-3.5 start-3 size-4 text-muted" />
        <Input aria-label={t('social.searchPeople')} placeholder={t('social.searchPeople')} value={search} onChange={(ev) => setSearch(ev.target.value)} className="ps-9" />
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<UserRound className="size-6" />} title={t('social.noPeople')} />}
      {list.items.length > 0 && (
        <List>
          {list.items.map((p) => (
            <ListItem key={p.userId} href={`/discover/people/${p.userId}`} leading={<Avatar name={p.displayName} />} title={p.displayName} subtitle={p.bio ?? undefined} />
          ))}
        </List>
      )}
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function useCompact() {
  const { tag } = useI18n();
  return useMemo(() => new Intl.NumberFormat(tag, { notation: 'compact', maximumFractionDigits: 1 }), [tag]);
}

/** Club card from the mockup: real photo with a category badge, name, description, members, posts and Join. */
function ClubCard({ club, onJoined, hint }: { club: { id: string; name: string; description: string | null; category: string | null; memberCount: number; postCount?: number; visibility?: string; membership?: GroupSummary['membership'] }; onJoined?: () => void; hint?: string }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const nf = useCompact();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const Icon = CLUB_ICON[club.category ?? ''] ?? MessageCircleMore;
  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/v1/community/groups/${club.id}/join`);
      qc.invalidateQueries({ queryKey: ['recommendations', 'clubs'] });
      qc.invalidateQueries({ queryKey: ['discover'] });
      onJoined?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div title={hint} className="group flex gap-4 rounded-2xl border border-[#24406e] bg-gradient-to-br from-[#0d1d3a] to-[#0a1630] p-2.5 shadow-[0_0_0_1px_rgb(47_140_255/0.06),0_0_26px_-14px_rgb(47_140_255/0.7)] transition hover:border-[#2f6ad0]">
      <Link href={`/community/groups/${club.id}`} className="relative h-[8.5rem] w-[8.5rem] shrink-0 overflow-hidden rounded-xl sm:h-[9.5rem] sm:w-[10.5rem]">
        <img src={clubPhoto(club.category)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        <span className="absolute right-1.5 bottom-1.5 flex size-11 items-center justify-center rounded-xl border border-[#8d6bff]/60 bg-gradient-to-br from-[#5b3fd6] to-[#3a2a9e] text-white shadow-[0_0_14px_-3px_rgb(124_92_255/0.9)]">
          <Icon className="size-6" strokeWidth={1.8} />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col py-1 pe-1.5">
        <Link href={`/community/groups/${club.id}`} className="line-clamp-1 text-[1.15rem] font-bold text-white hover:underline">
          {club.name}
        </Link>
        <p className="mt-1 line-clamp-2 text-[0.92rem] leading-snug text-[#c9d1e2]">{club.description || (club.category ? t(`discover.categories.${club.category}`) : '')}</p>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[0.88rem] text-[#dfe4ef]">
            <UsersRound className="size-4" strokeWidth={1.8} /> {t('discover.membersShort', { count: nf.format(club.memberCount) })}
          </span>
          {club.postCount != null && (
            <span className="inline-flex items-center gap-1.5 text-[0.88rem] text-[#dfe4ef]">
              <MessageCircle className="size-4" strokeWidth={1.8} /> {t('discover.postsShort', { count: nf.format(club.postCount) })}
            </span>
          )}
          <span className="ms-auto">
            {club.membership ? (
              <StatusBadge group="membershipStatus" value={club.membership.status} />
            ) : (
              <button type="button" onClick={join} disabled={busy} className="inline-flex h-10 min-w-[5.5rem] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#ffc94d] to-[#f5a70b] px-5 text-[0.98rem] font-bold text-[#1a1203] shadow-[0_8px_20px_-10px_rgb(246_166_35/0.9)] transition hover:brightness-105 disabled:opacity-70">
                {busy && <Loader2 className="size-4 animate-spin" />}
                {club.visibility && club.visibility !== 'public' ? t('community.askToJoin') : t('community.join')}
              </button>
            )}
          </span>
        </div>
        {error != null && <ErrorNotice error={error} className="mt-2" />}
      </div>
    </div>
  );
}

function Clubs() {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [mine, setMine] = useState(false);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const recs = useQuery({ queryKey: ['recommendations', 'clubs'], queryFn: () => api.get<{ items: ClubRecommendation[] }>('/v1/recommendations/clubs', { limit: 4 }) });
  const list = usePaged<GroupSummary>(['discover', 'clubs'], '/v1/community/groups', { search: q || undefined, category: category || undefined, mine: mine ? 'true' : undefined });
  const recItems = recs.data?.items ?? [];
  const chip = (on: boolean) => cx('inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[0.9rem] font-semibold transition', on ? 'border-[#4aa0ff] bg-[#1668e3] text-white' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]');

  return (
    <div>
      {(recs.isLoading || recItems.length > 0) && (
        <section className="mb-9">
          <div className="mb-4 flex items-start gap-3">
            <Star className="mt-1 size-8 shrink-0 text-[#ffc23c]" strokeWidth={1.8} />
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.7rem] leading-tight font-bold text-white">{t('discover.recommendedClubs')}</h2>
              <p className="mt-1 text-[0.95rem] text-[#c9d1e2]">{t('discover.intro')}</p>
            </div>
            <a href="#all-clubs" className="mt-2 inline-flex shrink-0 items-center gap-1.5 text-[1rem] font-semibold text-[#ffc23c] hover:underline">
              {t('discover.viewAll')} <ArrowRight className="size-5 rtl:rotate-180" />
            </a>
          </div>
          {recs.isLoading && <LoadingBlock />}
          <div className="grid gap-4 lg:grid-cols-2">
            {recItems.map((c) => (
              <ClubCard key={c.id} club={c} hint={c.reasons.map((r) => t(`discover.reasons.${r}`)).join(' · ')} onJoined={() => list.refetch()} />
            ))}
          </div>
        </section>
      )}

      <section id="all-clubs" className="scroll-mt-24">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="me-auto text-[1.4rem] font-bold text-white">{t('discover.allClubs')}</h2>
          <div className="relative min-w-[14rem] flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-[#9aa3b8]" />
            <input aria-label={t('common.search')} placeholder={t('discover.searchClubs')} value={search} onChange={(ev) => setSearch(ev.target.value)} className="h-11 w-full rounded-xl border border-[#2a4470] bg-[#0c1a33]/90 ps-11 pe-4 text-[0.95rem] text-white [color-scheme:dark] placeholder:text-[#7f8aa6] focus:border-[#4aa0ff] focus:outline-none" />
          </div>
          <button type="button" onClick={() => setCreating(true)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-5 font-bold text-[#1a1203] shadow-[0_10px_24px_-10px_rgb(246_166_35/0.9)] hover:brightness-105">
            <Plus className="size-5" strokeWidth={2.6} /> {t('discover.newClub')}
          </button>
        </div>
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button type="button" aria-pressed={mine} onClick={() => setMine(!mine)} className={chip(mine)}>
            {mine ? <Check className="size-4" strokeWidth={2.6} /> : <UsersRound className="size-4" />} {t('discover.myClubs')}
          </button>
          <span aria-hidden className="mx-1 w-px shrink-0 bg-[#2a4470]" />
          <button type="button" aria-pressed={category === ''} onClick={() => setCategory('')} className={chip(category === '')}>
            {t('discover.allCategories')}
          </button>
          {CLUB_CATEGORIES.map((c) => {
            const I = CLUB_ICON[c];
            return (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                <I className="size-4" /> {t(`discover.categories.${c}`)}
              </button>
            );
          })}
        </div>
        {list.isLoading && <LoadingBlock />}
        <ErrorNotice error={list.error} />
        {!list.isLoading && list.items.length === 0 && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#2f5a96] bg-[#0c1a33]/50 px-6 py-10 text-center">
            <img src={clubPhoto(category || 'general')} alt="" className="h-28 w-40 rounded-xl object-cover ring-1 ring-[#2a4470]" />
            <h3 className="mt-4 text-[1.2rem] font-bold text-white">{t('discover.noClubs')}</h3>
            <button type="button" onClick={() => setCreating(true)} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-5 font-bold text-[#1a1203]">
              <Plus className="size-5" strokeWidth={2.6} /> {t('discover.newClub')}
            </button>
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {list.items.map((g) => (
            <ClubCard key={g.id} club={g} onJoined={() => list.refetch()} />
          ))}
        </div>
        <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
      </section>
      <ClubDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
