'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { SharedStoryEntry, StoryEntry, StoryEntryVisibility } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, LoadingBlock, LoadMore, PageHeader, Tabs } from '@/components/ui';
import { CheckboxGroup, Select, Textarea, Input } from '@/components/form';
import { FormDialog } from '@/components/dialog';

// LifeStories (Phase 5) — a private-by-default journal, optionally shared with chosen followers.
// Gated on the same socialEnabled opt-in as the rest of Discover for UI consistency, even though
// plain private journaling needs no opt-in on the API side (see stories.ts's doc comment) — sharing
// depends entirely on the follow graph, which is the part that actually needs Discover turned on.
export default function StoriesPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();

  if (!me.preferences.socialEnabled) {
    return (
      <div className="max-w-xl">
        <PageHeader title={t('nav.stories')} />
        <Card>
          <CardBody className="space-y-4 py-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <BookOpen className="size-6" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t('nav.stories')}</h2>
            <p className="mx-auto max-w-sm text-sm text-muted">{t('stories.intro')}</p>
            <Button
              onClick={async () => {
                await api.patch('/v1/me/preferences', { socialEnabled: true });
                qc.invalidateQueries({ queryKey: ['me'] });
              }}
            >
              {t('settings.socialEnabled')}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <StoriesTabs />;
}

type Tab = 'mine' | 'shared';

function StoriesTabs() {
  const { t } = useI18n();
  const { me } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('mine');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<{ title: string; body: string; visibility: StoryEntryVisibility; shareWithUserIds: string[] }>({ title: '', body: '', visibility: 'private', shareWithUserIds: [] });
  const followers = usePaged<{ userId: string; displayName: string }>(['social', 'people', me.id, 'followers'], `/v1/social/people/${me.id}/followers`, {}, { enabled: f.visibility === 'shared' });

  return (
    <div className="max-w-3xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={t('nav.stories')} description={t('stories.intro')} />
        <Button
          icon={<Plus className="size-4" />}
          onClick={() => {
            setF({ title: '', body: '', visibility: 'private', shareWithUserIds: [] });
            setOpen(true);
          }}
        >
          {t('stories.newEntry')}
        </Button>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        className="mb-4"
        tabs={[
          { value: 'mine', label: t('stories.tabMine') },
          { value: 'shared', label: t('stories.tabShared') },
        ]}
      />
      {tab === 'mine' && <MyEntries />}
      {tab === 'shared' && <SharedWithMe />}

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('stories.newEntry')}
        submitLabel={t('common.create')}
        size="lg"
        disabled={!f.body.trim()}
        onSubmit={async () => {
          await api.post('/v1/stories', {
            title: f.title.trim() || undefined,
            body: f.body.trim(),
            visibility: f.visibility,
            shareWithUserIds: f.visibility === 'shared' ? f.shareWithUserIds : undefined,
          });
          qc.invalidateQueries({ queryKey: ['stories'] });
          setOpen(false);
        }}
      >
        <Input label={t('stories.titleOptional')} value={f.title} onChange={(ev) => setF({ ...f, title: ev.target.value })} maxLength={140} autoFocus />
        <Textarea label={t('stories.body')} value={f.body} onChange={(ev) => setF({ ...f, body: ev.target.value })} rows={6} maxLength={20000} />
        <Select
          label={t('stories.visibility')}
          value={f.visibility}
          onChange={(ev) => setF({ ...f, visibility: ev.target.value as StoryEntryVisibility, shareWithUserIds: [] })}
          options={[
            { value: 'private', label: t('stories.visibilityPrivate') },
            { value: 'shared', label: t('stories.visibilityShared') },
          ]}
        />
        {f.visibility === 'shared' &&
          (followers.items.length ? (
            <CheckboxGroup label={t('stories.shareWith')} options={followers.items.map((u) => ({ value: u.userId, label: u.displayName }))} value={f.shareWithUserIds} onChange={(v) => setF({ ...f, shareWithUserIds: v })} />
          ) : (
            !followers.isLoading && <p className="text-sm text-muted">{t('stories.noFollowersYet')}</p>
          ))}
      </FormDialog>
    </div>
  );
}

function EntryPreview({ entry }: { entry: StoryEntry }) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/stories/${entry.id}`} className="font-semibold hover:underline">
          {entry.title || t('stories.untitled')}
        </Link>
        <Badge tone={entry.visibility === 'shared' ? 'brand' : 'neutral'}>{entry.visibility === 'shared' ? t('stories.visibilityShared') : t('stories.visibilityPrivate')}</Badge>
        {entry.editedAt && <span className="text-xs text-muted">· {t('stories.edited')}</span>}
      </div>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{entry.body}</p>
    </>
  );
}

function MyEntries() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const list = usePaged<StoryEntry>(['stories', 'mine'], '/v1/stories/mine');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<BookOpen className="size-6" />} title={t('stories.noEntries')} />}
      <div className="space-y-3">
        {list.items.map((entry) => (
          <Card key={entry.id}>
            <CardBody>
              <EntryPreview entry={entry} />
              <p className="mt-1 text-xs text-muted">{fmt.dateTime(entry.createdAt)}</p>
            </CardBody>
          </Card>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function SharedWithMe() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const list = usePaged<SharedStoryEntry>(['stories', 'shared-with-me'], '/v1/stories/shared-with-me');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('stories.noSharedEntries')} />}
      <div className="space-y-3">
        {list.items.map((entry) => (
          <Card key={entry.id}>
            <CardBody className="flex items-start gap-3">
              <Avatar name={entry.authorName} />
              <div className="min-w-0 flex-1">
                <EntryPreview entry={entry} />
                <p className="mt-1 text-xs text-muted">
                  {t('stories.by')} {entry.authorName} · {fmt.dateTime(entry.createdAt)}
                </p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}
