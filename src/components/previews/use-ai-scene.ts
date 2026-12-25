import { createMock } from '../../demos/use-ai/shim/mock-app';
import type { AccountDTO, WindowDTO } from '../../demos/use-ai/shim/types';

const ACCOUNT = 'claude:Work';
const DRAW = 0.4;
const NOW = 0;

function shortCount(count: number): string {
  return count >= 1e6 ? `${Number((count / 1e6).toFixed(2))}m` : `${Math.round(count / 1e3)}k`;
}

const tokensOf = ({ tokensIn = 0, tokensOut = 0 }: WindowDTO) =>
  `${shortCount(tokensIn)} / ${shortCount(tokensOut)}`;

function countdown({ resetsAt }: WindowDTO): string {
  const minutes = Math.floor((Date.parse(resetsAt) - NOW) / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function barHeights({ spark = [] }: AccountDTO): number[] {
  const busiest = Math.max(...spark);
  return spark.map((day) => Math.max(2, Math.round((day / busiest) * 14)));
}

function viewOf(account: AccountDTO) {
  const view = (win: WindowDTO) => ({ percent: win.percent, tokens: tokensOf(win), resets: countdown(win) });
  return { session: view(account.session!), weekly: view(account.weekly!), bars: barHeights(account) };
}

export async function simulate90() {
  const demo = createMock({ now: () => NOW, rng: () => DRAW });
  const read = async () => (await demo.App.GetUsage()).accounts.find(({ id }) => id === ACCOUNT)!;
  const before = await read();
  const [alert] = demo.simulateCrossing(90);
  const after = await read();
  return { before, after, alert: alert!.message };
}

export async function useAiScene() {
  const { before, after, alert } = await simulate90();
  return { label: after.label, plan: after.plan, before: viewOf(before), after: viewOf(after), alert };
}
