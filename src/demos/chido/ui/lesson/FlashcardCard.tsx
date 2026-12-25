import type { RefObject } from 'preact';
import type { DemoItem, Register } from '../../lib/types.ts';
import type { Speech } from '../useSpeech.ts';
import { WordPrompt } from './WordPrompt.tsx';

const REGISTER_LABEL: Record<Register, string | null> = { casual: 'Casual', formal: 'Formal', both: null };

interface Props {
  item: DemoItem;
  kicker: string;
  speech: Speech;
  heading: RefObject<HTMLHeadingElement | null>;
}

export function FlashcardCard({ item, kicker, speech, heading }: Props) {
  const register = REGISTER_LABEL[item.register];
  return (
    <section class="card" data-exercise="flashcard">
      <div class="stage">
        <WordPrompt item={item} kicker={kicker} speech={speech} heading={heading} />
        <p class="meaning">{item.en}</p>
        {item.note && <p class="note">{item.note}</p>}
        {register && <span class="tag">{register}</span>}
      </div>
    </section>
  );
}
