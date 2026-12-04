'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, MapPin, PartyPopper, Plus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { EventDetail, EventSummary } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, LoadingBlock, LoadMore, PageHeader, Tabs } from '@/components/ui';
import { Input, Select, Textarea } from '@/components/form';
import { FormDialog } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

// LifeEvents (Phase 4) — create/RSVP local events with capacity + waitlist. Gated on the same
// socialEnabled opt-in as Discover (no new toggle here either).
export default function EventsPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();

  if (!me.preferences.socialEnabled) {
    return (
      <div className="max-w-xl">
        <PageHeader title={t('nav.events')} />
        <Card>
          <CardBody className="space-y-4 py-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <PartyPopper className="size-6" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t('nav.events')}</h2>
            <p className="mx-auto max-w-sm text-sm text-muted">{t('events.intro')}</p>
            <Button
              onClick={async () => {
                await api.patch('/v1/me/preferences', { socialEnabled: true });
                qc.invalidateQueries({ queryKey: ['me'] });
              }}
            >
              {t('settings.socialEnabled')}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <EventsTabs />;
}

type Tab = 'browse' | 'mine';

function EventsTabs() {
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('browse');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', description: '', locationText: '', startAt: '', endAt: '', capacity: '', localityId: '' });
  const localities = useLocalities();

  return (
    <div className="max-w-3xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={t('nav.events')} description={t('events.intro')} />
        <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
          {t('events.newEvent')}
        </Button>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        className="mb-4"
        tabs={[
          { value: 'browse', label: t('events.tabBrowse') },
          { value: 'mine', label: t('events.tabMine') },
        ]}
      />
      {tab === 'browse' && <Browse />}
      {tab === 'mine' && <MyEvents />}

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('events.newEvent')}
        submitLabel={t('common.create')}
        size="lg"
        disabled={!f.title.trim() || !f.locationText.trim() || !f.startAt}
        onSubmit={async () => {
          const ev = await api.post<EventDetail>('/v1/experiences/events', {
            title: f.title.trim(),
            description: f.description.trim() || undefined,
            locationText: f.locationText.trim(),
            startAt: new Date(f.startAt).toISOString(),
            endAt: f.endAt ? new Date(f.endAt).toISOString() : undefined,
            capacity: f.capacity ? Number(f.capacity) : undefined,
            localityId: f.localityId || undefined,
          });
          qc.invalidateQueries({ queryKey: ['events'] });
          router.push(`/events/${ev.id}`);
        }}
      >
        <Input label={t('common.title')} value={f.title} onChange={(ev) => setF({ ...f, title: ev.target.value })} maxLength={140} autoFocus />
        <Input label={t('events.location')} value={f.locationText} onChange={(ev) => setF({ ...f, locationText: ev.target.value })} maxLength={200} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input type="datetime-local" label={t('events.startAt')} value={f.startAt} onChange={(ev) => setF({ ...f, startAt: ev.target.value })} />
          <Input type="datetime-local" label={t('events.endAt')} optional value={f.endAt} onChange={(ev) => setF({ ...f, endAt: ev.target.value })} />
          <Input type="number" min={1} label={t('events.capacity')} optional value={f.capacity} onChange={(ev) => setF({ ...f, capacity: ev.target.value })} />
          <Select label={t('settings.locality')} value={f.localityId} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} placeholder={t('common.none')} options={(localities.data ?? []).map((l) => ({ value: l.id, label: `${l.name}, ${l.city}` }))} />
        </div>
        <Textarea label={t('common.description')} optional value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} rows={3} />
      </FormDialog>
    </div>
  );
}

function EventCard({ event, onChanged }: { event: EventSummary; onChanged: () => void }) {
  const { t } = useI18n();
  const { fmt } = useSession();
  const full = event.capacity != null && event.registeredCount >= event.capacity;
  const rsvp = useAction(() => api.post(`/v1/experiences/events/${event.id}/rsvp`), { onSuccess: onChanged });
  return (
    <Card>
      <CardBody className="flex items-start gap-3">
        <Avatar name={event.organiserName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/events/${event.id}`} className="font-semibold hover:underline">
              {event.title}
            </Link>
            <StatusBadge group="eventStatus" value={event.status} />
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-3.5" /> {event.locationText}
          </p>
          <p className="mt-1 text-xs text-muted">
            {fmt.dateTime(event.startAt)} · {t('experiences.participants')}: {event.registeredCount}
            {event.capacity != null ? `/${event.capacity}` : ''}
            {event.waitlistedCount > 0 ? ` (+${event.waitlistedCount} ${t('events.waitlistNoun')})` : ''}
          </p>
          {event.description && <p className="mt-1 text-sm text-muted">{event.description}</p>}
        </div>
        <Button size="sm" variant={full ? 'secondary' : 'primary'} loading={rsvp.isPending} onClick={() => rsvp.mutate()}>
          {full ? t('events.full') : t('events.rsvp')}
        </Button>
      </CardBody>
    </Card>
  );
}

function Browse() {
  const { t } = useI18n();
  const list = usePaged<EventSummary>(['events', 'browse'], '/v1/experiences/events');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<CalendarDays className="size-6" />} title={t('events.noEvents')} />}
      <div className="space-y-3">
        {list.items.map((event) => (
          <EventCard key={event.id} event={event} onChanged={() => list.refetch()} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function MyEvents() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const list = usePaged<EventSummary>(['events', 'mine'], '/v1/experiences/events/mine');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('events.noMyEvents')} />}
      <div className="space-y-3">
        {list.items.map((event) => (
          <Card key={event.id}>
            <CardBody className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/events/${event.id}`} className="font-semibold hover:underline">
                    {event.title}
                  </Link>
                  <StatusBadge group="eventStatus" value={event.status} />
                </div>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                  <MapPin className="size-3.5" /> {event.locationText}
                </p>
                <p className="mt-1 text-xs text-muted">{fmt.dateTime(event.startAt)}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}
