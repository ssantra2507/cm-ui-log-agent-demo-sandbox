/**
 * Static copy for the Patient Data Management shell itself — as opposed to each tab's own
 * `<tab>.constants.ts`, which this file does not duplicate.
 */

/** Modal title for the cross-tab Unsaved-Changes confirmation raised by {@link confirmMultiTabUnsavedChangesMessage}. */
export const MULTI_TAB_UNSAVED_CHANGES_TITLE = 'Unsaved Changes';

/**
 * Warns that closing the module right now would discard in-progress work on MORE THAN ONE tab at once —
 * raised instead of (never in addition to) the base class's own single-tab Unsaved-Changes prompt, which
 * already covers exactly one tab having a pending edit. Naming every affected tab is what a single dirty
 * flag cannot do.
 *
 * One tab per line, not `.join(', ')` — a comma-separated run reads as one clause and a name can get
 * lost in it; the caller passes this through the shared modal's own `messageToHtml()` (the same
 * `\n`-to-`<br>` + escape utility Record Delete's confirmation modals already use, since the modal body
 * is an `[innerHTML]` sink that would otherwise collapse the line breaks), so this only needs to emit the
 * plain `\n`-joined text. Single `\n` between every line, not `\n\n` — a blank line before AND after the
 * tab-name block reads as far more vertical gap than a short list needs; one line break is enough to
 * separate "the following tabs:" from the names and the names from the closing sentence.
 */
export const multiTabUnsavedChangesMessage = (tabNames: string[]): string =>
  `You have unsaved changes in the following tabs:\n${tabNames.join('\n')}\nPlease complete or clear the required actions in those tabs before closing.`;

/**
 * The base class's own single-tab Unsaved-Changes modal (`ModuleComponent.cancelForm`) has one generic
 * message shared by every module — this names the one tab that is actually dirty, via that method's own
 * `customMessage` override, without changing the modal's title, icon, or three Cancel/Discard/Save
 * buttons at all. Keeps the base's own closing question verbatim (every other module still sees it
 * unmodified) and only adds which tab it is about.
 *
 * Same line-per-fact layout as {@link multiTabUnsavedChangesMessage} on purpose — a lone dirty tab is
 * the one-tab case of the same fact, not a differently-shaped message, so both read the same way. The
 * caller passes this through the shared modal's own `messageToHtml()` (an `[innerHTML]` sink, so a bare
 * `\n` alone would collapse rather than break the line) exactly as the multi-tab message does. Single
 * `\n` between lines — see that method's own note on why not `\n\n`.
 */
export const singleTabUnsavedChangesMessage = (tabName: string): string =>
  `You have unsaved changes in the following tab:\n${tabName}\nWould you like to save your changes before closing this page?`;
