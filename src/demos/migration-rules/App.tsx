import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { Button } from '../kit/Button';
import { NextButton, SkipRows, Wizard } from '../migration-wizard/Wizard';
import { RETAILER } from './data/hub';
import { guideFor, type GuideAction } from './logic/guide';
import { canSave, countsOf, draftPreview, reduce, ruleLines, shownRows, START, type Draft } from './logic/state';
import { stepOf } from './logic/steps';
import { downloadRules } from './ui/download';
import { Grid } from './ui/Grid';
import { GuideBar } from './ui/GuideBar';
import { Hub } from './ui/Hub';
import { ReviewTools, RowCount } from './ui/ReviewStep';
import { RulesPanel } from './ui/RulesPanel';
import { useWriter } from './ui/use-writer';
import './ui/app.css';

const READING_MS = 900;
const PHONE = '(max-width: 640px)';

export function App() {
  const [state, dispatch] = useReducer(reduce, START);
  const { rules, edits, bansBulk, exportNumber, draft, lit, isLoading, tile, search } = state;
  const counts = useMemo(() => countsOf(state), [rules, edits, bansBulk, exportNumber]);
  const lines = useMemo(() => ruleLines(state), [rules, exportNumber]);
  const preview = useMemo(() => draft && draftPreview(state, draft), [draft, rules, exportNumber]);
  const [isWritten, setWritten] = useState(false);
  const writer = useWriter((next) => dispatch({ type: 'draft', draft: next }));
  const tool = useRef<HTMLDivElement>(null);
  const hasSeenHidden = useRef(false);
  hasSeenHidden.current ||= state.showHidden;

  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => dispatch({ type: 'loaded' }), READING_MS);
    return () => clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => {
    const body = tool.current?.querySelector('.wz-body');
    if (!body) return;
    if (isLoading) body.scrollTop = 0;
    const row = lit[0] && body.querySelector(`[data-row="${lit[0]}"]`);
    if (!row) return;
    const [view, box] = [body.getBoundingClientRect(), row.getBoundingClientRect()];
    const headHeight = body.querySelector('.mr-grid thead')?.getBoundingClientRect().height ?? 0;
    if (box.top < view.top + headHeight || box.bottom > view.bottom) body.scrollTop += box.top - view.top - headHeight - 8;
  }, [lit, isLoading]);

  const wasPanelOpen = useRef(false);
  useEffect(() => {
    if (wasPanelOpen.current && !state.isPanelOpen && document.activeElement === document.body) {
      tool.current!.querySelector<HTMLElement>('.mr-options button')?.focus({ preventScroll: true });
    }
    wasPanelOpen.current = state.isPanelOpen;
  }, [state.isPanelOpen]);

  function draftByHand(next?: Draft) {
    writer.stop();
    setWritten(false);
    dispatch({ type: 'draft', draft: next });
  }

  function save() {
    writer.stop();
    if (!draft || !canSave(draft)) return;
    dispatch({ type: 'save-rule' });
    if (matchMedia(PHONE).matches && !preview?.blockedBy) dispatch({ type: 'close-rules' });
  }

  function run(id: GuideAction) {
    writer.stop();
    if (id === 'restart') hasSeenHidden.current = false;
    const { actions, write } = stepOf(id, state, counts);
    actions.forEach(dispatch);
    if (!write) return;
    setWritten(true);
    writer.write(write.from, write.target);
  }

  const shown = shownRows(state, counts.outcomes);
  const showAll = () => {
    dispatch({ type: 'tile' });
    dispatch({ type: 'search', search: '' });
  };

  return (
    <div class="mr">
      <GuideBar
        guide={guideFor(state, counts)}
        onAction={run}
        hidden={state.view === 'review' && hasSeenHidden.current ? { isOn: state.showHidden, count: counts.score.hidden.length } : undefined}
        onHidden={(isOn) => dispatch({ type: 'show-hidden', isOn })}
      />
      <div ref={tool} class="mr-tool k-readable">
        {state.view === 'hub' ? (
          <Hub
            {...state}
            asking={counts.score.error.length + counts.score.warning.length}
            onTab={(tab) => dispatch({ type: 'hub-tab', tab })}
            onOpen={() => run('back')}
            onNew={() => dispatch({ type: 'warn' })}
            onDismiss={() => dispatch({ type: 'stop-warning' })}
            onDashboard={() => dispatch({ type: 'dashboard' })}
          />
        ) : (
          <>
            <div class="mr-wizard" inert={state.isPanelOpen}>
              <Wizard
                org={RETAILER}
                title="Migrate Catalog"
                steps={['Setup', 'Review', 'Import']}
                current={2}
                left={<Button look="text" onClick={() => run('hub')}>Exit</Button>}
                right={<NextButton reason="This demo ends at Review. The real tool imports from here." onClick={() => {}} />}
              >
                <section class="wz-card mr-card" aria-label="Review">
                  <ReviewTools
                    score={counts.score}
                    tile={tile}
                    onTile={(next) => dispatch({ type: 'tile', tile: next })}
                    search={search}
                    onSearch={(next) => dispatch({ type: 'search', search: next })}
                    canDownload={rules.length > 0}
                    onRules={() => dispatch({ type: 'open-rules' })}
                    onDownload={() => downloadRules(rules)}
                  />
                  <SkipRows label="Skip product rows" />
                  <Grid
                    outcomes={shown}
                    lit={lit}
                    showHidden={state.showHidden}
                    openRow={state.openRow}
                    isLoading={isLoading}
                    onOpen={(id) => dispatch({ type: 'open-row', id })}
                    onEdit={(id, edit) => dispatch({ type: 'edit-row', id, edit })}
                  />
                  {!isLoading && shown.length === 0 && <p class="mr-empty">{search ? 'No products match this search.' : 'Nothing left here.'}</p>}
                  {!isLoading && <RowCount shown={shown.length} all={counts.outcomes.length} isNarrowed={tile !== undefined || search !== ''} onAll={showAll} />}
                </section>
              </Wizard>
            </div>
            <RulesPanel
              isOpen={state.isPanelOpen}
              lines={lines}
              draft={draft}
              preview={preview}
              isWritten={isWritten}
              onClose={() => {
                writer.stop();
                dispatch({ type: 'close-rules' });
              }}
              onDraft={draftByHand}
              onSave={save}
              onToggle={(id) => dispatch({ type: 'toggle-rule', id })}
              onMove={(id, by) => dispatch({ type: 'move-rule', id, by })}
              onRemove={(id) => dispatch({ type: 'remove-rule', id })}
            />
          </>
        )}
      </div>
    </div>
  );
}
