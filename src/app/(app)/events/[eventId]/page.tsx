'use client';

import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { EventAttendee, EventDetail } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, List, ListItem, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

export default function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();

  const q = useQuery({ queryKey: ['events', eventId], queryFn: () => api.get<EventDetail>(`/v1/experiences/events/${eventId}`) });
  const attendees = usePaged<EventAttendee>(['events', eventId, 'attendees'], `/v1/experiences/events/${eventId}/attendees`, {}, { enabled: !!q.data });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['events', eventId] });
    qc.invalidateQueries({ queryKey: ['events', eventId, 'attendees'] });
  };
  const rsvp = useAction(() => api.post(`/v1/experiences/events/${eventId}/rsvp`), { onSuccess: refresh });
  const cancelRsvp = useAction(() => api.del(`/v1/experiences/events/${eventId}/rsvp`), { onSuccess: refresh });
  const cancelEvent = useAction(() => api.post(`/v1/experiences/events/${eventId}/cancel`), { onSuccess: refresh });

  if (q.isLoading) return <LoadingBlock />;
  if (q.error) return <ErrorNotice error={q.error} />;
  const event = q.data!;
  const isOrganiser = event.organiserId === me.id;
  const full = event.capacity != null && event.registeredCount >= event.capacity;
  const canRsvp = event.status === 'scheduled' && !isOrganiser && event.myStatus !== 'registered' && event.myStatus !== 'waitlisted';
  const canCancelRsvp = event.status === 'scheduled' && !isOrganiser && (event.myStatus === 'registered' || event.myStatus === 'waitlisted');

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={event.title}
        description={
          <span className="flex items-center gap-1">
            <MapPin className="size-3.5" /> {event.locationText}
          </span>
        }
      />
      <Card>
        <CardBody className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge group="eventStatus" value={event.status} />
            <Badge tone="neutral">
              {t('experiences.participants')}: {event.registeredCount}
              {event.capacity != null ? `/${event.capacity}` : ''}
            </Badge>
            {event.waitlistedCount > 0 && <Badge tone="warn">{event.waitlistedCount} {t('events.waitlistNoun')}</Badge>}
            {event.myStatus === 'registered' && <Badge tone="ok">{t('events.registered')}</Badge>}
            {event.myStatus === 'waitlisted' && <Badge tone="warn">{t('events.waitlisted')}</Badge>}
          </div>
          <p className="text-sm text-muted">
            {fmt.dateTime(event.startAt)}
            {event.endAt ? ` – ${fmt.dateTime(event.endAt)}` : ''}
          </p>
          {event.description && <p className="text-sm text-ink">{event.description}</p>}

          <div className="flex flex-wrap gap-2 pt-2">
            {canRsvp && (
              <Button loading={rsvp.isPending} onClick={() => rsvp.mutate()}>
                {full ? t('events.full') : t('events.rsvp')}
              </Button>
            )}
            {canCancelRsvp && (
              <Button variant="secondary" loading={cancelRsvp.isPending} onClick={() => cancelRsvp.mutate()}>
                {t('events.cancelRsvp')}
              </Button>
            )}
            {isOrganiser && event.status === 'scheduled' && (
              <Button
                variant="danger"
                loading={cancelEvent.isPending}
                onClick={async () => {
                  if (await confirm({ title: t('events.confirmCancelTitle'), body: t('events.confirmCancelBody'), danger: true })) cancelEvent.mutate();
                }}
              >
                {t('events.cancelEvent')}
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      <h2 className="mb-2 mt-6 font-display text-base font-semibold text-ink">{t('events.attendees')}</h2>
      {attendees.isLoading && <LoadingBlock />}
      <ErrorNotice error={attendees.error} />
      {!attendees.isLoading && attendees.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('events.noEvents')} />}
      {attendees.items.length > 0 && (
        <List>
          {attendees.items.map((a) => (
            <ListItem
              key={a.userId}
              leading={<Avatar name={a.displayName} />}
              title={a.displayName}
              trailing={a.status === 'waitlisted' ? <Badge tone="warn">{t('events.waitlisted')}</Badge> : undefined}
            />
          ))}
        </List>
      )}
      <LoadMore hasMore={attendees.hasMore} loading={attendees.loadingMore} onClick={attendees.loadMore} />
    </div>
  );
}
