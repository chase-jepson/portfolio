const FOLDER = '/demos/landrace/academy/';

export const videoFile = (name: string): string => `${FOLDER}${name}.mp4`;
export const posterFile = (name: string): string => `${FOLDER}${name}.webp`;
export const captionFile = (name: string): string => `${FOLDER}${name}.vtt`;

export function showCaptions(video: HTMLVideoElement, isOn: boolean): void {
  for (const track of Array.from(video.textTracks)) track.mode = isOn ? 'showing' : 'hidden';
}
