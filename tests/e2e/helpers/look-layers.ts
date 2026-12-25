import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const lookSource = (dir: string) => readdirSync(dir)
  .filter((name) => name.endsWith('.css'))
  .map((name) => readFileSync(join(dir, name), 'utf8').replace(/@import[^;]+;/g, ''))
  .join('\n');

export interface Trial {
  source: string;
  prefix: string;
  sentinels: string[];
  layer?: string;
  isLast?: boolean;
}

export function lookValuesThatWin({ source, prefix, sentinels, layer, isLast }: Trial) {
  const alone = new RegExp(`^(\\.${prefix}-[\\w-]+|:root)$`);
  type Alone = { selector: string; rule: CSSStyleRule };
  const aloneRules = (rules: CSSRuleList, isAnyWidth = false): Alone[] => [...rules].flatMap((rule) => {
    if (rule instanceof CSSLayerBlockRule || (isAnyWidth && rule instanceof CSSMediaRule)) return aloneRules(rule.cssRules, isAnyWidth);
    if (!(rule instanceof CSSStyleRule)) return [];
    return rule.selectorText.split(',').map((part) => part.trim()).filter((part) => alone.test(part)).map((selector) => ({ selector, rule }));
  });
  const settings = ({ selector, rule }: Alone) => [...rule.style]
    .map((property) => ({ selector, property, value: rule.style.getPropertyValue(property) }))
    .filter(({ value }) => value);
  const lookSheet = new CSSStyleSheet();
  lookSheet.replaceSync(source);
  const key = (s: { selector: string; property: string; value: string }) => `${s.selector}|${s.property}|${s.value}`;
  const fromLook = new Set(aloneRules(lookSheet.cssRules).flatMap(settings).map(key));
  const lookUses = new Set(aloneRules(lookSheet.cssRules, true).flatMap(settings).map(key));
  const onPage = (isAnyWidth = false) => [...document.styleSheets].flatMap((sheet) => aloneRules(sheet.cssRules, isAnyWidth)).flatMap(settings);
  const pair = (s: { selector: string; property: string }) => `${s.selector}|${s.property}`;
  const count = (list: { selector: string; property: string }[]) => list.reduce((map, s) => map.set(pair(s), (map.get(pair(s)) ?? 0) + 1), new Map<string, number>());
  const inLook = count(aloneRules(lookSheet.cssRules, true).flatMap(settings));
  const setByPage = new Set([
    ...onPage(true).filter((s) => !lookUses.has(key(s))).map(pair),
    ...[...count(onPage(true))].filter(([at, times]) => times > (inLook.get(at) ?? 0)).map(([at]) => at),
  ]);

  const tried = new Map<string, Map<string, string>>();
  for (const s of onPage().filter((s) => fromLook.has(key(s)))) {
    const sentinel = sentinels.find((value) => !lookUses.has(key({ ...s, value })) && CSS.supports(s.property, value));
    if (!sentinel || setByPage.has(pair(s))) continue;
    const values = tried.get(s.selector) ?? new Map<string, string>();
    tried.set(s.selector, values.set(s.property, values.get(s.property) ?? sentinel));
  }
  const declarations = (values: Map<string, string>) => [...values].map(([property, value]) => `${property}: ${value}`).join('; ');
  const pageRule = document.createElement('style');
  const rules = [...tried].map(([selector, values]) => `${selector} { ${declarations(values)} }`).join('\n');
  pageRule.textContent = layer ? `@layer ${layer} { ${rules} }` : rules;
  if (isLast) document.body.append(pageRule);
  else document.head.prepend(pageRule);
  const box = document.body.appendChild(document.createElement('div'));
  box.style.display = 'none';
  const [lookWins, testWins]: string[][] = [[], []];
  for (const [selector, values] of tried) {
    const probe = selector === ':root' ? document.documentElement : box.appendChild(document.createElement('div'));
    if (selector !== ':root') probe.className = selector.slice(1);
    const control = box.appendChild(document.createElement('div'));
    control.style.cssText = declarations(values);
    for (const property of values.keys()) {
      const [got, wanted] = [probe, control].map((element) => getComputedStyle(element).getPropertyValue(property));
      (got === wanted ? testWins : lookWins).push(`${selector} ${property}: ${got}`);
    }
  }
  pageRule.remove();
  box.remove();
  return { checked: [...tried.values()].reduce((sum, values) => sum + values.size, 0), lookWins, testWins };
}

