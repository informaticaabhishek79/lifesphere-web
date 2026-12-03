'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { SocialComment, SocialPost } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, ErrorNotice, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { Input } from '@/components/form';
import { SocialPostCard } from '@/components/social';
import { ReportButton } from '@/components/community';

export default function SocialPostPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['social', 'post', id], queryFn: () => api.get<SocialPost>(`/v1/social/posts/${id}`) });
  const comments = usePaged<SocialComment>(['social', 'comments', id], `/v1/social/posts/${id}/comments`, {}, { enabled: !!q.data });
  const [body, setBody] = useState('');
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['social'] });
    q.refetch();
  };
  const addComment = useAction(() => api.post<SocialComment>(`/v1/social/posts/${id}/comments`, { body: body.trim() }), {
    onSuccess: () => {
      setBody('');
      refresh();
    },
  });

  if (q.isLoading) return <LoadingBlock rows={3} />;
  if (q.error || !q.data) return <ErrorNotice error={q.error} onRetry={q.refetch} />;
  const post = q.data;

  return (
    <div className="max-w-2xl">
      <PageHeader back={{ href: '/discover', label: t('nav.discover') }} title={t('social.tabFeed')} />
      <div className="space-y-4">
        <SocialPostCard post={post} onChanged={refresh} linkToDetail={false} />
        <Card>
          <CardBody className="space-y-4 pt-5">
            <h2 className="font-semibold">{t('social.comments', { count: post.commentCount })}</h2>
            <form
              className="flex items-end gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                if (body.trim()) addComment.mutate();
              }}
            >
              <Input aria-label={t('social.addComment')} placeholder={t('social.addComment')} value={body} onChange={(ev) => setBody(ev.target.value)} fieldClassName="flex-1" maxLength={2000} />
              <Button type="submit" icon={<Send className="size-4" />} loading={addComment.isPending} disabled={!body.trim()}>
                {t('common.send')}
              </Button>
            </form>
            <ul className="space-y-3">
              {comments.items.map((c) => (
                <li key={c.id} className="flex gap-3">
                  <Avatar name={c.author.displayName} size="sm" />
                  <div className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">{c.author.displayName}</span>
                      <span className="text-xs text-muted">{fmt.ago(c.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-[0.95rem]">{c.status === 'published' ? c.body : <em className="text-muted">{t(`enums.contentStatus.${c.status}`)}</em>}</p>
                  </div>
                  {c.authorId !== me.id && <ReportButton targetType="comment" targetId={c.id} label="" />}
                </li>
              ))}
            </ul>
            <LoadMore hasMore={comments.hasMore} loading={comments.loadingMore} onClick={comments.loadMore} />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
