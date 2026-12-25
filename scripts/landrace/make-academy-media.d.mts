export interface Cue {
  start: number;
  end: number;
  text: string;
}
export declare const LIMITS: { width: number; height: number; videoBytes: number; posterBytes: number };
export declare function parseArgs(argv: readonly string[]): {
  video: string;
  captions: string;
  poster: string;
  name: string;
  end: number | null;
  out?: string;
};
export declare function parseCues(vtt: string): Cue[];
export declare function cutCues(cues: readonly Cue[], end: number): Cue[];
export declare function cutSentences(cues: readonly Cue[], end: number): string[];
export declare function writeCues(cues: readonly Cue[]): string;
export declare function readMp4(file: Buffer): { seconds: number; isFastStart: boolean };
