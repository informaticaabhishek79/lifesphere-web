'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Handshake, UserRound, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { CompanionBrowseItem, CompanionIntent, CompanionMatch } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader, Tabs } from '@/components/ui';
import { InterestButton } from '@/components/companions';

// LifeCompanions (friendship/activity matching) is a separate, deliberate opt-in from Discover's
// socialEnabled — a materially higher-risk, stranger-messaging surface. Friendship/activity only:
// no dating mode, no swipe queue, no media in chat (see companions.service.ts on the API side).
export default function CompanionsPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();
  const enable = api.patch<{ companionEnabled: boolean }>;

  if (!me.preferences.companionEnabled) {
    return (
      <div className="max-w-xl">
        <PageHeader title={t('nav.companions')} />
        <Card>
          <CardBody className="space-y-4 py-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Handshake className="size-6" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t('companions.enableTitle')}</h2>
            <p className="mx-auto max-w-sm text-sm text-muted">{t('companions.enableBody')}</p>
            <Button
              onClick={async () => {
                await enable('/v1/me/preferences', { companionEnabled: true });
                qc.invalidateQueries({ queryKey: ['me'] });
              }}
            >
              {t('companions.enableButton')}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <CompanionsTabs />;
}

type Tab = 'browse' | 'matches';

function CompanionsTabs() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('browse');
  return (
    <div className="max-w-3xl">
      <PageHeader title={t('nav.companions')} description={t('companions.intro')} />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        className="mb-4"
        tabs={[
          { value: 'browse', label: t('companions.tabBrowse') },
          { value: 'matches', label: t('companions.tabMatches') },
        ]}
      />
      {tab === 'browse' && <Browse />}
      {tab === 'matches' && <Matches />}
    </div>
  );
}

function Browse() {
  const { t, e } = useI18n();
  const [intent, setIntent] = useState<CompanionIntent | ''>('');
  const list = usePaged<CompanionBrowseItem>(['companions', 'browse', intent], '/v1/companions/browse', { intent: intent || undefined });
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setIntent('')}>
          <Badge tone={intent === '' ? 'brand' : 'neutral'}>{t('discover.allCategories')}</Badge>
        </button>
        {(['friendship', 'activity'] as const).map((i) => (
          <button key={i} type="button" onClick={() => setIntent(i)}>
            <Badge tone={intent === i ? 'brand' : 'neutral'}>{t(`companions.intent${i === 'friendship' ? 'Friendship' : 'Activity'}`)}</Badge>
          </button>
        ))}
      </div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('companions.noPeople')} />}
      <div className="space-y-3">
        {list.items.map((p) => (
          <Card key={p.userId}>
            <CardBody className="flex items-start gap-3">
              <Avatar name={p.displayName} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/companions/people/${p.userId}`} className="font-semibold hover:underline">
                    {p.displayName}
                  </Link>
                  <Badge tone="neutral">{t(`companions.intent${p.intent === 'friendship' ? 'Friendship' : 'Activity'}`)}</Badge>
                </div>
                {p.bio && <p className="mt-1 text-sm text-muted">{p.bio}</p>}
                {p.interests.length > 0 && <p className="mt-1 text-xs text-muted">{p.interests.join(' · ')}</p>}
              </div>
              <InterestButton userId={p.userId} status={p.myInterestStatus} onChanged={() => list.refetch()} />
            </CardBody>
          </Card>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function Matches() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const list = usePaged<CompanionMatch>(['companions', 'matches'], '/v1/companions/matches');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<UserRound className="size-6" />} title={t('companions.noMatches')} />}
      {list.items.length > 0 && (
        <List>
          {list.items.map((m) => (
            <ListItem key={m.userId} href={`/companions/matches/${m.userId}`} leading={<Avatar name={m.displayName} />} title={m.displayName} subtitle={fmt.ago(m.matchedAt)} />
          ))}
        </List>
      )}
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}
