import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { TabActive } from '../../../src/demos/chido/ui/app/tabs.ts';
import { SpeakChoice, type SpokenResult } from '../../../src/demos/chido/ui/SpeakChoice.tsx';
import { SpokenOutcome } from '../../../src/demos/chido/ui/SpokenOutcome.tsx';

export interface SpeakPlan {
  target: string;
  showsOutcome: boolean;
  passLabel?: string;
  failLabel?: string;
  canSkip: boolean;
}
export interface SpeakLog {
  results: SpokenResult[];
  skips: number;
}

function Harness({ plan, log, panel }: { plan: SpeakPlan; log: SpeakLog; panel: HTMLElement }) {
  const [isActive, setIsActive] = useState(!panel.hidden);
  const [result, setResult] = useState<SpokenResult | null>(null);
  useEffect(() => {
    const observer = new MutationObserver(() => setIsActive(!panel.hidden));
    observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    return () => observer.disconnect();
  }, []);
  const onResult = (next: SpokenResult) => {
    log.results.push(next);
    if (plan.showsOutcome) setResult(next);
  };
  return (
    <TabActive.Provider value={isActive}>
      {result === null ? (
        <SpeakChoice target={plan.target} onResult={onResult} takesFocus={plan.showsOutcome && log.results.length > 0} />
      ) : (
        <SpokenOutcome
          target={plan.target}
          result={result}
          passLabel={plan.passLabel}
          failLabel={plan.failLabel}
          onRetry={() => setResult(null)}
          onSkip={plan.canSkip ? () => (log.skips += 1) : undefined}
        />
      )}
    </TabActive.Provider>
  );
}

const { __speakPlan: plan, __speakLog: log } = window as unknown as { __speakPlan: SpeakPlan; __speakLog: SpeakLog };
const panel = document.querySelector<HTMLElement>('.tab-panel:not([hidden])')!;
const root = document.createElement('div');
root.id = 'speak-harness';
panel.querySelector('.tab-body')!.prepend(root);
render(<Harness plan={plan} log={log} panel={panel} />, root);
