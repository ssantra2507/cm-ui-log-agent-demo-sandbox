import { FocusCriteriaDefn, FocusDefnCriteriaOrigin, MidasFunctions } from 'projects/cm-midas-api';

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
}

/** Raised when a row resolves to no code the user holds; the row is not opened. */
export const DEFINITION_NO_ACCESS_MESSAGE = 'You do not have security to open this definition.';

export const FD_LIST_CONFIG: DefinitionListConfig = {
  origin: FocusDefnCriteriaOrigin.Focus,
  pageTitle: 'Focus Study Definition',
  pillName: 'Focus Study Definition',
  componentKey: 'FD|',
  createLabel: 'Create Focus Study',
  createCode: MidasFunctions.FD,
  itemNoun: 'Focus study',
  loadError: 'Focus study definitions could not be loaded.',
  loadErrorToast: 'Unable to load focus study definitions',
  helpTopic: '',
  showImport: true,
  showExport: true,
  showViewCriteria: true,
};
