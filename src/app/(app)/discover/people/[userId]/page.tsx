'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { Ban } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import type { SocialPost, SocialProfile } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, EmptyState, ErrorNotice, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { FollowButton, SocialPostCard } from '@/components/social';

export default function SocialProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const q = useQuery({ queryKey: ['social', 'profile', userId], queryFn: () => api.get<SocialProfile>(`/v1/social/people/${userId}`) });
  const posts = usePaged<SocialPost>(['social', 'userPosts', userId], `/v1/social/people/${userId}/posts`, {}, { enabled: !!q.data });
  const block = useAction(() => api.put(`/v1/community/blocks/${userId}`), { success: t('community.blockedDone') });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['social'] });
    q.refetch();
  };

  if (q.isLoading) return <LoadingBlock rows={3} />;
  if (q.error || !q.data) return <ErrorNotice error={q.error} onRetry={q.refetch} />;
  const p = q.data;

  return (
    <div className="max-w-2xl">
      <PageHeader back={{ href: '/discover', label: t('nav.discover') }} title={p.displayName} />
      <div className="space-y-4">
        <Card>
          <CardBody className="space-y-3">
            <div className="flex items-start gap-4">
              <Avatar name={p.displayName} size="lg" />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-semibold text-ink">{p.displayName}</h2>
                {p.bio && <p className="mt-1 text-sm text-muted">{p.bio}</p>}
                <p className="mt-2 text-sm text-muted">
                  {t('social.followers', { count: p.followerCount })} · {t('social.following', { count: p.followingCount })}
                </p>
              </div>
              {!p.isSelf && (
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <FollowButton userId={p.userId} following={p.youFollow} onChanged={refresh} />
                  <button
                    type="button"
                    onClick={async () => {
                      if (await confirm({ title: t('community.blockTitle', { name: p.displayName }), body: t('community.blockBody') })) block.mutate();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-danger"
                  >
                    <Ban className="size-3.5" /> {t('community.block')}
                  </button>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
        {posts.isLoading && <LoadingBlock />}
        {!posts.isLoading && posts.items.length === 0 && <EmptyState title={t('social.noPosts')} />}
        <div className="space-y-3">
          {posts.items.map((post) => (
            <SocialPostCard key={post.id} post={post} onChanged={() => posts.refetch()} />
          ))}
        </div>
        <LoadMore hasMore={posts.hasMore} loading={posts.loadingMore} onClick={posts.loadMore} />
      </div>
    </div>
  );
}
