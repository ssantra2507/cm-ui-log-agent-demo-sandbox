import moment from 'moment';
import { PatExplorerDetailsRecord, PatExplorerNode } from 'projects/cm-midas-api';
import {
  CONCURRENT_REVIEW_GLOBAL_PREFIX,
  CONFIRM_SUFFIX,
  DISCHARGE_NODE_NAME,
  DISCHARGE_REFUSAL,
  ENCOUNTERS_NODE_TEXT,
  ENCOUNTERS_NODE_TEXT_EXPANDED,
  HCM_CERTIFICATION_REFUSAL,
  MEDICAL_HISTORY_CONFIRM,
  NONE_SELECTED_MESSAGE,
  NOTHING_SELECTED_DESCRIPTION,
  OMITTED_NODE_NAME,
  QM_REVIEW_REFUSAL,
  SECURED_EPISODE_REFUSAL,
  allEpisodesConfirmLine,
  caseManagementRefusal,
  singleEpisodeConfirmLine,
} from './record-delete.constants';

/**
 * Scope resolution and the delete-permission matrix for the **Record Delete** tab.
 *
 * This is a **pure module** — no Angular, no HTTP, no signals — because it is where a scope bug
 * would live, and a scope bug on this screen deletes the wrong patient's records irreversibly. Keeping
 * it free of framework dependencies is what makes the whole matrix unit-testable in isolation
 * (`delete-scope.spec.ts`), which the engineering task calls for explicitly.
 *
 * It owns exactly three decisions, all of them ported from `SystemManager/PatDelete.vb`:
 *
 * 1. **Which record the delete targets** — {@link resolveDeleteScope}. Legacy spreads this across
 *    `DeleteNode`'s `mbTreeHasFocus` branch (`PatDelete.vb:149-182`), the globref split
 *    (`:203-207`) and the `Select Case sGlobalName` dispatch (`:259-277`). Here it is one function
 *    returning one value, so the four possible delete calls are chosen in one auditable place.
 * 2. **Whether that delete is allowed** — {@link checkAllowDelete}, porting `CheckAllowDelete`
 *    (`:383-480`) plus the `bCanDelete` gate that precedes it (`:194-201`).
 * 3. **What to call it in the UI** — {@link describeDeleteScope}, and {@link composeAuditDesc} for
 *    the audit string the server persists but cannot derive.
 *
 * ## Two legacy mechanics reproduced deliberately, not cleaned up
 *
 * **The globref split keeps its trailing comma.** `sEpInfo = Mid(sGlobal, InStr(sGlobal, "(") + 1)`
 * takes everything after the first `(` — and a MIDAS globref as this screen receives it has **no
 * closing paren**. Legacy's own comments say so: *"Focus contains specfic MIDFOC node ' i.e.,
 * `MIDFOC(70,`"* (`:238-239`, repeated `:296-297`). So `EpInfo` is `'70,'`, comma included, and for a
 * composite subscript `MCM(67,1,2,` it is `'67,1,2,'`. Trimming that comma would change the subscript
 * the server resolves. It is not corruption; it is the wire format.
 *
 * **`EpInfo` is a string and must stay one.** Usually it is an episode OID, but the composite form
 * above is real (chiefly Hospital Case Management). Coercing to a number truncates `'67,1,2,'` to
 * `67` and deletes a different record — the same class of silent, successful, wrong write that
 * CF-027 is about.
 *
 * ## Two deliberate departures from legacy, both documented at their site
 *
 * - `resolveAuditGlobal` is **not** the task file's `resolveGlobalArg`, and the rename is
 *   load-bearing — see that function's own doc block.
 * - The order of the lock relative to these refusals differs from legacy — see
 *   {@link checkAllowDelete}.
 *
 * ## Why the file reads leaves-first
 *
 * Declaration order here is a **constraint, not a style choice**. This repo's ESLint enforces
 * `prefer-arrow/prefer-arrow-functions` together with `@typescript-eslint/no-use-before-define`, and
 * an arrow const genuinely is not hoisted the way a `function` declaration is — so every helper must
 * appear above its caller. Hence: mappers, then predicates, then description/audit, then scope
 * resolution, then the matrix that consumes all of it.
 *
 * @see record-delete.constants.ts for every user-visible string, with its legacy citation.
 */

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/**
 * Which pane the user last acted in. This is legacy's `mbTreeHasFocus` module flag
 * (`PatDelete.vb:149`), which is the *only* thing distinguishing "delete every episode of this type"
 * from "delete this one episode" — the two panes can be simultaneously populated and legacy silently
 * picks by focus. Divergence **D-3** is a direct consequence: the resolved scope is rendered as text
 * so the user sees which of the two they are about to do.
 */
