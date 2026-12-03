'use client';

import Link from 'next/link';
import { Heart, MessageCircle, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { SocialPost } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, Notice } from './ui';
import { useConfirm } from './dialog';
import { ReportButton } from './community';

/**
 * LifeSocial posts reuse Community's reporting UI (ReportButton → the same
 * /v1/community/reports endpoint) wholesale — one post/comment table, one report path.
 */
export function SocialPostCard({ post, onChanged, linkToDetail = true }: { post: SocialPost; onChanged: () => void; linkToDetail?: boolean }) {
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const confirm = useConfirm();
  const mine = post.authorId === me.id;
  const like = useAction(() => (post.likedByMe ? api.del(`/v1/social/posts/${post.id}/like`) : api.post(`/v1/social/posts/${post.id}/like`)), { onSuccess: onChanged });
  const del = useAction(() => api.del(`/v1/social/posts/${post.id}`), { onSuccess: onChanged });

  return (
    <Card>
      <CardBody className="space-y-3">
        <div className="flex items-start gap-3">
          <Avatar name={post.author.displayName} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link href={`/discover/people/${post.authorId}`} className="font-semibold hover:underline">
                {post.author.displayName}
              </Link>
              <span className="text-xs text-muted">{fmt.ago(post.createdAt)}</span>
            </div>
            {post.heldForReview && <Notice tone="warn" className="mt-2">{t('social.heldForReview')}</Notice>}
            {linkToDetail ? (
              <Link href={`/discover/posts/${post.id}`} className="mt-1 block whitespace-pre-wrap text-[0.95rem]">
                {post.body}
              </Link>
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-[0.95rem]">{post.body}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 ps-[3.25rem] text-sm text-muted">
          <button type="button" onClick={() => like.mutate()} className={`inline-flex items-center gap-1 font-semibold hover:text-danger ${post.likedByMe ? 'text-danger' : ''}`}>
            <Heart className="size-4" fill={post.likedByMe ? 'currentColor' : 'none'} /> {post.reactionCount}
          </button>
          {linkToDetail ? (
            <Link href={`/discover/posts/${post.id}`} className="inline-flex items-center gap-1 font-semibold hover:text-ink">
              <MessageCircle className="size-4" /> {post.commentCount}
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold">
              <MessageCircle className="size-4" /> {post.commentCount}
            </span>
          )}
          <span className="flex-1" />
          {mine ? (
            <button
              type="button"
              onClick={async () => {
                if (await confirm({ title: t('social.deletePost'), danger: true })) del.mutate();
              }}
              className="inline-flex items-center gap-1 font-semibold hover:text-danger"
            >
              <Trash2 className="size-4" /> {t('common.delete')}
            </button>
          ) : (
            <ReportButton targetType="post" targetId={post.id} />
          )}
        </div>
      </CardBody>
    </Card>
  );
}

export function FollowButton({ userId, following, onChanged }: { userId: string; following: boolean; onChanged: () => void }) {
  const { t } = useI18n();
  const action = useAction(() => (following ? api.del(`/v1/social/people/${userId}/follow`) : api.post(`/v1/social/people/${userId}/follow`)), { onSuccess: onChanged });
  return (
    <Button size="sm" variant={following ? 'secondary' : 'primary'} loading={action.isPending} onClick={() => action.mutate()}>
      {following ? t('social.unfollow') : t('social.follow')}
    </Button>
  );
}
