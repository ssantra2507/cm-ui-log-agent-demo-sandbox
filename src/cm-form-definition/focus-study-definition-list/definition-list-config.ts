import { FocusCriteriaDefn, FocusDefnCriteriaOrigin, MidasFunctions } from 'projects/cm-midas-api';
import { constantMedicalRecordsDefinition } from 'src/cm-core/classes/constant';

/**
 * What a definition listing varies on, so one listing serves Focus Study Definition (FD) and
 * Remote Data Entry Definition (RDED, embedded by `RdeDefinitionListComponent`).
 *
 * **Every default in `FD_LIST_CONFIG` is the FD listing's original literal**, so the FD route,
 * which passes no `config`, behaves exactly as before.
 *
 * The optional hooks are RDE-only. RDE has one listing over three function codes (`RDEDR`, `RDEDP`,
 * `RDEEHE`), so which code a row opens under, whether a row is shown at all, and whether Create is
 * offered all come from the per-type grants the host computes once. When a hook is absent the listing
 * falls back to FD's `canDefine()` and `MidasFunctions.FD`.
 */
export interface DefinitionListConfig {
  /** The `GetFocusCriteriaDefnList` origin. RDE sends `RemoteDataEntry`, which Cache resolves to the three RDE files. */
  origin: FocusDefnCriteriaOrigin;
  pageTitle: string;
  pillName: string;
  /** Pill key for the listing; `GetPillKey` gives `<code>|` for a listing (`formOID` 0). */
  componentKey: string;
  createLabel: string;
  /** The function code for the Create slot and its navigate. */
  createCode: MidasFunctions;
  /** RDE only. Codes whose open pills a new slot must not collide with. Absent: `[createCode]`. */
  slotCodes?: readonly string[];
  /** Toast subject: `<noun> duplicated` / `<noun> activated` / `<noun> deactivated`. */
  itemNoun: string;
  /** The message bar shown when the list read fails. */
  loadError: string;
  /** The toast raised when the list read fails. */
  loadErrorToast: string;
  helpTopic: string;
  showImport: boolean;
  showExport: boolean;
  showViewCriteria: boolean;
  /** RDE only. Absent: FD's `canDefine()`. */
  canCreate?: () => boolean;
  /** RDE only. The code the row opens and is audited under; `undefined` means the user may not open it. */
  rowCode?: (row: FocusCriteriaDefn) => MidasFunctions | undefined;
  /** RDE only. Rows it rejects are not shown. */
  rowVisible?: (row: FocusCriteriaDefn) => boolean;
  /** RDE only. Display (and sort) value of the `Type` column. */
  typeLabel?: (row: FocusCriteriaDefn) => string;
  /**
   * Whether the listing renders the `Type` column. Absent: `true`. Medical Records Definition passes
   * `false` — every `MRS` row is `Encounter` (legacy forces it), so the column would say nothing.
   */
  showType?: boolean;
  /**
   * The Duplicate modal for this listing. Absent: the FD/RDE modal as before (Type line, info line and
   * the three option checkboxes; the copy saved as Draft with the chosen options).
   */
  duplicate?: DefinitionDuplicateConfig;
}

/** What the Duplicate modal and its commit vary on (Medical Records Definition, engg-task 11.12). */
export interface DefinitionDuplicateConfig {
  /** Modal title. */
  title: string;
  /** Show the static `Type:` line and the "keep the original Type and are saved as Draft" info line. */
  showType: boolean;
  /** Show the Authentication / Display deactivated items / Disable rules in preview checkboxes. */
  showOptions: boolean;
  /** The duplicate-name suffix after `<NAME> `. */
  duplicateNameMessage: string;
  /** The `newFocusType` passed to `UserFormDefnCopy`. Absent: the source row's own `Type`. */
  newFocusType?: string;
  /**
   * The flags the copy is saved with, overriding the modal's options and the FD "saved as Draft" rule.
   * Medical Records Definitions have no Draft / Authentication / Preview (D-5), so all three go `false`
   * and `DisplayDeactivatedItems` keeps the source's value.
   */
  savedFlags?: { draft: boolean; authentication: boolean; preview: boolean };
}

/** Raised when a row resolves to no code the user holds; the row is not opened. */
export const DEFINITION_NO_ACCESS_MESSAGE = 'You do not have security to open this definition.';

export const FD_LIST_CONFIG: DefinitionListConfig = {
  origin: FocusDefnCriteriaOrigin.Focus,
  pageTitle: 'Focus Definition',
  pillName: 'Focus Definition',
  componentKey: 'FD|',
  createLabel: 'Create Focus Study',
  createCode: MidasFunctions.FD,
  itemNoun: 'Focus study',
  loadError: 'Focus definitions could not be loaded.',
  loadErrorToast: 'Unable to load focus definitions',
  helpTopic: '',
  showImport: true,
  showExport: true,
  showViewCriteria: true,
};

/**
 * The static half of the Medical Records Definition listing config (engg-task 11.12). The permission
 * hooks (`canCreate` / `rowCode`) need the logged-in user's grants, so `MedRecDefinitionListComponent`
 * adds them — the same split `RdeDefinitionListComponent` makes.
 *
 * Wording: `Medical Records Definition` everywhere (U1, D-17); `New definition` with a lower-case `d` (U4).
 */
export const MRS_LIST_CONFIG_BASE: DefinitionListConfig = {
  ...FD_LIST_CONFIG,
  // `GetFocusCriteriaDefnList` filters on the origin exactly, so only `MedicalRecordsQM` rows come back.
  origin: FocusDefnCriteriaOrigin.MedicalRecordsQM,
  pageTitle: constantMedicalRecordsDefinition.title,
  pillName: constantMedicalRecordsDefinition.title,
  componentKey: 'MRS|',
  createLabel: 'New definition',
  createCode: MidasFunctions.MRS,
  itemNoun: 'Medical Records Definition',
  loadError: 'Medical Records Definitions could not be loaded.',
  loadErrorToast: 'Unable to load medical records definitions',
  // Q2 (not answered): no topic key for the legacy `CMUM_08_Quality.08.72.html` page is mapped yet — the
  // same empty key the Focus listing passes.
  helpTopic: '',
  // U6: Duplicate · Activate/Deactivate · View qualifying criteria. No Export / Import (legacy has none).
  showImport: false,
  showExport: false,
  showViewCriteria: true,
  showType: false,
  duplicate: {
    title: 'Duplicate Medical Records Definition',
    showType: false,
    showOptions: false,
    duplicateNameMessage: constantMedicalRecordsDefinition.duplicateEntryMsg,
    // Legacy forces the type to Encounter on every save (`FocusDefinition.vb:2390-2391`).
    newFocusType: 'Encounter',
    savedFlags: { draft: false, authentication: false, preview: false },
  },
};
