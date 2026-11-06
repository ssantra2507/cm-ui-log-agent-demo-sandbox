/**
 * Copy and message strings for the **Record Delete** tab (legacy `SystemManager/PatDelete.vb`,
 * function code `PTDEL`).
 *
 * ## The rule this file exists to enforce
 *
 * Every string legacy shows the user is reproduced **character for character**, including its own
 * irregular spacing (`"…which will "` really does carry that trailing space) and its own choice of
 * line breaks. The only normalisation applied is `vbCrLf` / `vbLf` → `\n`: a browser has no CR, and
 * the template renders these with `white-space: pre-wrap`, so the rendered line structure *and* its
 * space runs are identical while the byte sequence for a line *break* is not. Nothing else is touched.
 *
 * Two renderers consume these strings and only one of them is a text node. The inline refusal bar is
 * (`record-delete-tab.component.html` + `white-space: pre-wrap`); the shared `cm-message` modal is
 * **not** — it binds `[innerHTML]` (`cm-core/modal/message/message.component.html:14`), where HTML
 * whitespace rules collapse every `\n` and every space run regardless of CSS. {@link messageToHtml}
 * exists for that path, and every `openMessage` call carrying one of these strings must go through it.
 *
 * Divergence **D-9** is why that matters more here than usual. Two of these refusals say
 * *"…from the Navigator."*, which in legacy names the Patient Explorer surface but in this UI names a
 * different module. The wording is a standing question for the product owner, and the whole point of
 * an open question is that nobody resolves it silently by "improving" the string first. Anything
 * added rather than reproduced is marked `Authority: Design` / `Codebase standard` in its own doc
 * block below.
 */

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

/** Modal / toast title for everything this tab raises. Legacy's `MessageBox` caption is `"Midas"`,
 *  which is not a usable title in this codebase — every other module titles its modals after the
 *  action. `Authority: Codebase standard`. */
export const RECORD_DELETE_TITLE = 'Record Delete';

/** The "Clear" button's own Yes/No confirmation, before it resets the tab. */
export const CLEAR_CONFIRM_TITLE = 'Do you want to clear the data?';
export const CLEAR_CONFIRM_MESSAGE =
  'This will clear the selected patient and reset the Record Delete tab. This cannot be undone.';

// ---------------------------------------------------------------------------
// Standing warning — added, no legacy counterpart (D-3)
// ---------------------------------------------------------------------------

/**
 * The permanence banner. **No legacy counterpart** — legacy relies on the per-action confirmation
 * alone, because reaching `PatDelete.vb` at all meant navigating the System Manager menu. A tab in a
 * shell alongside four non-destructive siblings has no such context, so the warning is standing
 * rather than only per-action. `Authority: Design (D-3, signed off)`.
 */
export const RECORD_DELETE_WARNING = 'Deletions on this screen are permanent and cannot be undone.';

/**
 * The sentinel the server substitutes for a demographic this user may not see under their privacy
 * profile (CF-025), and its tooltip — matching the identical pair the sibling tabs each keep locally
 * (`change-encounter-facility.constants.ts`, `move-encounter.constants.ts`,
 * `merge-encounter.constants.ts`, `merge-patient.constants.ts`).
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';
export const BLOCKED_FIELD_TOOLTIP = 'Private';

// ---------------------------------------------------------------------------
// Refusals — verbatim from PatDelete.vb
// ---------------------------------------------------------------------------

/**
 * `PatDelete.vb:194-201` — `bCanDelete = False` on the selected node or row.
 *
 * Legacy source: `"This episode is secured. You do not have the facility security" & vbCrLf &
 * "necessary to delete it." & vbCrLf & vbLf & "Contact your System Manager."` — note `vbCrLf & vbLf`,
 * which is *two* line breaks, hence the blank line before the last sentence.
 */
export const SECURED_EPISODE_REFUSAL =
  'This episode is secured. You do not have the facility security\n' +
  'necessary to delete it.\n' +
  '\n' +
  'Contact your System Manager.';

/**
 * `PatDelete.vb:395-400` — the selected **tree** node is named `Discharge` (compared
 * `.ToUpper = "DISCHARGE"`, so the match is case-insensitive).
 *
 * ⚠ Product **R27**: a `Discharge` folder renders on every Inpatient encounter whether or not
 * discharge data exists, and this refusal is unconditional. So the node is permanently selectable
 * and permanently refusing. That is correct behaviour, not a defect — and it is why the tree must
 * **not** hide empty folders. See D-9 for the "Navigator" wording.
 */