export function stylesThatMoveWhenTheLookComesLast(source: string) {
  const add = (css: string) => Object.assign(document.body.appendChild(document.createElement('style')), { textContent: css });
  const still = add('*, *::before, *::after { transition: none !important; animation: none !important; }');
  const elements = [...document.querySelectorAll('body *')];
  const read = () => elements.map((element) => {
    const values = new Map<string, string>();
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      if (pseudo && style.content === 'none') continue;
      for (const property of style) if (!property.startsWith('--')) values.set(`${pseudo ?? ''}${property}`, style.getPropertyValue(property));
    }
    return values;
  });
  const before = read();
  const late = add(source);
  const after = read();
  late.remove();
  still.remove();
  const name = (element: Element) => [element.tagName.toLowerCase(), ...element.classList].join('.');
  const same = (a = '', b = '') => a.replaceAll(/\b0%/g, '0px') === b.replaceAll(/\b0%/g, '0px');
  return elements.flatMap((element, index) => [...before[index]!]
    .filter(([property, value]) => !same(after[index]!.get(property), value))
    .map(([property, value]) => `${name(element)} ${property}: ${value} -> ${after[index]!.get(property)}`));
}

export function resetsOutsideTheLayer() {
  const MOTION = /^(animation|transition|scroll-behavior)/;
  const parts = (selector: string) => {
    let depth = 0;
    let part = '';
    const all: string[] = [];
    for (const char of selector) {
      depth += char === '(' ? 1 : char === ')' ? -1 : 0;
      if (char === ',' && depth === 0) {
        all.push(part.trim());
        part = '';
      } else part += char;
    }
    return [...all, part.trim()];
  };
  const isLoose = (part: string) => !/[.#]/.test(part) && !/^(html|body|:root|[a-z]+-[\w-]+|\[data-.+|::[\w-]+(\(.*\))?)$/.test(part);
  const isUniversal = (part: string) => /^\*(::(before|after))?$/.test(part);
  const walk = (rules: CSSRuleList): string[] => [...rules].flatMap((rule) => {
    if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) return walk(rule.cssRules);
    if (!(rule instanceof CSSStyleRule)) return [];
    const loose = parts(rule.selectorText).filter(isLoose);
    const properties = [...rule.style];
    const isHarmless = properties.every((property) => MOTION.test(property))
      || (loose.every(isUniversal) && properties.every((property) => MOTION.test(property) || property === 'box-sizing'));
    return loose.length && !isHarmless ? [rule.selectorText] : [];
  });
  return [...document.styleSheets].flatMap((sheet) => walk(sheet.cssRules));
}

export function importantsThatBeatAStrongerPageRule({ source, sentinels }: { source: string; sentinels: string[] }) {
  const lookSheet = new CSSStyleSheet();
  lookSheet.replaceSync(source);
  const styleRules = (rules: CSSRuleList): CSSStyleRule[] => [...rules].flatMap((rule) => {
    if (rule instanceof CSSStyleRule) return [rule];
    return rule instanceof CSSGroupingRule ? styleRules(rule.cssRules) : [];
  });
  const tried = styleRules(lookSheet.cssRules).flatMap((rule) => rule.selectorText.split(',')
    .map((part) => part.trim())
    .filter((part) => /^(\.[\w-]+)+$/.test(part))
    .flatMap((selector) => [...rule.style]
      .filter((property) => rule.style.getPropertyPriority(property) === 'important')
      .map((property) => ({ selector, property, sentinel: sentinels.find((value) => CSS.supports(property, value)) }))
      .filter((each): each is { selector: string; property: string; sentinel: string } => !!each.sentinel)));
  const pageRule = document.head.insertBefore(document.createElement('style'), document.head.firstChild);
  pageRule.textContent = tried.map(({ selector, property, sentinel }) => `${selector}${selector} { ${property}: ${sentinel} !important; }`).join('\n');
  const box = document.body.appendChild(document.createElement('div'));
  box.style.display = 'none';
  const lookWins = tried.flatMap(({ selector, property, sentinel }) => {
    const probe = box.appendChild(document.createElement('div'));
    probe.className = selector.split('.').filter(Boolean).join(' ');
    const control = box.appendChild(document.createElement('div'));
    control.style.setProperty(property, sentinel);
    const [got, wanted] = [probe, control].map((element) => getComputedStyle(element).getPropertyValue(property));
    return got === wanted ? [] : [`${selector} ${property}: ${got}`];
  });
  pageRule.remove();
  box.remove();
  return { checked: tried.length, lookWins };
}
