export declare const VENDORED: readonly ['index.html', 'main.js', 'style.css'];
export type Pinned = { commit: string; files: Record<(typeof VENDORED)[number], string> };
export declare function syncVendor(o: {
  commit: string;
  outDir: string;
  pinnedPath: string;
  readAtCommit: (relPath: string) => Buffer;
}): Pinned;
export declare function resolveCommit(repo: string, ref: string): string;
