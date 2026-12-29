"use client";

import { useSiteData } from '@/components/SiteDataProvider';
import type { HolidayTheme } from '@/lib/holiday-theme';

// Original spot illustrations: the same printed-paper vocabulary at every size.
// No filters, recolouring, masks, or overlays are applied to the product photos.
function Sprig({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    <path d="M0 0Q-3-25 0-62" fill="none" stroke="var(--season-leaf-dark)" strokeWidth="2" />
    {[0, 1, 2, 3, 4, 5].map(i => <g key={i} transform={`translate(0 ${-8 - i * 8})`}>
      <path d="M0 2Q-14-1-19-15Q-5-14 0-3" fill="var(--season-leaf)" />
      <path d="M0 0Q14-3 17-17Q4-14 0-5" fill="var(--season-leaf-dark)" />
      <path d="m-2-3-11-8m15 6 9-8" stroke="var(--season-paper)" opacity=".28" fill="none" />
    </g>)}
  </g>;
}

function Bow() {
  return <g stroke="var(--season-ink)" strokeWidth="1.2" strokeLinejoin="round">
    <path d="M93 105q-37-44-43-14q-3 24 43 14m3-1q39-39 43-11q2 23-43 11" fill="var(--season-accent)" />
    <path d="m88 108-13 37 15-6 7 9 7-39m-5 0 22 30 4-14 13 1-34-22" fill="var(--season-accent)" />
    <path d="m60 94 27 10m43-7-26 8m-13 13-5 17m20-18 12 14" opacity=".4" fill="none" />
    <path d="m88 101 13-3 5 13-15 5z" fill="var(--season-accent-light)" />
  </g>;
}

function Star({ x, y, size = 12 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 12})`} d="m0-12 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="var(--season-gold)" />;
}

function Blossom({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    {[0, 60, 120, 180, 240, 300].map(angle => <ellipse key={angle} cy="-12" rx="7" ry="15" transform={`rotate(${angle})`} fill="var(--season-accent-light)" stroke="var(--season-accent)" strokeWidth=".7" />)}
    <circle r="7" fill="var(--season-gold)" /><circle r="3" fill="var(--season-ink)" opacity=".55" />
  </g>;
}

function Artwork({ theme }: { theme: HolidayTheme }) {
  switch (theme) {
    case 'christmas': return <>
      <Sprig x={145} y={151} rotate={-50} /><Sprig x={143} y={147} rotate={-10} /><Sprig x={139} y={144} rotate={35} />
      <path d="M39 20q19 7 15 36m43-38q-8 25 0 42" stroke="var(--season-gold)" fill="none" />
      <circle cx="53" cy="73" r="20" fill="var(--season-accent)" stroke="var(--season-ink)" />
      <path d="M40 63q3-10 15-7M38 78q15-8 34-1" stroke="var(--season-accent-light)" strokeWidth="2" fill="none" opacity=".7" />
      <path d="m47 51 10-1 1 7-10 1z" fill="var(--season-gold)" />
      <ellipse cx="98" cy="76" rx="15" ry="22" fill="var(--season-paper)" stroke="var(--season-gold)" />
      <path d="M86 66h24m-26 9h29m-27 9h24" stroke="var(--season-gold)" fill="none" />
      <circle cx="120" cy="117" r="6" fill="var(--season-accent)" /><circle cx="134" cy="110" r="5" fill="var(--season-accent-light)" />
      <Star x={27} y={115} size={7} /><Star x={128} y={37} size={8} />
    </>;
    case 'new-year': return <>
      <path d="m143 140-56-30 48-57z" fill="var(--season-ink)" stroke="var(--season-gold)" strokeWidth="2" />
      <path d="m89 110 47-29m-39 33 40-16m-29 22 31-9m-18 16 20-3" stroke="var(--season-gold)" fill="none" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(angle => <path key={angle} transform={`translate(63 59) rotate(${angle})`} d="M0-15v-22m0-7v-4" stroke="var(--season-gold)" strokeWidth="2" />)}
      <path d="M87 123Q55 97 43 121T18 116m103-61q-22-20-7-36" stroke="var(--season-accent)" strokeWidth="3" fill="none" />
      <Star x={61} y={59} /><Star x={24} y={27} size={6} /><Star x={110} y={50} size={8} />
      <circle cx="37" cy="93" r="3" fill="var(--season-accent)" /><circle cx="112" cy="13" r="3" fill="var(--season-gold)" />
    </>;
    case 'valentines': return <>
      <Sprig x={138} y={144} rotate={-45} /><Sprig x={136} y={143} rotate={12} />
      <path d="M83 94C12 57 48 13 76 45C101 10 148 47 83 94Z" fill="var(--season-accent)" stroke="var(--season-ink)" strokeWidth="1.4" />
      <path d="M83 79C42 54 56 36 72 53" stroke="var(--season-accent-light)" strokeWidth="2.2" fill="none" />
      <g transform="translate(-8 6)"><Bow /></g>
      <Blossom x={34} y={108} rotate={10} />
      <path d="M132 35c-17-15-25 1-10 14c18-5 23-19 10-14" fill="var(--season-accent-light)" stroke="var(--season-accent)" />
    </>;
    case 'easter': return <>
      <Sprig x={140} y={146} rotate={-42} /><Sprig x={142} y={146} rotate={10} />
      <path d="M71 124c-49 0-36-68-14-78c22 1 63 78 14 78Z" fill="var(--season-accent-light)" stroke="var(--season-accent)" strokeWidth="1.4" />
      <path d="M42 88q23 18 43-5m-44 19q26 17 49-3" stroke="var(--season-paper)" strokeWidth="5" fill="none" />
      <path d="M103 135c-37 5-28-47-14-59c18-4 51 53 14 59Z" fill="var(--season-gold)" stroke="var(--season-ink)" />
      {[91, 102, 113].map(x => <circle key={x} cx={x} cy={108 + (x % 3) * 5} r="2" fill="var(--season-paper)" />)}
      <Blossom x={35} y={42} rotate={20} /><Blossom x={118} y={48} rotate={-12} />
    </>;
    case 'independence-day': return <>
      <path d="M20 25q55 31 124 2" stroke="var(--season-ink)" fill="none" strokeWidth="1.5" />
      <path d="m28 31 21 7-17 23z" fill="var(--season-accent)" /><path d="m59 40 23 1-13 24z" fill="var(--season-paper)" stroke="var(--season-ink)" /><path d="m95 38 24-4-7 27z" fill="var(--season-ink)" />
      <g transform="translate(95 105)">
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle, i) => <path key={angle} transform={`rotate(${angle})`} d="m-3-19-8-22 11-6 11 6-8 22z" fill={i % 2 ? 'var(--season-paper)' : 'var(--season-accent)'} stroke="var(--season-ink)" strokeWidth=".4" />)}
        <circle r="21" fill="var(--season-ink)" stroke="var(--season-gold)" /><Star x={0} y={0} size={13} />
      </g>
      <path d="m84 138-8 19 17-6 10 7 4-21" fill="var(--season-accent)" />
      <Star x={27} y={108} size={8} />
    </>;
    case 'halloween': return <>
      <path d="M85 21a40 40 0 1 0 29 56A32 32 0 0 1 85 21Z" fill="var(--season-gold)" />
      <path d="M46 52q13-14 23 3q-3-18 11-16q-5-11-8-10l-8 4-6-6q-1 8-3 10q-9-7-9 15Z" fill="var(--season-ink)" />
      <path d="m115 80 7-13 5 2-6 15" fill="var(--season-leaf-dark)" />
      <ellipse cx="111" cy="115" rx="34" ry="29" fill="var(--season-accent)" stroke="var(--season-ink)" />
      <ellipse cx="111" cy="115" rx="17" ry="29" fill="var(--season-accent-light)" stroke="var(--season-accent)" strokeWidth="2" />
      <path d="m92 108 7-9 3 10m14 0 6-10 6 10m-31 15q15 12 29-1" fill="var(--season-ink)" stroke="var(--season-ink)" strokeWidth="2" />
      <Star x={29} y={103} size={6} /><Star x={134} y={35} size={7} />
    </>;
    case 'thanksgiving': return <>
      <Sprig x={143} y={146} rotate={-25} />
      <path d="M81 128 66 102 40 104l7-15-21-14 26-3-2-24 21 14 13-27 7 31 23-11-6 26 24 9-27 12-3 24-15-8Z" fill="var(--season-accent)" stroke="var(--season-ink)" strokeWidth="1" />
      <path d="m89 136-8-66m1 29-23-16m24 22 21-18" stroke="var(--season-gold)" strokeWidth="1.5" fill="none" />
      <g transform="rotate(-20 53 127)"><path d="M40 119q-7 28 16 28q22-3 12-28" fill="var(--season-gold)" stroke="var(--season-ink)" /><path d="M36 121q17-23 36-1Z" fill="var(--season-ink)" /><path d="m52 109 2-12" stroke="var(--season-leaf-dark)" strokeWidth="4" /></g>
      <path d="m123 92 18-62m-11 38-13-15m17 1 16-10m-13-4-10-14" stroke="var(--season-gold)" strokeWidth="2" fill="none" />
    </>;
    default: return null;
  }
}

export function SeasonalArtDefinitions() {
  const { content } = useSiteData();
  if (content.holidayTheme === 'default') return null;
  return <svg className="seasonalArtDefinitions" data-theme={content.holidayTheme} aria-hidden="true" focusable="false">
    <defs><symbol id={`levien-season-${content.holidayTheme}`} viewBox="0 0 160 160"><Artwork theme={content.holidayTheme} /></symbol></defs>
  </svg>;
}

export function SeasonalAccent({ placement }: { placement: 'card' | 'header' | 'menu' | 'footer' }) {
  const { content } = useSiteData();
  if (content.holidayTheme === 'default') return null;
  return <span className={`seasonalAccent seasonalAccent--${placement}`} data-theme={content.holidayTheme} aria-hidden="true">
    <svg viewBox="0 0 160 160" fill="none" focusable="false"><use href={`#levien-season-${content.holidayTheme}`} /></svg>
  </span>;
}
