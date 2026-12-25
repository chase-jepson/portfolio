export type Art = 'jar' | 'tube' | 'pouch' | 'cart' | 'bottle' | 'can' | 'tray';

const NAMES: Record<Art, string> = {
  jar: 'a glass jar', tube: 'a pre-roll tube', pouch: 'a pouch', cart: 'a vape cartridge', bottle: 'a dropper bottle', can: 'a can', tray: 'a rolling tray',
};
const BACKDROPS = ['#eef2e6', '#f3ece2', '#e7eef2'];

const SHAPES: Record<Art, preact.JSX.Element> = {
  jar: (
    <>
      <rect x="22" y="28" width="36" height="38" rx="7" fill="#dfe8d2" stroke="#7d8f66" stroke-width="1.5" />
      <path d="M27 47c4-5 9-3 13-6s9-1 13 3v15a5 5 0 0 1-5 5H32a5 5 0 0 1-5-5z" fill="#93a866" />
      <rect x="20" y="18" width="40" height="11" rx="3" fill="#2f3a2a" />
    </>
  ),
  tube: (
    <>
      <rect x="33" y="12" width="14" height="56" rx="7" fill="#f6f4ee" stroke="#8b8577" stroke-width="1.5" />
      <rect x="33" y="12" width="14" height="10" rx="5" fill="#2f3a2a" />
      <path d="M37 30h6l-1 30h-4z" fill="#c9b98f" />
    </>
  ),
  pouch: (
    <>
      <path d="M22 22h36l-3 46H25z" fill="#f0c9a8" stroke="#a87250" stroke-width="1.5" />
      <path d="M22 22h36v6H22z" fill="#a87250" />
      <circle cx="40" cy="46" r="8" fill="#fff6ec" />
    </>
  ),
  cart: (
    <>
      <rect x="35" y="14" width="10" height="10" rx="2" fill="#2f3a2a" />
      <rect x="33" y="24" width="14" height="34" rx="3" fill="#f4e7b5" stroke="#9a8545" stroke-width="1.5" />
      <rect x="31" y="58" width="18" height="10" rx="2" fill="#6b6f73" />
    </>
  ),
  bottle: (
    <>
      <rect x="36" y="12" width="8" height="12" rx="3" fill="#2f3a2a" />
      <rect x="33" y="22" width="14" height="6" rx="2" fill="#555b52" />
      <rect x="28" y="28" width="24" height="40" rx="6" fill="#c6905a" stroke="#7e5630" stroke-width="1.5" />
      <rect x="31" y="40" width="18" height="16" rx="2" fill="#fff6ec" />
    </>
  ),
  can: (
    <>
      <rect x="28" y="16" width="24" height="50" rx="5" fill="#cfe3e8" stroke="#5f8a95" stroke-width="1.5" />
      <rect x="28" y="16" width="24" height="6" rx="3" fill="#9fb9c0" />
      <circle cx="40" cy="42" r="7" fill="#f2cf45" />
    </>
  ),
  tray: (
    <>
      <rect x="14" y="26" width="52" height="32" rx="6" fill="#d7d1e8" stroke="#6f6496" stroke-width="1.5" />
      <path d="M30 42c3-7 9-9 14-7-4 1-6 5-5 9 4-3 9-2 11 2-6 3-14 3-20-4z" fill="#6f6496" />
    </>
  ),
};

const partsOf = (id: string): { art: Art; number: number } => {
  const [art, number] = id.split('-');
  return { art: (art as Art) in SHAPES ? (art as Art) : 'pouch', number: Number(number) || 1 };
};

export function ProductPhoto({ id }: { id: string }) {
  const { art, number } = partsOf(id);
  return (
    <svg viewBox="0 0 80 80" width="100%" height="100%" role="img" aria-label={`Photo ${number}: ${NAMES[art]}`}>
      <rect width="80" height="80" fill={BACKDROPS[(number - 1) % BACKDROPS.length]} />
      {SHAPES[art]}
    </svg>
  );
}
