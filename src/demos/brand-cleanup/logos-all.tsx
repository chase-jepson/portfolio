import { FIRST_DRAWINGS, logoFrom, OTTER } from './logos';

export const Logo = logoFrom({
  ...FIRST_DRAWINGS,
  lanternfig: (
    <>
      <path fill="#3b2350" d="M0 0h48v48H0z" />
      <path fill="none" stroke="#f2c14e" stroke-width="2" d="M16 17a8 8 0 0 1 16 0" />
      <path fill="#f2c14e" d="M24 14c1 4 11 8 11 17a11 9 0 0 1-22 0c0-9 10-13 11-17z" />
      <path fill="#3b2350" d="M24 24c3 4 4 5 4 8a4 4 0 0 1-8 0c0-3 1-4 4-8z" />
    </>
  ),
  'moss-otter': (
    <>
      <path fill="#dfe8c9" d="M0 0h48v48H0z" />
      {OTTER}
      <path fill="#6f8f3a" d="M12 21c2-9 22-9 24 0-3-2-5 1-8-1s-5 2-8 0-5 3-8 1z" />
    </>
  ),
  quillbrook: (
    <>
      <path fill="#eee" d="M0 0h48v48H0z" />
      <path fill="#1c2b4a" d="M37 8c-13 1-21 10-22 23l-3 6 2 1 3-6c12-2 19-11 20-24z" />
      <path fill="none" stroke="#eee" stroke-width="1.4" d="m17 31 13-15" />
      <path fill="none" stroke="#1c2b4a" stroke-width="2" d="M20 39c3-2 5-2 8 0s5 2 8 0" />
    </>
  ),
  tidewick: (
    <>
      <path fill="#0e4a5c" d="M0 0h48v48H0z" />
      <path fill="#ffd27a" d="M24 8c1 5 6 7 6 13a6 6 0 0 1-12 0c0-6 5-8 6-13z" />
      <path fill="none" stroke="#fff" stroke-width="2.4" d="M8 32c4-3 7-3 10.7 0s7 3 10.6 0 7-3 10.7 0M8 39c4-3 7-3 10.7 0s7 3 10.6 0 7-3 10.7 0" />
    </>
  ),
  'nine-kettles': (
    <>
      <path fill="#c4552b" d="M0 0h48v48H0z" />
      <path fill="none" stroke="#fff" stroke-width="2.4" d="M16 18a8 8 0 0 1 16 0" />
      <path fill="#fff" d="M13 20h22l3 14a4 4 0 0 1-4 5H14a4 4 0 0 1-4-5zM36 25l6-4 1 2-5 7z" />
      <path fill="none" stroke="#c4552b" stroke-width="2.6" d="M27.5 28a3.5 3.5 0 1 0-3.5 3.5c2 0 3.5-1.5 3.5-3.5 0 4-1 6-4 8" />
    </>
  ),
  'dr-plumhollow': (
    <>
      <path fill="#efe6f5" d="M0 0h48v48H0z" />
      <circle cx="23" cy="28" r="12" fill="#6b3a7d" />
      <path fill="#4f8a4b" d="M23 16c2-6 7-8 12-7-1 5-6 8-12 7z" />
      <circle cx="27" cy="26" r="5" fill="none" stroke="#efe6f5" stroke-width="1.8" />
      <path fill="none" stroke="#6b3a7d" stroke-width="1.6" d="M31.5 28c5 2 5 7 3 11" />
    </>
  ),
  'vesper-and-thyme': (
    <>
      <path fill="#24324a" d="M0 0h48v48H0z" />
      <path fill="#f4e6b8" d="M20 9a14 14 0 1 0 14 21A13 13 0 0 1 20 9z" />
      <path fill="none" stroke="#9cc08b" stroke-width="2" d="M30 38c5-6 7-12 7-21" />
      <path fill="#9cc08b" d="M37 17c-3 0-5-2-5-5 3 0 5 2 5 5zm-1 8c-3 0-5-2-5-4 3-1 5 1 5 4zm1-1c0-3 1-5 4-5 0 3-1 5-4 5zm-3 8c0-3 2-5 5-4 0 3-2 5-5 4z" />
    </>
  ),
  'fennel-and-fog': (
    <>
      <path fill="#eee" d="M0 0h48v48H0z" />
      <path fill="#7da35a" d="M24 40c-7 0-11-4-11-9 0-6 6-7 8-14l-4-7 5 5 2-8 2 8 5-5-4 7c2 7 8 8 8 14 0 5-4 9-11 9z" />
      <path fill="none" stroke="#eee" stroke-width="2.2" d="M8 27c5-3 8 2 13 0s8-3 19 0M8 34c5-3 8 2 13 0s8-3 19 0" />
    </>
  ),
  'copper-heron': (
    <>
      <path fill="#fbf3ea" d="M0 0h48v48H0z" />
      <path fill="none" stroke="#a8622e" stroke-width="2.6" stroke-linejoin="round" d="M38 12h-9c-4 0-5 4-3 7s2 6-3 8c-5 1-9 3-12 7 8 2 16 0 17-6M22 34v8m4-9v9" />
      <circle cx="29" cy="11" r="2.4" fill="#a8622e" />
    </>
  ),
  bramblewren: (
    <>
      <path fill="#4a1230" d="M0 0h48v48H0z" />
      <g fill="#e27aa0">
        <circle cx="18" cy="25" r="5" />
        <circle cx="28" cy="25" r="5" />
        <circle cx="23" cy="33" r="5" />
        <circle cx="33" cy="33" r="3.5" />
      </g>
      <path fill="#8fbf7a" d="M23 21c-1-7 3-11 10-12 0 7-4 11-10 12z" />
    </>
  ),
});
