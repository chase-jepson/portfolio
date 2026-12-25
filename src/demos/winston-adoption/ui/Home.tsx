import { useEffect, useState } from 'preact/hooks';
import { Frame } from '../../kit/Frame';
import { SLIDES, type Slide } from '../data/slides';
import { statusLine } from '../logic/pause';
import { leftOutFor, rotationFor, secondsFor } from '../logic/rotation';
import { Banner } from './Banner';
import { ExampleDialog } from './ExampleDialog';
import { Notes } from './Notes';
import { useRotation } from './useRotation';

interface HomeProps {
  sellsOnline: boolean;
  isHeld: boolean;
  onHold: (isHeld: boolean) => void;
  onAsk: (slide: Slide) => void;
}

export function Home({ sellsOnline, isHeld, onHold, onAsk }: HomeProps) {
  const store = { sellsOnline };
  const rotation = rotationFor(SLIDES, store);
  const clock = useRotation(rotation.length, (index) => secondsFor(rotation, index), sellsOnline);
  useEffect(() => clock.setReason('visitor', isHeld), [isHeld]);
  const [example, setExample] = useState<Slide | null>(null);
  const seconds = secondsFor(rotation, clock.index);

  const openExample = (slide: Slide) => {
    clock.setReason('example', true);
    setExample(slide);
  };
  const closeExample = () => {
    clock.setReason('example', false);
    setExample(null);
  };
  const ask = (slide: Slide) => {
    closeExample();
    onAsk(slide);
  };

  return (
    <div class="wa-home">
      <div class="wa-product wa-product--treez">
        <Frame tabs={[]} tab="" rail="none" label="Treez home page">
          <div class="wa-home__page">
            <Banner stack={SLIDES} rotation={rotation} clock={clock} onExample={openExample} onAsk={ask} />
          </div>
        </Frame>
      </div>
      <Notes
        rotation={rotation}
        left={leftOutFor(SLIDES, store)}
        index={clock.index}
        status={statusLine(clock.reasons, clock.index, seconds)}
        sellsOnline={sellsOnline}
        isHeld={isHeld}
        onHold={clock.reasons.includes('reduced-motion') ? undefined : onHold}
      />
      <ExampleDialog slide={example} onClose={closeExample} onAsk={ask} />
    </div>
  );
}
