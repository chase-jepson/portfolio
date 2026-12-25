import { useEffect, useRef, useState } from 'preact/hooks';
import type { Slide } from '../data/slides';
import type { Rotation } from './useRotation';
import { usePauses } from './usePauses';

interface BannerProps {
  stack: readonly Slide[];
  rotation: readonly Slide[];
  clock: Rotation;
  onExample: (slide: Slide) => void;
  onAsk: (slide: Slide) => void;
}

function Search({ slide, paused }: { slide: Slide; paused: boolean }) {
  const [index, setIndex] = useState(0);
  const [query, count] = slide.example.rows[index]!;
  const [typed, setTyped] = useState(query.length);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => {
      if (typed < query.length) setTyped(typed + 1);
      else {
        setIndex((index + 1) % slide.example.rows.length);
        setTyped(0);
      }
    }, typed < query.length ? 70 : 3600);
    return () => clearTimeout(timer);
  }, [paused, index, query, typed]);
  return (
    <>
      <span class="wa-peek__query">{paused ? query : query.slice(0, typed)}</span>
      {(paused || typed === query.length) && <span class="wa-peek__result"><b>{count}</b> · 0 products</span>}
    </>
  );
}

function Headline({ slide }: { slide: Slide }) {
  const [before, after] = slide.headline.split(slide.emphasis);
  return <h2 class="wa-slide__headline">{before}<strong>{slide.emphasis}</strong>{after}</h2>;
}

export function Banner({ stack, rotation, clock, onExample, onAsk }: BannerProps) {
  const banner = useRef<HTMLElement>(null);
  usePauses(banner, clock.setReason);
  const slide = rotation[clock.index] ?? rotation[0]!;

  return (
    <section ref={banner} class="wa-banner" data-look={slide.look} aria-roledescription="carousel" aria-label="Winston on the home page">
      <div class="wa-banner__slides" aria-live={clock.isPaused ? 'polite' : 'off'}>
        {stack.map((each) => {
          const isCurrent = each.id === slide.id;
          const at = rotation.indexOf(each);
          return (
            <div
              key={each.id}
              class={`wa-slide wa-slide--${each.look}`}
              data-slide={each.id}
              data-current={isCurrent || undefined}
              inert={!isCurrent}
              aria-roledescription="slide"
              aria-label={`Slide ${at + 1}`}
            >
              <div class="wa-slide__words">
                <Headline slide={each} />
                <p class="wa-slide__subline">{each.subline}</p>
                <div class="wa-slide__actions">
                  <button type="button" class="wa-btn wa-btn--main" onClick={() => onAsk(each)}>{each.button}<span aria-hidden="true">→</span></button>
                  <button type="button" class="wa-btn wa-btn--quiet" onClick={() => onExample(each)}>See an example</button>
                </div>
              </div>
              <button type="button" class="wa-peek" aria-label="See an example" onClick={() => onExample(each)}>
                <span class="wa-peek__heading">{each.previewTitle}<small>Example</small></span>
                {each.example.isTyped ? <Search slide={each} paused={clock.isPaused || !isCurrent} /> :
                  each.example.rows.map(([left, right]) => (
                    <span class="wa-peek__row" key={left}><span>{left}</span><b>{right}</b></span>
                  ))}
                <span class="wa-peek__open">See an example <b>→</b></span>
              </button>
            </div>
          );
        })}
      </div>
      <div class="wa-dots" role="group" aria-label="Slides">
        {rotation.map((each, index) => {
          const isCurrent = index === clock.index;
          return (
            <button
              key={each.id}
              type="button"
              class="wa-dot"
              aria-label={`Slide ${index + 1}: ${each.name}`}
              aria-current={isCurrent || undefined}
              onClick={() => clock.go(index)}
            >
              <span class="wa-dot__mark" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
