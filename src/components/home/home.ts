import { openLabel, type HomeProject } from '../../lib/home-data';
import { onPause } from '../previews/pause';
import { rest, show } from '../previews/scene-box';

const REST_MS = 150;
const FADE_IN: Keyframe[] = [{ opacity: 0, transform: 'translateY(8px)' }, {}];
const FADE_IN_MS = 400;
const FADE_IN_STAGGER_MS = 60;

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const projects: HomeProject[] = JSON.parse(document.getElementById('home-data')!.textContent!);
const rows = all('.row');
const previews = all('[data-preview]');
const boxes = all('.scene-box');
const cells = all('.highlight');
const preview = document.querySelector<HTMLAnchorElement>('.specimen-label')!;
const [highlightsName] = all('.highlights-label');

let active = 0;
let isPaused = false;
let resting = 0;

function showHighlights({ title, highlights }: HomeProject) {
  highlightsName.textContent = title;
  cells.forEach((cell, i) => {
    cell.querySelector('dt')!.textContent = highlights[i].label;
    cell.querySelector('dd')!.textContent = highlights[i].text;
    if (!motion.matches || isPaused) return;
    cell.animate(FADE_IN, { duration: FADE_IN_MS, delay: i * FADE_IN_STAGGER_MS, easing: 'ease', fill: 'backwards' });
  });
}

function playActive() {
  boxes.forEach((box, i) => {
    if (i !== active) rest(box);
  });
  void show(boxes[active], !isPaused);
}

function pick(index: number) {
  clearTimeout(resting);
  if (index === active) return;
  active = index;
  playActive();
  const project = projects[active];
  rows.forEach((row, i) => row.classList.toggle('on', i === active));
  previews.forEach((one, i) => one.classList.toggle('on', i === active));
  preview.setAttribute('href', rows[active].getAttribute('href')!);
  preview.ariaLabel = openLabel(project.title);
  preview.textContent = `${openLabel(project.title)} →`;
  showHighlights(project);
}

rows.forEach((row, i) => {
  row.addEventListener('pointerenter', ({ pointerType }) => {
    clearTimeout(resting);
    if (pointerType !== 'touch') resting = window.setTimeout(pick, REST_MS, i);
  });
  row.addEventListener('pointerleave', () => clearTimeout(resting));
  row.addEventListener('focus', () => pick(i));
});

const settle = () => cells.forEach((cell) => cell.getAnimations().forEach((animation) => animation.cancel()));
motion.addEventListener('change', settle);

onPause((next) => {
  isPaused = next;
  if (isPaused) settle();
  playActive();
});
