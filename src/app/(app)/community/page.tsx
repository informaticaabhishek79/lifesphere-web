'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Bookmark, Building2, ChevronDown, Lock, Mail, MapPin, Plus, Rss, Search, ShieldAlert, ShieldCheck, Sprout, Users, UsersRound } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { GroupDetail, GroupSummary, ModerationDecision, Post, PostKind } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, Card, CardBody, CardHeader, cx, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore } from '@/components/ui';
import { Checkbox, Input, Select, Textarea } from '@/components/form';
import { FormDialog, useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';
import { PostCard, POST_KINDS } from '@/components/community';

type Tab = 'feed' | 'groups' | 'invitations' | 'saved' | 'safety';

function Inner() {
  const { t } = useI18n();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'feed');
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
      {/* Navy banner with the neighbours photo fading in from the right */}
      <section className="relative mb-5 overflow-hidden rounded-[1.4rem] bg-gradient-to-r from-[#0d2a5c] via-[#0f3270] to-[#123a7c] shadow-[0_18px_40px_-22px_rgb(13_42_92/0.8)]">
        <img src="/images/community-hero.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-[58%] object-cover object-[50%_35%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0d2a5c] from-[42%] via-[#0d2a5c]/70 via-[52%] to-transparent to-[72%]" />
        <div className="relative max-w-[32rem] px-7 py-8 sm:py-9">
          <div className="flex items-center gap-4">
            <span className="flex size-[3.2rem] shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#ff7a3d] to-[#f05a22] text-white shadow-[0_8px_18px_-8px_rgb(240_90_34/0.9)]">
              <UsersRound className="size-7" strokeWidth={2} />
            </span>
            <h1 className="text-[2.4rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.7rem]">{t('nav.community')}</h1>
          </div>
          <p className="mt-4 text-[1.05rem] leading-relaxed text-[#dbe5f7]">{t('community.intro')}</p>
        </div>
      </section>

      <div role="tablist" className="mb-5 flex flex-wrap gap-1 rounded-2xl bg-[#e6ecf5] p-1.5">
        {tabs.map(([v, I, label, n]) => (
          <button
            key={v}
            role="tab"
            type="button"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={cx('relative inline-flex h-11 items-center gap-2.5 rounded-full px-5 text-[0.95rem] font-semibold transition', tab === v ? 'bg-[#0d2a5c] text-white shadow-[0_6px_14px_-6px_rgb(13_42_92/0.8)]' : 'text-[#1d2b45] hover:bg-white/70')}
          >
            <I className="size-[1.15rem]" strokeWidth={1.9} />
            {label}
            {n > 0 && <span aria-label={String(n)} className="absolute top-2 right-3 size-2 rounded-full bg-[#f05a22]" />}
          </button>
        ))}
      </div>
      {tab === 'feed' && <Feed onGroups={() => setTab('groups')} />}
      {tab === 'groups' && <Groups />}
      {tab === 'invitations' && <Invitations items={invites.data} />}
      {tab === 'saved' && <Saved />}
      {tab === 'safety' && <Safety />}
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

function Feed({ onGroups }: { onGroups: () => void }) {
  const { t, e } = useI18n();
  const qc = useQueryClient();
  const [kind, setKind] = useState('');
  const list = usePaged<Post>(['community', 'feed'], '/v1/community/feed', { kind: kind || undefined });
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative">
          <select aria-label={t('common.type')} value={kind} onChange={(ev) => setKind(ev.target.value)} className="h-12 w-72 max-w-full appearance-none rounded-xl border border-[#dbe3ee] bg-white ps-4 pe-10 text-[0.98rem] font-medium text-[#1d2b45] shadow-[0_4px_14px_-8px_rgb(13_42_92/0.35)] focus:border-[#2a6fe0] focus:outline-none">
            <option value="">{t('common.all')}</option>
            {POST_KINDS.map((k) => (
              <option key={k} value={k}>
                {e('postKind', k)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute end-3.5 top-1/2 size-5 -translate-y-1/2 text-[#1d2b45]" />
        </div>
        <button type="button" onClick={onGroups} className={cx(orangeBtn, 'ms-auto')}>
          <Plus className="size-5" strokeWidth={2.4} /> {t('community.joinOrCreate')}
        </button>
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} onRetry={list.refetch} />
      {!list.isLoading && !list.error && list.items.length === 0 && (
        <div className="grid items-center gap-6 overflow-hidden rounded-[1.4rem] border border-[#eef1f6] bg-gradient-to-r from-[#f6f8fc] to-[#fdf2ea] p-4 shadow-[0_14px_34px_-22px_rgb(13_42_92/0.4)] md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:p-5">
          <img src="/images/community-empty.jpg" alt="" className="h-56 w-full rounded-2xl object-cover md:h-[17rem]" />
          <div className="px-2 pb-2 md:px-3">
            <h2 className="text-[1.9rem] leading-tight font-extrabold text-[#0f2147]">{t('community.feedEmpty')}</h2>
            <p className="mt-2 text-[1.08rem] leading-relaxed text-[#2c3a55]">{t('community.feedEmptyBody')}</p>
            <button type="button" onClick={onGroups} className={cx(orangeBtn, 'mt-5')}>
              <UsersRound className="size-5" strokeWidth={2} /> {t('community.discoverGroups')}
            </button>
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  [Building2, 'building', 'text-[#2c3a55]'],
                  [MapPin, 'colony', 'text-[#f05a22]'],
                  [Sprout, 'interests', 'text-[#16a34a]'],
                  [Users, 'local', 'text-[#2c3a55]'],
                ] as const
              ).map(([I, k, tone]) => (
                <button key={k} type="button" onClick={onGroups} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-start text-[0.82rem] leading-tight text-[#2c3a55] shadow-[0_4px_12px_-8px_rgb(13_42_92/0.4)] hover:bg-[#f6f8fc]">
                  <I className={cx('size-5 shrink-0', tone)} strokeWidth={1.8} />
                  {t(`community.kindChip.${k}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="space-y-3">
        {list.items.map((p) => (
          <PostCard key={p.id} post={p} showGroup onChanged={() => qc.invalidateQueries({ queryKey: ['community'] })} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </>
  );
}

const orangeBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ff7a3d] to-[#f05a22] px-6 text-[1rem] font-bold text-white shadow-[0_10px_22px_-10px_rgb(240_90_34/0.9)] transition hover:brightness-105';

function Groups() {
  const { t, e } = useI18n();
  const { me } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [nearby, setNearby] = useState(!!me.profile.locality);
  useEffect(() => {
    const id = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = usePaged<GroupSummary>(['community', 'groups'], '/v1/community/groups', { search: q || undefined, mine: mine ? 'true' : undefined, localityId: nearby && me.profile.locality ? me.profile.locality.id : undefined });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', description: '', visibility: 'public', category: '', localityId: me.profile.locality?.id ?? '', postingPolicy: 'all_members', rules: '' });
  const localities = useLocalities();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute top-3.5 start-3 size-4 text-muted" />
          <Input aria-label={t('common.search')} placeholder={t('community.searchGroups')} value={search} onChange={(ev) => setSearch(ev.target.value)} className="ps-9" />
        </div>
        <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
          {t('community.newGroup')}
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap gap-5">
        <Checkbox label={t('community.myGroups')} checked={mine} onChange={setMine} />
        {me.profile.locality && <Checkbox label={t('community.nearMe', { place: me.profile.locality.name })} checked={nearby} onChange={setNearby} />}
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('community.noGroups')} body={!me.profile.locality ? t('community.setLocality') : undefined} />}
      {list.items.length > 0 && (
        <List>
          {list.items.map((g) => (
            <ListItem
              key={g.id}
              href={`/community/groups/${g.id}`}
              leading={<span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">{g.visibility === 'public' ? <Users className="size-5" /> : <Lock className="size-5" />}</span>}
              title={g.name}
              subtitle={[g.localityName, t('households.memberCount', { count: g.memberCount }), g.description].filter(Boolean).join(' · ')}
              trailing={g.membership ? <StatusBadge group="membershipStatus" value={g.membership.status} /> : <Badge>{e('groupVisibility', g.visibility)}</Badge>}
            />
          ))}
        </List>
      )}
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('community.newGroup')}
        submitLabel={t('common.create')}
        size="lg"
        disabled={!f.name.trim()}
        onSubmit={async () => {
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
          router.push(`/community/groups/${g.id}`);
        }}
      >
        <Input label={t('common.name')} placeholder={t('community.groupNamePlaceholder')} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} maxLength={80} autoFocus />
        <Textarea label={t('common.description')} optional value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} rows={2} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('community.visibility')} value={f.visibility} onChange={(ev) => setF({ ...f, visibility: ev.target.value })} options={(['public', 'private', 'invite_only'] as const).map((v) => ({ value: v, label: e('groupVisibility', v) }))} />
          <Select label={t('community.whoCanPost')} value={f.postingPolicy} onChange={(ev) => setF({ ...f, postingPolicy: ev.target.value })} options={(['all_members', 'admins_only'] as const).map((v) => ({ value: v, label: e('postingPolicy', v) }))} />
          <Input label={t('common.category')} optional placeholder={t('community.categoryPlaceholder')} value={f.category} onChange={(ev) => setF({ ...f, category: ev.target.value })} />
          <Select label={t('settings.locality')} value={f.localityId} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} placeholder={t('common.none')} options={(localities.data ?? []).map((l) => ({ value: l.id, label: `${l.name}, ${l.city}` }))} />
        </div>
        <Textarea label={t('community.rules')} optional value={f.rules} onChange={(ev) => setF({ ...f, rules: ev.target.value })} rows={3} />
      </FormDialog>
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
