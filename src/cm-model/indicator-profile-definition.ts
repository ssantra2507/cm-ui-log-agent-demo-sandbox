import { Dictionary, IndicatorProfiles, MidasFunctions } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';

/**
 * Models for SmarTrack Reporting -> **Indicator Profile Definition** (legacy
 * `SmarTrackReporting/IndicatorProfileDefn.vb`, function code `DINP`).
 *
 * The record itself is the generated `IndicatorProfiles` DTO (byte-identical to legacy
 * `ServerClasses.IndicatorProfiles`, `ServerClasses.vb:3394-3445`); nothing here re-declares it.
 */

/**
 * One row of the landing grid — a term of dictionary `IndicatorProfiles_137`.
 *
 * `Title` / `LastModified` (`D-32`, landed): `ProfileTitle`/`DateLastUpdate` on `IndicatorProfiles` aren't on
 * the dictionary term by default, but `DictLookupExecute` with `DisplayFields: IndicatorProfiles` (Cache
 * change) returns them as the `Title`/`LastModified` columns — `IndicatorProfileDefnService.loadAllProfiles`'s
 * `toProfileRows` reads them by header name, same convention as `Code`/`Name`.
 */
export interface IndicatorProfileRow {
  OID: number;
  Code: string;
  Name: string;
  Title?: string;
  LastModified?: string;
}

/** The landing grid's sortable columns. `LastModified` offers no sort affordance until it carries data (`D-22`). */
export type IndicatorProfileSortField = '' | 'Name' | 'Code' | 'LastModified';

/** Session-storage shape for the landing pill: the committed search text, sort, and page the user left behind. */
export interface IndicatorProfileListStorageEntity extends PillEntity {
  search: string;
  sortField: IndicatorProfileSortField;
  sortOrder: number;
  currentPage: number;
}

/** How the "Values for <crosstab variable>" list is looked up (legacy `UpdateValuesGrid`, :1212-1217). */
export interface IndicatorProfileCTVValuesLookup {
  Dictionary?: Dictionary;
  LookupID?: string;
}

/** Which docked panel is open on the editor. Exactly one, or none — one signal owns this (docked-sidebar-pattern).
 * `'crosstab-list'` is the picker (the live prototype's checkbox list, built here from the existing add/remove
 * grid rather than rebuilt) that the main content's "Crosstab variables" button opens; `'crosstab'` is the
 * per-variable "Values for <x>" drill-down `openCrosstabPanel` switches to from a row inside it. */
export type IndicatorProfilePanel = 'settings' | 'properties' | 'crosstab-list' | 'crosstab' | null;

/** `theData` for the editor's `ModuleComponent`. */
export interface IndicatorProfileDefinitionEntity extends IDEntity {
  /** The record exactly as `…Get` / `…Copy` returned it — the base every save payload is spread over. */
  profile?: IndicatorProfiles;
}

/** Session-storage shape for one editor pill. Every editor pill stores its own (keyed by `openItemKey`). */
export interface IndicatorProfileDefinitionStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  theData: IndicatorProfileDefinitionEntity;
  /** The live form, raw — so an unsaved edit survives a pill round-trip without a re-GET (which would re-lock). */
  formValue: IndicatorProfiles;
  /** Kept so a pill round-trip does not re-GET — which would also re-take the record lock. */
  loaded: boolean;
  /** Forced read-only by lock contention, so the state survives a round-trip. */
  readOnly: boolean;
  lockMessage: string;
  lockId: number;
  lockMessageShown: boolean;
  /** True until the first successful save of a Create / Duplicate (drives Create vs. Modify audit). */
  isNewRecord: boolean;
  /** A Code reserved with `CodeAutoAssign` and not yet committed by a save — must be cancelled on exit. */
  reservedCode: string;
  /** CF-032: the open panel and the row it describes, restored only if that row still exists. */
  openPanel: IndicatorProfilePanel;
  panelRowIndex: number;
  secureComments?: boolean;
  secureOverride?: boolean;
  /** False only for an unconfirmed new/duplicate record — survives a pill round-trip mid-edit. */
  headerConfirmed?: boolean;
  indicatorArrayError?: '' | 'noIndicators' | 'labelsOnly';
  /** Indicator/label rows whose inline errors were on screen (edited or touched while invalid). */
  errorRowIndexes?: number[];
  /** The Code field was flagged as a duplicate — re-checked on restore. */
  codeDuplicate?: boolean;
  /** Display-properties panel entry that was still invalid (re-shown with its errors on restore). */
  propertiesDraft?: { labelText: string; color: string; fontSize: string; bold: boolean } | null;
  /** Crosstab Variable OIDs whose selected-values list was expanded — `CrosstabGridComponent`'s own local state, lost otherwise on a pill round-trip. */
  crosstabExpandedOIDs?: number[];
  /** AB#1806448: the Description max-length ceiling, which can be ratcheted DOWN from the loaded profile's
   * own length by an edit applied via the "Indicator profile detail" modal. Recomputing this from
   * `theData.profile`/`loadedProfile` on restore would reset it back to the original (un-ratcheted) length
   * — stored explicitly so a module-navigation round trip can't undo a reduction already applied. */
  descriptionMaxLength?: number;
}
