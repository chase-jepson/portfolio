import { BOARD_SHARE, shares } from './handoff';

export function Handoff() {
  return (
    <section class="handoff" aria-labelledby="handoff-title">
      <h3 id="handoff-title">Then it wasn’t my night anymore</h3>
      <p>I trained one migration specialist to run these.</p>
      <ul class="shares" aria-label="Share of migration checklists opened by each of us">
        {shares.map(({ period, me, specialist }) => (
          <li key={period}>
            <span>{period}</span>
            <span class="shares-bar">
              {me > 0 && <span class="me" style={{ width: `${me}%` }}>{`Me ${me}%`}</span>}
              <span class="specialist" style={{ width: `${specialist}%` }}>{me === 0 ? `The specialist ${specialist}%` : `${specialist}%`}</span>
            </span>
          </li>
        ))}
      </ul>
      <p class="shares-limits">
        {`Real shares of the checklists each of us opened. Opened isn’t always completed, and our board still gave me ${BOARD_SHARE}% of new migrations from January to March 2025.`}
      </p>
    </section>
  );
}
