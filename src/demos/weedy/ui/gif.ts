import { icon } from '../../salesforce/icons';
import { gifOf, reaction, stillOf } from '../reactions';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
reduced.addEventListener('change', () => {
  if (reduced.matches) document.querySelectorAll<HTMLElement>('[data-gif].is-playing').forEach(pause);
});

function setPlaying(figure: HTMLElement, isPlaying: boolean) {
  const button = figure.querySelector('button')!;
  figure.classList.toggle('is-playing', isPlaying);
  button.setAttribute('aria-label', isPlaying ? 'Pause the animation' : 'Play the animation');
  button.innerHTML = icon(isPlaying ? 'pause' : 'play', 12).markup;
}

async function play(figure: HTMLElement) {
  const found = reaction(figure.dataset.gif!)!;
  const loader = new Image(found.width, found.height);
  loader.alt = found.alt;
  loader.src = gifOf(found);
  setPlaying(figure, true);
  try {
    await loader.decode();
  } catch {
    setPlaying(figure, false);
    return;
  }
  if (figure.classList.contains('is-playing')) figure.querySelector('img')!.replaceWith(loader);
}

function pause(figure: HTMLElement) {
  setPlaying(figure, false);
  figure.querySelector('img')!.src = stillOf(reaction(figure.dataset.gif!)!);
}

export const toggleGif = (figure: HTMLElement) => (figure.classList.contains('is-playing') ? pause(figure) : void play(figure));

export function startGifs(root: HTMLElement) {
  if (reduced.matches) return;
  root.querySelectorAll<HTMLElement>('[data-gif]').forEach((figure) => void play(figure));
}
