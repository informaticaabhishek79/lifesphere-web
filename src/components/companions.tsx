'use client';

import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { CompanionInterestStatus, CompanionMessage } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Button } from './ui';

/**
 * Expressing interest, withdrawing, and unmatching all go through the same two endpoints
 * (POST/DELETE /v1/companions/people/:userId/interest) — the API decides whether a DELETE is a
 * pre-match withdraw or a post-match unmatch, so the button only needs to know the current status.
 */
export function InterestButton({ userId, status, onChanged }: { userId: string; status: CompanionInterestStatus; onChanged: () => void }) {
  const { t } = useI18n();
  const express = useAction(() => api.post(`/v1/companions/people/${userId}/interest`), { onSuccess: onChanged });
  const withdraw = useAction(() => api.del(`/v1/companions/people/${userId}/interest`), { onSuccess: onChanged });

  if (status === 'matched') {
    return (
      <Button size="sm" variant="secondary" loading={withdraw.isPending} onClick={() => withdraw.mutate()}>
        {t('companions.unmatch')}
      </Button>
    );
  }
  if (status === 'pending') {
    return (
      <Button size="sm" variant="secondary" loading={withdraw.isPending} onClick={() => withdraw.mutate()}>
        {t('companions.withdrawInterest')}
      </Button>
    );
  }
  return (
    <Button size="sm" loading={express.isPending} onClick={() => express.mutate()}>
      {t('companions.expressInterest')}
    </Button>
  );
}

export function CompanionMessageBubble({ message }: { message: CompanionMessage }) {
  const { me, fmt } = useSession();
  const mine = message.senderId === me.id;
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-[0.95rem] ${mine ? 'bg-brand text-brand-ink' : 'bg-surface-2 text-ink'}`}>
        <p className="whitespace-pre-wrap">{message.body}</p>
        <p className={`mt-1 text-[0.7rem] ${mine ? 'text-brand-ink/70' : 'text-muted'}`}>{fmt.ago(message.createdAt)}</p>
      </div>
    </div>
  );
}
