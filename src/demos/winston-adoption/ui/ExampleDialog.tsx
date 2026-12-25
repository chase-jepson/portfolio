import { Button } from '../../kit/Button';
import { Dialog } from '../../kit/Dialog';
import type { Slide } from '../data/slides';
import { useTyping } from './useTyping';

interface ExampleProps {
  slide: Slide | null;
  onClose: () => void;
  onAsk: (slide: Slide) => void;
}

function Rows({ slide }: { slide: Slide }) {
  const { rows, isTyped } = slide.example;
  const text = rows.map(([left]) => left).join('');
  const shown = useTyping(isTyped ? text : '', isTyped ? 0 : text.length);
  let left = isTyped ? shown : Infinity;
  return (
    <table class="wa-example">
      <tbody>
        {rows.map(([name, value]) => {
          const typed = name.slice(0, Math.max(0, left));
          const isDone = typed.length === name.length;
          left -= name.length;
          return (
            <tr key={name} data-done={isDone || undefined}>
              <th scope="row">{typed}</th>
              <td>{isDone ? value : ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ExampleDialog({ slide, onClose, onAsk }: ExampleProps) {
  return (
    <Dialog
      isOpen={slide !== null}
      onClose={onClose}
      title={slide?.headline ?? ''}
      foot={slide && <Button onClick={() => onAsk(slide)}>{slide.question ? 'Ask Winston' : 'Open Winston'}</Button>}
    >
      {slide && (
        <>
          <p class="wa-example__about"><span class="wa-example__label">Example</span> {slide.example.about}</p>
          <Rows slide={slide} />
        </>
      )}
    </Dialog>
  );
}
