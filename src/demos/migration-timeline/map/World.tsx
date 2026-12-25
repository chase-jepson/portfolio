import { memo } from 'preact/compat';
import { MarkIcon } from '../marks.tsx';
import { ICONS, KIND_INFO, MARK_INFO } from './kinds';
import { CARDS, EDGES, WORLD } from './world';

const viewBox = `${WORLD.x} ${WORLD.y} ${WORLD.width} ${WORLD.height}`;
export const place = { left: `${WORLD.x}px`, top: `${WORLD.y}px`, width: `${WORLD.width}px`, height: `${WORLD.height}px` };

export const World = memo(function World() {
  return (
    <>
      <svg class="defs" width="0" height="0" aria-hidden="true">
        {Object.entries(ICONS).map(([id, path]) => <symbol key={id} id={`i-${id}`} viewBox="0 0 24 24"><path d={path} /></symbol>)}
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" /></marker>
      </svg>
      {CARDS.map(({ index, title, short, mark, x, y, width, height, help, steps }) => (
        <section key={index} class="map-card" data-card={index} data-mark={mark} style={{ left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` }}>
          <button type="button" class="map-hit" data-go-card={index} tabIndex={index === 0 ? 0 : -1}
            aria-label={`Card ${index + 1} of ${CARDS.length}: ${title}. ${mark === 'none' ? '' : `${MARK_INFO[mark].name}. `}${steps.length} ${steps.length === 1 ? 'step' : 'steps'}.`} />
          <p class="map-short" aria-hidden="true">{short}</p>
          <p class="map-title" aria-hidden="true"><MarkIcon mark={mark} />{title}</p>
          {help && <p class="map-help">{help}</p>}
        </section>
      ))}
      <svg class="map-wires" viewBox={viewBox} style={place} aria-hidden="true">
        {EDGES.map(({ from, to, path }) => <path key={`${from}-${to}`} d={path} />)}
      </svg>
      {CARDS.flatMap(({ steps }) => steps.map(({ index, label, kind, x, y }) => (
        <button key={index} type="button" class={`map-step ${KIND_INFO[kind].tone}`} data-step={index} aria-label={label} tabIndex={-1} style={{ left: `${x}px`, top: `${y}px` }}>
          <span class="map-label">{label}</span>
          <svg aria-hidden="true"><use href={`#i-${KIND_INFO[kind].icon}`} /></svg>
        </button>
      )))}
    </>
  );
});
