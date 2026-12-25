import { useId } from 'preact/hooks';
import { MAX_WRONG } from '../../lib/hangman.ts';

const LEFT = 8;
const WIDTH = 104;
const BITE_RADIUS = 34;
const BITE_Y = 45;
const TOOTH_RADIUS = 4.5;
const TEETH = [155, 180, 205];

function biteCenter(k: number): number {
  return LEFT + (WIDTH * (MAX_WRONG - k)) / MAX_WRONG + BITE_RADIUS;
}

const CRUMBS: readonly { x: number; y: number; fill: string }[] = [
  { x: 103, y: 80, fill: '#f3d58b' },
  { x: 90, y: 83, fill: '#e05a10' },
  { x: 79, y: 79, fill: '#f3d58b' },
  { x: 66, y: 83, fill: '#ffd34d' },
  { x: 54, y: 79, fill: '#f3d58b' },
  { x: 42, y: 82, fill: '#e05a10' },
  { x: 29, y: 80, fill: '#f3d58b' },
];
const CRUMB = 'm-2.5 1 1.2-2.6 2.8-.4 1.5 2.2-1.1 2.3-2.9.3z';

function Bite({ k }: { k: number }) {
  const cx = biteCenter(k);
  return (
    <g data-bite={k}>
      <circle cx={cx} cy={BITE_Y} r={BITE_RADIUS} />
      {TEETH.map((angle) => {
        const radians = (angle * Math.PI) / 180;
        return (
          <circle
            key={angle}
            cx={cx + BITE_RADIUS * Math.cos(radians)}
            cy={BITE_Y + BITE_RADIUS * Math.sin(radians)}
            r={TOOTH_RADIUS}
          />
        );
      })}
    </g>
  );
}

const BACK = 'M10 37a50 23 0 0 1 100 0z';
const MEAT = 'M12 38c0-6 4-10 10-9 1-6 9-8 13-4 2-6 11-7 14-2 3-5 12-5 14 0 3-5 11-4 14 1 3-4 10-3 12 3 5-2 10 1 11 6 4 0 8 2 8 5z';
const FRONT = 'M8 36a52 40 0 0 0 104 0z';

function Taco({ eaten }: { eaten: string }) {
  return (
    <g data-taco mask={`url(#${eaten})`}>
      <path class="taco-back" d={BACK} />
      <path class="taco-meat" d={MEAT} />
      <path class="taco-char" d="M26 32l4-2M42 28l5-1M58 27l4 1M74 28l4-1M90 31l4 1" />
      <path class="taco-pineapple" d="M30 23h6v5h-6zM59 19h6v5h-6zM84 22h6v5h-6z" />
      <path class="taco-onion" d="M19 30h4v3h-4zM45 23h4v3h-4zM70 21h4v3h-4zM96 28h4v3h-4z" />
      <path
        class="taco-cilantro"
        d="M38 27q2-4 5-2-2 3-5 2zM51 23q2-4 5-2-2 3-5 2zM65 22q2-4 5-2-2 3-5 2zM79 25q2-4 5-2-2 3-5 2zM92 27q2-4 5-2-2 3-5 2zM25 29q2-4 5-2-2 3-5 2z"
      />
      <path class="taco-tortilla" d={FRONT} />
      <path class="taco-spots" d="M28 48h4M47 58h3M57 67h4M70 50h4M84 59h3M40 66h3M93 46h3" />
    </g>
  );
}

function Steam({ wrong }: { wrong: number }) {
  const width = (WIDTH * (MAX_WRONG - wrong)) / MAX_WRONG;
  return (
    <g class="taco-steam">
      {[0.25, 0.5, 0.75].map((share) => {
        const x = LEFT + width * share;
        return <path key={share} data-steam d={`M${x} 17c-3-3 3-5 0-8s3-5 0-8`} />;
      })}
    </g>
  );
}

export function TacoFigure({ wrong, isWon }: { wrong: number; isWon: boolean }) {
  const id = useId();
  const [eaten, shape] = [`${id}-eaten`, `${id}-shape`];
  const bites = Array.from({ length: Math.min(wrong, MAX_WRONG - 1) }, (_, i) => i + 1).map((k) => <Bite key={k} k={k} />);
  return (
    <svg class="taco" viewBox="2 0 116 90" data-bites={wrong} aria-hidden="true">
      <defs>
        <mask id={eaten} class="taco-eaten">
          <rect width="120" height="90" fill="#fff" />
          {bites}
        </mask>
        <clipPath id={shape}>
          <path d={BACK} />
          <path d={MEAT} />
          <path d={FRONT} />
        </clipPath>
      </defs>
      <ellipse class="taco-plate" cx="60" cy="80" rx="54" ry="7" />
      {wrong < MAX_WRONG && <Taco eaten={eaten} />}
      {wrong > 0 && wrong < MAX_WRONG && (
        <g clip-path={`url(#${shape})`} mask={`url(#${eaten})`}>
          <g class="taco-bite-edge">{bites}</g>
        </g>
      )}
      {CRUMBS.slice(0, wrong).map(({ x, y, fill }) => (
        <path key={x} data-crumb class="taco-crumb" d={`M${x} ${y}${CRUMB}`} fill={fill} />
      ))}
      <g class="taco-lime">
        <path d="M98 79a8 8 0 0 1 16 0z" />
        <path class="taco-lime-cut" d="M106 79v-6M106 79l-5-4M106 79l5-4" />
      </g>
      {isWon && <Steam wrong={wrong} />}
    </svg>
  );
}
