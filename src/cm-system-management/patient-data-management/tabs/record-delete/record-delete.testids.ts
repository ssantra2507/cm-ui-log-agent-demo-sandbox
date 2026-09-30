/**
 * Test hooks for the Record Delete tab.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 *
 * Named `record-delete.testids.ts` to match the sibling `move-encounter.testids.ts` and the shell's
 * `patient-data-management.testids.ts`; the engineering task's file table says
 * `record-delete-tab.testids.ts`, which no file in this repo follows.
 */
export const RecordDeleteTestIds = {
  tab: 'record-delete-tab',
  /** The standing permanence warning (D-3). */
  warningBanner: 'record-delete-warning-banner',
  patientCard: 'record-delete-patient-card',
  selectPatientBtn: 'record-delete-select-patient-btn',
  changePatientBtn: 'record-delete-change-patient-btn',
  clearPatientBtn: 'record-delete-clear-patient-btn',
  patientExplorerLink: 'record-delete-patient-explorer-link',
  /** The explicit "Selected for deletion: …" line (D-3). */
  scopeLine: 'record-delete-scope-line',
  //
  // Deliberately absent:
  //
  // * **The tree and episode-list hooks.** `<cm-pdm-record-tree>` renders both panes and owns their
  //   ids in `pdm-record-tree.testids.ts`. Declaring a second set here would give every one of those
  //   elements two names, and a test could then assert against the one nothing emits.
  //
  // * **A `deleteBtn`.** `Delete` lives in the shell's `cm-form-footer` (bound through
  //   `patient-data-management.component.html`), matching legacy's bottom-of-form `btnDelete`, and its
  //   hook belongs to the footer. A second in-tab Delete would be a second trigger for an
  //   irreversible action, so there is no element here to hook.
  //
  // * **A refusal-bar hook.** The inline restatement of a refusal (D-9's non-modal half) was removed
  //   on product feedback — the modal alone is now the sole announcement of every validation error and
  //   failed-delete reason. See `record-delete-tab.component.html`'s note at the old bar's site.
} as const;
