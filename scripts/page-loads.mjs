import { posix } from 'node:path';

const ATTRIBUTES = `(?:[^>"']|"[^"]*"|'[^']*')*`;
const tags = (names) => new RegExp(`<(?:${names})\\b${ATTRIBUTES}>`, 'gi');
const LINK_TAG = tags('link');
const MEDIA_TAG = tags('img|source|video|audio');
const LAZY_IMAGE = new RegExp(`<img\\b${ATTRIBUTES}\\sloading\\s*=\\s*["']?lazy\\b`, 'i');
const PICTURE = /<picture\b[\s\S]*?<\/picture>/gi;
const SCRIPT_ELEMENT = new RegExp(`<script\\b(${ATTRIBUTES})>([\\s\\S]*?)<\\/script>`, 'gi');
const STYLE_ELEMENT = new RegExp(`<style\\b${ATTRIBUTES}>([\\s\\S]*?)<\\/style>`, 'gi');
const STYLE_ATTRIBUTE = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const SRCSET_ADDRESS = /[\s,]*(\S*[^\s,])(?:\s+[^,]+)?,?/g;
const FONT_FACE = /@font-face\s*\{[^}]*\}/gi;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/gi;
const CSS_IMPORT = /@import\s*(?:url\(\s*)?(?:\\?["'])?([^\\"')\s;]+)/gi;
const STATIC_IMPORT = /\b(?:import|export)\s*(?:[^'";()]*?\bfrom\s*)?["']([^"']+)["']/g;
const NAMED_FILE = /["'`]([\w./-]+\.(?:css|m?js))["'`]/g;
const LOADING_RELS = ['stylesheet', 'modulepreload', 'preload', 'icon'];
const OTHER_HOST = /^(?:https?:)?\/\//i;

const decode = (value) =>
  value.replace(/&(?:quot|#34|#x22);/gi, '"').replace(/&(?:apos|#39|#x27);/gi, "'").replace(/&amp;/gi, '&');

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? decode(match[2] ?? match[3] ?? match[4]) : undefined;
}

const firstGroup = (match) => match.slice(1).find((group) => group !== undefined);
const srcset = (value = '') => [...value.matchAll(SRCSET_ADDRESS)].map(firstGroup);

const load = (addresses, isLazy = false) => ({ addresses: addresses.filter(Boolean), isLazy });

const cssUrls = (css) => [...css.matchAll(CSS_URL)].map(firstGroup);
const cssImports = (css) => [...css.matchAll(CSS_IMPORT)].map(firstGroup);
const cssLoads = (css) => [...new Set([...cssUrls(css), ...cssImports(css)])].map((address) => load([address]));
const scriptLoads = (source) => [...source.matchAll(STATIC_IMPORT)].map((match) => load([match[1]]));

function linkLoads(html) {
  return (html.match(LINK_TAG) ?? [])
    .filter((tag) => {
      const rels = (attribute(tag, 'rel') ?? '').toLowerCase().split(/\s+/);
      return LOADING_RELS.some((rel) => rels.includes(rel));
    })
    .map((tag) => load([attribute(tag, 'href'), ...srcset(attribute(tag, 'imagesrcset'))]));
}

function mediaLoads(html) {
  const sources = (tag) => [attribute(tag, 'src'), ...srcset(attribute(tag, 'srcset'))];
  const pictures = (html.match(PICTURE) ?? []).map((picture) =>
    load((picture.match(MEDIA_TAG) ?? []).flatMap(sources), LAZY_IMAGE.test(picture)),
  );
  const others = (html.replace(PICTURE, '').match(MEDIA_TAG) ?? []).flatMap((tag) => [
    load(sources(tag), LAZY_IMAGE.test(tag)),
    load([attribute(tag, 'poster')]),
  ]);
  return [...pictures, ...others];
}

function htmlLoads(html) {
  const scripts = [...html.matchAll(SCRIPT_ELEMENT)].flatMap(([, attributes, body]) => {
    const src = attribute(` ${attributes}`, 'src');
    if (src) return [load([src])];
    return attribute(` ${attributes}`, 'type')?.toLowerCase() === 'module' ? scriptLoads(body) : [];
  });
  const markup = html.replace(SCRIPT_ELEMENT, '');
  const css = [...markup.matchAll(STYLE_ELEMENT), ...markup.matchAll(STYLE_ATTRIBUTE)].map((match) => decode(firstGroup(match)));
  return [...linkLoads(markup), ...scripts, ...mediaLoads(markup), ...cssLoads(css.join('\n'))];
}

export function loadsOf(text, path) {
  if (/\.html$/i.test(path)) return htmlLoads(text);
  if (/\.css$/i.test(path)) return cssLoads(text);
  if (/\.m?js$/i.test(path)) return scriptLoads(text);
  return [];
}

export function outsideAddresses(text, path) {
  const addresses = [...loadsOf(text, path).flatMap((item) => item.addresses), ...cssImports(text)];
  return [...new Set(addresses)].filter((address) => OTHER_HOST.test(address));
}

export function namedFiles(text, path) {
  if (!/\.m?js$/i.test(path)) return [];
  return [...text.matchAll(NAMED_FILE)].map(([, name]) => toLocalPath(name.startsWith('_astro/') ? `/${name}` : name, path));
}

export const fontAddresses = (text) => cssUrls((text.match(FONT_FACE) ?? []).join('\n'));

export function toLocalPath(address, fromUrlPath) {
  if (!address || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(address)) return null;
  const clean = address.split(/[?#]/)[0];
  return clean.startsWith('/') ? clean : posix.join(posix.dirname(fromUrlPath), clean);
}
