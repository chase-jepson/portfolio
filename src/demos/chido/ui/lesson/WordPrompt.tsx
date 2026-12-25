import type { RefObject } from 'preact';
import type { DemoItem } from '../../lib/types.ts';
import { SpeakerButton } from '../SpeakerButton.tsx';
import type { Speech } from '../useSpeech.ts';
import { sizeOf } from './sizes.ts';

interface Props {
  item: DemoItem;
  kicker: string;
  speech: Speech;
  heading: RefObject<HTMLHeadingElement | null>;
}

export function WordPrompt({ item: { es, phonetic }, kicker, speech, heading }: Props) {
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        <span class="kicker">{kicker}</span>
        <span class={`word ${sizeOf(es)}`} data-es lang="es-MX">
          {es}
        </span>
      </h2>
      <p class="phonetic">
        <SpeakerButton text={es} speech={speech} />
        <span>{phonetic?.replaceAll('-', '\u2011')}</span>
      </p>
    </>
  );
}
