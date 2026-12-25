export function answerKey(s: string): string {
  return s.normalize('NFC').trim().toLocaleLowerCase('es-MX');
}

export function foldAccents(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
