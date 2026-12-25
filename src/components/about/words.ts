export interface Word {
  es: string;
  say: string;
  meaning: string;
}

export const WORDS: readonly Word[] = [
  { es: 'chido', say: 'CHEE-doh', meaning: 'Cool.' },
  { es: 'ahorita', say: 'ah-oh-REE-tah', meaning: 'Right now. Or later. Or never.' },
  { es: 'güey', say: 'WAY', meaning: 'Dude. Also a greeting, and a comma.' },
  { es: 'chela', say: 'CHEH-lah', meaning: 'A cold beer.' },
  { es: 'órale', say: 'OH-rah-leh', meaning: 'OK. Or wow. Or let’s go.' },
  { es: 'neta', say: 'NEH-tah', meaning: 'The truth. “¿Neta?” is “for real?”' },
  { es: 'aguas', say: 'AH-gwahs', meaning: 'Watch out! Word for word, “waters”.' },
  { es: 'chamba', say: 'CHAHM-bah', meaning: 'Work. What comes at 9:00.' },
  { es: 'sale', say: 'SAH-leh', meaning: 'Deal. The plan is made.' },
  { es: 'buena onda', say: 'BWEH-nah OHN-dah', meaning: 'Good vibes. Said of a person you like.' },
];

export const nextWord = (index: number) => (index + 1) % WORDS.length;
