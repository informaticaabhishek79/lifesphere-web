'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Ban } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import type { CompanionProfileView } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Card, CardBody, ErrorNotice, LoadingBlock, PageHeader } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { InterestButton } from '@/components/companions';

export default function CompanionProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { t } = useI18n();
  const router = useRouter();
  const confirm = useConfirm();
  const q = useQuery({ queryKey: ['companions', 'profile', userId], queryFn: () => api.get<CompanionProfileView>(`/v1/companions/people/${userId}`) });
  const block = useAction(() => api.put(`/v1/community/blocks/${userId}`), { success: t('community.blockedDone') });

  if (q.isLoading) return <LoadingBlock rows={3} />;
  if (q.error || !q.data) return <ErrorNotice error={q.error} onRetry={q.refetch} />;
  const p = q.data;

  return (
    <div className="max-w-2xl">
      <PageHeader back={{ href: '/companions', label: t('nav.companions') }} title={p.displayName} />
      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-start gap-4">
            <Avatar name={p.displayName} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-semibold text-ink">{p.displayName}</h2>
                <Badge tone="neutral">{t(`companions.intent${p.intent === 'friendship' ? 'Friendship' : 'Activity'}`)}</Badge>
              </div>
              {p.bio && <p className="mt-1 text-sm text-muted">{p.bio}</p>}
              {p.interests.length > 0 && <p className="mt-2 text-xs text-muted">{p.interests.join(' · ')}</p>}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <InterestButton
                userId={p.userId}
                status={p.myInterestStatus}
                onChanged={() => {
                  if (p.myInterestStatus === 'matched') router.push('/companions');
                  else q.refetch();
                }}
              />
              {p.myInterestStatus === 'matched' && (
                <Link href={`/companions/matches/${p.userId}`} className="text-xs font-semibold text-brand hover:underline">
                  {t('companions.message')}
                </Link>
              )}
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
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
