import type { ComponentChildren } from 'preact';

export type Drawings = Readonly<Record<string, ComponentChildren>>;

export const OTTER = (
  <>
    <circle cx="14" cy="20" r="4" fill="#5d4633" />
    <circle cx="34" cy="20" r="4" fill="#5d4633" />
    <ellipse cx="24" cy="27" rx="14" ry="12" fill="#5d4633" />
    <ellipse cx="24" cy="32" rx="8" ry="6" fill="#efe3d0" />
    <path fill="#2b2119" d="M21 28h6l-3 3.4zM17 24h2.6v2.6H17zm11.4 0H31v2.6h-2.6z" />
  </>
);

export const FIRST_DRAWINGS: Drawings = {
  'moss-otter-store': (
    <>
      <path fill="#f0a35e" d="M0 0h48v48H0z" />
      {OTTER}
      <path fill="#2f6f73" d="m24 3 6 14H18zM24 42l-8-4v8zl8-4v8z" />
    </>
  ),
  'quill-and-brook': (
    <>
      <path fill="#f4e3c1" d="M0 0h48v48H0z" />
      <circle cx="24" cy="24" r="17" fill="none" stroke="#7a2f1d" stroke-width="2" />
      <path fill="none" stroke="#7a2f1d" stroke-width="3" stroke-linecap="round" d="M32 34 20 20c-3-4 0-7 3-7s6 4 2 7l-5 4c-4 4-2 10 3 10s8-4 9-9" />
    </>
  ),
  tidewink: (
    <>
      <path fill="#ffd3df" d="M0 0h48v48H0z" />
      <circle cx="24" cy="24" r="15" fill="#d43d6e" />
      <circle cx="18.5" cy="21" r="2.6" fill="#fff" />
      <path fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" d="M26 21c2-2 5-2 7 0M17 29c4 5 10 5 14 0" />
    </>
  ),
};

interface LogoProps {
  logo?: string;
  class?: string;
}

export const logoFrom = (drawings: Drawings) =>
  function Logo({ logo, class: extra = 'k-thumb' }: LogoProps) {
    if (!logo) return null;
    const drawing = drawings[logo];
    if (!drawing) return <img class={extra} src={logo} alt="" />;
    return <svg class={extra} viewBox="0 0 48 48" aria-hidden="true" data-logo={logo}>{drawing}</svg>;
  };

export const FirstLogo = logoFrom(FIRST_DRAWINGS);
