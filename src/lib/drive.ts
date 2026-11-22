import { DRIVE_FILE_ID } from '../../shared/liveSchema';

/**
 * Receipts are photos in our shared Drive folder; a cost keeps only their file ids. Drive sharing
 * (the two of us only) decides who can open them, so the ids alone show nothing to anyone else.
 */
export const driveFileUrl = (id: string) => `https://drive.google.com/file/d/${id}/view`;

/** A pasted word's file id: a bare id, or one from a drive.google.com link; null for anything else. */
function idOf(word: string): string | null {
  if (!word.includes('/')) return word;
  // Only Drive's own links: another site's /file/d/<id> or ?id=<id> is not a receipt in our folder.
  if (!/^https?:\/\/drive\.google\.com\//i.test(word)) return null;
  return /\/file\/d\/([\w-]+)/.exec(word)?.[1] ?? /[?&]id=([\w-]+)/.exec(word)?.[1] ?? null;
}

/** The file ids in pasted text: Drive links (file/d/<id>, open?id=<id>) or bare ids. */
export function driveFileIds(text: string): string[] | null {
  const ids: string[] = [];
  for (const word of text.split(/[\s,]+/).filter(Boolean)) {
    const id = idOf(word);
    if (id === null || !DRIVE_FILE_ID.test(id)) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}
