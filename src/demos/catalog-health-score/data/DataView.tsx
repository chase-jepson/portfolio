import './data.css';
import { FIELD_LINKS, SECTION_WEIGHTS } from './numbers';

const WEIGHT_SCALE = 50;
const LOWEST = Math.min(0, ...FIELD_LINKS.map(({ index }) => index));
const SPAN = 100 - LOWEST;
const at = (value: number) => `${((value - LOWEST) / SPAN) * 100}%`;

export function DataView() {
  return (
    <div class="chs-data" tabIndex={0} role="region" aria-label="First guess, then the data">
      <div class="chs-data__page">
        <p class="chs-data__real">Real numbers from my March 2026 analysis of six months of online sales. The catalog uses invented products.</p>

        <h2>My first guess, then the data</h2>
        <p class="chs-data__sub">Points for each section, out of 100. I wrote the guess down in March 2026, before any results.</p>
        <p class="chs-data__key" aria-hidden="true"><span class="chs-dot is-guess" /> First guess <span class="chs-dot is-data" /> After the data</p>
        <table class="chs-weights">
          <thead>
            <tr><th scope="col">Section</th><th scope="col" class="chs-hidden">First guess</th><th scope="col" class="chs-hidden">After the data</th><th scope="col" aria-hidden="true" /></tr>
          </thead>
          <tbody>
            {SECTION_WEIGHTS.map(({ label, guess, data }) => {
              const [low, high] = [Math.min(guess, data), Math.max(guess, data)];
              return (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td class="chs-hidden">{guess}</td>
                  <td class="chs-hidden">{data}</td>
                  <td class="chs-weights__plot" aria-hidden="true">
                    <span class="chs-weights__track">
                      <span class="chs-weights__span" style={{ left: `${(low / WEIGHT_SCALE) * 100}%`, width: `${((high - low) / WEIGHT_SCALE) * 100}%` }} />
                      <span class="chs-dot is-guess" style={{ left: `${(guess / WEIGHT_SCALE) * 100}%` }}><b>{guess}</b></span>
                      <span class="chs-dot is-data" style={{ left: `${(data / WEIGHT_SCALE) * 100}%` }}><b>{data}</b></span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p class="chs-data__sub">My first rubric gave no points for having a classification. It came out second, so Product Details went up. Flavor barely moved with sales, so Attributes went down.</p>

        <h2>How closely each field moved with online sales</h2>
        <p class="chs-data__sub">The photo is set to 100, and every other field is relative to it. Each product was compared only with others in its own category.</p>
        <table class="chs-links">
          <thead>
            <tr><th scope="col">Field</th><th scope="col" class="chs-links__value">Link</th><th scope="col" aria-hidden="true" /><th scope="col">In the score</th></tr>
          </thead>
          <tbody>
            {FIELD_LINKS.map(({ field, index, decision }) => (
              <tr key={field} class={decision === 'kept' ? '' : 'is-out'}>
                <th scope="row">{field}</th>
                <td class="chs-links__value">{index}</td>
                <td class="chs-links__plot" aria-hidden="true">
                  <span class="chs-links__zero" style={{ left: at(0) }} />
                  <span class={index < 0 ? 'chs-links__bar is-below' : 'chs-links__bar'} style={{ left: at(Math.min(0, index)), width: `${(Math.abs(index) / SPAN) * 100}%` }} />
                </td>
                <td class="chs-links__decision">{decision === 'kept' ? 'Kept' : decision === 'dropped' ? 'Dropped' : 'Saved for later'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="chs-data__must">This shows which fields moved with sales. It does not show that filling them in causes sales. Even the strongest link, the photo, is weak.</p>
        <p class="chs-data__sub">
          Online orders may include orders from in-store kiosks. I counted each size at each store separately. I left out products that hardly sold online.
          I excluded samples, promotions, inactive products and sales I couldn’t match to a product.
          “Has a category” isn’t here, because every product had one. Brand is below zero: nearly every product had a brand, so it couldn’t tell good
          listings from bad ones.
        </p>
      </div>
    </div>
  );
}