export const DISCHARGE_REFUSAL = 'Discharge data is not allowed to be deleted from the Navigator.';

/**
 * `PatDelete.vb:403-409` — global `MIDQR`.
 * ⚠ The trailing space in `"…record which will "` is legacy's and is deliberately preserved.
 */
export const QM_REVIEW_REFUSAL =
  'Quality Management Reviews cannot be deleted directly.\n' +
  'You must delete the Quality Management record which will \n' +
  'also delete the attached reviews.';

/** `PatDelete.vb:422-426` — global `MPAY`. See D-9 for the "Navigator" wording. */
export const HCM_CERTIFICATION_REFUSAL = 'HCM Certification data is not allowed to be deleted from the Navigator.';

/**
 * `PatDelete.vb:428-436` — global `MCM` with entry function `CMGRE` (interventions) or `CMGPE`
 * (problems). Legacy interpolates two different words into the same sentence, and the substituted
 * fragments carry their **own leading and trailing spaces** (`" Intervention "` / `" interventions "`),
 * which is why the template below has no spaces of its own around the placeholders.
 *
 * @param functionCodeEntry the row's `FunctionCodeEntry` — only `'CMGRE'` and `'CMGPE'` reach here.
 */
export const caseManagementRefusal = (functionCodeEntry: string): string => {
  const isIntervention = functionCodeEntry === 'CMGRE';
  const singular = isIntervention ? ' Intervention ' : ' Problem ';
  const plural = isIntervention ? ' interventions ' : ' problems ';
  return (
    `Case Management${singular}deletion is not allowed from the Navigator.\n` +
    `\n` +
    `Note: The${plural}are deleted if you delete the Case episode.`
  );
};

/**
 * `PatDelete.vb:473` — the unreachable-in-practice fallthrough after the `Select Case`, and the
 * effective message whenever nothing is selected (legacy gets there by `SelectedNode` being
 * `Nothing`, which throws into `ProcessError` and returns `False`).
 *
 * ⚠ No trailing full stop. That is legacy's, and it is preserved.
 */
export const NONE_SELECTED_MESSAGE = 'None selected. Deletion aborted';

// ---------------------------------------------------------------------------
// Confirmations — verbatim from PatDelete.vb
// ---------------------------------------------------------------------------

/** `PatDelete.vb:411-413` — global `MMHX` (Medical History and Problem Log). */
export const MEDICAL_HISTORY_CONFIRM =
  'This will remove all Problem data and all Medical History data.\n' + 'Are you sure you want to do this?';

/** `PatDelete.vb:442` / `:463` — appended to every non-`MMHX` confirmation. */
export const CONFIRM_SUFFIX = 'Are you sure you want this deleted?';

/** `PatDelete.vb:440` / `:458` — the tree-selection confirmation's first line. */
export const allEpisodesConfirmLine = (nodeText: string): string =>
  `All ${nodeText} episodes will be permanently deleted.`;

/** `PatDelete.vb:460` — the list-selection confirmation's first line. */
export const singleEpisodeConfirmLine = (rowText: string): string => `Episode: ${rowText} will be permanently deleted.`;

/**
 * `PatDelete.vb:455-457`. The one node caption legacy rewrites before interpolating, so the
 * sentence reads *"All Encounters and their episodes will be permanently deleted."* rather than
 * *"All Encounters episodes…"*. An **exact, case-sensitive** match on the rendered node caption.
 */
export const ENCOUNTERS_NODE_TEXT = 'Encounters';
/** @see ENCOUNTERS_NODE_TEXT */
export const ENCOUNTERS_NODE_TEXT_EXPANDED = 'Encounters and their';

// ---------------------------------------------------------------------------
// Lock and failure — verbatim from PatDelete.vb
// ---------------------------------------------------------------------------

/**
 * `PatDelete.vb:189-191` — appended to whatever `PatMergeLock` returned.
 *
 * ⚠ **Two spaces after the full stop.** Legacy's literal is `".  The deletion cannot be completed."`
 * and it is reproduced as-is. This constant is applied **server-side**
 * (`RecordDeleteLockGuard.LockRefusalSuffix`) so the message is already complete when it reaches the
 * client; it is duplicated here only as the citation trail, and must not be appended a second time.
 */
export const LOCK_REFUSAL_SUFFIX = '.  The deletion cannot be completed.';

/**
 * `PatDelete.vb:283-284` — the wrapper around a non-empty return from any of the four `PatDel*`
 * routines. The reason is the server's own string, interpolated verbatim.
 */
