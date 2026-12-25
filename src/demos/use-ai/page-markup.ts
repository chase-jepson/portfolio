const BODY_START = '<body>';
const BODY_END = '<script src="main.js">';
const REQUIRED_IDS = ['id="shell"', 'id="settings"'];

export function extractShellMarkup(html: string): string {
  for (const marker of [BODY_START, BODY_END]) {
    if (!html.includes(marker)) throw new Error(`use-ai vendor shape changed: no ${marker}`);
  }
  const markup = html.slice(html.indexOf(BODY_START) + BODY_START.length, html.indexOf(BODY_END));
  for (const id of REQUIRED_IDS) {
    if (!markup.includes(id)) throw new Error(`use-ai vendor shape changed: no ${id}`);
  }
  return markup.trim();
}
