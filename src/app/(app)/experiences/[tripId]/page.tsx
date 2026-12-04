'use client';

import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { TripDetail, TripParticipant } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

export default function TripDetailPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();

  const q = useQuery({ queryKey: ['experiences', 'trips', tripId], queryFn: () => api.get<TripDetail>(`/v1/experiences/trips/${tripId}`) });
  const participants = usePaged<TripParticipant>(['experiences', 'trips', tripId, 'participants'], `/v1/experiences/trips/${tripId}/participants`, {}, { enabled: !!q.data });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['experiences', 'trips', tripId] });
    qc.invalidateQueries({ queryKey: ['experiences', 'trips', tripId, 'participants'] });
  };
  const join = useAction(() => api.post(`/v1/experiences/trips/${tripId}/join`), { onSuccess: refresh });
  const leave = useAction(() => api.del(`/v1/experiences/trips/${tripId}/join`), { onSuccess: refresh });
  const cancel = useAction(() => api.post(`/v1/experiences/trips/${tripId}/cancel`), { onSuccess: refresh });

  if (q.isLoading) return <LoadingBlock />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const trip = q.data!;
  const isOrganiser = trip.organiserId === me.id;
  const full = trip.capacity != null && trip.participantCount >= trip.capacity;
  const canJoin = trip.status === 'open' && !isOrganiser && trip.myStatus !== 'joined' && !full;
  const canLeave = trip.status === 'open' && !isOrganiser && trip.myStatus === 'joined';

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={trip.title}
        description={
          <span className="flex items-center gap-1">
            <MapPin className="size-3.5" /> {trip.destination}
          </span>
        }
      />
      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge group="tripStatus" value={trip.status} />
            <Badge tone="neutral">
              {t('experiences.participants')}: {trip.participantCount}
              {trip.capacity != null ? `/${trip.capacity}` : ''}
            </Badge>
          </div>
          <p className="text-sm text-muted">
            {fmt.date(trip.startDate)}
            {trip.endDate ? ` – ${fmt.date(trip.endDate)}` : ''}
          </p>
          {trip.description && <p className="text-sm text-ink">{trip.description}</p>}

          <div className="flex flex-wrap gap-2 pt-2">
            {canJoin && (
              <Button loading={join.isPending} onClick={() => join.mutate()}>
                {t('experiences.join')}
              </Button>
            )}
            {canLeave && (
              <Button
                variant="secondary"
                loading={leave.isPending}
                onClick={async () => {
                  if (await confirm({ title: t('experiences.leave'), body: trip.title })) leave.mutate();
                }}
              >
                {t('experiences.leave')}
              </Button>
            )}
            {isOrganiser && trip.status === 'open' && (
              <Button
                variant="danger"
                loading={cancel.isPending}
                onClick={async () => {
                  if (await confirm({ title: t('experiences.confirmCancelTitle'), body: t('experiences.confirmCancelBody'), danger: true })) cancel.mutate();
                }}
              >
                {t('experiences.cancelTrip')}
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      <h2 className="mb-2 mt-6 font-display text-base font-semibold text-ink">{t('experiences.participants')}</h2>
      {participants.isLoading && <LoadingBlock />}
      <ErrorNotice error={participants.error} />
      {!participants.isLoading && participants.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('experiences.noTrips')} />}
      {participants.items.length > 0 && (
        <List>
          {participants.items.map((p) => (
            <ListItem
              key={p.userId}
              leading={<Avatar name={p.displayName} />}
              title={p.displayName}
              trailing={p.role === 'organiser' ? <Badge tone="brand">{t('experiences.organiser')}</Badge> : undefined}
            />
          ))}
        </List>
      )}
      <LoadMore hasMore={participants.hasMore} loading={participants.loadingMore} onClick={participants.loadMore} />
    </div>
  );
}