export const deletionFailedMessage = (reason: string): string =>
  `Deletion failed.\n` + `Reason: ${reason}\n` + `Notify Midas+ Support of this problem.`;

/** Fallback reason when the server reported failure with no message at all — legacy cannot reach
 *  this state (`sReturn <> ""` is what selects the failure branch), so the text is this codebase's.
 *  `Authority: Codebase standard`. */
export const UNKNOWN_FAILURE_REASON = 'The server did not report a reason.';

/** Transport-level failure (the request never completed). No legacy counterpart — legacy has no
 *  network between the form and the routine. `Authority: Codebase standard`. */
export const DELETE_TRANSPORT_ERROR_HEADER = 'Unable to delete';
export const DELETE_TRANSPORT_ERROR_MESSAGE =
  'The delete could not be completed. Nothing has been deleted. Try again, or use the desktop application.';

// ---------------------------------------------------------------------------
// Success — the D-11 / product R34 reset
// ---------------------------------------------------------------------------

/**
 * Success toast. Legacy shows **no** success message at all — it refreshes the list (non-patient) or
 * closes the form (patient), and the absence of an error is the only feedback. A web tab that resets
 * silently is indistinguishable from one that did nothing, so a toast is added.
 * `Authority: Codebase standard`.
 */
export const DELETE_SUCCEEDED_HEADER = 'Delete Success!';
/** @param scopeDescription the resolved scope, e.g. `'Episode: 01/02/2026'`. */
export const deleteSucceededMessage = (scopeDescription: string): string => `${scopeDescription} deleted.`;

// ---------------------------------------------------------------------------
// Empty state — D-8
// ---------------------------------------------------------------------------

/**
 * `PatExplorer.vb:490` sends a single blank zero-width column when a node has no episodes, and the
 * WinForms `ListView` then supplies this text itself. Reproduced as an **explicit** empty state
 * (D-8, signed off): a `p-table` with one 0px column renders as a broken table, not as an empty one.
 * The message text is the framework's, unchanged.
 */
export const NO_EPISODES_MESSAGE = 'There are no items to show in this view.';

/**
 * Shown when the selected node has **no episode list at all** — no globref, so there is nothing to
 * ask the server for. Deliberately distinct from {@link NO_EPISODES_MESSAGE}: "this folder has no list"
 * and "this list is empty" are different facts, and on a delete screen collapsing them would leave a
 * user believing they had confirmed an empty folder holds no records.
 *
 * Patient Explorer's own guard skips the request for these nodes too (`pt-explorer.component.ts:346`),
 * but leaves the *previous* node's rows on screen. That is not carried forward — rows that belong to a
 * different selection are exactly what must not be offered next to a Delete button.
 */
export const NO_EPISODE_LIST_MESSAGE = 'Select an item under this folder to see its records.';

// ---------------------------------------------------------------------------
// Scope description — added, no legacy counterpart (D-3)
// ---------------------------------------------------------------------------

/**
 * Label for the explicit scope line. Legacy leaves the delete scope implicit in *which of two
 * controls last had focus*, which is exactly how a user deletes an encounter intending to delete an
 * episode. `Authority: Design (D-3, signed off)`.
 */
export const SELECTED_FOR_DELETION_LABEL = 'Selected for deletion:';
/** The scope line's value when nothing is selected. `Authority: Design (D-3)`. */
export const NOTHING_SELECTED_DESCRIPTION = 'Nothing selected';

// ---------------------------------------------------------------------------
// Row indicator — the icon is legacy's, the tooltips are added (D-3)
// ---------------------------------------------------------------------------

/**
 * Tooltip on a row whose `IsSecured` is set. Legacy shows a `SECURED` icon in the list
 * (`Navigator/PatExplorer.vb:26-32, 547-557` — `SECURED` first, then `DATA_INQ`, then `DATA`) but
 * refuses only *after* the delete click; D-3 makes the row visibly non-deletable beforehand.
 *
 * ⚠ This was `'<Secured Entry>'`, which was wrong twice over. It is not the tooltip
 * `pt-explorer.component.ts:1447-1465`'s `returnSecurityTooltip()` produces — that returns
 * `'No security to open this Event'`, or `'Read-Only'` for inquiry access, and never this string. And
 * `'<Secured Entry>'` is the server's **cell sentinel**, the very marker `fieldMarkupText`
 * (`cm-core/classes/utilities.ts`) exists to rewrite out of displayed text, so using it as a tooltip
 * leaked marker syntax at the user on the one surface whose job is to explain a refusal. The text now
 * states the refusal in the same terms `SECURED_EPISODE_REFUSAL` will if the user clicks Delete
 * anyway, which is the point of a pre-click affordance. `Authority: Codebase standard`.
 */
