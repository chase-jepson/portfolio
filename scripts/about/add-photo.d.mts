export interface AddedPhoto {
  src: string;
  alt: string;
  quality?: number;
  width: number;
  height: number;
  bytes: number;
}
export function slots(): string[];
export function addPhoto(options: {
  where: string;
  file: string;
  alt?: string;
  replace?: boolean;
  keep?: string;
  assets?: string;
  list?: string;
}): Promise<AddedPhoto>;
export const MAX_PER_PLACE: number;
export const MIN_ALT: number;
export const SINGLE: string[];
export const KEEP: string[];
export function preparePhoto(file: string, keep?: string): Promise<{ data: Buffer; width: number; height: number }>;
export function lightQuality(file: string | Buffer): Promise<number | null>;
export const FIRST: string;
export const TOO_DETAILED: string;
