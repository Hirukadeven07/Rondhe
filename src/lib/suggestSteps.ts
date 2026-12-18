// The suggest screen asks one question at a time. This is what each step needs
// before "next" lets you on, and the words around it.

export const SUGGEST_STEPS = ['what', 'why', 'where', 'photo'] as const;
export type SuggestStep = (typeof SUGGEST_STEPS)[number];
export const LAST_STEP = SUGGEST_STEPS.length - 1;

/** Quick words for what makes a place worth the detour; any number can be picked. */
export const SUGGEST_TRAITS = ['hidden', 'older than it looks', 'oddly specific', 'a great view', 'loved by locals'] as const;

export type SuggestDraft = { what: string; why: string; hasPin: boolean };

/** Whether the answer on this step is enough to go on. The photo is optional. */
export function canLeaveStep(step: number, draft: SuggestDraft): boolean {
  switch (SUGGEST_STEPS[step]) {
    case 'what':
      return draft.what.trim().length > 0;
    case 'why':
      return draft.why.trim().length > 0;
    case 'where':
      return draft.hasPin;
    case 'photo':
      return true;
    default:
      return false;
  }
}

/** Picks a trait, or unpicks it if it was picked. Keeps the order they were picked in. */
export function toggleTrait(picked: readonly string[], trait: string): string[] {
  return picked.includes(trait) ? picked.filter((t) => t !== trait) : [...picked, trait];
}

/** The thank-you line, in parts so the place's name can be set in bold. */
export function thanksLine(what: string, street: string | null | undefined) {
  const near = street?.trim();
  return {
    before: near ? `walks near ${near} will now pass ` : 'walks nearby will now pass ',
    what: what.trim().toLowerCase(),
    after: '.',
  };
}