export const SECURED_ROW_TOOLTIP = 'This episode is secured and cannot be deleted.';

/**
 * Tooltip on a row whose `IsInquiryOnly` is set — legacy's middle icon state (`DATA_INQ`), which had
 * no counterpart here until it was added alongside it.
 *
 * Wording matches `returnSecurityTooltip()`'s own word for the same server fact
 * (`pt-explorer.component.ts:1459-1461` returns `'Read-Only'`), so the two surfaces read identically —
 * the parity this file's previous comment claimed but did not have. `Authority: Codebase standard`.
 */
export const INQUIRY_ONLY_ROW_TOOLTIP = 'Read-Only';

/** Tooltip on a row or node whose `CanDelete` is `false` for a reason other than security. */
export const NOT_DELETABLE_TOOLTIP = 'This item cannot be deleted.';

/**
 * The server's **cell sentinel** for a privacy-blocked value — shared here so the "Open" affordance's
 * secured-entry check (`goToEpisode`'s `event.data[Object.keys(event.data)[0]] !== '<Secured Entry>'`,
 * `pt-explorer.component.ts:1226`) and `pdm-record-tree.component.ts`'s own display rewrite
 * (`fieldMarkupText`) read the same literal instead of each declaring their own copy of it.
 */
export const SECURED_ENTRY_SENTINEL = '<Secured Entry>';

// ---------------------------------------------------------------------------
// "Open" — navigating to the record's own module (Patient Explorer parity)
// ---------------------------------------------------------------------------

/** Tooltip on an episode/detail row's Open affordance. */
export const OPEN_RECORD_TOOLTIP = 'Open this record';

/**
 * `pt-explorer.component.ts:1220-1222` routes a Focus episode (`Global` starting `MIDFOC(`) through
 * `goToForm`, which pre-fetches a `MidUserFormInit` lock/init response via `CoreService` before
 * `Navigation.navigate()` — a materially different, HTTP-round-tripping flow from every other module's
 * plain lock-check-and-navigate. Not reproduced here yet: shown instead of the Open icon so a Focus
 * episode is honestly unopenable from this tab rather than silently mis-routed through the generic path
 * (which has no Focus lock model at all).
 */
export const OPEN_FOCUS_NOT_SUPPORTED_TOOLTIP = 'Opening a Focus episode from here is not yet supported.';

/** Toast shown if the Open icon is somehow reached for a Focus episode despite being disabled. */
export const OPEN_FOCUS_NOT_SUPPORTED_MESSAGE = 'Opening a Focus episode from Record Delete is not yet supported.';

/**
 * AB#1774830. The globref prefix for an HCM Concurrent Review episode — mirrors the `MIDFOC(` prefix
 * check {@link OPEN_FOCUS_NOT_SUPPORTED_TOOLTIP}'s `isFocusEpisode` already uses, for the same reason:
 * `Global` carries the full, unsplit globref.
 */
export const CONCURRENT_REVIEW_GLOBAL_PREFIX = 'MIDUR(';

/**
 * AB#1774830. Same wording as `concurrent-review-entry.component.ts`'s `showNewMessage()` (the Review
 * History dropdown's own future-review-date block) and the title/copy legacy's `PatDelete.vb` shows —
 * reused verbatim rather than restated, so Record Delete's "Open this record" matches both.
 */
export const FUTURE_CONCURRENT_REVIEW_TITLE = 'Midas';
export const FUTURE_CONCURRENT_REVIEW_MESSAGE = 'You cannot perform a review with a future review date.';

// ---------------------------------------------------------------------------
// Patient picker
// ---------------------------------------------------------------------------

/** Title on the shared patient-lookup modal when opened from this tab. */
export const PATIENT_LOOKUP_TITLE = 'Patient Delete';

/** Raised when the tree could not be read for the chosen patient. `Authority: Codebase standard`. */
export const TREE_LOAD_ERROR_HEADER = 'Unable to open patient';
export const TREE_LOAD_ERROR_MESSAGE =
  'The patient record structure could not be read. Try again, or use the desktop application.';

/** Raised when the episode list could not be read for the selected node. */
export const DETAILS_LOAD_ERROR_HEADER = 'Unable to read episodes';
export const DETAILS_LOAD_ERROR_MESSAGE = 'The episode list could not be read. Select the node again.';

