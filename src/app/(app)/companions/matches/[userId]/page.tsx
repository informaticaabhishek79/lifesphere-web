'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { Send } from 'lucide-react';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import type { CompanionMessage, CompanionProfileView } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, ErrorNotice, LoadingBlock, LoadMore, Notice, PageHeader } from '@/components/ui';
import { Textarea } from '@/components/form';
import { CompanionMessageBubble } from '@/components/companions';

// Text-only, matched-pairs-only chat — see companion.service.ts on the API side for why (the same
// Trust & Safety non-negotiable that keeps LifeSocial's DMs text-only until a media-scanning
// vendor is integrated).
export default function CompanionChatPage() {
  const { userId } = useParams<{ userId: string }>();
  const { t } = useI18n();
  const [body, setBody] = useState('');
  const profile = useQuery({ queryKey: ['companions', 'profile', userId], queryFn: () => api.get<CompanionProfileView>(`/v1/companions/people/${userId}`) });
  const list = usePaged<CompanionMessage>(['companions', 'messages', userId], `/v1/companions/matches/${userId}/messages`);
  const send = async () => {
    if (!body.trim()) return;
    await api.post(`/v1/companions/matches/${userId}/messages`, { body: body.trim() });
    setBody('');
    list.refetch();
  };
  const heldAny = list.items.some((m) => m.heldForReview);

  return (
    <div className="max-w-2xl">
      <PageHeader back={{ href: '/companions', label: t('nav.companions') }} title={profile.data?.displayName ?? t('companions.message')} />
      <Card>
        <div className="flex items-center gap-3 border-b border-line p-4">
          <Avatar name={profile.data?.displayName ?? '?'} size="sm" />
          <span className="font-semibold text-ink">{profile.data?.displayName}</span>
        </div>
        <div className="max-h-[28rem] space-y-3 overflow-y-auto p-4">
          {list.isLoading && <LoadingBlock />}
          <ErrorNotice error={list.error} />
          <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
          {[...list.items].reverse().map((m) => (
            <CompanionMessageBubble key={m.id} message={m} />
          ))}
          {heldAny && <Notice tone="warn">{t('social.heldForReview')}</Notice>}
        </div>
        <div className="flex items-start gap-2 border-t border-line p-3">
          <Textarea
            aria-label={t('companions.messagePlaceholder')}
            placeholder={t('companions.messagePlaceholder')}
            value={body}
            onChange={(ev) => setBody(ev.target.value)}
            rows={1}
            maxLength={2000}
            fieldClassName="flex-1"
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' && !ev.shiftKey) {
                ev.preventDefault();
                send();
              }
            }}
          />
          <Button icon={<Send className="size-4" />} disabled={!body.trim()} onClick={send} />
        </div>
      </Card>
    </div>
  );
}
