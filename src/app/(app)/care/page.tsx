'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useI18n } from '@/i18n';
import { FamilyOverview } from '@/components/care';
import { CoupleArt } from '@/components/care-art';
import { cx } from '@/components/ui';

export default function CarePage() {
  const { t } = useI18n();
  const features = [
    { key: 'checkins', Icon: CheckIcon, card: 'from-[#fffaf3] to-[#fdecd6]' },
    { key: 'medicines', Icon: PillIcon, card: 'from-[#f8f4ff] to-[#e9defc]' },
    { key: 'alerts', Icon: BellIcon, card: 'from-[#fff6fa] to-[#fde1ee]' },
  ] as const;
  return (
    <div>
      <FamilyBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-5 px-1 sm:px-2">
          <CoupleArt className="pointer-events-none absolute -top-[3.6rem] right-[4rem] hidden h-[12.2rem] w-auto xl:block" />
          <div className="relative flex items-center gap-4 xl:pe-[24rem]">
            <span className="flex size-[4.8rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-gradient-to-br from-white to-[#f7eefb] shadow-[0_10px_24px_-12px_rgb(220_50_120/0.45)]">
              <PeopleGradientIcon className="size-11" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-[#2a1454] sm:text-[2.7rem]">{t('care.familyTitle')}</h1>
              <p className="mt-2.5 max-w-[29rem] text-[1.05rem] leading-snug text-[#2f2547]">{t('care.heroSubtitle')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[6rem] mt-3 h-3 w-56 text-[#f4c21a]">
            <path d="M3 9C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* What you get once they share */}
        <ul className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {features.map(({ key, Icon, card }) => (
            <li key={key}>
              <Link
                href="/get-started?step=invite"
                className={cx('flex items-center gap-3 rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-3.5 py-3.5 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)] transition hover:brightness-[0.98]', card)}
              >
                <Icon className="size-[2.6rem] shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.02rem] font-extrabold tracking-tight text-[#2a1454]">{t(`care.feature.${key}`)}</span>
                  <span className="mt-0.5 block text-[0.78rem] text-[#3e3556] xl:whitespace-nowrap">{t(`care.feature.${key}Body`)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-[#2a1454] rtl:rotate-180" strokeWidth={2.2} />
              </Link>
            </li>
          ))}
        </ul>

        <FamilyOverview illustrated />
      </div>
    </div>
  );
}

function FamilyBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f2e9fc] via-[#f6effc] to-[#f4eafb]" />
      <div className="absolute -top-28 right-[4%] h-[20rem] w-[34rem] rounded-full bg-[radial-gradient(ellipse,rgb(252_206_228/0.9),rgb(248_214_236/0.35)_55%,transparent_72%)]" />
      <div className="absolute bottom-0 left-[30%] size-80 rounded-full bg-[#efdff8]/60 blur-3xl" />
    </div>
  );
}

function PeopleGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} aria-hidden>
      <defs>
        <linearGradient id="fam-people" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0378a" />
          <stop offset="1" stopColor="#e11d74" />
        </linearGradient>
      </defs>
      <g stroke="url(#fam-people)" strokeWidth="3" fill="none" strokeLinecap="round">
        <circle cx="22" cy="13" r="5.5" />
        <circle cx="10.5" cy="17" r="4.2" />
        <circle cx="33.5" cy="17" r="4.2" />
        <path d="M12.5 36c0-6.5 4.2-11 9.5-11s9.5 4.5 9.5 11" />
        <path d="M3.5 33c0-5 3-8 7-8 1.6 0 3 .4 4.2 1.2M40.5 33c0-5-3-8-7-8-1.6 0-3 .4-4.2 1.2" />
      </g>
    </svg>
  );
}
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect x="9" y="11" width="26" height="26" rx="5" fill="#fff" stroke="#f59e0b" strokeWidth="3" />
      <path d="m15 24 6 6 18-19" stroke="#f08a1c" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function PillIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <g transform="rotate(-45 24 24)">
        <rect x="8" y="16" width="32" height="16" rx="8" fill="#fff" stroke="#8b5cf6" strokeWidth="3" />
        <path d="M24 16v16" stroke="#8b5cf6" strokeWidth="3" />
        <path d="M24 18h8a6 6 0 0 1 0 12h-8z" fill="#e4d6fb" />
      </g>
    </svg>
  );
}
function BellIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path d="M12 33h24l-3-4v-9a9 9 0 0 0-18 0v9z" fill="#fff" stroke="#ec2f6b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M20 37a4 4 0 0 0 8 0M24 8v3" stroke="#ec2f6b" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
