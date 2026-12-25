import { useState } from 'preact/hooks';
import { Button } from '../Button';
import '../css/cards.css';
import { Dialog } from '../Dialog';
import { Frame, type RailItem } from '../Frame';
import { Steps } from '../Steps';

const STEPS = ['Setup', 'Review', 'Import'];
const LINES = Array.from({ length: 30 }, (_, index) => `Distributor ${index + 1}`);

export function MigrationDemo() {
  const [step, setStep] = useState(1);
  const [rail, setRail] = useState<RailItem | 'none'>('none');
  const [isHelpOpen, setHelpOpen] = useState(false);
  return (
    <Frame
      tabs={[]}
      tab=""
      rail={rail}
      railActions={{ catalog: () => setRail('catalog'), discounts: () => setRail('discounts') }}
      badges={['help']}
      onHelp={() => setHelpOpen(true)}
      org="Marble Otter"
      hasOwnScroll
      label="Migration page"
    >
      <div class="g-move-head">
        <h2>Distributor Migration</h2>
        <Steps look="dark" steps={STEPS} current={step} onStep={setStep} />
      </div>
      <div class="g-move-body k-scroll" tabIndex={0} role="region" aria-label="Migration details">
        <div class="k-card g-move-card">{LINES.map((line) => <p key={line}>{line}</p>)}</div>
      </div>
      <div class="g-move-foot">
        <Button look="text" onClick={() => setStep(1)}>Start again</Button>
        <Button disabled={step === STEPS.length} onClick={() => setStep(step + 1)}>Next</Button>
      </div>
      <Dialog isOpen={isHelpOpen} onClose={() => setHelpOpen(false)} title="Help">
        <p>Pick the stores first. Then add your file.</p>
      </Dialog>
    </Frame>
  );
}
