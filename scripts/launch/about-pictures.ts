import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type ReadImage = (file: string) => { metadata(): Promise<{ exif?: unknown; xmp?: unknown; iptc?: unknown }> };

const PICTURE = /\.(?:jpe?g|png|webp|avif)$/i;
const decode = (text: string) =>
  text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

export async function aboutPictureProblems(
  { dist, files, source = 'src/components/about' }: { dist: string; files: readonly string[]; source?: string },
  read: ReadImage,
): Promise<string[]> {
  const html = readFileSync(join(dist, 'about/index.html'), 'utf8');
  const text = decode(html);
  const photos = JSON.parse(readFileSync(join(source, 'photos.json'), 'utf8')) as Record<string, { src: string; alt: string }[]>;
  const { moments } = JSON.parse(readFileSync(join(source, 'moments.json'), 'utf8')) as { moments: Record<string, string> };
  const alts = [...html.matchAll(/<img\b[^>]*?\balt(?:="([^"]*)")?[\s>]/g)].map(([, alt = '']) => decode(alt));
  const count = (html.match(/<img\b/g) ?? []).length;
  const pictures = files.filter((file) => PICTURE.test(file));
  const hidden = await Promise.all(
    pictures.map(async (file) => {
      const { exif, xmp, iptc } = await read(join(dist, file)).metadata();
      return exif || xmp || iptc ? [`${file} still says something about where or when it was made`] : [];
    }),
  );
  const listed = Object.entries(photos).flatMap(([slot, own]) => own.map((photo) => ({ slot, ...photo })));
  return [
    ...(alts.length < count ? [`${count - alts.length} picture(s) have no alt text at all`] : []),
    ...listed.filter(({ alt }) => !alts.includes(alt)).map(({ slot, src }) => `${slot}: ${src} is not on the page with its words`),
    ...Object.entries(moments).filter(([, moment]) => !text.includes(moment)).map(([slot]) => `${slot}: its sentence is not on the page, word for word`),
    ...(listed.length > 0 && pictures.length === 0 ? ['the build has no new pictures'] : []),
    ...hidden.flat(),
  ];
}
