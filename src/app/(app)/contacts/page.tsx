'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { HeartPulse, Mail, Pencil, Pill, Send, Share2, ShieldCheck, UserMinus, UserPlus, Bell, Heart } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useContacts } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { ContactGrant, ContactInvitation, GrantScope, IncomingContactInvitation } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, cx, EmptyState, ErrorNotice, IconButton, LoadingBlock } from '@/components/ui';
import { Input } from '@/components/form';
import { FormDialog, useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

type Tab = 'contacts' | 'incoming' | 'sent';

function Contacts() {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const contacts = useContacts();
  const incoming = useQuery({ queryKey: ['contacts', 'incoming'], queryFn: () => api.get<IncomingContactInvitation[]>('/v1/contacts/invitations/incoming') });
  const sent = useQuery({ queryKey: ['contacts', 'sent'], queryFn: () => api.get<ContactInvitation[]>('/v1/contacts/invitations') });
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab | null) ?? 'contacts');
  const [labelFor, setLabelFor] = useState<{ id: string; label: string } | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['contacts'] });
    qc.invalidateQueries({ queryKey: ['grants'] });
  };
  const respond = useAction(({ id, accept }: { id: string; accept: boolean }) => api.post(`/v1/contacts/invitations/${id}/respond`, { accept }), { onSuccess: refresh });
  const cancel = useAction((id: string) => api.del(`/v1/contacts/invitations/${id}`), { onSuccess: refresh });
  const remove = useAction((id: string) => api.del(`/v1/contacts/${id}`), { onSuccess: refresh, success: t('contacts.removed') });

  const scopeChips = (items: (GrantScope | ContactGrant)[], tone: 'brand' | 'accent') =>
    items.length ? (
      <div className="flex flex-wrap gap-1">
        {items.map((x) => {
          const g = typeof x === 'string' ? { scope: x, status: 'active' as const } : x;
          return (
            <Badge key={g.scope} tone={g.status === 'pending_cooloff' ? 'warn' : tone} title={g.status === 'pending_cooloff' ? e('grantStatus', g.status) : undefined}>
              {e('grantScope', g.scope)}
              {g.status === 'pending_cooloff' && ' ⏳'}
            </Badge>
          );
        })}
      </div>
    ) : (
      <span className="text-sm text-muted">{t('contacts.nothing')}</span>
    );

  return (
    <div>
      {/* Full-bleed banner: family photo fading into the navy page, with a warm light streak */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[27rem] overflow-hidden">
        <img src="/images/contacts-hero.jpg" alt="" className="absolute top-0 right-0 h-full w-[68%] object-cover object-[50%_35%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[34%] via-[#071226]/80 via-[48%] to-transparent to-[75%]" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#071226]/85 to-transparent" />
        <svg viewBox="0 0 400 420" preserveAspectRatio="none" className="absolute top-0 right-0 h-full w-[22%]">
          <path d="M400 40C330 150 300 260 210 340 150 390 90 410 20 418" stroke="#f6a623" strokeWidth="2.4" fill="none" opacity="0.85" />
          <path d="M400 90C340 190 310 280 230 350 170 398 110 414 40 420" stroke="#ffcf6e" strokeWidth="1.2" fill="none" opacity="0.6" />
        </svg>
      </div>

      <div className="relative z-10">
        <section className="relative mb-8 min-h-[19rem] max-w-[34rem] pt-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f6a623]/35 bg-[#3a2a10]/80 px-3.5 py-1.5 text-sm font-semibold text-[#ffc45a]">
            <Heart className="size-4" strokeWidth={2.2} /> {t('nav.sectionFamily')}
          </span>
          <h1 className="mt-4 text-[2.6rem] leading-[1.05] font-extrabold tracking-tight text-white sm:text-[3.1rem]">
            <Accent text={t('contacts.heroTitle')} />
          </h1>
          <p className="mt-3 text-[1.1rem] leading-relaxed text-[#d6dbe8]">{t('contacts.heroSubtitle')}</p>
          <Link href="/contacts/invite" className={cx(orangeCta, 'mt-7')}>
            <UserPlus className="size-5" strokeWidth={2.2} /> {t('contacts.invite')}
          </Link>
        </section>

        {/* Tabs */}
        <div role="tablist" className="mb-5 inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-[#1d3152] bg-[#0c1a33]/90 p-1.5">
          {(
            [
              ['contacts', UserPlus, t('nav.contacts'), contacts.data?.length],
              ['incoming', Mail, t('contacts.incoming'), incoming.data?.length],
              ['sent', Send, t('contacts.sent'), sent.data?.filter((x) => x.status === 'pending').length],
            ] as const
          ).map(([v, I, label, n]) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
              className={cx(
                'inline-flex h-12 items-center gap-2.5 rounded-xl px-5 text-[0.98rem] font-semibold transition',
                tab === v ? 'bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.8)]' : 'text-[#c9cfdd] hover:bg-white/5 hover:text-white',
              )}
            >
              <I className="size-5" strokeWidth={1.9} />
              {label} ({n ?? 0})
            </button>
          ))}
        </div>

      {tab === 'contacts' && (
        <>
          {contacts.isLoading && <LoadingBlock />}
          <ErrorNotice error={contacts.error} />
          {contacts.data?.length === 0 && (
            <div className="grid items-center gap-6 rounded-[1.4rem] border border-[#1d3152] bg-[#0b1830]/90 p-3 md:grid-cols-[1.15fr_1.1fr_1.05fr] md:p-3">
              <img src="/images/contacts-care.jpg" alt="" className="h-52 w-full rounded-2xl object-cover md:h-[15.5rem]" />
              <div className="px-3 md:px-2">
                <h2 className="text-[1.75rem] leading-tight font-extrabold text-white">{t('contacts.empty')}</h2>
                <p className="mt-2.5 text-[1.05rem] leading-relaxed text-[#c9cfdd]">{t('contacts.emptyBody')}</p>
                <Link href="/contacts/invite" className={cx(orangeCta, 'mt-6')}>
                  <UserPlus className="size-5" strokeWidth={2.2} /> {t('contacts.invite')}
                </Link>
              </div>
              <ul className="space-y-4 border-[#1d3152] px-3 pb-3 md:border-s md:py-2 md:ps-7 md:pb-2">
                {(
                  [
                    [HeartPulse, 'stay'],
                    [Pill, 'medicine'],
                    [Bell, 'help'],
                  ] as const
                ).map(([I, k]) => (
                  <li key={k} className="flex items-center gap-3.5">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#f6a623]/30 bg-[#3a2a10]/70 text-[#ffb53c]">
                      <I className="size-6" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-white">{t(`contacts.feature.${k}`)}</span>
                      <span className="block text-[0.88rem] text-[#c9cfdd]">{t(`contacts.feature.${k}Body`)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-3">
            {contacts.data?.map((c) => (
              <Card key={c.contactUserId}>
                <CardBody className="pt-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={c.displayName} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{c.displayName}</span>
                        {c.label && <Badge>{c.label}</Badge>}
                      </div>
                      <div className="text-sm text-muted">{t('contacts.since', { date: fmt.date(c.since) })}</div>
                    </div>
                    <IconButton label={t('contacts.editLabel')} onClick={() => setLabelFor({ id: c.contactUserId, label: c.label ?? '' })}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton
                      label={t('contacts.remove')}
                      onClick={async () => {
                        if (await confirm({ title: t('contacts.removeTitle', { name: c.displayName }), body: t('contacts.removeBody'), danger: true, confirmLabel: t('common.remove') })) remove.mutate(c.contactUserId);
                      }}
                    >
                      <UserMinus className="size-4" />
                    </IconButton>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{t('contacts.iShare')}</div>
                      {scopeChips(c.iShare, 'brand')}
                    </div>
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{t('contacts.theyShare')}</div>
                      {scopeChips(c.sharedWithMe, 'accent')}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-line pt-3">
                    <Link href={`/sharing?with=${c.contactUserId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
                      <Share2 className="size-4" /> {t('contacts.manageSharing')}
                    </Link>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </>
      )}

      {tab === 'incoming' && (
        <div className="space-y-3">
          {incoming.data?.length === 0 && <EmptyState title={t('contacts.noIncoming')} />}
          {incoming.data?.map((i) => (
            <Card key={i.id}>
              <CardBody className="space-y-3 pt-4">
                <div className="flex items-center gap-3">
                  <Avatar name={i.inviterName} />
                  <div className="flex-1">
                    <div className="font-semibold">{t('invite.contactBody', { name: i.inviterName })}</div>
                    <div className="text-sm text-muted">{t('invite.expires', { date: fmt.date(i.expiresAt) })}</div>
                  </div>
                </div>
                {i.message && <blockquote className="rounded-xl bg-surface-2 px-4 py-2.5 italic">“{i.message}”</blockquote>}
                {i.proposedScopes.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-sm font-semibold">{t('invite.theyOffer', { name: i.inviterName })}</div>
                    {scopeChips(i.proposedScopes, 'accent')}
                  </div>
                )}
                <p className="text-[0.82rem] text-muted">{t('invite.contactNoAccess')}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => respond.mutate({ id: i.id, accept: false })}>
                    {t('common.decline')}
                  </Button>
                  <Button onClick={() => respond.mutate({ id: i.id, accept: true })}>{t('common.accept')}</Button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {tab === 'sent' && (
        <ul className="card divide-y divide-line">
          {sent.data?.length === 0 && <li className="px-4 py-8 text-center text-muted">{t('common.emptyList')}</li>}
          {sent.data?.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{s.label || t('contacts.invitation')}</div>
                <div className="text-sm text-muted">
                  {fmt.ago(s.createdAt)} · {t('invite.expires', { date: fmt.date(s.expiresAt) })}
                </div>
              </div>
              <StatusBadge group="invitationStatus" value={s.status} />
              {s.status === 'pending' && (
                <Button size="sm" variant="ghost" onClick={() => cancel.mutate(s.id)}>
                  {t('common.cancel')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <FormDialog
        open={!!labelFor}
        onClose={() => setLabelFor(null)}
        title={t('contacts.editLabel')}
        onSubmit={async () => {
          await api.patch(`/v1/contacts/${labelFor!.id}`, { label: labelFor!.label.trim() || null });
          refresh();
        }}
      >
        <Input label={t('contacts.label')} hint={t('contacts.labelHint')} value={labelFor?.label ?? ''} onChange={(ev) => setLabelFor(labelFor && { ...labelFor, label: ev.target.value })} maxLength={40} autoFocus />
      </FormDialog>

        <div className="mt-6 flex items-center gap-4 rounded-[1.2rem] border border-[#2f6fd1]/70 bg-gradient-to-r from-[#0d2347] to-[#0b1b38] px-5 py-4 shadow-[0_0_24px_-10px_rgb(47_140_255/0.7)]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#13305c] text-[#5aa2ff]">
            <ShieldCheck className="size-7" strokeWidth={1.8} />
          </span>
          <div>
            <div className="text-[1.1rem] font-bold text-[#ffb53c]">{t('contacts.privacyTitle')}</div>
            <div className="text-[0.98rem] text-[#e3e7f0]">{t('contacts.privacyBody')}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const orangeCta = 'inline-flex h-[3.4rem] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-7 text-[1.08rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105';

/** Renders the "**word**" part of a translated title in orange. */
function Accent({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}
    </>
  );
}

export default function ContactsPage() {
  return (
    <Suspense>
      <Contacts />
    </Suspense>
  );
}
