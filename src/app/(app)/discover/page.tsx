'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Compass, Lock, Plus, Search, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { GroupDetail, GroupSummary } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, Card, CardBody, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { Checkbox, Input, Select, Textarea } from '@/components/form';
import { FormDialog } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

// Clubs reuse Community's existing groups/posts/moderation infrastructure wholesale (same
// /v1/community/groups API, same group detail page) rather than a parallel schema — Discover is a
// different browsing surface and a deliberate, separate opt-in (socialEnabled), not a new backend.
// Clubs are interest-based, not neighbourhood-based, so they're never filtered by locality here.
const CLUB_CATEGORIES = ['music', 'dance', 'photography', 'gardening', 'cooking', 'books', 'yoga', 'walking', 'travel', 'theatreCinema', 'languageLearning', 'general'] as const;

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

  return <Clubs />;
}

function Clubs() {
  const { t, e } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [mine, setMine] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const list = usePaged<GroupSummary>(['discover', 'clubs'], '/v1/community/groups', { search: q || undefined, category: category || undefined, mine: mine ? 'true' : undefined });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', description: '', category: CLUB_CATEGORIES[0] as string, visibility: 'public' });

  return (
    <div className="max-w-3xl">
      <PageHeader title={t('nav.discover')} description={t('discover.intro')} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute top-3.5 start-3 size-4 text-muted" />
          <Input aria-label={t('common.search')} placeholder={t('discover.searchClubs')} value={search} onChange={(ev) => setSearch(ev.target.value)} className="ps-9" />
        </div>
        <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
          {t('discover.newClub')}
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap gap-5">
        <Checkbox label={t('discover.myClubs')} checked={mine} onChange={setMine} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setCategory('')}>
          <Badge tone={category === '' ? 'brand' : 'neutral'}>{t('discover.allCategories')}</Badge>
        </button>
        {CLUB_CATEGORIES.map((c) => (
          <button key={c} type="button" onClick={() => setCategory(c)}>
            <Badge tone={category === c ? 'brand' : 'neutral'}>{t(`discover.categories.${c}`)}</Badge>
          </button>
        ))}
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('discover.noClubs')} />}
      {list.items.length > 0 && (
        <List>
          {list.items.map((g) => (
            <ListItem
              key={g.id}
              href={`/community/groups/${g.id}`}
              leading={
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  {g.visibility === 'public' ? <Users className="size-5" /> : <Lock className="size-5" />}
                </span>
              }
              title={g.name}
              subtitle={[g.category ? t(`discover.categories.${g.category}`) : null, t('households.memberCount', { count: g.memberCount }), g.description].filter(Boolean).join(' · ')}
              trailing={g.membership ? <StatusBadge group="membershipStatus" value={g.membership.status} /> : <Badge>{e('groupVisibility', g.visibility)}</Badge>}
            />
          ))}
        </List>
      )}
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('discover.newClub')}
        submitLabel={t('common.create')}
        disabled={!f.name.trim()}
        onSubmit={async () => {
          const g = await api.post<GroupDetail>('/v1/community/groups', {
            name: f.name.trim(),
            description: f.description.trim() || undefined,
            visibility: f.visibility,
            category: f.category,
            postingPolicy: 'all_members',
          });
          qc.invalidateQueries({ queryKey: ['discover'] });
          router.push(`/community/groups/${g.id}`);
        }}
      >
        <Input label={t('common.name')} placeholder={t('discover.clubNamePlaceholder')} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} maxLength={80} autoFocus />
        <Textarea label={t('common.description')} optional value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} rows={2} />
        <Select label={t('discover.category')} value={f.category} onChange={(ev) => setF({ ...f, category: ev.target.value })} options={CLUB_CATEGORIES.map((c) => ({ value: c, label: t(`discover.categories.${c}`) }))} />
        <Select label={t('community.visibility')} value={f.visibility} onChange={(ev) => setF({ ...f, visibility: ev.target.value })} options={(['public', 'private', 'invite_only'] as const).map((v) => ({ value: v, label: e('groupVisibility', v) }))} />
      </FormDialog>
    </div>
  );
}
