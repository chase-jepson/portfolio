import { relative } from 'node:path';
import type { Import } from './import-photos.ts';

const escape = (text: string) => text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

export function contactSheet({ rows, photos, problems }: Import, crops: ReadonlyMap<string, string>, folder: string): string {
  const card = ({ slot, label, moment, isMomentSkipped, isPhotoSkipped }: Import['rows'][number]) => {
    const own = photos.filter((photo) => photo.slot === slot);
    const pictures = own.map(({ file, note }) => {
      const crop = crops.get(file);
      return `<figure>${crop ? `<img src="${escape(encodeURI(relative(folder, crop)))}" alt="${escape(note.alt)}">` : '<p class="bad">No crop: see the list of problems.</p>'}
        <figcaption>${note.alt ? `Reads as: ${escape(note.alt)}` : '<b class="bad">No words yet for people who can’t see it</b>'}<br><small>${escape(file)}${note.keep ? `, keeps the ${escape(note.keep)}` : ''}</small></figcaption></figure>`;
    });
    const words = moment ? `<blockquote>${escape(moment)}</blockquote>` : `<p class="none">${isMomentSkipped ? 'No sentence: skipped' : ''}</p>`;
    return `<section><h2>${escape(label)}</h2>${pictures.join('') || `<p class="none">${isPhotoSkipped ? 'No photo: skipped' : 'No photo yet'}</p>`}${words}</section>`;
  };
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Photos and moments to confirm</title>
<style>
body { margin: 32px; background: #f6f1e7; color: #2b2620; font: 17px/1.5 system-ui; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 28px; }
section { border-top: 2px solid #2b2620; } h2 { margin: 8px 0; font-size: 20px; }
figure { margin: 0 0 14px; } img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 4px; }
figcaption, .none { color: #6b6257; font-size: 14px; } blockquote { margin: 0; font-size: 18px; } .bad { color: #a3231a; }
</style>
<h1>Photos: ${photos.length}. Moments: ${rows.filter(({ moment }) => moment).length}.</h1>
${problems.length > 0 ? `<div class="bad"><p>${problems.length} still to fix:</p><ul>${problems.map((problem) => `<li>${escape(problem)}</li>`).join('')}</ul></div>` : '<p>Everything is filled in. This is how each photo is cropped on the page.</p>'}
<main>${rows.map(card).join('\n')}</main></html>
`;
}
