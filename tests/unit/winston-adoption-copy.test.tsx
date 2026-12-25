import { readFileSync } from 'node:fs';
import { renderToString } from 'preact-render-to-string';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { CAMPAIGNS, pendoLine } from '../../src/demos/winston-adoption/data/popups';
import { choose, FIRST_POPUP, press, reportFor } from '../../src/demos/winston-adoption/logic/popups';
import { EventLog } from '../../src/demos/winston-adoption/ui/EventLog';
import { SLIDES } from '../../src/demos/winston-adoption/data/slides';
import { leftOutFor, rotationFor } from '../../src/demos/winston-adoption/logic/rotation';
import { Notes } from '../../src/demos/winston-adoption/ui/Notes';
import { StoreSwitch } from '../../src/demos/winston-adoption/ui/Strip';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const [, front, body] = readFileSync('src/content/projects/winston-adoption.md', 'utf8').split('---\n');
const page = parse(front!);

test('the page keeps clicks apart from registrations, and highlights only cleared counts', () => {
  expect(body).toContain('A click isn\'t a registration.');
  expect(page.highlights.map(({ value }: { value: string }) => value)).toEqual(['365 people', '2 days', 'Each button', '8']);
});

const words = (text: string) => text.replace(/\*\*/g, '').split(/\s+/).filter((word) => /\w/.test(word)).length;

test('the page stays under the word ceilings, and keeps its credits and its label', () => {
  const [, why, how] = body!.split(/^## .+$/m);
  const lengths = { why: words(why!), how: words(how!), caption: words(page.demoCaption), summary: words(page.summary), text: words(page.demoSummary) };
  for (const [part, most] of Object.entries({ why: 40, how: 90, caption: 15, summary: 18, text: 70 })) {
    expect(lengths[part as keyof typeof lengths], part).toBeLessThanOrEqual(most);
  }
  for (const credit of ['AI coding tools', 'mockups', 'marketing edited the copy', 'the Winston team built the tasks']) expect(how).toContain(credit);
  expect(page.demoCaption).toContain('invented data');
});

test('the click count says that staff are left out, and one switch is not the whole rule', () => {
  expect(page.highlights[0].label).toMatch(/178 companies.*staff excluded/);
  const notes = renderToString(<Notes rotation={rotationFor(SLIDES, { sellsOnline: false })} left={leftOutFor(SLIDES, { sellsOnline: false })} index={0} status="" sellsOnline={false} />);
  const strip = renderToString(<StoreSwitch isOn={false} onChange={() => {}} />);
  for (const words of [notes, strip, page.demoSummary]) expect(words).toMatch(/chosen group/);
  expect(notes + strip + page.demoSummary).not.toMatch(/(only for|A) stores? that sells? online/i);
});

test('the online store note says that a store qualifies, not that people saw the slide', () => {
  const note = renderToString(<Notes rotation={[]} left={[]} index={0} status="" sellsOnline />);
  expect(note).toContain('This store qualifies for the search slide.');
  expect(note).not.toMatch(/\b(saw|seen|viewed)\b/);
});

test('four slides ask the store’s question, the last one says hello, and the notes leave that to the slides', () => {
  for (const sellsOnline of [false, true]) {
    const rotation = rotationFor(SLIDES, { sellsOnline });
    expect(rotation.map(({ headline }) => headline.endsWith('?'))).toEqual([true, true, true, true, false]);
    expect(rotation.at(-1)!.headline).toMatch(/^Hello /);
    const notes = renderToString(<Notes rotation={rotation} left={leftOutFor(SLIDES, { sellsOnline })} index={0} status="" sellsOnline={sellsOnline} />);
    expect(notes).not.toMatch(/only says hello|takes its place/);
  }
});

test('the page and the log say where a popup ran, never who saw it, and claim no count of events', () => {
  const logs = Object.values(CAMPAIGNS).map((campaign) => renderToString(<EventLog campaign={campaign} state={FIRST_POPUP} />)).join(' ');
  expect(logs).toContain('Where it ran');
  expect(body).toContain('I recorded which button each person pressed.');
  for (const words of [body!, JSON.stringify(page), logs]) expect(words).not.toMatch(/who saw it|store teams|(two|2) events|its own event/i);
});

test('the November 18 note names the win-back slide only', () => {
  const note = renderToString(<Notes rotation={[]} left={[]} index={0} status="" sellsOnline={false} />);
  expect(note).toContain('I took the win-back slide out because the feature behind it wasn’t open to everyone yet.');
  if (!isPrivateDataMissing) expect(brokenRules(note, privateRules('winston-adoption-notes'))).toEqual([]);
});

test('the log gives each count a row of its own, and says what it can’t count', () => {
  const state = press(choose(FIRST_POPUP, 'webinar'), 'register');
  const text = renderToString(<EventLog campaign={CAMPAIGNS.webinar} state={state} />).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  expect(text).toContain('Popup views|1|“Register” clicks|1|“Sign in” clicks|0|Registrations|');
  expect(text).toContain('not counted here');
  expect(pendoLine(reportFor(state, 'webinar'))).toContain('Pendo’s own report would say “1 click.”');
});
