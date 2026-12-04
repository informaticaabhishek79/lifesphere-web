'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserX, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { StoryEntry, StoryEntryShare, StoryEntryVisibility } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { CheckboxGroup, Input, Select, Textarea } from '@/components/form';
import { FormDialog, useConfirm } from '@/components/dialog';

export default function StoryEntryDetailPage() {
  const { entryId } = useParams<{ entryId: string }>();
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const router = useRouter();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [addingShares, setAddingShares] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  const q = useQuery({ queryKey: ['stories', entryId], queryFn: () => api.get<StoryEntry & { authorName?: string }>(`/v1/stories/${entryId}`) });
  const isAuthor = !!q.data && q.data.authorId === me.id;
  const shares = usePaged<StoryEntryShare>(['stories', entryId, 'shares'], `/v1/stories/${entryId}/shares`, {}, { enabled: isAuthor });
  const followers = usePaged<{ userId: string; displayName: string }>(['social', 'people', me.id, 'followers'], `/v1/social/people/${me.id}/followers`, {}, { enabled: addingShares });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['stories', entryId] });
    qc.invalidateQueries({ queryKey: ['stories', entryId, 'shares'] });
    qc.invalidateQueries({ queryKey: ['stories'] });
  };
  const remove = useAction(() => api.del(`/v1/stories/${entryId}`), {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stories'] });
      router.push('/stories');
    },
  });
  const removeShare = useAction((userId: string) => api.del(`/v1/stories/${entryId}/shares/${userId}`), { onSuccess: refresh });
  const addShares = useAction(() => api.post(`/v1/stories/${entryId}/shares`, { userIds: picked }), {
    onSuccess: () => {
      refresh();
      setAddingShares(false);
      setPicked([]);
    },
  });

  if (q.isLoading) return <LoadingBlock />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const entry = q.data!;
  const alreadyShared = new Set(shares.items.map((s) => s.userId));
  const pickableFollowers = followers.items.filter((f) => !alreadyShared.has(f.userId));

  return (
    <div className="max-w-2xl">
      <PageHeader title={entry.title || t('stories.untitled')} />
      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={entry.visibility === 'shared' ? 'brand' : 'neutral'}>{entry.visibility === 'shared' ? t('stories.visibilityShared') : t('stories.visibilityPrivate')}</Badge>
            <span className="text-xs text-muted">
              {fmt.dateTime(entry.createdAt)}
              {entry.editedAt ? ` · ${t('stories.edited')}` : ''}
            </span>
          </div>
          <p className="whitespace-pre-wrap text-sm text-ink">{entry.body}</p>

          {isAuthor && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                {t('common.edit')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={remove.isPending}
                onClick={async () => {
                  if (await confirm({ title: t('stories.confirmDeleteTitle'), body: t('stories.confirmDeleteBody'), danger: true })) remove.mutate();
                }}
              >
                {t('stories.deleteEntry')}
              </Button>
            </div>
          )}
        </CardBody>
      </Card>

      {isAuthor && (
        <>
          <div className="mb-2 mt-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-ink">{t('stories.sharedWith')}</h2>
            {entry.visibility === 'shared' && (
              <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setAddingShares(true)}>
                {t('stories.addPeople')}
              </Button>
            )}
          </div>
          {shares.isLoading && <LoadingBlock />}
          <ErrorNotice error={shares.error} />
          {!shares.isLoading && shares.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('stories.noSharedEntries')} />}
          {shares.items.length > 0 && (
            <List>
              {shares.items.map((s) => (
                <ListItem
                  key={s.userId}
                  leading={<Avatar name={s.displayName} />}
                  title={s.displayName}
                  trailing={
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<UserX className="size-4" />}
                      onClick={async () => {
                        if (await confirm({ title: t('stories.confirmRemoveShareTitle'), body: t('stories.confirmRemoveShareBody') })) removeShare.mutate(s.userId);
                      }}
                    >
                      {t('stories.removeShare')}
                    </Button>
                  }
                />
              ))}
            </List>
          )}
          <LoadMore hasMore={shares.hasMore} loading={shares.loadingMore} onClick={shares.loadMore} />
        </>
      )}

      {isAuthor && <EditEntryDialog open={editing} onClose={() => setEditing(false)} entry={entry} entryId={entryId} onSaved={refresh} />}

      <FormDialog
        open={addingShares}
        onClose={() => {
          setAddingShares(false);
          setPicked([]);
        }}
        title={t('stories.addPeople')}
        submitLabel={t('stories.addPeople')}
        disabled={!picked.length}
        onSubmit={() => addShares.mutate()}
      >
        {followers.isLoading && <LoadingBlock />}
        {!followers.isLoading && pickableFollowers.length === 0 && <p className="text-sm text-muted">{t('stories.noFollowersYet')}</p>}
        {pickableFollowers.length > 0 && <CheckboxGroup label={t('stories.shareWith')} options={pickableFollowers.map((u) => ({ value: u.userId, label: u.displayName }))} value={picked} onChange={setPicked} />}
      </FormDialog>
    </div>
  );
}

function EditEntryDialog({ open, onClose, entry, entryId, onSaved }: { open: boolean; onClose: () => void; entry: StoryEntry; entryId: string; onSaved: () => void }) {
  const { t } = useI18n();
  const [f, setF] = useState({ title: entry.title ?? '', body: entry.body, visibility: entry.visibility as StoryEntryVisibility });
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={t('common.edit')}
      submitLabel={t('common.save')}
      size="lg"
      disabled={!f.body.trim()}
      onSubmit={async () => {
        await api.patch(`/v1/stories/${entryId}`, { title: f.title.trim() || undefined, body: f.body.trim(), visibility: f.visibility });
        onSaved();
        onClose();
      }}
    >
      <Input label={t('stories.titleOptional')} value={f.title} onChange={(ev) => setF({ ...f, title: ev.target.value })} maxLength={140} autoFocus />
      <Textarea label={t('stories.body')} value={f.body} onChange={(ev) => setF({ ...f, body: ev.target.value })} rows={6} maxLength={20000} />
      <Select
        label={t('stories.visibility')}
        value={f.visibility}
        onChange={(ev) => setF({ ...f, visibility: ev.target.value as StoryEntryVisibility })}
        options={[
          { value: 'private', label: t('stories.visibilityPrivate') },
          { value: 'shared', label: t('stories.visibilityShared') },
        ]}
      />
    </FormDialog>
  );
}
