// Places people suggest. They are kept on this device, and every walk
// considers them first.
//
// There is no server yet: "send it in" saves the suggestion here. When one
// exists, post it from addSuggestion as well.

import { Directory, File, Paths } from 'expo-file-system';

import type { Coordinate } from '@/lib/geo';

import type { InterestingPlace } from './interesting';

export type Suggestion = Coordinate & {
  id: string;
  what: string;
  why: string;
  /** Street or address the person gave, if any. */
  where?: string;
  /** Quick words picked for it, such as "hidden" or "a great view". */
  traits?: string[];
  /** file:// URI of the photo, copied into the app's documents. */
  photo?: string;
  createdAt: string;
};

/** Suggestions are worth more of a detour than anything found automatically. */
export const SUGGESTION_WEIGHT = 5;

const store = () => new File(Paths.document, 'suggestions.json');
const photos = () => new Directory(Paths.document, 'suggestion-photos');

export async function loadSuggestions(): Promise<Suggestion[]> {
  const file = store();
  if (!file.exists) return [];
  try {
    const parsed = JSON.parse(await file.text());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addSuggestion(input: Omit<Suggestion, 'id' | 'createdAt'>): Promise<Suggestion> {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  let photo: string | undefined;
  if (input.photo) {
    // The picker hands back a cache file the OS can clear; keep a copy.
    const dir = photos();
    dir.create({ intermediates: true, idempotent: true });
    const source = new File(input.photo);
    const copy = new File(dir, `${id}.${source.extension.replace('.', '') || 'jpg'}`);
    source.copySync(copy);
    photo = copy.uri;
  }
  const suggestion: Suggestion = { ...input, id, photo, createdAt: new Date().toISOString() };
  const all = [...(await loadSuggestions()), suggestion];
  const file = store();
  if (!file.exists) file.create({ intermediates: true });
  await file.write(JSON.stringify(all));
  return suggestion;
}

export const suggestionToPlace = (s: Suggestion): InterestingPlace => ({
  id: `yours:${s.id}`,
  latitude: s.latitude,
  longitude: s.longitude,
  name: s.what.toLowerCase(),
  kind: 'yours',
  weight: SUGGESTION_WEIGHT,
  note: s.why,
});
