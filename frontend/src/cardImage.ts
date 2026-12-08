/** Public-domain Rider–Waite–Smith scans (Pamela Colman Smith, 1909). */

export function cardImageSrc(imageKey: string | null | undefined): string | null {
  if (!imageKey) {
    return null;
  }
  return `/cards/${imageKey}.jpg`;
}
