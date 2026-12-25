export function copyText(text: string, inside: HTMLElement): boolean {
  const source = document.createElement('span');
  source.textContent = text;
  const copyPlainText = (event: ClipboardEvent) => {
    event.clipboardData?.setData('text/plain', text);
    event.preventDefault();
  };
  inside.append(source);
  getSelection()?.selectAllChildren(source);
  document.addEventListener('copy', copyPlainText);
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.removeEventListener('copy', copyPlainText);
    source.remove();
  }
}
