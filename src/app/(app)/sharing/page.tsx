'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bell, Clock, Eye, History, Info, LockKeyhole, Share2, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useContacts } from '@/lib/data';
import { useSession } from '@/lib/session';
import { GRANT_SCOPES, type Grant, type GrantScope } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, cx, EmptyState, ErrorNotice, LoadingBlock } from '@/components/ui';
import { Input, Switch } from '@/components/form';
import { useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

type Tab = 'give' | 'received' | 'who' | 'history';

function Inner() {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const params = useSearchParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('give');
  const contacts = useContacts();
  const grants = useQuery({ queryKey: ['grants', 'live'], queryFn: () => api.get<Grant[]>('/v1/grants', { direction: 'all' }) });
  const history = useQuery({ queryKey: ['grants', 'history'], queryFn: () => api.get<Grant[]>('/v1/grants', { direction: 'all', includeInactive: 'true' }), enabled: tab === 'history' });
  const who = useQuery({ queryKey: ['grants', 'who'], queryFn: () => api.get<{ people: { granteeId: string; name: string; access: string[] }[]; total: number }>('/v1/grants/who-can-see-me'), enabled: tab === 'who' });
  const focus = params.get('with');
  const [expiresAt, setExpiresAt] = useState<Record<string, string>>({});

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['grants'] });
    qc.invalidateQueries({ queryKey: ['contacts'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const give = useAction(({ granteeId, scope }: { granteeId: string; scope: GrantScope }) => api.post('/v1/grants', { granteeId, scopes: [scope], expiresAt: expiresAt[granteeId] ? new Date(`${expiresAt[granteeId]}T23:59:00`).toISOString() : undefined }), {
    onSuccess: refresh,
    success: t('sharing.startsSoon'),
  });
  const revoke = useAction((id: string) => api.del(`/v1/grants/${id}`), { onSuccess: refresh, success: t('sharing.stopped') });

  const given = useMemo(() => (grants.data ?? []).filter((g) => g.direction === 'given'), [grants.data]);
  const received = useMemo(() => (grants.data ?? []).filter((g) => g.direction === 'received'), [grants.data]);
  const people = [...(contacts.data ?? [])].sort((a, b) => (a.contactUserId === focus ? -1 : b.contactUserId === focus ? 1 : 0));

  return (
    <div>
      {/* Full-bleed banner: photo on the right fading into the navy page, with a glowing shield */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[24rem] overflow-hidden">
        <img src="/images/sharing-hero.jpg" alt="" className="absolute top-0 right-0 h-full w-[60%] object-cover object-[60%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[40%] via-[#071226]/75 via-[52%] to-transparent to-[78%]" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#071226]/85 to-transparent" />
        <svg viewBox="0 0 300 260" className="absolute top-10 right-[35%] hidden h-[12rem] w-auto lg:block">
          <defs>
            <radialGradient id="sh-glow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#ffb22e" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffb22e" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="sh-face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffcf5c" />
              <stop offset="1" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <path d="M10 200C60 120 120 60 150 60M290 230C250 150 190 90 150 70" stroke="#f6a623" strokeWidth="1.6" fill="none" opacity="0.7" />
          <circle cx="150" cy="120" r="95" fill="url(#sh-glow)" />
          <path d="M150 52 205 74v44c0 38-24 64-55 78-31-14-55-40-55-78V74z" fill="#10203d" fillOpacity="0.55" stroke="url(#sh-face)" strokeWidth="7" strokeLinejoin="round" />
          <rect x="128" y="112" width="44" height="36" rx="7" fill="url(#sh-face)" />
          <path d="M136 112v-10a14 14 0 0 1 28 0v10" stroke="url(#sh-face)" strokeWidth="6" fill="none" />
          <circle cx="150" cy="128" r="4.5" fill="#10203d" />
          <path d="M150 131v8" stroke="#10203d" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </div>

      <div className="relative z-10">
        <section className="mb-6 max-w-[46rem] pt-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f6a623]/35 bg-[#3a2a10]/80 px-3.5 py-1.5 text-sm font-semibold text-[#ffc45a]">
            <Share2 className="size-4" strokeWidth={2.2} /> {t('nav.sectionFamily')}
          </span>
          <h1 className="mt-3 font-display text-[2.8rem] leading-[1.05] font-semibold text-white sm:text-[3.2rem]">{t('nav.sharing')}</h1>
          <p className="mt-2 text-[1.05rem] text-[#d6dbe8]">{t('sharing.intro')}</p>
          <div className="mt-5 flex items-start gap-3.5 rounded-2xl border border-[#2a4470] bg-[#0c1d3a]/85 px-4 py-3.5 shadow-[0_0_24px_-12px_rgb(47_140_255/0.6)] backdrop-blur-sm">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#13305c] text-[#9cc7ff]">
              <Info className="size-5" strokeWidth={2} />
            </span>
            <div>
              <div className="font-bold text-[#ffb53c]">{t('sharing.rulesTitle')}</div>
              <p className="mt-0.5 text-[0.95rem] leading-relaxed text-[#dfe4ef]">{t('sharing.rules')}</p>
            </div>
          </div>
        </section>

        <div role="tablist" className="mb-5 flex flex-wrap gap-2">
          {(
            [
              ['give', Share2, t('sharing.whatIShare'), undefined],
              ['received', Users, t('sharing.sharedWithMe'), received.length || undefined],
              ['who', ShieldCheck, t('sharing.whoCanSeeMe'), undefined],
              ['history', History, t('sharing.history'), undefined],
            ] as const
          ).map(([v, I, label, n]) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={cx(
                'inline-flex h-12 items-center gap-2.5 rounded-xl border px-5 text-[0.98rem] font-semibold transition',
                tab === v ? 'border-transparent bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.8)]' : 'border-[#1d3152] bg-[#0c1a33]/90 text-[#dfe4ef] hover:bg-[#11223f]',
              )}
            >
              <I className="size-5" strokeWidth={1.9} />
              {label}
              {n ? <span className="rounded-full bg-white/15 px-2 text-xs">{n}</span> : null}
            </button>
          ))}
        </div>
      {(grants.isLoading || contacts.isLoading) && <LoadingBlock />}
      <ErrorNotice error={grants.error} />

      {tab === 'give' && (
        <div className="space-y-4">
          {contacts.data?.length === 0 && (
            <div className="grid items-center gap-6 rounded-[1.4rem] border border-[#1d3152] bg-[#0b1830]/90 p-3 md:grid-cols-[1.1fr_1fr]">
              <img src="/images/sharing-empty.jpg" alt="" className="h-52 w-full rounded-2xl object-cover object-[50%_35%] md:h-[13.5rem]" />
              <div className="px-3 pb-3 md:px-6 md:pb-0">
                <h2 className="font-display text-[1.75rem] leading-tight font-semibold text-white">{t('contacts.empty')}</h2>
                <p className="mt-2 text-[1.05rem] text-[#c9cfdd]">{t('sharing.needContact')}</p>
                <Link href="/contacts/invite" className="mt-5 inline-flex h-[3.2rem] items-center gap-2.5 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-6 text-[1.05rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] hover:brightness-105">
                  <UserPlus className="size-5" strokeWidth={2.2} /> {t('sharing.addContact')}
                </Link>
              </div>
            </div>
          )}
          {people.map((c) => {
            const mine = given.filter((g) => g.granteeId === c.contactUserId);
            return (
              <Card key={c.contactUserId} className={c.contactUserId === focus ? 'border-brand' : undefined}>
                <CardHeader icon={<Avatar name={c.displayName} size="sm" />} title={c.displayName} description={c.label ?? undefined} />
                <CardBody className="space-y-1">
                  {GRANT_SCOPES.map((scope) => {
                    const g = mine.find((x) => x.scope === scope);
                    return (
                      <div key={scope} className="flex items-center gap-3 border-b border-line py-1.5 last:border-0">
                        <div className="flex-1">
                          <Switch
                            label={e('grantScope', scope)}
                            hint={g?.status === 'pending_cooloff' ? t('sharing.startsAt', { when: fmt.dateTime(g.effectiveAt) }) : g?.expiresAt ? t('sharing.until', { date: fmt.date(g.expiresAt) }) : undefined}
                            checked={!!g}
                            disabled={give.isPending || revoke.isPending}
                            onChange={async (on) => {
                              if (on) give.mutate({ granteeId: c.contactUserId, scope });
                              else if (g && (await confirm({ title: t('sharing.stopTitle'), body: `${c.displayName}: ${e('grantScope', scope)}` }))) revoke.mutate(g.id);
                            }}
                          />
                        </div>
                        {g && <StatusBadge group="grantStatus" value={g.status} />}
                      </div>
                    );
                  })}
                  <div className="pt-3">
                    <Input type="date" label={t('sharing.autoEnd')} hint={t('sharing.autoEndHint')} optional value={expiresAt[c.contactUserId] ?? ''} onChange={(ev) => setExpiresAt({ ...expiresAt, [c.contactUserId]: ev.target.value })} fieldClassName="max-w-xs" />
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'received' && (
        <div className="space-y-3">
          {received.length === 0 && <EmptyState icon={<Eye className="size-6" />} title={t('sharing.nothingReceived')} />}
          {Object.entries(
            received.reduce<Record<string, Grant[]>>((m, g) => {
              (m[g.grantorId] ??= []).push(g);
              return m;
            }, {}),
          ).map(([grantorId, gs]) => (
            <Card key={grantorId}>
              <CardHeader icon={<Avatar name={gs[0]!.grantorName} size="sm" />} title={gs[0]!.grantorName} description={t('sharing.letsYou')} />
              <CardBody>
                <ul className="space-y-2">
                  {gs.map((g) => (
                    <li key={g.id} className="flex flex-wrap items-center gap-2">
                      <span className="flex-1">{e('grantScope', g.scope)}</span>
                      <StatusBadge group="grantStatus" value={g.status} />
                      <Button size="sm" variant="ghost" onClick={async () => { if (await confirm({ title: t('sharing.declineTitle'), body: e('grantScope', g.scope) })) revoke.mutate(g.id); }}>
                        {t('sharing.noThanks')}
                      </Button>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {tab === 'who' && (
        <Card>
          <CardHeader icon={<ShieldCheck className="size-5" />} title={t('sharing.whoCanSeeMe')} description={who.data ? t('sharing.peopleCount', { count: who.data.total }) : undefined} />
          <CardBody>
            {who.data?.people.length === 0 && <p className="text-muted">{t('sharing.nobody')}</p>}
            <ul className="divide-y divide-line">
              {who.data?.people.map((p) => (
                <li key={p.granteeId} className="py-3">
                  <div className="font-semibold">{p.name}</div>
                  <ul className="mt-1 list-disc ps-5 text-sm text-ink-2">
                    {p.access.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {tab === 'history' && (
        <ul className="card divide-y divide-line">
          {history.isLoading && <li className="p-4"><LoadingBlock rows={2} /></li>}
          {history.data?.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <Clock className="size-4 text-muted" />
              <span className="flex-1">
                {g.direction === 'given' ? t('sharing.youTo', { name: g.granteeName }) : t('sharing.fromThem', { name: g.grantorName })}: {e('grantScope', g.scope)}
              </span>
              <span className="text-muted">{fmt.date(g.createdAt)}</span>
              <StatusBadge group="grantStatus" value={g.status} />
              {g.revokedAt && <Badge>{t('sharing.endedOn', { date: fmt.date(g.revokedAt) })}</Badge>}
            </li>
          ))}
        </ul>
      )}

        <ul className="mt-6 grid gap-4 rounded-[1.2rem] border border-[#1d3152] bg-[#0b1830]/90 px-5 py-4 sm:grid-cols-3 sm:divide-x sm:divide-[#1d3152] rtl:sm:divide-x-reverse">
          {(
            [
              [ShieldCheck, 'control', 'bg-[#13305c] text-[#6aa8ff]'],
              [Bell, 'notified', 'bg-[#2e1f52] text-[#c4a3ff]'],
              [LockKeyhole, 'change', 'bg-[#13305c] text-[#8fb8ff]'],
            ] as const
          ).map(([I, k, tone]) => (
            <li key={k} className="flex items-center gap-3.5 sm:px-4 sm:first:ps-0">
              <span className={cx('flex size-12 shrink-0 items-center justify-center rounded-full', tone)}>
                <I className="size-6" strokeWidth={1.8} />
              </span>
              <span>
                <span className="block font-bold text-white">{t(`sharing.promise.${k}`)}</span>
                <span className="block text-[0.88rem] text-[#c9cfdd]">{t(`sharing.promise.${k}Body`)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function SharingPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
