import '../../kit/css/buttons.css';
import '../../kit/css/chips.css';
import { IconCheck, IconChevronRight } from '../../kit/icons';

const DISCOUNTS = [
  ['Flower Friday', 'Percent', '20.00%', '11/18/2025', '11/16/2026'],
  ['3 for $10 House Pre-Rolls', 'Bundle', '$10.00', '07/02/2026', '12/14/2026'],
  ['Little Comet BOGO', 'Buy One Get One', '$1.00', '10/30/2025', '09/22/2026'],
  ['Slow Tide, $5 Off', 'Dollar', '$5.00', '07/15/2026', '09/22/2026'],
  ['Night Market 4-Pack', 'Bundle', '$24.00', '02/09/2026', '09/22/2026'],
  ['Early Bird', 'Percent', '10.00%', '08/21/2025', '09/22/2026'],
  ['Copper Kettle Launch', 'Percent', '15.00%', '08/25/2025', '12/09/2026'],
  ['Last Hour', 'Percent', '10.00%', '04/17/2026', '09/22/2026'],
] as const;

export function Discounts() {
  return (
    <div class="hd-discounts">
      <div class="k-band">
        <span class="k-btn k-btn--outline" aria-hidden="true">Set Display Order</span>
        <span class="k-btn" aria-hidden="true">Add Discount</span>
      </div>
      <div class="hd-discounts__body">
        <table>
          <thead>
            <tr>{['Name', 'Method', 'Amount', 'Discount', 'Created Date', 'Last Update'].map((name) => <th key={name} scope="col">{name}</th>)}</tr>
          </thead>
          <tbody>
            {DISCOUNTS.map(([name, method, amount, created, updated]) => (
              <tr key={name}>
                <td><IconChevronRight size={18} />{name}</td>
                <td>{method}</td>
                <td>{amount}</td>
                <td><span class="k-status"><IconCheck />Active</span></td>
                <td>{created}</td>
                <td>{updated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