export type DeleteScopeSource = 'tree' | 'list' | 'none';

/** The kind of delete a resolved scope maps to — one per `PatDel*` server routine, plus `none`. */
export type DeleteScopeKind = 'patient' | 'encounter' | 'episodes' | 'episode' | 'none';

/**
 * A tree-node selection, flattened from {@link PatExplorerNode}.
 *
 * `PatExplorerNode` has **no `IsSecured`** — only {@link PatExplorerDetailsRecord} does. A tree node
 * can therefore express "not deletable" (`CanDelete`) but never *why*, which is why D-3's pre-click
 * secured indicator is a list-pane affordance and the tree only ever shows the generic tooltip.
 */
export interface RecordTreeSelection {
  /** `PatExplorerNode.Description`. */
  description: string;
  /**
   * The node's **rendered caption**, which is what legacy compares against
   * (`SelectedNode.Text.ToUpper = "DISCHARGE"`, `= "Encounters"`) and interpolates into its
   * confirmations. Held separately from {@link description} rather than assumed identical: these
   * comparisons are exact, and a caption the tree builder decorates would break them invisibly.
   */
  nodeText: string;
  /** `PatExplorerNode.Global` — the **full, unsplit** globref, e.g. `'MIDFOC(70,'`. */
  global: string;
  level: string;
  patientOID: number;
  encounterOID: number;
  encounterType: string;
  listOfEncounterOIDs: string;
  canDelete: boolean;
  isInquiryOnly: boolean;
}