// ---------------------------------------------------------------------------
// Tree filtering
// ---------------------------------------------------------------------------

/**
 * The one node `PatExplorer.vb`'s `LoadTreeView` removes when `Me.Name = "PatDelete"` — a base-class
 * branch that exists solely for this screen. The comparison is `.ToUpper = "MICROBIOLOGY HISTORY"`,
 * so it is **case-insensitive** and matched on the node's own caption.
 *
 * ⚠ This is the **only** node this tab removes, and it is removed **by name**. Product **R27**
 * forbids an "omit empty folders" filter: a `Discharge` folder must render on every Inpatient
 * encounter even with nothing under it. `cm-pt-explorer`'s own filter
 * (`pt-explorer.component.ts:595-597`) compares against the mixed-case `'Microbiology History'`
 * instead and so would miss a differently-cased caption; this one follows legacy.
 */
export const OMITTED_NODE_NAME = 'MICROBIOLOGY HISTORY';

/**
 * The `Discharge` folder caption, compared case-insensitively — see {@link DISCHARGE_REFUSAL}.
 */
export const DISCHARGE_NODE_NAME = 'DISCHARGE';

// ---------------------------------------------------------------------------
// D-5 — the open-windows gate
// ---------------------------------------------------------------------------

/**
 * `PatDelete.vb`'s `FormsOpenForPatient` (`SystemManager/PatDelete.vb:481-527`) refuses the delete when
 * other windows are open, and these are its two messages **verbatim** — including the `+` in `Midas+`,
 * the wording "windows and forms" rather than anything web-flavoured, and the trailing periods. D-9's
 * verbatim rule governs: the PO reviews these strings against the legacy dialogs.
 *
 * Both are OK-only in legacy — a hard abort, never a proceed-anyway.
 *
 * ⚠ This one is raised for **any** other open window, not only one on the same patient. Legacy's
 * `OpenFormsForPatientFind(Me.FormPatientInfo.PatientOID)` self-matches `PatDelete`'s own entry in
 * `FormsCollection.Forms` and so always returns `True`; the proof is in `openWindowsRefusal`'s doc block
 * in `record-delete-tab.component.ts`. Its wording — "all other Midas+ windows and forms" — matches that
 * behaviour, and would be odd copy for a patient-scoped check.
 */
export const OTHER_WINDOWS_OPEN_MESSAGE =
  'To protect against data corruption, please close all other Midas+ windows and forms.';

/**
 * Step 5 of `openWindowsRefusal()` — the sibling-tab gap `OTHER_WINDOWS_OPEN_MESSAGE` alone cannot name:
 * Change Encounter Facility, Move Encounter, Merge Patient and Merge Encounter share this shell's own
 * pill, so a patient/encounter picked on one of them is invisible to the open-pill scan above. Unlike
 * that generic message, this one names the specific tab(s) so the user knows exactly what to clear,
 * rather than being told to close "all other windows" when none are open.
 */
export const activeSiblingTabsMessage = (tabNames: string[]): string =>
  `To protect against data corruption, please clear the following Patient Data Management tab(s) before deleting: ${tabNames.join(', ')}.`;

/** The worklist branch's message. Note legacy says "Worklist", capitalised. */
export const WORKLIST_OPEN_MESSAGE = 'Close the Worklist to continue.';

/**
 * The function code whose open pill triggers {@link WORKLIST_OPEN_MESSAGE}.
 *
 * Legacy matches on the WinForms **class** name — `OpenFormsOfSameNameFind("SmartTrackWorklist")` — which
 * has no direct analogue in the browser, so the join is the function code that instantiates that class.
 * `MainMDI/GetFormInstance.vb:543-567` maps it exactly once: `Case "STW"` → `New SmartTrackWorklist`.
 * The sibling `ST*` codes there construct *different* classes — `STP` and `STPW` → `IndicatorProc`,
 * `STDW` → `WorklistRuleDefn`, `STDF` → `IndicatorRuleDefn`, `STTL` → `PatTrackMod`
 * (`GetFormInstance.vb:551-566`) — so legacy's same-name scan would not have matched them and neither
 * does this. Not a guess — read from the mapping.
 *
 * ⚠ This branch is deliberately **not** patient-scoped, matching legacy: any open SmarTrack Worklist
 * blocks the delete, whoever it is for.
 */
export const WORKLIST_FUNCTION_CODE = 'STW';

