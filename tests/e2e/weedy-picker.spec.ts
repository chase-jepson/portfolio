import { expect, test } from '@playwright/test';
import { openDemo, pickDay } from './helpers/weedy';

const ARROW = 24;

test('a phone: the Try list shows the task of the chosen day, and not only its version', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'the frame of a 390 px phone');
  await page.setViewportSize({ width: 348, height: 675 });
  await openDemo(page);
  const task = 'Record a kickoff call';
  const list = page.locator('select[data-action="scenario"]');
  const fit = await list.evaluate(
    (select: HTMLSelectElement, { arrow, until }) => {
      const style = getComputedStyle(select);
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const { text } = select.selectedOptions[0]!;
      const shown = text.slice(0, text.indexOf(until) + until.length);
      return {
        shown,
        needs: pen.measureText(shown).width,
        room: select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - arrow,
      };
    },
    { arrow: ARROW, until: task },
  );
  expect(fit.shown).toContain(task);
  expect(fit.needs, `"${fit.shown}" in ${fit.room} px`).toBeLessThanOrEqual(fit.room);

  await pickDay(page, 'Set a reminder · Customer success');
  await expect(list.locator('option:checked')).toHaveText('Set a reminder · Customer success');
  await expect(page.getByRole('button', { name: 'Customer success manager' })).toBeHidden();
});
