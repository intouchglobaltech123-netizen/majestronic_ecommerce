/** YouTube video id from any of the usual link formats, or null for a video file. */
export function youtubeId(url: string): string | null {
  return url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)?.[1] ?? null;
}