/**
 * Open items on this route are ignored by the gate — legacy's
 * `htIgnoreForms.Add(Me.Name, String.Empty)`.
 *
 * Matched on the **route**, not the function code, and that is the load-bearing detail. The Patient Data
 * Management shell registers a *separate* function code per tab against one shared route
 * (`care-management-functions.ts:1449` `MVENC` and `:1492` `PTDEL`, both
 * `DefaultRoute: '/patient-data-management/'`), so a function-code match would exclude only the tab the
 * user launched from and let a sibling tab's pill block every delete unconditionally — a screen that
 * looks broken rather than guarded.
 *
 * Verified: this prefix is the codebase's own identifier for this shell, not a string invented here.
 * `navigation.ts:61-64` registers `shell: 'PatientDataManagement'` with
 * `mountedRoutePrefix: '/patient-data-management'` and exactly the two codes `MVENC` and `PTDEL`, and
 * `app-routing.module.ts:104` declares the single `path: 'patient-data-management'`. No other function's
 * `DefaultRoute` begins with it, so the gate excludes this shell and nothing else.
 *
 * Also verified: the shell keeps **one** pill, not one per tab — `syncPillToTab`
 * (`patient-data-management.component.ts:579-596`) rewrites the existing pill's `componentKey` and
 * `route` on each tab switch rather than registering another. So this prefix excludes exactly one entry
 * in the open-items list.
 *
 * ⚠ **Divergence from legacy, deliberate and recorded in the task file's D-5 rows.** Legacy's ignore
 * list is keyed on the form *name* — `htIgnoreForms.Add(Me.Name, …)` is `PatDelete` alone — so an open
 * Move Encounter (`EncMove.vb`) or either merge screen *would* trip the gate there. Here they are tabs
 * of one shell sharing one route prefix, one pill, one patient context and one `PatMergeLock`, so the
 * whole prefix is excluded from *this* pill scan — but `openWindowsRefusal()`'s Step 5 checks those four
 * tabs' own state directly, so the practical protection is restored through a different mechanism rather
 * than left as a gap.
 */
export const IGNORED_OPEN_ITEM_ROUTE = '/patient-data-management';

/**
 * Also ignored, per legacy's second ignore entry: `htIgnoreForms.Add("Home", String.Empty)`.
 */
export const IGNORED_HOME_ROUTE = '/home';

// ---------------------------------------------------------------------------
// Rendering the strings above through an `[innerHTML]` sink
// ---------------------------------------------------------------------------

/**
 * Renders one of this file's verbatim legacy strings for the shared `cm-message` modal, whose body is
 * an `[innerHTML]` binding (`cm-core/modal/message/message.component.html:14`).
 *
 * ## Why this is needed at all
 *
 * Legacy's `MessageBox` is a text control: the `vbCrLf`s in `SECURED_EPISODE_REFUSAL` produce three
 * paragraphs and the two spaces in `LOCK_REFUSAL_SUFFIX` stay two spaces. Passed unchanged into
 * `innerHTML` both facts are lost — not by CSS but by HTML's own whitespace collapsing, which no
 * `white-space` rule on that shared component could undo from here (and changing that shared component
 * would reflow every modal in the app). So the line structure D-9 calls verbatim is re-expressed in the
 * markup the sink actually understands.
 *
 * ## Why it escapes first
 *
 * `[innerHTML]` is an HTML sink. Angular sanitises it, so this is not the only line of defence, but a
 * refusal message is not always a constant from this file: `deletionFailedMessage()` interpolates a
 * server-supplied `reason`, and `PatDelete`'s own messages interpolate patient and encounter text that
 * originates as user-entered data. A `<` in a patient name must render as a `<`, not vanish into a
 * swallowed pseudo-tag, and the escape is what guarantees that independently of the sanitiser's mood.
 * Order matters: escape, *then* introduce the `<br>`s, or the escape eats them.
 *
 * ## Why `&nbsp;` for spaces
 *
 * Only for the *second and subsequent* space of a run. Replacing every space would make the whole
 * message one unbreakable word and blow out the modal's width; replacing only the continuation spaces
 * preserves `'.  The'` while leaving every single space a normal wrapping opportunity.
 *
 * @param text a message string, possibly carrying `\n` and multi-space runs
 * @returns the same message as HTML, with line structure and space runs preserved
 */
export const messageToHtml = (text: string): string =>
  `${text ?? ''}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/ {2,}/g, (run) => ' ' + '&nbsp;'.repeat(run.length - 1))
    .replace(/\n/g, '<br>');
