'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import type { ClubRecommendation, PersonRecommendation } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody } from '@/components/ui';

// LifeSphere 2.0 Phase 5's "AI layer" — rule-based, not model-backed (see
// RecommendationsService on the API for the scoring). Kept as a small, dismissable-by-ignoring
// strip above the existing Clubs/People lists rather than a new page, since the underlying lists
// are already the full browse experience; this is just a shortcut to the best few picks.

export function RecommendedClubs({ onJoined }: { onJoined?: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['recommendations', 'clubs'], queryFn: () => api.get<{ items: ClubRecommendation[] }>('/v1/recommendations/clubs', { limit: 5 }) });
  const items = q.data?.items ?? [];
  if (!q.isLoading && items.length === 0) return null;

  return (
    <Card className="mb-4">
      <CardBody>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="size-4 text-brand" />
          <h2 className="font-display text-sm font-semibold text-ink">{t('discover.recommendedClubs')}</h2>
        </div>
        <div className="space-y-2">
          {items.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <Link href={`/community/groups/${c.id}`} className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{c.name}</p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {c.reasons.slice(0, 2).map((r) => (
                    <Badge key={r} tone="neutral">
                      {t(`discover.reasons.${r}`)}
                    </Badge>
                  ))}
                </div>
              </Link>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await api.post(`/v1/community/groups/${c.id}/join`);
                  qc.invalidateQueries({ queryKey: ['recommendations', 'clubs'] });
                  qc.invalidateQueries({ queryKey: ['discover'] });
                  onJoined?.();
                }}
              >
                {t('community.join')}
              </Button>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

export function RecommendedPeople({ onFollowed }: { onFollowed?: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['recommendations', 'people'], queryFn: () => api.get<{ items: PersonRecommendation[] }>('/v1/recommendations/people', { limit: 5 }) });
  const items = q.data?.items ?? [];
  if (!q.isLoading && items.length === 0) return null;

  return (
    <Card className="mb-4">
      <CardBody>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="size-4 text-brand" />
          <h2 className="font-display text-sm font-semibold text-ink">{t('discover.recommendedPeople')}</h2>
        </div>
        <div className="space-y-2">
          {items.map((p) => (
            <div key={p.userId} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <Link href={`/discover/people/${p.userId}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.displayName} size="sm" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{p.displayName}</p>
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {p.reasons.slice(0, 2).map((r) => (
                      <Badge key={r} tone="neutral">
                        {t(`discover.reasons.${r}`)}
                      </Badge>
                    ))}
                  </div>
                </div>
              </Link>
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await api.post(`/v1/social/people/${p.userId}/follow`);
                  qc.invalidateQueries({ queryKey: ['recommendations', 'people'] });
                  onFollowed?.();
                }}
              >
                {t('social.follow')}
              </Button>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}
