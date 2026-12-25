function loadProductFonts() {
  for (const font of document.fonts) {
    if (font.family === 'Roboto' && font.status === 'unloaded') void font.load().catch(() => {});
  }
}

export const productIntent = {
  onPointerEnter: loadProductFonts,
  onPointerDown: loadProductFonts,
  onFocusIn: loadProductFonts,
};