/** An episode-list row selection, flattened from {@link PatExplorerDetailsRecord}. */
export interface EpisodeSelection {
  /** `Fields[0]` — legacy's `lvwEpisode.FocusedItem.Text`. Half of the audit description. */
  rowText: string;
  /** `ColumnHeaders[0]` — legacy's `FocusedItem.ListView.Columns(0).Text`. The other half. */
  columnZeroHeader: string;
  /** `PatExplorerDetailsRecord.Global` — full and unsplit. */
  global: string;
  level: string;
  /** `FunctionCodeEntry`. Selects between the Intervention and Problem wording of the CM refusal. */
  functionCodeEntry: string;
  /**
   * `FunctionCodeInquiry`. Not read by anything in `delete-scope.ts` itself — carried through purely
   * for the "Open" affordance's module routing (`pt-explorer.component.ts:1227-1238` `goToEpisode`),
   * which needs both the Entry and Inquiry codes to decide which one the current user may launch.
   */
  functionCodeInquiry: string;
  patientOID: number;
  encounterOID: number;
  episodeOID: number;
  focusOID: number;
  canDelete: boolean;
  /** Drives D-3's pre-click indicator. Has no tree-node counterpart. */
  isSecured: boolean;
  isInquiryOnly: boolean;
  /**
   * AB#1774830. `Fields[<index of 'Review Date' in ColumnHeaders>]`, or `''` when the row's grid has no
   * such column. Only meaningful for an HCM Concurrent Review episode ({@link CONCURRENT_REVIEW_GLOBAL_PREFIX}) —
   * carried for every row regardless, same as {@link rowText}/{@link columnZeroHeader}, since this is a
   * generic mapper and the caller is what knows which episode type it's looking at.
   */
  reviewDate: string;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

/**
 * A fully resolved delete target: which routine to call, and every argument it needs.
 *
 * Both `global` (unsplit) and `globalName` (the bare name before the `(`) are carried, because they
 * are **not interchangeable**. `globalName` exists only to branch on and to build the audit value;
 * every delete call sends `global`. See {@link resolveAuditGlobal}.
 */
export interface DeleteScope {
  source: DeleteScopeSource;
  kind: DeleteScopeKind;
  patOID: number;
  encOID: number;
  epOID: number;
  /** String, always. Never coerce — see this module's header. */
  epInfo: string;
  /** The full unsplit globref. **This** is what every `PatDel*` call receives. */
  global: string;
  /** The bare global name (`'MPT'`, `'MENC'`, `'MIDQR'`…). `''` when the globref has no `(`. */
  globalName: string;
  level: string;
  functionCode: string;
  canDelete: boolean;
  isSecured: boolean;
  /** The rendered caption of the selected **tree** node, whichever pane is the source — legacy reads
   *  it unconditionally for the Discharge check and for the "All <x> episodes" wording. */
  nodeText: string;
  /** The selected **list** row's first cell, or `''` when the source is the tree. */
  rowText: string;
  /** `ColumnHeaders[0]` of the list, or `''`. Needed for {@link composeAuditDesc}. */
  columnZeroHeader: string;
  /** Human-readable scope for the D-3 "Selected for deletion:" line. */
  description: string;
}

/** The empty scope. Nothing selected, nothing deletable. */
export const NO_DELETE_SCOPE: DeleteScope = {
  source: 'none',
  kind: 'none',
  patOID: 0,
  encOID: 0,
  epOID: 0,
  epInfo: '',
  global: '',
  globalName: '',
  level: '',
  functionCode: '',
  canDelete: false,
  isSecured: false,
  nodeText: '',
  rowText: '',
  columnZeroHeader: '',
  description: NOTHING_SELECTED_DESCRIPTION,
};

/**
 * The membership tests {@link sanitizeDeleteScope} uses to reject a `kind`/`source` that is not a member
 * of its union. Declared **above** their use deliberately: they are module-level `const`s in the same
 * temporal dead zone as the function that reads them, so a later caller works only because the call
 * happens after evaluation — `@typescript-eslint/no-use-before-define` flags that, and it is right to.
 */
const KNOWN_SCOPE_KINDS: DeleteScopeKind[] = ['patient', 'encounter', 'episodes', 'episode', 'none'];

const KNOWN_SCOPE_SOURCES: DeleteScopeSource[] = ['tree', 'list', 'none'];

/**
 * Rebuilds a {@link DeleteScope} from an untrusted snapshot, field by field, with **restrictive**
 * defaults.
 *
 * The restore path's source is session storage, which is client-writable, and on this screen a
 * tampered scope is a tampered *delete target* — `canDelete` is the one field in it that decides
 * whether the matrix's secured refusal fires. Assigning the persisted object straight onto the signal
 * (which is what the tab did before) let a hand-edited `canDelete: true` reach the confirmation and the
 * request. The two flags are therefore coerced the same way the server-payload mappers coerce them
 * (`=== true`, see {@link treeSelectionFromNode} / {@link episodeSelectionFromRecord}) rather than being trusted for
 * being already typed `boolean` — TypeScript's type is a compile-time claim about a value that arrived
 * as JSON.
 *
 * Direction of each default is deliberate: `canDelete` falls to **`false`** and `isSecured` rises to
 * **`true`**, so a snapshot that has lost either flag presents as *not* deletable rather than as
 * deletable. `kind` and `source` fall back to `'none'` when they are not a member of their union, which
 * makes an unrecognised scope inert — `checkAllowDelete` aborts on `'none'`.
 *
 * Note what this deliberately does **not** attempt: it cannot tell whether the OIDs and globref
 * describe a record the user may see. That is not knowable on the client at all, and is why
 * `CM.Application/RecordDelete/Commands/RecordDeleteAuthority.cs` re-reads the verdict from IRIS inside
 * the locked window. This function keeps a tampered snapshot from *looking* permitted; the server is
 * what keeps it from *being* permitted.
 */
export const sanitizeDeleteScope = (scope: DeleteScope | null | undefined): DeleteScope | null => {
  if (!scope) {
    return null;
  }

  const text = (value: unknown): string => `${value ?? ''}`;
  const oid = (value: unknown): number => (Number(value) > 0 ? Number(value) : 0);

  const kind = KNOWN_SCOPE_KINDS.includes(scope.kind) ? scope.kind : 'none';

  return {
    source: KNOWN_SCOPE_SOURCES.includes(scope.source) ? scope.source : 'none',
    kind,
    patOID: oid(scope.patOID),
    encOID: oid(scope.encOID),
    epOID: oid(scope.epOID),
    // Never `Number()`d — a composite subscript such as `'67,1,2,'` would truncate to 67 and delete a
    // different record. See this module's header.
    epInfo: text(scope.epInfo),
    global: text(scope.global),
    globalName: text(scope.globalName),
    level: text(scope.level),
    functionCode: text(scope.functionCode),
    canDelete: scope.canDelete === true,
    isSecured: scope.isSecured !== false,
    nodeText: text(scope.nodeText),
    rowText: text(scope.rowText),
    columnZeroHeader: text(scope.columnZeroHeader),
    description: text(scope.description) || NOTHING_SELECTED_DESCRIPTION,
  };
};

/**
 * The outcome of the permission matrix.
 *
 * - `allow` — proceed without asking. Legacy never returns this; every path it permits asks first.
 *   Retained so a future scope that needs no confirmation has somewhere to land.
 * - `confirm` — show `message` as a Yes/No, **defaulting to No** (legacy passes
 *   `MessageBoxDefaultButton.Button2` on every one of these).
 * - `refuse` — show `message` as information; there is no way to proceed.
 * - `abort` — nothing usable is selected. Same presentation as `refuse`.
 */
export type AllowDeleteOutcome = 'allow' | 'confirm' | 'refuse' | 'abort';

export interface AllowDeleteVerdict {
  outcome: AllowDeleteOutcome;
  message: string;
}

// ---------------------------------------------------------------------------
// Mapping from the generated API models
// ---------------------------------------------------------------------------

/**
 * Flattens a tree node into a {@link RecordTreeSelection}.
 *
 * Every field on the generated model is optional (swagger-codegen emits `?` for all of them), so each
 * one is defaulted here rather than at twenty use sites. `canDelete` defaults to **`false`**: a node
 * that arrives without the flag must not become deletable by omission.
 *
 * @param nodeText the caption as rendered in the tree. Defaults to `Description`, which is what the
 *   tree builder uses, but is passed explicitly by the renderer so the two can never drift.
 */
export const treeSelectionFromNode = (node: PatExplorerNode, nodeText?: string): RecordTreeSelection => {
  return {
    description: node.Description ?? '',
    nodeText: nodeText ?? node.Description ?? '',
    global: node.Global ?? '',
    level: node.Level ?? '',
    patientOID: Number(node.PatientOID) > 0 ? Number(node.PatientOID) : 0,
    encounterOID: Number(node.EncounterOID) > 0 ? Number(node.EncounterOID) : 0,
    encounterType: node.EncounterType ?? '',
    listOfEncounterOIDs: node.ListOfEncounterOIDs ?? '',
    canDelete: node.CanDelete === true,
    isInquiryOnly: node.IsInquiryOnly === true,
  };
};

/**
 * Flattens an episode row into an {@link EpisodeSelection}.
 *
 * `isSecured` is read straight off the record and must survive this mapping — it is the only signal
 * that a row is facility-secured, and dropping it here is how a secured row silently renders as an
 * ordinary one (`launch-paths-pattern.md` §4, CF-025).
 *
 * @param columnHeaders the details payload's `ColumnHeaders`; `[0]` is half the audit description.
 */
export const episodeSelectionFromRecord = (
  record: PatExplorerDetailsRecord,
  columnHeaders: ReadonlyArray<string> | undefined
): EpisodeSelection => {
  const fields = Array.isArray(record.Fields) ? record.Fields : [];
  const headers = Array.isArray(columnHeaders) ? columnHeaders : [];
  const reviewDateIndex = headers.indexOf('Review Date');
  return {
    rowText: fields[0] ?? '',
    columnZeroHeader: headers[0] ?? '',
    global: record.Global ?? '',
    level: record.Level ?? '',
    functionCodeEntry: record.FunctionCodeEntry ?? '',
    functionCodeInquiry: record.FunctionCodeInquiry ?? '',
    patientOID: Number(record.PatientOID) > 0 ? Number(record.PatientOID) : 0,
    encounterOID: Number(record.EncounterOID) > 0 ? Number(record.EncounterOID) : 0,
    episodeOID: Number(record.EpisodeOID) > 0 ? Number(record.EpisodeOID) : 0,
    focusOID: Number(record.FocusOID) > 0 ? Number(record.FocusOID) : 0,
    canDelete: record.CanDelete === true,
    isSecured: record.IsSecured === true,
    isInquiryOnly: record.IsInquiryOnly === true,
    reviewDate: reviewDateIndex >= 0 ? fields[reviewDateIndex] ?? '' : '',
  };
};

/**
 * AB#1774830. True for an HCM Concurrent Review episode ({@link CONCURRENT_REVIEW_GLOBAL_PREFIX})
 * whose Review Date is in the future — mirrors `pt-explorer.component.ts`'s own
 * `isFutureConcurrentReview`, which Patient Explorer's grid uses to disable the row outright
 * (`pSelectableRowDisabled`). Record Delete's "Open this record" is a click-triggered action rather
 * than a row-select, so the equivalent here blocks the *navigation* and shows the same warning
 * Concurrent Review Entry's own Review History dropdown shows for the same rule
 * (`concurrent-review-entry.component.ts`'s `showNewMessage`), rather than disabling the row silently.
 */
export const isFutureConcurrentReviewSelection = (selection: EpisodeSelection): boolean => {
  if (!selection?.global?.startsWith(CONCURRENT_REVIEW_GLOBAL_PREFIX) || !selection.reviewDate) {
    return false;
  }
  return moment(selection.reviewDate).isAfter(moment());
};

// ---------------------------------------------------------------------------
// Node predicates
// ---------------------------------------------------------------------------

/** Legacy's `SelectedNode.Text.ToUpper = "DISCHARGE"` (`:395`) — case-insensitive, exact. */
export const isDischargeNode = (nodeText: string): boolean => {
  return (nodeText ?? '').toUpperCase() === DISCHARGE_NODE_NAME;
};

/**
 * The single node this screen removes from the tree, by name, case-insensitively — the
 * `Me.Name = "PatDelete"` branch in `PatExplorer.vb`'s `LoadTreeView`.
 *
 * ⚠ It is the **only** removal. Product **R27** forbids an "omit empty folders" rule, so this
 * predicate must never grow a `node.Nodes?.length` test.
 */
export const isOmittedNode = (nodeText: string): boolean => {
  return (nodeText ?? '').toUpperCase() === OMITTED_NODE_NAME;
};

// ---------------------------------------------------------------------------
// Audit and description
// ---------------------------------------------------------------------------

/**
 * Composes the `AuditDesc` argument of `PatDelSingleEpisode` — `PatDelete.vb:273-274`:
 *
 * ```vb
 * sAudit = lvwEpisode.FocusedItem.ListView.Columns(0).Text & ": "
 * sAudit = sAudit & lvwEpisode.FocusedItem.Text
 * ```
 *
 * This is **client-composed, server-persisted** display text. The server cannot re-derive it — it has
 * no access to the rendered column headers — so if this is wrong or empty, the audit record is
 * permanently wrong for a deletion that cannot be undone. Single-episode deletes only; the other
 * three routines take no audit description.
 *
 * AB#1774813. `rowText` (`Fields[0]`) is blank for some rows (confirmed live: a Focus entry whose
 * first column has no display value), which legacy's own `& ": " &` concatenation would reproduce
 * verbatim as `"<header>: "` — an audit row for an unidentifiable episode. `fallbackIdentifier` (the
 * scope's own `epInfo`, which is always a real identifying value — see {@link EpisodeSelection}) is
 * substituted only when `rowText` is empty, so a row that does have display text is unaffected.
 */
export const composeAuditDesc = (columnZeroHeader: string, rowText: string, fallbackIdentifier?: string): string => {
  return `${columnZeroHeader ?? ''}: ${rowText || fallbackIdentifier || ''}`;
};

/**
 * The value for the audit payload's `PatDeleteGlobal` field — `PatDelete.vb:240-244`, `:298-302`,
 * `:330-334`, `:357-361`, all four of which read:
 *
 * ```vb
 * If sGlobalName = "MIDFOC" Then objAccess.PatDeleteGlobal = sGlobal _
 *                          Else objAccess.PatDeleteGlobal = sGlobalName
 * ```
 *
 * ⚠ **Renamed from the task file's `resolveGlobalArg`, deliberately.** That name says this value is
 * the `Global` *argument* of the delete calls, and the task's round-trip table repeats the claim. It
 * is not. `:270` and `:275` pass the full unsplit `sGlobal` to `PatDelEpisodes` and
 * `PatDelSingleEpisode` with no conditional anywhere near them. The `MIDFOC` conditional applies to
 * the **audit field only** — Focus needs the specific node (`MIDFOC(70,`) to identify what was
 * deleted, where every other global is adequately identified by its bare name. Wiring this into the
 * command's `Global` would send `'MIDQR'` where the server expects `'MIDQR(123,'` and the delete
 * would resolve the wrong subscript or none. Reported against the task file.
 */
export const resolveAuditGlobal = (scope: DeleteScope): string => {
  return scope.globalName === 'MIDFOC' ? scope.global : scope.globalName;
};

/**
 * One line naming what is about to be deleted, for the D-3 "Selected for deletion:" row.
 *
 * `Authority: Design (D-3, signed off)` — legacy has no equivalent. It leaves the scope implicit in
 * which of two controls last had focus, which is precisely how a user deletes an entire encounter
 * while believing they are deleting one episode. The wording distinguishes the four routines, and in
 * particular makes `encOID === 0` ("all encounters") visibly different from one encounter, since
 * that distinction is otherwise invisible and irreversible.
 */
export const describeDeleteScope = (scope: DeleteScope): string => {
  switch (scope.kind) {
    case 'patient':
      return `${scope.nodeText || 'Patient'} — the patient and every record beneath them`;
    case 'encounter':
      return scope.encOID === 0
        ? `${scope.nodeText || 'Encounters'} — all encounters and their episodes`
        : `${scope.nodeText || 'Encounter'} — this encounter and its episodes`;
    case 'episodes':
      return `${scope.nodeText} — all episodes under this item`;
    case 'episode':
      return `Episode: ${scope.rowText}`;
    default:
      return NOTHING_SELECTED_DESCRIPTION;
  }
};

// ---------------------------------------------------------------------------
// Scope resolution
// ---------------------------------------------------------------------------

/** Applies the globref split and the routine mapping — steps 3 and 4 of {@link resolveDeleteScope}. */
const finishScope = (partial: Omit<DeleteScope, 'kind' | 'globalName' | 'description'>): DeleteScope => {
  const parenIndex = partial.global.indexOf('(');

  // `PatDelete.vb:203-207`. Untrimmed on purpose: the remainder ends in a comma because the globref
  // has no closing paren (`MIDFOC(70,`), and that comma is part of the subscript the server resolves.
  const globalName = parenIndex > -1 ? partial.global.slice(0, parenIndex) : '';
  const epInfo = parenIndex > -1 ? partial.global.substring(parenIndex + 1) : partial.epInfo;

  let kind: DeleteScopeKind;
  switch (globalName) {
    case 'MPT':
      kind = 'patient';
      break;
    case 'MENC':
      kind = 'encounter';
      break;
    default:
      kind = partial.epOID === 0 ? 'episodes' : 'episode';
      break;
  }

  const scope: DeleteScope = { ...partial, kind, globalName, epInfo, description: '' };
  return { ...scope, description: describeDeleteScope(scope) };
};

/**
 * Resolves the delete target, porting `PatDelete.vb:149-207` and the dispatch at `:259-277`.
 *
 * The sequence is legacy's, in legacy's order:
 *
 * 1. Read the identifying fields from **whichever pane is the source** (`:149-182`). Tree and list
 *    populate different fields — only the list carries `EpisodeOID`, `FocusOID` and
 *    `FunctionCodeEntry` — so the source is not cosmetic, it changes what is known.
 * 2. In the list case, seed `epInfo` from the episode OID (`sEpInfo = CStr(.EpisodeOID)`, `:180`).
 * 3. Split the globref on its first `(` (`:203-207`), which yields `globalName` **and overwrites**
 *    the `epInfo` from step 2. The overwrite is legacy's and is reproduced: for any globref carrying a
 *    subscript, the subscript wins over the bare OID. Where there is no `(`, `globalName` stays `''`
 *    and the dispatch falls through to the episode branches — also reproduced.
 * 4. Map `globalName` to a routine: `MPT` → patient, `MENC` → encounter, otherwise
 *    `epOID === 0` → all episodes of this type, else the single episode.
 *
 * The tree node is required for the Discharge check even when the list is the source (see
 * {@link checkAllowDelete}), so it is threaded onto the scope as `nodeText` regardless of source.
 *
 * ## Why `patientOID` is passed in, and is not optional
 *
 * `PatExplorerGet` does **not** populate `PatientOID` on every node: the folder nodes (`Encounters`
 * and the per-encounter `Date: … Acct No: …` nodes) arrive with it unset, so reading the OID off the
 * selection alone yields `0` for exactly the nodes a user selects first. Patient Explorer never trips
 * over this because it never trusts the node for that field either — its own eager fetch passes
 * `this.patientOID` while taking `Level`/`Global`/`ListOfEncounterOIDs` from the node
 * (`pt-explorer.component.ts:638-644`), and only the Focus branch, whose node does carry the OID, uses
 * `eachNode.PatientOID` (`:614`).
 *
 * Here the consequence is worse than a wrong list. `patOID` is what reaches
 * `PatMergeLock(iPtOID, 0, SessionID)` and every `PatDel*` routine, so a `0` would fail the D-10
 * `iPtOID > 0` guard and refuse the delete on a node that is perfectly valid — the "no real OID
 * reaches the lock check" failure in `launch-paths-pattern.md`. The tab's own patient OID (from
 * Patient Lookup, and the same value the tree was fetched with) is therefore authoritative, and the
 * node's value is used only when it has one.
 *
 * @returns {@link NO_DELETE_SCOPE} when the source pane has no selection. Never throws — legacy's
 *   equivalent of this path is a `NullReferenceException` swallowed by `ProcessError` (`:477-479`),
 *   and an exception is a poor way to express "nothing is selected".
 */
export const resolveDeleteScope = (input: {
  source: DeleteScopeSource;
  node: RecordTreeSelection | null;
  row: EpisodeSelection | null;
  /**
   * The patient the tree was loaded for. Used whenever the selection's own `patientOID` is `0`, which
   * is the normal case for folder nodes — see the note above.
   */
  patientOID: number;
}): DeleteScope => {
  const { source, node, row, patientOID } = input;
  const fallbackPatOID = Number(patientOID) > 0 ? Number(patientOID) : 0;

  if (source === 'list' && row) {
    return finishScope({
      source: 'list',
      patOID: row.patientOID || fallbackPatOID,
      encOID: row.encounterOID,
      epOID: row.episodeOID,
      // Legacy `:180`. Superseded below whenever the globref carries a subscript.
      epInfo: `${row.episodeOID}`,
      global: row.global,
      level: row.level,
      functionCode: row.functionCodeEntry,
      canDelete: row.canDelete,
      isSecured: row.isSecured,
      // Legacy reads the tree's caption even with the list focused — `:395` does not check focus.
      nodeText: node?.nodeText ?? '',
      rowText: row.rowText,
      columnZeroHeader: row.columnZeroHeader,
    });
  }

  if (source === 'tree' && node) {
    return finishScope({
      source: 'tree',
      patOID: node.patientOID || fallbackPatOID,
      encOID: node.encounterOID,
      // A tree node has no episode OID: `iEpOID` is never assigned on this branch, so it holds 0 and
      // selects the "all episodes of this type" routine.
      epOID: 0,
      epInfo: '',
      global: node.global,
      level: node.level,
      functionCode: '',
      canDelete: node.canDelete,
      // No `IsSecured` on a tree node — see RecordTreeSelection.
      isSecured: false,
      nodeText: node.nodeText,
      rowText: '',
      columnZeroHeader: '',
    });
  }

  return NO_DELETE_SCOPE;
};

// ---------------------------------------------------------------------------
// The permission matrix
// ---------------------------------------------------------------------------

/**
 * Builds the confirmation body for the two confirming branches (`:436-442` for `MCM`, `:452-463` for
 * everything else). They differ in exactly one respect, hence the flag.
 *
 * ⚠ **A reproduced legacy defect, with one presentational fix.** On the `MCM`-else branch legacy
 * assigns its first line *only* when the tree has focus (`:438-440` is inside
 * `If mbTreeHasFocus Then`), with no `Else`. Delete an individual Case Management episode from the
 * list and the message is therefore just `vbLf & "Are you sure you want this deleted?"` — a dialog
 * that opens with a blank line and never says what will be deleted. The blank line is dropped here
 * because a leading newline is presentation, not meaning; the **missing first line is preserved**,
 * because supplying one would be inventing a confirmation legacy never showed and the D-3 scope
 * line already tells the user what is selected. Raised as an open question on the task file.
 *
 * @param pluraliseEncounters apply the `Encounters` → `Encounters and their` rewrite (`:456-457`).
 *   True on the `Case Else` branch only; legacy omits it under `MCM`, where the caption never occurs.
 */
const confirmMessage = (scope: DeleteScope, pluraliseEncounters: boolean): string => {
  if (scope.source === 'tree') {
    const caption =
      pluraliseEncounters && scope.nodeText === ENCOUNTERS_NODE_TEXT ? ENCOUNTERS_NODE_TEXT_EXPANDED : scope.nodeText;
    return `${allEpisodesConfirmLine(caption)}\n${CONFIRM_SUFFIX}`;
  }

  // List source. `Case Else` names the episode (`:460`); `MCM` says nothing — see above.
  if (pluraliseEncounters) {
    return `${singleEpisodeConfirmLine(scope.rowText)}\n${CONFIRM_SUFFIX}`;
  }
  return CONFIRM_SUFFIX;
};

/**
 * Ports `CheckAllowDelete` (`PatDelete.vb:383-480`) together with the `bCanDelete` gate that runs
 * just before it (`:194-201`).
 *
 * Order is legacy's, and the order is the behaviour:
 *
 * 1. **Nothing selected** → `abort`. Legacy reaches this by dereferencing a `Nothing` node.
 * 2. **`canDelete` is false** → `refuse` with the secured-episode text (`:194-201`).
 * 3. **The selected *tree* node is named `Discharge`** → `refuse` (`:395-400`). Checked
 *    **unconditionally and case-insensitively, off the tree, whichever pane is the source** — legacy
 *    does not consult `mbTreeHasFocus` here. Product **R27** makes this permanent rather than
 *    occasional: a Discharge folder renders on every Inpatient encounter even when it is empty, so
 *    the node is always present, always selectable, and always refuses.
 * 4. **Global-specific rules** (`:403-470`), on the bare `globalName`.
 *
 * ## Departure from legacy: this runs *before* the lock, not after
 *
 * Legacy takes `PatMergeLock` at `:187` — **before** the `bCanDelete` refusal at `:194` and before
 * `CheckAllowDelete` at `:210` — and then has to remember to `PatMergeUnlock` on each refusal path.
 * Here the whole matrix is evaluated client-side and the server (which locks) is only called once it
 * passes, so a refused delete never acquires the session-wide lock at all. That lock is shared with
 * Merge Patient, Merge Encounter and Move Encounter, so not taking it is strictly safer: a user
 * clicking Delete on a Discharge folder can no longer briefly block a sibling tab. Divergence **D-4**
 * covers the other half of the same problem (legacy leaking the lock on its failure path) and the
 * server releases in a `finally` regardless.
 *
 * ## Which half of this matrix the server also enforces
 *
 * **Step 2 is enforced twice.** `canDelete` / `isSecured` arrive from the server and a client can be
 * stale or edited, so `CM.Application/RecordDelete/Commands/RecordDeleteAuthority.cs` re-reads IRIS's
 * own `PatExplorerGet` / `PatExplorerDetailsGet` verdict inside the locked window, immediately before
 * the `PatDel*` call. Step 2 here is genuinely a convenience gate over an enforced rule.
 *
 * **Steps 3 and 4 are not.** There is no server-side counterpart to them, and no way to add one
 * cheaply: legacy's `CheckAllowDelete` (`PatDelete.vb:383`) is a `Private Function` of the form, absent
 * from `ServerClasses.vb`, `ServerMethods.vb` and both `ServerFactory.vb`, and its inputs include the
 * *rendered tree caption*. So these rules are client-authoritative in this product exactly as they are
 * in legacy — a caller posting straight to the API bypasses them in both. Stated rather than implied,
 * because the previous wording here claimed the server re-ran "the real checks", which was true of
 * step 2 only.
 */
export const checkAllowDelete = (scope: DeleteScope): AllowDeleteVerdict => {
  if (scope.kind === 'none') {
    return { outcome: 'abort', message: NONE_SELECTED_MESSAGE };
  }

  // `:194-201` — the server already decided; this is not re-derived client-side.
  if (!scope.canDelete) {
    return { outcome: 'refuse', message: SECURED_EPISODE_REFUSAL };
  }

  // `:395-400` — off the tree caption, regardless of source. See the doc block above.
  if (isDischargeNode(scope.nodeText)) {
    return { outcome: 'refuse', message: DISCHARGE_REFUSAL };
  }

  switch (scope.globalName) {
    // `:403-409`
    case 'MIDQR':
      return { outcome: 'refuse', message: QM_REVIEW_REFUSAL };

    // `:411-420` — the one confirmation that does not take CONFIRM_SUFFIX; its own second line
    // already asks the question.
    case 'MMHX':
      return { outcome: 'confirm', message: MEDICAL_HISTORY_CONFIRM };

    // `:422-426`
    case 'MPAY':
      return { outcome: 'refuse', message: HCM_CERTIFICATION_REFUSAL };

    // `:428-450`
    case 'MCM':
      if (scope.functionCode === 'CMGRE' || scope.functionCode === 'CMGPE') {
        return { outcome: 'refuse', message: caseManagementRefusal(scope.functionCode) };
      }
      return { outcome: 'confirm', message: confirmMessage(scope, /* pluraliseEncounters */ false) };

    // `:452-470`
    default:
      return { outcome: 'confirm', message: confirmMessage(scope, /* pluraliseEncounters */ true) };
  }
};
