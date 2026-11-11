import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { concat, Observable, of, throwError } from 'rxjs';
import { catchError, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { Configuration } from 'projects/cm-midas-api/configuration';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { HCMService } from 'projects/cm-midas-api/api/hCM.service';
import { UserReportDefn } from 'projects/cm-midas-api/model/userReportDefn';
import { UserReportDefnListResponse } from 'projects/cm-midas-api/model/userReportDefnListResponse';
import { UserReportDefnListRow } from 'projects/cm-midas-api/model/userReportDefnListRow';
import { FileItem } from 'projects/cm-midas-api/model/fileItem';
import { ReportDocumentDeleteResult } from 'projects/cm-midas-api/model/reportDocumentDeleteResult';
import { UserReportDefnDeleteResult } from 'projects/cm-midas-api/model/userReportDefnDeleteResult';
import { UserReportDefnDocumentInfo } from 'projects/cm-midas-api/model/userReportDefnDocumentInfo';
import { DocumentGroupListResponse } from 'projects/cm-midas-api/model/documentGroupListResponse';
import { DocumentGroupListRow } from 'projects/cm-midas-api/model/documentGroupListRow';
import { DictLookupResults } from 'projects/cm-midas-api/model/dictLookupResults';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { DictDisplayFields } from 'projects/cm-midas-api/model/dictDisplayFields';
import { DictSearchIndices } from 'projects/cm-midas-api/model/dictSearchIndices';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { SortColumnDirection } from 'projects/cm-midas-api/model/sortColumnDirection';
import { Dictionaries } from 'src/cm-core/classes/dictionaries';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ReporTrackLinkInfo } from 'projects/cm-midas-api/model/reporTrackLinkInfo';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackLinks } from 'projects/cm-midas-api/model/reporTrackLinks';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { ReportChosenPatient } from 'projects/cm-midas-api/model/reportChosenPatient';
import { WordField } from 'projects/cm-midas-api/model/wordField';

/**
 * The dialog captions legacy passes as `NewOrSaveAs` (`ReportName.vb:652-660` → `:337`). They are the contract,
 * not display text: `NewReport^mmReporTrack` tests `$P(NewOrSaveAs," ")="Save"` (`mmReporTrack.MAC:495`).
 */
export type ReportDefinitionNameCaption =
  | 'New Report'
  | 'Save Report As'
  | 'New ReporTrack Document'
  | 'Save Document As'
  | 'New Document';

// ---- Document Definition editor (17.18) wire shapes; hand-declared like the report editor's (client predates them).

/** D1 result — `ReporTrackController.ReporTrackDocumentLoadResult`. */
export interface DocumentDefinitionLoadResult {
  Document: ReporTrackDocument;
  /** `Report.LastUpdate` normalised server-side; posted back by D3 (U-5). */
  ConcurrencyToken: string;
}

/**
 * D2 result — the body as DOCX base64; `Exists` false means a server seed for a new document.
 * A password-encrypted body (Word "Encrypt with Password") comes back with `IsEncrypted` and no `DocxBase64`
 * until D2b (`openEncryptedDocumentBody`) opens it with the password.
 */
export interface DocumentBodyResult {
  Exists: boolean;
  DocxBase64: string;
  IsEncrypted?: boolean;
  /** Encrypted with a method the server can't decrypt — the body can't be opened on the web. */
  EncryptionUnsupported?: boolean;
  /** `Compatible` | `Strong` once opened; posted back by D3 so a Save As keeps the encryption. */
  EncryptionType?: string | null;
}

/** D6 result — `<Name>_KEYFIELDS` and `<Name>_DEFAULTFIELDS` (`ReporTrack.vb:5730-5771`). */
export interface DocumentWordFieldsResult {
  KeyFields: WordField[];
  DefaultFields: WordField[];
}

/** D6 rescan request — `ReporTrackController.ReporTrackDocumentWordFieldsRescanRequest`. */
export interface DocumentWordFieldsRescanRequest {
  ReportName: string;
  BodyDocxBase64: string;
  KeyFields: WordField[];
}

/** D3 concurrency refusal (§5.2) — `Kind` is Changed | Locked | Missing. */
export interface DocumentSaveConflict {
  Kind: 'Changed' | 'Locked' | 'Missing';
  ChangedBy: string;
  ChangedAt: string;
  HeldBy: string;
  CanOverwrite: boolean;
}

/** D3 request — `ReporTrackController.ReporTrackDocumentSetRequest`. */
export interface DocumentSaveRequest {
  Document: ReporTrackDocument;
  BodyDocxBase64: string;
  KeyFields: WordField[];
  DefaultFields: WordField[];
  OldOid: number;
  ConfirmedWarnings: boolean;
  ConcurrencyToken: string | null;
  ConflictResolution: 'None' | 'Overwrite';
  SaveAsFromOid: number;
  /** The template's password to open, when its body is encrypted — the server re-encrypts the stored `.DOC` with it. */
  EncryptionPassword?: string;
  EncryptionType?: string | null;
  /** Strip Encrypt/Decrypt, applied by this save: `Encrypt` a plain body with `EncryptionPassword`, `Decrypt` one it opens. */
  EncryptionAction?: DocumentEncryptionAction;
}

/** A pending change to the template's password to open. */
export type DocumentEncryptionAction = 'Encrypt' | 'Decrypt';

/** D3 result — the report result plus the new token, a conflict, and the document as now stored. */
export interface DocumentSaveResult extends ReportDefinitionSaveResult {
  ConcurrencyToken: string;
  Conflict: DocumentSaveConflict | null;
  /** Re-read without a lock after the save (server-side merge-field sync / renumbering applied). */
  Document: ReporTrackDocument | null;
}

/** D5 result — one function link resolved to its code and tables (`ReportName.vb:479-571`). */
export interface DocumentFunctionResolveResult {
  Function: ReporTrackDocumentFunction;
  PrimarySource: ReporTrackDataSource | null;
  ChildSource: ReporTrackDataSource | null;
  Message: string;
}

/** D10 / D11 — `ServerClasses.ReporTrack_DocumentLabelProduct`. */
export interface DocumentLabelProduct {
  Name: string;
  Labels: ReporTrackDocumentLabel[];
}

/** D7 request — the in-memory document generated without a save. */
export interface DocumentGenerateRequest {
  Document: ReporTrackDocument;
  BodyDocxBase64: string;
  DefaultFields: WordField[];
  /** Display fields as set in the editor (saved or not); omitted ⇒ the saved `_KEYFIELDS`. */
  KeyFields?: WordField[];
  OutputKind: 'View' | 'Word' | 'Pdf';
  UserPrompts: Record<string, string>;
  SelectionCriteria?: ReporTrackReportParameter[];
  /** Episodes modal (legacy `LetterEpisodes`): the function picked, the episodes to merge, or record selection instead. */
  FunctionCode?: string;
  SelectedPatients?: ReportChosenPatient[];
  UseRecordSelection?: boolean;
  /** Browser UTC offset in minutes — Print Date/Time uses the user's clock like legacy. */
  ClientUtcOffsetMinutes?: number;
}

/** D7 result. `Message` non-empty means nothing started. */
export interface DocumentGenerateResult {
  JobId: string;
  Message: string;
}

/** D8 result — the definition print (`Report_ReporTrack.vb:2393-2453`); `Content` is base64. */
export interface DocumentDefinitionPrintResult {
  Content: string;
  FileName: string;
  Message: string;
}

/** D9 result. */
export interface DocumentRenameResult {
  Renamed: boolean;
  Message: string;
}

/**
 * Outcome of the Report Definition save (E1) — `ReporTrackController.ReporTrackReportSetResult`. Hand-declared for
 * the same reason as the import/duplicate results above (the generated client predates the endpoint).
 */
export interface ReportDefinitionSaveResult {
  Saved: boolean;
  /** The saved OID — the first `^` piece of the setter's return. */
  OID: number;
  /** The setter's return, verbatim. */
  ReturnValue: string;
  /** Non-empty ⇒ refused or failed; show as-is. */
  Message: string;
  /** Non-empty ⇒ NOTHING was saved; ask Yes/No and re-post with `confirmedWarnings = true`. */
  ConfirmationMessage: string;
  CreatedBy: DictTerm;
  UpdateBy: DictTerm;
  DateCreated: string;
  LastUpdate: string;
  /** `LinkInfo` as the server resolved it — auto-link runs on every save when manual linking is off. */
  LinkInfo: ReporTrackLinkInfo[];
}

/**
 * Outcome of a saved report's rename — `ReporTrackController.ReportRenameResult` (hand-declared, as above).
 * `ConfirmationMessage` non-empty ⇒ NOTHING ran (a view would be dropped); ask Yes/No and re-post confirmed.
 */
export interface ReportDefinitionRenameResult {
  Renamed: boolean;
  /** `validateOnly`: every check passed (and any view drop was confirmed). */
  Validated: boolean;
  Message: string;
  ConfirmationMessage: string;
}

/**
 * E9 request — `ReporTrackController.ReporTrackReportStartRequest` (hand-declared; the generated client predates it).
 * `OutputDevice` is one of the compile pipeline's devices: `Standard Window`, `HTML`, `Excel`, `File`.
 */
export interface ReportDefinitionCompileRequest {
  Report: ReporTrackReport;
  OutputDevice: string;
  Delimiter?: string;
  /** The answer to the Cartesian prompt; omitted until asked. */
  CartesianConfirmed?: boolean;
  /**
   * Answers to the definition's "Ask when running" criteria, keyed by the criterion OIDs in `Report` — the same
   * shape User Report Processing sends to `compilereport`. Omitted when the definition asks nothing.
   */
  SelectionCriteria?: { Parameters: ReporTrackReportParameter[] };
}

/** E9 outcome — `ReporTrackReportStartResult`. */
export interface ReportDefinitionCompileResult {
  JobId: string;
  /** Non-empty ⇒ the compile did not start; show verbatim. */
  Message: string;
  /** Non-empty ⇒ nothing started; ask Yes/No and re-post with `CartesianConfirmed`. */
  ConfirmationMessage: string;
  /** Non-empty ⇒ informational; the compile DID start. */
  WarningMessage: string;
}

/** E10 outcome — `ReporTrackMetaDataResult`. `Content` is base64 on the wire. */
export interface ReportDefinitionOutputResult {
  Content: string;
  FileName: string;
  Message: string;
}

/** E8 outcome — `ServerClasses.ReporTrack_ViewBuildResults` (`BuildViewStatus` travels by NAME). */
export interface ReportAutoViewResults {
  ViewResult: { BuildViewStatus: string; Message: string }[];
}

/** One row of the Report Group definition list page. */
export interface DocumentGroupRow {
  groupName: string;
  functionName: string;
}

/** Paged list result for the Report Group definition list page. */
export interface DocumentGroupPage {
  rows: DocumentGroupRow[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
}

/**
 * The four Report Type values, taken verbatim from legacy
 * `SQLReporting/UserReportDefn.vb:134` — `cboType.Items.AddRange(New Object() {"Crystal",
 * "ReporTrack Report", "ReporTrack Document", "ReporTrack Group"})`. Hardcoded there, hardcoded here
 * (D-14): there is no dictionary, no term set and no enum behind it.
 *
 * `cboType` is a `DropDownList` (`:132`), so free text is impossible; its `MaxLength = 2` (`:137`) is
 * vestigial on a non-editable combo and is deliberately NOT carried forward as a 2-character cap.
 */
export const REPORT_TYPES = [
  'Crystal',
  'ReporTrack Report',
  'ReporTrack Document',
  'ReporTrack Group',
] as const;

/** One of the four Report Type values. */
export type ReportTypeMode = (typeof REPORT_TYPES)[number];

/**
 * The bare literal a pre-7.0 record can still carry in place of one of the four values. It is a
 * STORED-side artifact only: never send it back on a save (see `saveUserReportDefinition`).
 */
export const LEGACY_REPORTRACK_LITERAL = 'ReporTrack';

/** One row of the User Report Definition landing list (surface 1). */
export interface UserReportDefnRow {
  oid: number;
  name: string;
  code: string;
  reportType: string;
  /** Sub-level / condition-finetuned access. Preserved through the mapping (CF-025). */
  isSecured: boolean;
}

/**
 * The two `ReportType` values the Report & Document Definition landing list (17.13) can carry.
 *
 * Stamped from WHICH dictionary set the row came back on, never read from a column: legacy shows one
 * of the two sets at a time and knows the type from the radio the user picked
 * (`SQLReporting/ReporTrack.vb`:9321-9336). The union-plus-chip target design has to reproduce that
 * knowledge locally, because neither lookup returns a type column.
 *
 * The literals are a subset of `REPORT_TYPES` and must stay spelled identically to it — 17.1's editor
 * reads the same two values off a saved definition.
 */
export const REPORT_DOCUMENT_TYPES = ['ReporTrack Report', 'ReporTrack Document'] as const;

/** One of the two Report & Document Definition type values. */
export type ReportDocumentType = (typeof REPORT_DOCUMENT_TYPES)[number];

/** One row of the Report & Document Definition landing list (17.13). */
export interface ReportDocumentRow {
  oid: number;
  name: string;
  /**
   * The lookup's own "Tracer" column — the `ReporTrackNameTracer` set legacy's ReporTrack lookup shows
   * (`ReporTrack.vb:710`, AB#1779232). Empty when the report/document carries no tracer.
   */
  tracer: string;
  /** Stamped per source dictionary set — see `REPORT_DOCUMENT_TYPES`. */
  reportType: ReportDocumentType;
  /**
   * The lookup's own "Last Modified" column — `mmDictLU.MAC`/`mmReporTrackUtil.MAC`, AB#1736926.
   * Already formatted server-side (`M/D/YYYY HH:MM AM/PM`); empty when the report/document carries no
   * `LastUpdate`.
   */
  lastModified: string;
}

/**
 * One emission of `loadReportDocumentListProgressive()`.
 *
 * `partial` is carried as DATA rather than left implicit in the stream's completion, deliberately: the
 * consumer pipes through `takeUntilDestroyed`, and `takeUntil` delivers a `complete` notification when it
 * unsubscribes — so if "the whole list has arrived" were keyed off `complete`, a teardown mid-load would be
 * indistinguishable from a genuine finish, and the Report-only set would be banked as if it were the whole
 * list. Keying it off this flag instead means a cancelled load simply stops.
 */
export interface ReportDocumentListChunk {
  rows: ReportDocumentRow[];
  /** True for the Report-only first emission; false once the full union has landed. */
  partial: boolean;
}

/** One `SQLViewsAndReports` row for the Views dialog; `name` keeps the `(SQLV)`/`(RPTRK)` suffix. */
export interface ReporTrackViewRow {
  oid: number;
  name: string;
}

/**
 * Outcome of an import attempt — mirrors the server enum
 * `ReporTrackController.ReportDocumentImportStatus` (`ReporTrackController.cs:1323-1345`), which is
 * int-serialized.
 *
 * Hand-declared rather than imported from `projects/cm-midas-api`: the generated client has not been
 * regenerated for these endpoints (see `inspectReportDocumentImport`). **The numbering is the contract** —
 * the server sends the int, so a member's value here must never be reordered.
 */
/** WebAPI serializes this enum as its string name, not its ordinal — values below are the wire values. */
export enum ReportDocumentImportStatus {
  Success = 'Success',
  InvalidFile = 'InvalidFile',
  VersionMismatchNewerBlocked = 'VersionMismatchNewerBlocked',
  VersionMismatchOlderNeedsConfirm = 'VersionMismatchOlderNeedsConfirm',
  NameNotUnique = 'NameNotUnique',
  UnresolvedElements = 'UnresolvedElements',
  Failed = 'Failed',
}

/**
 * Pre-flight result — `ReporTrackController.ReportDocumentImportInspectResult` (`:1362-1385`).
 *
 * PascalCase members, matching every other DTO on this API. Note that Inspect never returns
 * `Status = NameNotUnique`: a taken name surfaces as `Status = Success` with
 * `SuggestedNameIsUnique = false` (`:1451-1459`), so the caller must test the flag, not only the status.
 */
export interface ReportDocumentImportInspectResult {
  Status: ReportDocumentImportStatus;
  IsDocument: boolean;
  OldReportFormat: boolean;
  NameInFile: string;
  /** `NameInFile` with a trailing `_VIEW` stripped — the rename field's default. */
  SuggestedName: string;
  SuggestedNameIsUnique: boolean;
  FileDBVersion: string;
  SystemDBVersion: string;
  /** Legacy display text for every non-Success status; empty on Success. */
  Message: string;
}

/** Import result — `ReporTrackController.ReportDocumentImportResult` (`:1388-1411`). */
export interface ReportDocumentImportResult {
  Status: ReportDocumentImportStatus;
  Imported: boolean;
  IsDocument: boolean;
  OldReportFormat: boolean;
  NameInFile: string;
  /** Name the definition was stored under. */
  ImportedAs: string;
  FileDBVersion: string;
  SystemDBVersion: string;
  /** Populated only for `UnresolvedElements`. */
  UnresolvedElements: string[];
  Message: string;
}

/** Duplicate result — `ReporTrackController.ReportDocumentDuplicateResult`; status vocabulary shared with import. */
export interface ReportDocumentDuplicateResult {
  Status: ReportDocumentImportStatus;
  Duplicated: boolean;
  IsDocument: boolean;
  SourceName: string;
  /** Name the copy was stored under. */
  DuplicatedAs: string;
  /** Populated only for `UnresolvedElements`, where the copy IS stored. */
  UnresolvedElements: string[];
  Message: string;
}

// -------------------------------------------------------------------------------------------------
// Column Collections (SQLCC — 17.10), legacy `SQLReporting/ColumnCollections.vb`.
//
// Hand-written rather than imported from `projects/cm-midas-api`: the generated client predates these
// endpoints and carries no `SQLCC_*` model. Shapes mirror the server classes exactly
// (`Midas.Models/Server/ServerClasses.vb:7216-7258`) so a later client regeneration is a drop-in swap.
// -------------------------------------------------------------------------------------------------

/** A dictionary term — `ServerClasses.DictTerm`. Only these three fields are set by the SQLCC path. */
export interface SqlccDictTerm {
  OID?: number;
  Name?: string;
  Code?: string;
}

/** One indirect field under a link column. */
export interface SqlccField {
  Field?: SqlccDictTerm;
}

/** One data column of a collection. `Fields` is populated only for a LINK column. */
export interface SqlccColumn {
  Column?: SqlccDictTerm;
  Fields?: SqlccField[];
}

/** The editable collection record. NOTE: there is no Description field — the server has none. */
export interface SqlccCollection {
  OID?: number;
  Name?: string;
  ParentTable?: SqlccDictTerm;
  ChildTable?: SqlccDictTerm;
  ParentSourceData?: string;
  ChildSourceData?: string;
  Columns?: SqlccColumn[];
  CollectionUsedBy?: string;
  LockID?: number;
  LockMessage?: string;
}

/**
 * The list-row projection. `ParentSourceData` / `ChildSourceData` arrive `^`-delimited
 * (`TABLE^DISPLAYNAME`) and `ColumnsAndFields` is `~`-separated tuples of `^`-separated parts —
 * see `splitSourceData` / legacy `FormulaLibrary.vb:1156-1204`.
 */
export interface SqlccCollSummary {
  CollectionOID?: number;
  CollectionName?: string;
  FullName?: string;
  ParentSourceData?: string;
  ChildSourceData?: string;
  ColumnsAndFields?: string;
  CollectionUsedBy?: string;
  PropertyName?: string;
}

/**
 * Save outcome. `Error` non-empty means NOT saved — keep the dialog open and keep the lock, as legacy
 * does (its `LockRelease` sits after the early return, `ColumnCollections.vb:707-710`). `Message` is
 * deliberately absent: legacy reads it nowhere.
 */
export interface SqlccCollectionSetResult {
  Error?: string;
  OID?: number;
}

/** One option in the Parent / Child / Column / Field cascade — a dictionary term flattened for a dropdown. */
export interface SqlccLookupTerm {
  oid: number;
  name: string;
}

/**
 * Wrapper service for the ReporTrack Report Group definition screen (17.15).
 *
 * Legacy source: `SQLReporting/ReporTrackGroupDefn.vb`. Every method here maps 1:1 onto a
 * `DocumentViewerController` endpoint gated with `[RequiredPermissions(MidasFunctions.RTGD)]`.
 */
@Injectable({ providedIn: 'root' })
export class ReportingService {
  private documentViewerService = inject(DocumentViewerService);
  private reporTrackService = inject(ReporTrackService);
  private coreService = inject(CoreService);
  /**
   * Only for `codeDuplicateOwner`. `CodeCheckDuplicate` is dictionary-GENERIC — it takes the dictionary
   * number and forwards straight to `CacheFactory.CodeCheckDuplicate` (`HCMController.cs`:322-326) — it
   * merely happens to be hosted on the HCM controller, which is why it is reused rather than duplicated.
   */
  private hcmService = inject(HCMService);
  /** Only for `reportDocumentNameIsUnique` — the uniqueness endpoint is hosted on ScheduleReporting. */
  private scheduleReportingService = inject(ScheduleReportingService);
  /** Only for the two multipart import endpoints — see `inspectReportDocumentImport`. */
  private httpClient = inject(HttpClient);
  private configuration = inject(Configuration, { optional: true });

  /** sessionStorage key — see `markReportDocumentListStale`. */
  private static readonly REPORT_DOCUMENT_LIST_STALE_KEY = 'reportDocumentListStale';

  /** Function codes that reveal the Focus field. Legacy `ReportItemsBuildFromGrid`:92. */
  public static readonly FocusFunctionCodes = ['FEE', 'FPE', 'FPRE', 'FBE', 'FOE'];

  // Set once the RPD prime round-trip completes; cleared on logout so a new session re-primes.
  // Safe to skip because the IRIS server session that holds ^TPO("SESSION",…) persists for the
  // lifetime of the Angular session, so re-priming within one login is always a no-op on the server.
  private lookupsWerePrimed = false;

  /**
   * Set by a report/document editor after a save, rename, or delete that could change what the
   * `report-document-definition` list shows; the list clears it and force-refreshes the next time it's
   * shown, instead of refetching on every pill switch regardless of whether anything actually changed.
   * `providedIn: 'root'` keeps this true across the list pill's own destroy/recreate cycle.
   */
  public readonly reportDocumentListDirty = signal(false);

  /**
   * Legacy `dicFunction_Validated` expands three function codes into a comma list before
   * calling `CareManagementDocsLUSet` (`ReporTrackGroupDefn.vb`:424-460).
   */
  public static expandFunctionCode(functionCode: string): string {
    switch (functionCode) {
      case 'CMRE':
        return 'CMRE,CMRES';
      case 'CMEE':
        return 'CMEE,CMEO';
      case 'CMTE':
        return 'CMTE,CMTES,CMTEG';
      default:
        return functionCode ?? '';
    }
  }

  /**
   * Legacy `SetFocusFilterParameter` (`ReporTrackGroupDefn.vb`:377) — the Focus dictionary's
   * `FilterParameter` per Focus-type function code.
   */
  public static focusFilterParameter(functionCode: string): string {
    switch (functionCode) {
      case 'FEE':
        return 'E^';
      case 'FPE':
        return 'P^';
      case 'FPRE':
        return 'PR^';
      case 'FBE':
        return 'PROV^';
      case 'FOE':
        return 'ORG^';
      default:
        return '';
    }
  }

  /**
   * D-10 — legacy `grdDocuments_BeforeDictionaryLookup` (`ReporTrackGroupDefn.vb`:201) rewrites the
   * typed document-search term before the lookup: punctuation and whitespace become `_`, the whole
   * term is uppercased, and a leading `/` or `?` is exempt. Carried forward verbatim, including the
   * legacy `IndexOf(sChar) > 0` off-by-one that leaves a leading `~` unsubstituted.
   */
  public static rewriteDocumentSearchTerm(term: string): string {
    if (!term) {
      return '';
    }
    const substituted = '~`@#$%^&*()-{};\':"/?!<>,.=|\\';
    let result = '';
    for (let i = 0; i < term.length; i++) {
      const char = term.charAt(i);
      const isLeadingExempt = i === 0 && (char === '/' || char === '?');
      // Legacy uses a 1-based index and `IndexOf(sChar) > 0`, so index 0 ('~') never substitutes.
      const shouldSubstitute =
        !isLeadingExempt && (substituted.indexOf(char) > 0 || /\s/.test(char));
      result += shouldSubstitute ? '_' : char;
    }
    return result.toUpperCase();
  }

  /**
   * Build the session-side lookup sets this screen's dictionaries read from, mirroring legacy
   * `FormDataLoad` (`ReporTrackGroupDefn.vb`:67-69).
   *
   * `DocumentGroupFunctions`, `UserReportDefnReporTrackQueries` and `AllReporTrackGroups` are
   * session-scoped lookup sets, not static dictionaries: `DictLookupExecute` reads
   * `^TPO("SESSION",<id>,…)`, which is empty until the corresponding `…LUSet` / `…LUBuild` has run for
   * that session. That is why an identical `DictionaryLookup` request returned rows for a static
   * dictionary (`Languages_191`) and nothing for `DocumentGroupFunctions` — the request was fine, the
   * term set behind it had never been built. Must complete before any of the three lookups is searched.
   */
  public primeGroupLookups(): Observable<boolean> {
    return this.documentViewerService.reporTrackGroupLookupsPrime().pipe(catchError(() => of(false)));
  }

  /** Paged, name-filtered list of document groups for the list page. */
  public getDocumentGroups(
    searchTerm: string,
    pageNumber: number,
    pageSize: number
  ): Observable<DocumentGroupPage> {
    return this.documentViewerService
      .documentGroupList({ SearchTerm: searchTerm ?? '', PageNumber: pageNumber, PageSize: pageSize })
      .pipe(
        map((response: DocumentGroupListResponse) => ({
          rows: (response?.Rows ?? []).map((row: DocumentGroupListRow) => ({
            groupName: row.GroupName ?? '',
            functionName: row.FunctionName ?? '',
          })),
          totalCount: response?.TotalCount ?? 0,
          pageNumber: response?.PageNumber ?? pageNumber,
          pageSize: response?.PageSize ?? pageSize,
        }))
      );
  }

  /**
   * Fetch all document groups in one call for local pagination and sorting.
   * Passes a large ceiling so the server returns the full list without a SearchTerm filter —
   * searching/filtering is handled in-memory by the component after this call.
   * The existing paged `getDocumentGroups` is kept for any future server-paged caller.
   */
  public getAllDocumentGroups(): Observable<DocumentGroupRow[]> {
    return this.documentViewerService
      .documentGroupList({ SearchTerm: '', PageNumber: 1, PageSize: 9999 })
      .pipe(
        map((response: DocumentGroupListResponse) =>
          (response?.Rows ?? []).map((row: DocumentGroupListRow) => ({
            groupName: row.GroupName ?? '',
            functionName: row.FunctionName ?? '',
          }))
        )
      );
  }

  /** Load one group with its Items[] child rows. `ReturnFriendly` = true, matching legacy's load. */
  public getDocumentGroup(groupName: string): Observable<ReporTrackGroupItemList> {
    return this.documentViewerService.documentGroupGet({
      GroupName: groupName,
      ReturnFriendly: true,
      BWordDocumentsOnly: false,
    });
  }

  /** Create or update a group. `isNew` drives the server-side duplicate guard. */
  public saveDocumentGroup(
    group: ReporTrackGroupItemList,
    isNew: boolean
  ): Observable<boolean> {
    return this.documentViewerService.documentGroupSet({ Group: group, IsNew: isNew });
  }

  /** Delete a group by name. */
  public deleteDocumentGroup(groupName: string): Observable<boolean> {
    return this.documentViewerService.documentGroupDelete({ GroupName: groupName });
  }

  /** Uniqueness check for a new group name (legacy `dicName_Validating`). */
  public isDuplicateGroupName(groupName: string): Observable<boolean> {
    return this.documentViewerService
      .documentGroupIsDuplicate({ GroupName: groupName })
      .pipe(catchError(() => of(false)));
  }

  /** Resolve a Function display name to its function code (legacy `ReporTrackFunctionCodeGet`). */
  public getFunctionCode(functionName: string): Observable<string> {
    if (!functionName) {
      return of('');
    }
    return this.documentViewerService
      .reporTrackFunctionCodeGet({ FunctionName: functionName })
      .pipe(map((code) => code ?? ''));
  }

  /**
   * Rebuild the document lookup set for the chosen function / focus, mirroring legacy
   * `dicFunction_Validated` / `dicFocus_Validated`. Must run before the document dictionary
   * is searched, or the lookup returns the previous function's documents.
   */
  public setCareManagementDocsLookup(
    functionCode: string,
    focusName: string = '',
    focusOID: number = 0
  ): Observable<boolean> {
    return this.documentViewerService.getCareManagementDocsLUSet({
      // The generated DTO types this as a single MidasFunctions, but legacy passes a comma-separated
      // list for the expanded families (CMRE -> "CMRE,CMRES") — `Midas.Models` receives it as a string
      // and splits it, so the cast preserves legacy behaviour rather than narrowing the value.
      FunctionCode: ReportingService.expandFunctionCode(functionCode) as MidasFunctions,
      FocusName: focusName,
      FocusOID: focusOID,
      BWordDocsOnly: false,
    });
  }

  /**
   * Search the document dictionary for rows to add to the group. Returns resolved
   * `ReportName` + `ReportOID` pairs — a row without a resolved OID must not be addable,
   * because legacy stamps `ReportOID` on every `Items` row.
   */
  public searchCareManagementDocuments(
    searchTerm: string,
    maxToReturn: number = 50
  ): Observable<ReporTrackGroupItem[]> {
    return this.coreService
      .dictionaryLookup({
        DictNum: Dictionary.CareManagementDocuments,
        Input: ReportingService.rewriteDocumentSearchTerm(searchTerm),
        DisplayFields: DictDisplayFields.Name,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Ascending,
        MaxToReturn: maxToReturn,
        PageSize: maxToReturn,
      })
      .pipe(map((results: DictLookupResults) => ReportingService.toDocumentRows(results)));
  }

  // ---------------------------------------------------------------------------------------------
  // User Report Definition (17.1) — legacy `SQLReporting/UserReportDefn.vb`, function code `RPD`.
  // ---------------------------------------------------------------------------------------------

  /**
   * Build the session-scoped lookup sets the RPD screen's dictionaries read from, mirroring legacy
   * `FormDataLoad` (`UserReportDefn.vb`:1077-1093).
   *
   * Same CF-015 hazard as `primeGroupLookups`: `UserReportDefnPromptType`,
   * `UserReportDefnSQLViewNames`, `UserReportDefnReporTrackQueries`, `UserReportDefnCrystalReports`,
   * `AllReporTrackGroups`, `ReporTrackReportsOnly` and `ReporTrackDocumentsOnly` all read
   * `^TPO("SESSION",<id>,…)`, which is empty — with no error — until this has run for the session.
   * Must complete before the form's first lookup, and before `getUserReportDefinitions()`, whose
   * pre-7.0 classification reads `ReporTrackDocumentsOnly`.
   */
  public primeUserReportLookups(): Observable<boolean> {
    if (this.lookupsWerePrimed) {
      return of(true);
    }
    return this.reporTrackService
      .userReportDefnLookupsPrime()
      .pipe(
        tap(() => { this.lookupsWerePrimed = true; }),
        catchError(() => of(false)),
      );
  }

  /** Resets the prime cache so the next session login re-primes from the server. */
  public resetLookupCache(): void {
    this.lookupsWerePrimed = false;
    this.dataSourceTreeCache.clear();
  }

  /** Rebuild the Crystal report file lookup set — legacy re-primes after File Maintenance closes. */
  public primeCrystalReports(): Observable<boolean> {
    return this.reporTrackService.userReportDefnCrystalRepLoad().pipe(catchError(() => of(false)));
  }

  /**
   * The landing-list feed. Fetches the whole set in one call — searching, sorting and paging are the
   * component's job, exactly as in `getAllDocumentGroups()`.
   *
   * `PageSize: 9999` is not laziness: the underlying dictionary lookup has a page SIZE but no page
   * OFFSET, so there is no way to ask for page 2. See the endpoint's own comment.
   */
  public getUserReportDefinitions(): Observable<UserReportDefnRow[]> {
    return this.reporTrackService
      .userReportDefnList({ SearchTerm: '', PageNumber: 1, PageSize: 9999 })
      .pipe(map((response: UserReportDefnListResponse) => ReportingService.toDefinitionRows(response)));
  }

  /** Maps the list response onto rows, preserving `IsSecured` through the mapping (CF-025). */
  private static toDefinitionRows(response: UserReportDefnListResponse): UserReportDefnRow[] {
    return (response?.Rows ?? []).map((row: UserReportDefnListRow) => ({
      oid: row.OID ?? 0,
      name: row.Name ?? '',
      code: row.Code ?? '',
      reportType: row.ReportType ?? '',
      isSecured: row.IsSecured ?? false,
    }));
  }

  /**
   * Duplicate-name check before save.
   *
   * Exists only because the landing list took selection off the Name field (D-13). In legacy, `Name`
   * was a `dicDesc` dictionary lookup, so it could only ever resolve to a definition that already
   * existed and a duplicate was unreachable by construction. Now the user types it, so it isn't.
   *
   * Checked over the same feed as the list, case-insensitively, excluding the record's own OID.
   * There is no server-side `UserReportDefn` duplicate check to call — `Set^mmUserReportDefn` does not
   * guard the name — so this is the only guard, which is why it must run before every save.
   */
  public isDuplicateDefinitionName(name: string, oid: number): Observable<boolean> {
    const candidate = (name ?? '').trim().toLowerCase();
    if (!candidate) {
      return of(false);
    }
    return this.getUserReportDefinitions().pipe(
      map((rows) =>
        rows.some((row) => row.oid !== oid && (row.name ?? '').trim().toLowerCase() === candidate)
      ),
      catchError(() => of(false))
    );
  }

  /**
   * Load one definition by OID. **This call also TAKES THE RECORD LOCK** — `Get^mmUserReportDefn`
   * ends in `Lock^mmLock(…)`, which fills `LockID` / `LockMessage` on the returned object. So every
   * caller owes a `releaseDefinitionLock(LockID)` on every exit path, and must check `LockMessage`
   * before treating the record as editable.
   */
  public getUserReportDefinition(oid: number): Observable<UserReportDefn> {
    return this.reporTrackService.userReportDefnGet(oid);
  }

  /**
   * Save a definition. Returns the OID.
   *
   * **`ReportType` is sent as the full four-value text, never collapsed to `"ReporTrack"`.** This is
   * the opposite of what a reading of legacy's load path suggests, and getting it wrong is silent data
   * loss, so the reasoning is recorded here rather than left to be rediscovered:
   *
   *   `Set^mmUserReportDefn` (:635-645) branches on the LONG values only — `"ReporTrack Report"` →
   *   `@RQRY_`, `"ReporTrack Document"` → `@DQRY_`, `"ReporTrack Group"` → `@GRP_`, `"Crystal"` →
   *   the file-name list. A bare `"ReporTrack"` matches no branch, so `Repnames` stays empty and the
   *   report association is wiped — while the save still returns an OID and reports success (CF-027).
   *
   *   The `"ReporTrack"` literal only ever appears on the STORED side, for pre-7.0 records written
   *   with the old `MQRY` prefix, and `Get` (:44-47) is what produces it. Legacy sends `cboType.Text`
   *   verbatim for exactly this reason.
   *
   * Three more contract rules the caller MUST honour, all verified against `Set^mmUserReportDefn`:
   *
   *   1. **Send the complete child collections every time.** `Set` opens by killing every child node
   *      (`:626` `KL^MIDSYS24(629,UserDefOID,1)`) and rebuilds `Users` and `UserQuestions` from the
   *      payload. A null or short array DELETES those rows and still returns an OID (CF-016).
   *   2. **`UserQuestions[].PromptType` persists by `Name`, not `OID`** (`:661`) — the reverse of
   *      `Users[].User`, which persists by `OID` only (`:694`). Populate both members of each `DictTerm`.
   *   3. **`ReportSQLType` is write-once on insert.** On update `Set` overwrites the caller's value with
   *      what is already on disk (`:623-625`), so it never round-trips. Re-derive it for display with
   *      `getReportSqlType()` — never read it back off a saved record.
   *
   * And one concurrency consequence: **`Set` releases the record lock** (`:711`). After a plain Save that
   * leaves the screen open the record is unlocked and another session — or the legacy client — can take
   * it, so `releaseDefinitionLock` afterwards is a no-op and the screen is no longer holding the record.
   *
   * `isNew` is accepted for call-site symmetry with `saveDocumentGroup`; the server keys off `OID`.
   */
  public saveUserReportDefinition(defn: UserReportDefn, isNew: boolean): Observable<number> {
    const payload: UserReportDefn = { ...defn, OID: isNew ? 0 : (defn?.OID ?? 0) };
    return this.reporTrackService.userReportDefnSet(payload);
  }

  /**
   * Delete a definition. The endpoint takes the record lock first and refuses on contention, so a
   * `LockAcquired: false` result is a normal outcome to surface — not an error — and `Message` carries
   * the server's own wording naming whoever holds it (D-16).
   */
  public deleteUserReportDefinition(oid: number): Observable<UserReportDefnDeleteResult> {
    return this.reporTrackService.userReportDefnDelete(oid);
  }

  /**
   * Release a record lock taken by `getUserReportDefinition`. Call from EVERY exit path — Cancel,
   * Save &amp; close, pill close, route away — because only `Set` releases the lock server-side, so an
   * abandoned open otherwise holds the record against every other session and the legacy client.
   */
  public releaseDefinitionLock(lockId: number): Observable<boolean> {
    if (!lockId) {
      return of(false);
    }
    return this.reporTrackService.userReportDefnLockRelease(lockId).pipe(catchError(() => of(false)));
  }

  /**
   * Expand a pre-7.0 `"ReporTrack"` value into the Report / Document mode the UI needs.
   *
   * Only reached when `Get` could not derive it: for `RQRY` / `DQRY` / `@GRP_` / Crystal records the
   * server already returns one of the four values, so this returns them untouched.
   *
   * The split predicate is `ReportStyle > 1`, and it is answered WITHOUT a per-record report read:
   * `ReporTrackRptDocLUBuild` — run by `primeUserReportLookups()` — has already partitioned every
   * report by exactly that predicate into the `ReporTrackDocumentsOnly` / `ReporTrackReportsOnly` term
   * sets, so membership in the documents set is the whole test.
   */
  public deriveReportTypeMode(defn: UserReportDefn): Observable<string> {
    const stored = defn?.ReportType ?? '';
    if (stored !== LEGACY_REPORTRACK_LITERAL) {
      return of(stored);
    }
    const reportName = defn?.ReporTrackName ?? '';
    if (!reportName) {
      return of('ReporTrack Report');
    }
    return this.coreService
      .dictionaryLookup({
        DictNum: Dictionary.ReporTrackDocumentsOnly,
        Input: reportName,
        DisplayFields: DictDisplayFields.Name,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Ascending,
        MaxToReturn: 50,
        PageSize: 50,
      })
      .pipe(
        map((results: DictLookupResults) =>
          ReportingService.dictionaryContainsName(results, reportName)
            ? 'ReporTrack Document'
            : 'ReporTrack Report'
        ),
        // A failed classification must not strand the record: Report is the pre-7.0 majority and the
        // less destructive guess, since it leaves the SQL-type panel visible rather than hiding it.
        catchError(() => of('ReporTrack Report'))
      );
  }

  /** Exact (case-insensitive) name match within a dictionary lookup result set. */
  private static dictionaryContainsName(results: DictLookupResults, name: string): boolean {
    const table = results?.Results?.Tables?.[0];
    const rows: unknown[] = table?.Rows ?? [];
    const target = (name ?? '').trim().toLowerCase();
    return rows.some((row) => {
      const record = row as { Name?: unknown; DisplayValue?: unknown };
      const value = ((record.Name ?? record.DisplayValue ?? '') as string).trim().toLowerCase();
      return value === target;
    });
  }

  /**
   * FriendlyName + LockID for a chosen ReporTrack report/document, mirroring legacy
   * `dicReportName_Validated` (`UserReportDefn.vb`:1527-1529). The `LockID` is a SECOND lock, on the
   * document, held alongside the definition's own and released separately.
   */
  public getDocumentInfo(documentName: string): Observable<UserReportDefnDocumentInfo> {
    return this.reporTrackService.userReportDefnDocumentInfoGet(documentName);
  }

  /** Field data type for a question row's view + column pair (`grdQuestions_AfterColUpdate`). */
  public getQuestionFieldDataType(view: string, column: string): Observable<string> {
    if (!view || !column) {
      return of('');
    }
    return this.reporTrackService
      .userReportDefnFieldTypeGet(view, column)
      .pipe(map((type) => type ?? ''));
  }

  /**
   * Build the SQL column lookup set for a chosen view: resolve the view's OID, then load its columns.
   * Flattened with `switchMap` — never nested subscriptions.
   */
  public primeSqlColumns(view: string): Observable<boolean> {
    if (!view) {
      return of(false);
    }
    return this.reporTrackService.userReportDefnSQLViewOIDGet(view).pipe(
      // `!== 0`, NOT `> 0`: legacy says so in as many words — "iViewOID can be negative (for a view) or
      // positive (for a table)" (`UserReportDefn.vb`:1494). A `> 0` guard silently drops every VIEW and
      // leaves the column lookup empty for exactly the case the screen is named after.
      switchMap((viewOID: number) =>
        viewOID ? this.reporTrackService.userReportDefnColumnLoad(viewOID) : of(false)
      ),
      catchError(() => of(false))
    );
  }

  /** `ReportSQLType` for a chosen ReporTrack report (drives the read-only SQL-type radios). */
  public getReportSqlType(reportName: string): Observable<string> {
    if (!reportName) {
      return of('');
    }
    return this.reporTrackService.getRptType(reportName).pipe(
      map((type) => type ?? ''),
      catchError(() => of(''))
    );
  }

  /** Reserve the next auto-assigned code for a new record. Must be committed or cancelled. */
  public reserveCode(dictionary: Dictionary, fileManNo: number = 0): Observable<string> {
    return this.coreService.nextDictionaryCode(dictionary, fileManNo).pipe(map((code) => code ?? ''));
  }

  /** Commit a reserved code after a successful save. */
  public commitCode(dictionary: Dictionary, code: string, fileManNo: number = 0): Observable<string> {
    return this.coreService
      .commitDictionaryCode(dictionary, code, fileManNo)
      .pipe(map((result) => result ?? ''));
  }

  /**
   * Release a reserved code. Required on Cancel, pill close, route away, AND when the user hand-edits
   * the code — otherwise the reservation leaks and the next record skips a number.
   */
  public cancelCode(dictionary: Dictionary, code: string, fileManNo: number = 0): Observable<string> {
    if (!code) {
      return of('');
    }
    return this.coreService
      .cancelDictionaryCode(dictionary, code, fileManNo)
      .pipe(catchError(() => of('')));
  }

  /**
   * Who already owns `code` in `dictionary` — `''` when it is free.
   *
   * The port of legacy `Utilities.CodeCheckDuplicate` (`Utilities.vb`:898-918), which is what
   * `MaintenanceBaseForm.FormDataSave` (:233-251) blocks the save on. Server-side, unlike the NAME check:
   * the code lives on the dictionary entry, not on the definition row, so the landing list cannot answer it.
   *
   * A blank code is free by definition — legacy returns early on one (`Utilities.vb`:903) rather than
   * asking the server, so a record saved without a code is never rejected as a duplicate of another.
   *
   * `catchError` deliberately does **not** swallow to `''`: a failed check must not read as "code is free"
   * and let a duplicate through. The caller surfaces the failure.
   */
  public codeDuplicateOwner(dictionary: Dictionary, code: string, oid: number): Observable<string> {
    const candidate = (code ?? '').trim();
    if (!candidate) {
      return of('');
    }
    return this.hcmService.codeCheckDuplicate(dictionary, candidate, oid, 0).pipe(map((owner) => owner ?? ''));
  }

  // ---------------------------------------------------------------------------------------------
  // Report & Document Definition (17.13) — legacy `SQLReporting/ReporTrack.vb`, function code `RPTRK`.
  // ---------------------------------------------------------------------------------------------

  /**
   * Build the session-scoped ReporTrack report/document lookup set that this screen's two dictionaries
   * read from, mirroring legacy `ReporTrack.FormDataLoad` (`ReporTrack.vb`:4961).
   *
   * Same CF-015 hazard as `primeUserReportLookups`: `ReporTrackReportsOnly` and
   * `ReporTrackDocumentsOnly` resolve against `^TPO("SESSION",<id>,…)`, which is empty — with NO error —
   * until this has run for the session. So an un-primed read is an empty grid that looks exactly like
   * "no reports exist".
   *
   * Errors are mapped to `false` rather than rethrown so the caller can branch on one value: the server
   * endpoint is gated `[RequiredPermissions(RPTRK)]` and answers 401 for a user without the code, and a
   * 401 must NOT reach the grid as "no results" (`loadReportDocumentList` turns `false` into an error).
   */
  public primeReportDocumentLookups(): Observable<boolean> {
    return this.reporTrackService.reporTrackRptDocLookupsPrime().pipe(catchError(() => of(false)));
  }

  /**
   * The landing restores its rows from pill session storage, but the Report/Document Definition editors are
   * separate routes — an editor write must tell the landing its cached rows no longer match the server
   * (AB#1779232: a saved Tracer/Last Modified otherwise never reaches the list). sessionStorage, not a field,
   * so the flag lives exactly as long as the cached rows it invalidates.
   */
  public markReportDocumentListStale(): void {
    sessionStorage.setItem(ReportingService.REPORT_DOCUMENT_LIST_STALE_KEY, '1');
  }

  /** Peek only — the landing clears the flag once a re-fetch has actually succeeded. */
  public isReportDocumentListStale(): boolean {
    return sessionStorage.getItem(ReportingService.REPORT_DOCUMENT_LIST_STALE_KEY) === '1';
  }

  /**
   * Called only after a successful load: a failed or cancelled (destroyed mid-flight) re-fetch leaves the
   * stale pill-cached rows in place, so the flag must survive for the next landing init to retry.
   */
  public clearReportDocumentListStale(): void {
    sessionStorage.removeItem(ReportingService.REPORT_DOCUMENT_LIST_STALE_KEY);
  }

  /**
   * The landing-list feed: the union of the two dictionary sets, each row stamped with the type of the
   * set it arrived on — but delivered in TWO emissions rather than one (SUP: perceived load time).
   *
   * The list opens on the REPORT chip, so the Report lookup alone is enough to paint it; those rows go out
   * as the first (`partial`) chunk instead of making the user wait on both lookups. The second chunk
   * carries the full `[...reports, ...documents]` union, so the ALL / DOCUMENT chips get the whole set
   * without a re-fetch.
   *
   * Genuinely SEQUENTIAL, not the two lookups dispatched together: the server side does not appear to run
   * them concurrently regardless of client dispatch order (observed: firing both at once still blocked on
   * both, and the later one could even answer first), so the only way to guarantee Report answers — and
   * binds — first is not to ask for Document until the Report `switchMap` below has resolved. The Document
   * lookup is then the only thing still running, genuinely in the background behind painted rows.
   *
   * The prime MUST land before either lookup, hence the outer `switchMap`. A prime that failed (`false`)
   * short-circuits to an error rather than running the lookups, because running them would yield an empty
   * set indistinguishable from a genuinely empty system; the component renders "unable to load" for the
   * error and "no results" only for a successful empty read.
   */
  public loadReportDocumentListProgressive(): Observable<ReportDocumentListChunk> {
    return this.primeReportDocumentLookups().pipe(
      switchMap((primed: boolean) => {
        if (!primed) {
          return throwError(
            () => new Error('ReporTrack report/document lookup set could not be primed.')
          );
        }
        return this.fetchReportDocumentSet(Dictionary.ReporTrackReportsOnly, 'ReporTrack Report').pipe(
          switchMap((reports) =>
            concat(
              of({ rows: reports, partial: true }),
              // The Report rows are already on screen by the time this runs — a failed Document lookup
              // falls back to an empty set rather than erroring the merge and wiping out what loaded fine.
              this.fetchReportDocumentSet(Dictionary.ReporTrackDocumentsOnly, 'ReporTrack Document').pipe(
                catchError(() => of([] as ReportDocumentRow[])),
                map((documents) => ({ rows: [...reports, ...documents], partial: false }))
              )
            )
          )
        );
      })
    );
  }

  /**
   * One half of the union.
   *
   * `MaxToReturn: 9999` with `PageSize` deliberately UNSET: `DictLookupParameters` has a page SIZE but
   * no page OFFSET, so there is no way to ask for page 2 — a smaller ceiling would silently truncate the
   * list. Sorting and paging are the component's job, as in `getAllDocumentGroups()`.
   *
   * `Input: ''` returns the whole set; the search box filters in memory, so no invalid-Cache-character
   * rewrite applies here (nothing is sent to the server after load).
   *
   * `DisplayFields: ReporTrackNameTracer`, not `Name` — this is legacy's own param for this exact
   * lookup (`ReporTrack.vb`'s dictionary control) and it is the one build where `LookupFromObject^mmDictLU`
   * appends the "Type"/"Last Modified" columns correctly. The bare `Name` DisplayFields hits a
   * server-side (`d="1"`) header path where the two land swapped/blank (AB#1736926 verified against a
   * live TCP trace: same OID, `Name` → `Type=""`, `LastModified="Tabular"`;
   * `ReporTrackNameTracer` → `Type="Tabular"`, `LastModified="9/28/2026 12:03 AM"`). The `Tracer` column
   * that comes along is mapped and shown, as in legacy (AB#1779232).
   */
  private fetchReportDocumentSet(
    dictNum: Dictionary,
    reportType: ReportDocumentType
  ): Observable<ReportDocumentRow[]> {
    return this.coreService
      .dictionaryLookup({
        DictNum: dictNum,
        Input: '',
        DisplayFields: DictDisplayFields.ReporTrackNameTracer,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Ascending,
        MaxToReturn: 9999,
      })
      .pipe(
        map((results: DictLookupResults) =>
          ReportingService.toReportDocumentRows(results, reportType)
        )
      );
  }

  /**
   * Maps one lookup result set onto rows.
   *
   * `Results.Dict ?? Results` is the ONLY correct unwrap for a `dictionarylookup` response, and it is
   * copied from the canonical consumer `Dictionaries.parseDictionary()`
   * (`src/cm-core/classes/dictionaries.ts:836-837`), which every dictionary control in the app goes
   * through: terms arrive under `Results.Dict`, except when `Results` is itself the bare array.
   * `DictLookupResults.Results` is typed `any`, so nothing catches a wrong path at compile time — an
   * earlier `Results.Tables[0].Rows` here silently yielded `[]`, which the empty-state then rendered as
   * "No results found" while the API was returning a full set.
   *
   * `Name ?? Description ?? DisplayValue` is the same triple fallback `parseDictionary` uses: a named
   * `DisplayFields` set can come back as a single unlabelled column (`CoreController.cs`:72-88,
   * AB#1721699) which lands on `Description` or `DisplayValue` rather than `Name`. Nameless rows are
   * dropped rather than rendered as blank hyperlinks.
   */
  private static toReportDocumentRows(
    results: DictLookupResults,
    reportType: ReportDocumentType
  ): ReportDocumentRow[] {
    const payload: unknown = results?.Results;
    const rows: unknown[] =
      (payload as { Dict?: unknown[] })?.Dict ?? (Array.isArray(payload) ? payload : []);
    // "Last Modified" arrives with a space (AB#1736926) — the header-name match every dictionary consumer
    // uses, `Dictionaries.getColumnName`, is needed rather than a bare `record.LastModified`.
    //
    // Resolved ONCE for the whole set rather than per row: `getColumnName` allocates `Object.keys()` and
    // regex-strips every key on each call, so a few thousand rows meant thousands of needless scans on the
    // main thread right as the list was trying to paint. One lookup returns one fixed column shape (the
    // `DisplayFields` set is part of the request), so the first row settles the keys for all of them; a row
    // that happens not to carry the column still falls through to '' exactly as it did before.
    const firstRow = (rows[0] ?? {}) as Record<string, unknown>;
    const lastModifiedKey = Dictionaries.getColumnName(firstRow, 'Last Modified');
    const tracerKey = Dictionaries.getColumnName(firstRow, 'Tracer');
    return rows
      .map((row) => {
        const record = row as Record<string, unknown> & {
          OID?: unknown;
          Name?: unknown;
          Description?: unknown;
          DisplayValue?: unknown;
        };
        return {
          oid: Number(record.OID ?? 0),
          name: ((record.Name ?? record.Description ?? record.DisplayValue ?? '') as string).trim(),
          tracer: String(tracerKey ? record[tracerKey] ?? '' : '').trim(),
          reportType,
          lastModified: String(lastModifiedKey ? record[lastModifiedKey] ?? '' : '').trim(),
        };
      })
      .filter((row) => !!row.name);
  }

  /**
   * Whether deleting `row` would also delete an associated SQL view — read BEFORE the confirm dialog is
   * shown, because legacy picks one of two confirm messages depending on it
   * (`ReporTrackUtilities.vb:1329-1331` vs. `:1346-1350`).
   */
  public reportDocumentHasAssociatedView(row: ReportDocumentRow): Observable<boolean> {
    return this.reporTrackService.reporTrackReportHasAssociatedView(row.oid, row.name);
  }

  /**
   * Deletes one landing-list row (17.13) — full port of legacy `ReporTrackUtilities.btnDelete_Click`'s
   * report/document branch (`:1321-1370`), server-side (`ReporTrackController.ReporTrackReportDelete`).
   * `Message` carries the server's own wording for a partial/failed outcome; empty means a clean delete.
   */
  public deleteReportDocument(row: ReportDocumentRow): Observable<ReportDocumentDeleteResult> {
    return this.reporTrackService.reporTrackReportDelete(row.oid, row.name);
  }

  /**
   * Exports one landing-list row to XML (legacy `ReporTrackUtilities.ReportExport`, `:670-711`). The
   * caller turns the base64 `FileItem.FileStream` into a browser download — same convention as
   * `CrystalReportFileService.fileGet`.
   */
  public exportReportDocument(row: ReportDocumentRow): Observable<FileItem> {
    return this.reporTrackService.reporTrackReportDocumentExport(
      row.name,
      row.reportType === 'ReporTrack Document'
    );
  }

  /**
   * Pre-flight for the Import dialog (`ReporTrackReportDocumentImportInspect`, gated `RTKI`). Sniffs the
   * file, reads its name/DBVersion, runs the version gate and the name-uniqueness check — imports nothing.
   *
   * Hand-written rather than generated: `projects/cm-midas-api` predates both import endpoints, and a full
   * `build.bat` regeneration rewrites every api/model file in that project — a blast radius far wider than
   * this slice. `CrystalReportFileService.fileGet` sets the precedent for a direct `HttpClient` call
   * against `Configuration.basePath`; auth headers come from `TokenInterceptorService`.
   *
   * `FormData` is what makes this a `multipart/form-data` request — the Content-Type header must NOT be
   * set by hand, or the boundary is lost and the server sees no file.
   */
  public inspectReportDocumentImport(file: Blob): Observable<ReportDocumentImportInspectResult> {
    const form = new FormData();
    form.append('file', file);
    return this.httpClient.post<ReportDocumentImportInspectResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportDocumentImportInspect`,
      form
    );
  }

  /**
   * Imports one report/document definition (`ReporTrackReportDocumentImport`, gated `RTKI`).
   *
   * `newName` is sent even when unchanged, so the stored name is always the one the dialog showed rather
   * than the server's own re-derivation. `confirmOverride` carries the user's answer to the older-version
   * prompt — without it the server re-returns `VersionMismatchOlderNeedsConfirm` instead of importing.
   *
   * A 400 (no file / over 25 MB / empty name) arrives as an `HttpErrorResponse` whose `error` is a plain
   * string — the caller surfaces it as the dialog's inline error.
   */
  public importReportDocument(
    file: Blob,
    newName: string,
    confirmOverride: boolean
  ): Observable<ReportDocumentImportResult> {
    const form = new FormData();
    form.append('file', file);
    form.append('newName', newName ?? '');
    form.append('confirmOverride', String(!!confirmOverride));
    return this.httpClient.post<ReportDocumentImportResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportDocumentImport`,
      form
    );
  }

  /**
   * Duplicates one landing-list row under `newName` (`ReporTrackReportDocumentDuplicate`, gated `RPTRK`).
   *
   * Hand-written for the same reason as the two import calls above: `projects/cm-midas-api` predates the
   * endpoint and a regeneration rewrites every file in that project.
   */
  public duplicateReportDocument(
    row: ReportDocumentRow,
    newName: string
  ): Observable<ReportDocumentDuplicateResult> {
    return this.httpClient.post<ReportDocumentDuplicateResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportDocumentDuplicate`,
      {
        SourceName: row?.name ?? '',
        IsDocument: row?.reportType === 'ReporTrack Document',
        NewName: (newName ?? '').trim(),
      }
    );
  }

  /** Views dialog feed — prime (`ReporTrackViewsLookupPrime`, `SQLVM`) then read `SQLViewsAndReports`; legacy `ReporTrackUtilities.vb:1295-1296`. */
  public loadReporTrackViews(): Observable<ReporTrackViewRow[]> {
    return this.httpClient
      .post<boolean>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackViewsLookupPrime`, {})
      .pipe(
        switchMap(() =>
          this.coreService.dictionaryLookup({
            DictNum: Dictionary.SQLViewsAndReports,
            Input: '',
            DisplayFields: DictDisplayFields.Name,
            SortColumn: 0,
            SortColumnDirection: SortColumnDirection.Ascending,
            MaxToReturn: 9999,
          })
        ),
        map((results: DictLookupResults) => {
          const payload: unknown = results?.Results;
          const rows: unknown[] =
            (payload as { Dict?: unknown[] })?.Dict ?? (Array.isArray(payload) ? payload : []);
          return rows
            .map((row) => {
              const record = row as { OID?: unknown; Name?: unknown; Description?: unknown; DisplayValue?: unknown };
              return {
                oid: Number(record.OID ?? 0),
                name: ((record.Name ?? record.Description ?? record.DisplayValue ?? '') as string).trim(),
              };
            })
            .filter((row) => !!row.name);
        })
      );
  }

  /** Drops one view by its full lookup name incl. `(SQLV)`/`(RPTRK)` suffix — legacy `ReporTrackUtilities.vb:1376`. */
  public dropReporTrackView(name: string): Observable<boolean> {
    return this.httpClient.delete<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackViewDrop`,
      { params: new HttpParams().set('name', name ?? '') }
    );
  }

  /**
   * Live name-uniqueness check for the Import/Duplicate dialogs' name field — the same
   * `ReporTrackReportIsNameUnique` endpoint legacy's `GetNewName` loop calls (`ReportName.vb`:337) and the
   * same one `schedule-report.component.ts`'s async validator uses, so the surfaces can never disagree.
   *
   * `NewOrSaveAs` is NOT a free-text/logging field — legacy passes the actual dialog title (`ReportName.vb`
   * `Me.Text = "New Report"` / `"New Document"` etc., :653-702) as the 3rd positional argument, and the
   * server-side default (`ServerFactory.vb`:11984, `Optional … = ""`) is only what a caller gets who never
   * supplies it — legacy's own name-uniqueness call site never actually leaves it blank. `ReportType` is
   * genuinely omitted by that call site (its default, `""`, is legacy-correct here).
   *
   * `isDocument` selects "New Report" vs "New Document" — Duplicate and Import both create a brand-new
   * record, never a Save-As, so those are the only two legacy titles that apply.
   */
  public reportDocumentNameIsUnique(name: string, isDocument: boolean): Observable<boolean> {
    const candidate = (name ?? '').trim();
    if (!candidate) {
      return of(false);
    }
    const newOrSaveAs = isDocument ? 'New Document' : 'New Report';
    return this.scheduleReportingService.reporTrackReportIsNameUnique(candidate, 0, newOrSaveAs, '');
  }

  // ---- Report Definition editor (17.16 write surface). Hand-written for the same reason as the import calls
  // above: `projects/cm-midas-api` predates these endpoints and a regeneration rewrites every file in it.

  /**
   * Load a definition for EDITING (E2/E4, `RPTRK`). With `inquiryMode` false this IS the lock acquisition —
   * `Get^mmReporTrack` places the MIDAS+ lock and returns it as `LockID`, with any contention text on
   * `LockMessage` (`mmReporTrack.MAC` `Get`, the same contract legacy's `dicReportName_Validated` →
   * `HandleLockInfo` uses). A null body means no report of that name exists.
   */
  public getReportDefinition(name: string, inquiryMode = false): Observable<ReporTrackReport> {
    const params = new HttpParams().set('inquiryMode', String(!!inquiryMode));
    return this.httpClient.get<ReporTrackReport>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportDefinitionGet/${encodeURIComponent(
        (name ?? '').trim()
      )}`,
      { params }
    );
  }

  /**
   * Save the WHOLE definition (E1, `RPTRK`). The caller must send every field it loaded, surfaced or not (the
   * §4.2 echo rule) — this method sends exactly what it is given.
   */
  public saveReportDefinition(
    report: ReporTrackReport,
    confirmedWarnings: boolean
  ): Observable<ReportDefinitionSaveResult> {
    return this.httpClient.post<ReportDefinitionSaveResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportSet`,
      { Report: report, ConfirmedWarnings: !!confirmedWarnings }
    );
  }

  /** Rename a saved report (`RTKR`, legacy `ReporTrackUtilities.btnRename_Click`) — run by the editor's Save. */
  public renameReportDefinition(
    oid: number,
    oldName: string,
    newName: string,
    confirmedViewDrop: boolean,
    validateOnly: boolean
  ): Observable<ReportDefinitionRenameResult> {
    return this.httpClient.post<ReportDefinitionRenameResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportRename`,
      {
        OID: oid,
        OldName: oldName,
        NewName: newName,
        ConfirmedViewDrop: !!confirmedViewDrop,
        ValidateOnly: !!validateOnly,
      }
    );
  }

  /**
   * Name uniqueness for the editor's name gate and Save As prompt — the SAME shipped endpoint the Import /
   * Duplicate dialogs use (`reportDocumentNameIsUnique` above), with all four legacy arguments: legacy passes the
   * report being edited's OID and the dialog caption (`ReportName.vb:337`).
   */
  public reportDefinitionNameIsUnique(
    name: string,
    reportOid: number,
    caption: ReportDefinitionNameCaption
  ): Observable<boolean> {
    const candidate = (name ?? '').trim();
    if (!candidate) {
      return of(false);
    }
    return this.scheduleReportingService.reporTrackReportIsNameUnique(candidate, reportOid ?? 0, caption, '');
  }

  /** Title (`FriendlyName`) uniqueness — legacy `IsTitleUnique(Title, Report.OID)` (`TracerAndComments.vb`). */
  public reportDefinitionTitleIsUnique(title: string, reportOid: number): Observable<boolean> {
    const params = new HttpParams().set('title', (title ?? '').trim()).set('reportOid', String(reportOid ?? 0));
    return this.httpClient.get<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportTitleIsUnique`,
      { params }
    );
  }

  /** Tracer uniqueness — legacy `IsTracerUnique(Tracer, Report.OID)` (`TracerAndComments.vb`). */
  public reportDefinitionTracerIsUnique(tracer: string, reportOid: number): Observable<boolean> {
    const params = new HttpParams().set('tracer', (tracer ?? '').trim()).set('reportOid', String(reportOid ?? 0));
    return this.httpClient.get<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportTracerIsUnique`,
      { params }
    );
  }

  /**
   * Primes the session dictionary behind "Add data source" (`ReporTrackDataSources`) — legacy calls
   * `ReporTrackDataSourceDictCreate(chkModules, chkDictionaries, SessionID)` on open and on every checkbox change
   * (`SQLReporting/ReporTrack.vb:4958`, `:5494-5501`). Until it runs the lookup returns an empty set with no error.
   */
  public primeDataSourceLookup(
    includeModules: boolean,
    includeDictionaries: boolean,
    reportName = ''
  ): Observable<boolean> {
    let params = new HttpParams()
      .set('includeModules', String(!!includeModules))
      .set('includeDictionaries', String(!!includeDictionaries));
    // The server picks the KB (M.) or CSQL schema from the report's SQL type — AB#1792880.
    if (reportName) {
      params = params.set('reportName', reportName);
    }
    return this.httpClient.post<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDataSourceLookupPrime`,
      null,
      { params }
    );
  }

  /** The data source a lookup term resolves to, WITH its recursive `ChildDataSources` (`ReporTrack.vb:5517`). */
  public getDataSourceFromLookup(oid: number): Observable<ReporTrackDataSource> {
    return this.httpClient.get<ReporTrackDataSource>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDataSourceGetFromDictLU/${oid ?? 0}`
    );
  }

  /**
   * One `SCHEMA.TABLE`'s subtable tree, shared across every editor pill for the lifetime of the session.
   *
   * Both `document-definition-editor` and `report-definition-editor` clear their OWN `sourceTrees` map and
   * re-fetch on every pill restore (deliberately — see those components' "per-pill isolation" comments, which
   * stop a stale document's tables leaking into a different document's field tree). That per-pill map holds
   * only KEYS the component chose to keep; the underlying tree CONTENT for a given table never differs by
   * document (`getDataSourceTree` takes no document-specific params), so re-fetching it from the server on
   * every pill switch is wasted latency once another pill has already paid for it this session. Caching the
   * in-flight/completed request HERE (keyed by schema+table) lets a re-open reuse that result instead of
   * round-tripping again, while leaving each component's own per-pill filtering untouched.
   */
  private readonly dataSourceTreeCache = new Map<string, Observable<ReporTrackDataSource>>();

  /** One saved source's full subtable tree — how legacy rebuilds the field tree on re-open (`ReporTrack.vb:4532`). */
  public getDataSourceTree(schema: string, table: string): Observable<ReporTrackDataSource> {
    const key = `${schema ?? ''}|${table ?? ''}`.toUpperCase();
    const cached = this.dataSourceTreeCache.get(key);
    if (cached) {
      return cached;
    }
    const params = new HttpParams().set('children', 'true').set('hideInvisible', 'true');
    const request = this.httpClient
      .get<ReporTrackDataSource>(
        `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDataSourceGet/${encodeURIComponent(
          schema ?? ''
        )}/${encodeURIComponent(table ?? '')}`,
        { params }
      )
      // `resetOnError` defaults true: a failed fetch tears the replay down so the NEXT caller retries against
      // the server instead of replaying the same failure for the rest of the session.
      .pipe(shareReplay({ bufferSize: 1, refCount: false }));
    this.dataSourceTreeCache.set(key, request);
    return request;
  }

  /** The server's auto-links for a set of `SCHEMA.TABLE` sources (`ReporTrackAutoLinksGet`, `ServerCall.vb:162-175`). */
  public getAutoLinks(schemaTables: string[]): Observable<ReporTrackLinks> {
    return this.httpClient.post<ReporTrackLinks>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackAutoLinksGet`,
      schemaTables ?? []
    );
  }

  /**
   * The table a pointer field points at, as a data source with its fields — legacy's traversal step
   * (`FieldSelectionDialog.vb:453`: `ReporTrackIndirectFieldDictCreate(DSField.ForeignKeyTo, level)`, `level` 0-2).
   */
  public getTraversalSource(foreignKeyTo: string, level: number): Observable<ReporTrackDataSource> {
    return this.httpClient.get<ReporTrackDataSource>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackIndirectFieldDictCreate/${encodeURIComponent(
        foreignKeyTo ?? ''
      )}/${level ?? 0}`
    );
  }

  /**
   * One field's metadata (`LookupType` / `LookupDictionary` / `SQLDataType`) by `Schema.Table.Field` — legacy
   * `ServerCall.ReporTrackDataSourceFieldGet` (`ServerCall.vb:117-119`), the same call the run-time criteria use.
   */
  public getDataSourceField(fullyQualifiedFieldName: string): Observable<ReporTrackDataSourceField> {
    return this.reporTrackService.reporTrackDataSourceFieldGet(fullyQualifiedFieldName);
  }

  /**
   * Formulas available to a set of `SCHEMA.TABLE` sources (`ReporTrackAvailableFormulasGet`) — detail formulas for
   * Details, group formulas for the other bands (`FormulaLibrary.GroupFormulaMode`, `ReporTrack.vb:8727-8731`).
   */
  public getAvailableFormulas(schemaTables: string[], detailFormulas: boolean): Observable<ReporTrackFormula[]> {
    const params = new HttpParams().set('detailFormulas', String(!!detailFormulas));
    return this.httpClient
      .post<{ Formulas?: ReporTrackFormula[] }>(
        `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackAvailableFormulasGet`,
        schemaTables ?? [],
        { params }
      )
      .pipe(map((result) => result?.Formulas ?? []));
  }

  /** A formula opened for editing — places the lock (`ReporTrackFormulaGetForEdit`). */
  public getFormulaForEdit(oid: number): Observable<ReporTrackFormula> {
    return this.httpClient.get<ReporTrackFormula>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackFormulaGetForEdit/${oid ?? 0}`
    );
  }

  /** Formula name uniqueness (`ReporTrackFormulaIsNameUnique`). */
  public formulaNameIsUnique(name: string, formulaOid: number): Observable<boolean> {
    const params = new HttpParams().set('name', (name ?? '').trim()).set('formulaOid', String(formulaOid ?? 0));
    return this.httpClient.get<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackFormulaIsNameUnique`,
      { params }
    );
  }

  /** Save a formula (`ReporTrackFormulaSet`) — returns its OID, 0 when not saved; releases the payload's lock. */
  public saveFormula(formula: ReporTrackFormula): Observable<number> {
    return this.httpClient.post<number>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackFormulaSet`, formula);
  }

  /** Delete a formula (`ReporTrackFormulaDelete`) — false when it is locked or not found. */
  public deleteFormula(oid: number): Observable<boolean> {
    return this.httpClient.delete<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackFormulaDelete/${oid ?? 0}`
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Column Collections (SQLCC — 17.10), legacy `SQLReporting/ColumnCollections.vb`.
  // ---------------------------------------------------------------------------------------------

  /**
   * The Column Collections over a set of `SCHEMA.TABLE` sources (`SQLCCCollectionsGet`).
   *
   * Legacy's Formula Library calls this ALONGSIDE `getAvailableFormulas` and merges both into one list
   * (`FormulaLibrary.vb:864-868`, `:593-635`), so the library needs both to be complete.
   */
  public getColumnCollections(schemaTables: string[]): Observable<SqlccCollSummary[]> {
    return this.httpClient
      .post<{ CollSummaries?: SqlccCollSummary[] }>(
        `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollectionsGet`,
        schemaTables ?? []
      )
      .pipe(map((result) => result?.CollSummaries ?? []));
  }

  /** One collection, read-only — no lock (`SQLCCCollectionGet`). */
  public getColumnCollection(oid: number): Observable<SqlccCollection> {
    return this.httpClient.get<SqlccCollection>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollectionGet/${oid ?? 0}`
    );
  }

  /**
   * A collection opened for editing — places the lock (`SQLCCCollectionGetForEdit`).
   *
   * Unlike a formula, a non-empty `LockMessage` does NOT mean refuse: legacy shows the message and drops
   * the dialog to read-only (`ColumnCollections.vb:752-754` ignores the result; `ModuleBaseForm.vb:2354-2374`).
   */
  public getColumnCollectionForEdit(oid: number): Observable<SqlccCollection> {
    return this.httpClient.get<SqlccCollection>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollectionGetForEdit/${oid ?? 0}`
    );
  }

  /**
   * The persisted summary (`SQLCCCollSummaryGet`). Must be re-read after every successful save: the Set
   * does not echo the resolved source data or `ColumnsAndFields`, and those are what the row renders
   * (`ColumnCollections.vb:717`).
   */
  public getColumnCollectionSummary(oid: number): Observable<SqlccCollSummary> {
    return this.httpClient.get<SqlccCollSummary>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollSummaryGet/${oid ?? 0}`
    );
  }

  /**
   * Save a new (OID 0) or edited collection (`SQLCCCollectionSet`).
   *
   * Slow by nature — a new collection rebuilds the underlying SQL table, which legacy warns "may take a
   * few minutes" (`ColumnCollections.vb:695-697`). Do not treat a long wait as a failure.
   */
  public saveColumnCollection(collection: SqlccCollection): Observable<SqlccCollectionSetResult> {
    return this.httpClient.post<SqlccCollectionSetResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollectionSet`,
      collection
    );
  }

  /** Delete a collection (`SQLCCCollectionDelete`). Also rebuilds the SQL table, so also slow. */
  public deleteColumnCollection(oid: number): Observable<boolean> {
    return this.httpClient.delete<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCCollectionDelete/${oid ?? 0}`
    );
  }

  /**
   * Prime the Parent Table lookup, then read it (`SQLCCParentTablesLoad` -> `Dictionary.SQLCCParentTable`).
   *
   * CF-015: the prime builds a `^TPO("SESSION",…)` work area, and the lookup returns an EMPTY set with NO
   * error until it has run for this session. Chained here so the two can never be called out of order.
   */
  public loadCollectionParentTables(schemaTables: string[]): Observable<SqlccLookupTerm[]> {
    return this.httpClient
      .post<boolean>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCParentTablesLoad`, schemaTables ?? [])
      .pipe(switchMap(() => this.lookupSqlccTerms(Dictionary.SQLCCParentTable)));
  }

  /**
   * Prime the Child Table AND Collection Name lookups for one parent, then read the child tables
   * (`SQLCCChildTablesCollsLoad` -> `Dictionary.SQLCCChildTable` + `Dictionary.SQLCCCollection`).
   *
   * One prime feeds both dictionaries, which is why `loadCollectionNames` does not prime again.
   * `tableName` is the parent's `SCHEMA.TABLE` text for CSQL reports but its OID as a string in KB mode
   * (`ColumnCollections.vb:504-509`) — the caller resolves that.
   */
  public loadCollectionChildTables(tableName: string): Observable<SqlccLookupTerm[]> {
    const params = new HttpParams().set('tableName', (tableName ?? '').trim());
    return this.httpClient
      .post<boolean>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCChildTablesCollsLoad`, null, { params })
      .pipe(switchMap(() => this.lookupSqlccTerms(Dictionary.SQLCCChildTable)));
  }

  /** The existing collection names for the current parent. Primed by `loadCollectionChildTables`. */
  public loadCollectionNames(): Observable<SqlccLookupTerm[]> {
    return this.lookupSqlccTerms(Dictionary.SQLCCCollection);
  }

  /**
   * Prime the Data Column session dictionary for the chosen child table (`SQLCCColumn1Load` ->
   * `Dictionary.SQLCCColumn1`), WITHOUT reading it — unlike the other `SQLCC*` primes, nothing here needs
   * the list immediately: the Collection fields picker (`cm-dictionarymultr`) reads `Dictionary.SQLCCColumn1`
   * itself, on demand, only once the user opens its search icon. Priming is session-scoped (CF-015) so it
   * only has to run once per child table, not on every read. `tableOid` is the child table's dictionary OID.
   */
  public primeCollectionColumns(tableOid: number): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCColumn1Load/${tableOid ?? 0}`,
      null
    );
  }

  /**
   * Prime the indirect-field lookup for one data column and read it, returning the column's default
   * "initial" field alongside (`SQLCCColumn2Load` -> `Dictionary.SQLCCColumn2`).
   *
   * Only meaningful for a LINK column — legacy calls it only when the column name ends with `...` (CSQL)
   * or `_LNK` (KB) (`ColumnCollections.vb:817-826`).
   */
  public loadCollectionColumnFields(
    columnOid: number
  ): Observable<{ initial: SqlccField | null; terms: SqlccLookupTerm[] }> {
    return this.httpClient
      .post<SqlccField | null>(
        `${this.configuration?.basePath ?? ''}/api/ReporTrack/SQLCCColumn2Load/${columnOid ?? 0}`,
        null
      )
      .pipe(
        switchMap((initial) =>
          this.lookupSqlccTerms(Dictionary.SQLCCColumn2).pipe(map((terms) => ({ initial: initial ?? null, terms })))
        )
      );
  }

  /**
   * Read one of the SQLCC session dictionaries. Shared by the whole cascade so every step parses the
   * result set the same way; `MaxToReturn` is generous because these are table/column lists, not a
   * user-typed search.
   */
  private lookupSqlccTerms(dictionary: Dictionary): Observable<SqlccLookupTerm[]> {
    return this.coreService
      .dictionaryLookup({
        DictNum: dictionary,
        // `Input` is deliberately OMITTED, not sent as '': with no input the server returns every record,
        // which is what these table/column lists need. `dictlookup.component.ts:444-447` only sets `Input`
        // when there is a search term, for the same reason.
        //
        // `DefaultValue`, NOT `Name`: `Name` returns the description column ALONE, with no OID — every term
        // would come back with oid 0, so the dropdown keys would all collide and nothing could be selected.
        // Legacy's own Parent Table lookup shows Code AND Description, i.e. the default pair.
        DisplayFields: DictDisplayFields.DefaultValue,
        SearchIndices: DictSearchIndices.Name,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Ascending,
        MaxToReturn: 10000,
        PageSize: 10000,
      })
      .pipe(map((results: DictLookupResults) => ReportingService.toSqlccTerms(results)));
  }

  /**
   * `Results.Dict ?? Results` is the ONLY correct unwrap for a `dictionarylookup` response — copied from
   * the canonical consumer `Dictionaries.parseDictionary()` (`src/cm-core/classes/dictionaries.ts:836-837`),
   * which every dictionary control in the app goes through: terms arrive under `Results.Dict`, except when
   * `Results` is itself the bare array. `DictLookupResults.Results` is typed `any`, so nothing catches a
   * wrong path at compile time.
   *
   * This method ORIGINALLY read `results?.Results?.Tables?.[0]?.Rows` — the exact mistake already caught
   * once in this file (`toReportDocumentRows`, above): it silently yields `[]`, which the dropdown's
   * empty-state then renders as "No results found" while the API is returning a full set. Fixed to match.
   */
  private static toSqlccTerms(results: DictLookupResults): SqlccLookupTerm[] {
    const payload: unknown = results?.Results;
    const rows: unknown[] = (payload as { Dict?: unknown[] })?.Dict ?? (Array.isArray(payload) ? payload : []);
    return rows
      .map((row) => {
        const record = (row ?? {}) as Record<string, unknown> & {
          OID?: unknown;
          Name?: unknown;
          Description?: unknown;
          DisplayValue?: unknown;
        };
        return {
          oid: Number(record.OID ?? 0),
          // Same `Name ?? Description ?? DisplayValue` triple fallback `toReportDocumentRows` uses: a named
          // `DisplayFields` set can come back as a single unlabelled column (`CoreController.cs:72-88`,
          // AB#1721699).
          name: ((record.Name ?? record.Description ?? record.DisplayValue ?? '') as string).toString().trim(),
        };
      })
      .filter((term) => !!term.name);
  }

  /**
   * First element of a `^`-delimited source-data string. The server returns `TABLE^DISPLAYNAME…`; legacy's
   * dialog takes `[0]` (`ColumnCollections.vb:761-776`) while the library's display helper prefers `[1]`
   * and falls back to `[0]` (`FormulaLibrary.vb:1156-1175`).
   */
  public static splitSourceData(value: string | undefined, preferDisplayName = false): string {
    const parts = (value ?? '').split('^');
    if (preferDisplayName) {
      return (parts[1] || parts[0] || '').trim();
    }
    return (parts[0] ?? '').trim();
  }

  /** Release a lock taken by an edit that was abandoned (`ReporTrackReportLockRelease`, the generic `LockRelease`). */
  public releaseReporTrackLock(lockId: number): Observable<boolean> {
    if (!lockId) {
      return of(true);
    }
    return this.httpClient.delete<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportLockRelease/${lockId}`
    );
  }

  /** One formula, read-only (no lock) — what a card's or criterion's `FormulaOID` resolves to (`ReporTrackFormulaGet`). */
  public getFormula(oid: number): Observable<ReporTrackFormula> {
    return this.httpClient.get<ReporTrackFormula>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackFormulaGet/${oid ?? 0}`
    );
  }

  /**
   * E9 — compile the IN-MEMORY definition (`ReporTrackReportStart`): no save required. Returns the job to follow
   * over SignalR / `GetReportrackReportResult`, or the message / Cartesian question that stopped it.
   */
  public startDefinitionCompile(request: ReportDefinitionCompileRequest): Observable<ReportDefinitionCompileResult> {
    return this.httpClient.post<ReportDefinitionCompileResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportStart`,
      request
    );
  }

  /** E10 — Basic (0) / Extended (1) definition output (`ReporTrackMetaDataGet`); works unsaved. */
  public getDefinitionOutput(report: ReporTrackReport, definitionMode: 0 | 1, isSaved: boolean): Observable<ReportDefinitionOutputResult> {
    const params = new HttpParams().set('definitionMode', String(definitionMode)).set('isSaved', String(!!isSaved));
    return this.httpClient.post<ReportDefinitionOutputResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackMetaDataGet`,
      report,
      { params }
    );
  }

  /** E8 — Export ▾ → Auto view: build / refresh the SAVED report's SQL view (`ReporTrackReportViewBuild`). */
  public buildAutoView(oid: number): Observable<ReportAutoViewResults> {
    return this.httpClient.post<ReportAutoViewResults>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackReportViewBuild/${oid ?? 0}`,
      {}
    );
  }

  // ---- Document Definition editor (17.18), D1-D11 on ReporTrackController, every one RPTRK-gated (D9 RTKR).

  /**
   * Load a document definition for EDITING (D1, `RPTRK`). With `inquiryMode` false this IS the lock acquisition —
   * `DocumentGet` places the MIDAS+ lock and returns it as `LockID`, with any contention text on `LockMessage`
   * (same contract as `ReporTrackReportGetByName` used by Report Definition). A null document means no document
   * of that name exists.
   */
  public getDocumentDefinition(name: string, inquiryMode = false): Observable<DocumentDefinitionLoadResult> {
    const params = new HttpParams().set('inquiryMode', String(!!inquiryMode));
    return this.httpClient.get<DocumentDefinitionLoadResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentDefinitionGet/${encodeURIComponent(
        (name ?? '').trim()
      )}`,
      { params }
    );
  }

  /** D2 — `<NAME>_WORDDOC.DOC` as DOCX base64, or the server seed for `documentType` when there is none. */
  public getDocumentBody(name: string, documentType: number): Observable<DocumentBodyResult> {
    const params = new HttpParams().set('documentType', String(documentType ?? 2));
    return this.httpClient.get<DocumentBodyResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentBodyGet/${encodeURIComponent(
        (name ?? '').trim()
      )}`,
      { params }
    );
  }

  /** D2b — an encrypted body opened with its password (Word's "Enter password to open file"); the password goes in the body, never the URL. */
  public openEncryptedDocumentBody(name: string, documentType: number, password: string): Observable<DocumentBodyResult> {
    return this.httpClient.post<DocumentBodyResult>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentBodyOpen`, {
      Name: (name ?? '').trim(),
      DocumentType: documentType ?? 2,
      Password: password ?? '',
    });
  }

  /** D6 — the two side lists. */
  public getDocumentWordFields(name: string): Observable<DocumentWordFieldsResult> {
    return this.httpClient.get<DocumentWordFieldsResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentWordFieldsGet/${encodeURIComponent(
        (name ?? '').trim()
      )}`
    );
  }

  /**
   * D6 live rescan — the in-session equivalent of `GetDefaultFields` + `CheckMergeFields` (`ReporTrack.vb:3998-4019`),
   * run against the current (possibly unsaved) body rather than the persisted `_DEFAULTFIELDS`/`_KEYFIELDS` lists.
   */
  public getDocumentWordFieldsRescan(request: DocumentWordFieldsRescanRequest): Observable<DocumentWordFieldsResult> {
    return this.httpClient.post<DocumentWordFieldsResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentWordFieldsRescan`,
      request
    );
  }

  /** D3 — the whole document write surface (definition, body, field lists, side tables). */
  public saveDocumentDefinition(request: DocumentSaveRequest): Observable<DocumentSaveResult> {
    return this.httpClient.post<DocumentSaveResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentDefinitionSet`,
      request
    );
  }

  /** D4 — primes `Dictionary.DocumentFunctions` (AUTHFUNCS-filtered server-side). */
  public primeDocumentFunctionLookup(): Observable<boolean> {
    return this.httpClient.post<boolean>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentFunctionLookupsPrime`,
      null
    );
  }

  /** D5 — resolves a picked function (and, for a focus entry function, its focus) to code + tables. */
  public resolveDocumentFunction(
    functionText: string,
    termOid: number,
    reportName: string,
    focusOid = 0,
    focusName = ''
  ): Observable<DocumentFunctionResolveResult> {
    // `reportName` drives the KB / CSQL branch server-side (legacy `GetRptType`).
    const params = new HttpParams()
      .set('functionText', functionText ?? '')
      .set('termOid', String(termOid ?? 0))
      .set('focusOid', String(focusOid ?? 0))
      .set('reportName', reportName ?? '')
      .set('focusName', focusName ?? '');
    return this.httpClient.get<DocumentFunctionResolveResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentFunctionResolve`,
      { params }
    );
  }

  /** D7 — generate the IN-MEMORY document (no save needed); follow the job like the document viewer does. */
  public startDocumentDefinitionGenerate(request: DocumentGenerateRequest): Observable<DocumentGenerateResult> {
    return this.httpClient.post<DocumentGenerateResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentGenerate`,
      request
    );
  }

  /** D8 — Document / Label / Envelope / Listing definition print; `definitionMode` is ReportDefinitionType 3-6. */
  public getDocumentDefinitionPrint(document: ReporTrackDocument, definitionMode: number): Observable<DocumentDefinitionPrintResult> {
    const params = new HttpParams().set('definitionMode', String(definitionMode));
    return this.httpClient.post<DocumentDefinitionPrintResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentDefinitionPrint`,
      document,
      { params }
    );
  }

  /** D9 — rename a saved document with its body file and field lists (`RTKR`). */
  public renameDocumentDefinition(oid: number, oldName: string, newName: string): Observable<DocumentRenameResult> {
    return this.httpClient.post<DocumentRenameResult>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentRename`,
      { OID: oid, OldName: oldName, NewName: newName }
    );
  }

  /** D10 — the label catalogue grouped by product. */
  public getDocumentLabels(): Observable<DocumentLabelProduct[]> {
    return this.httpClient
      .get<{ Products?: DocumentLabelProduct[] }>(`${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentLabelsGet`)
      .pipe(map((result) => result?.Products ?? []));
  }

  /** D11 — save a custom label; returns the custom product with its labels. */
  public saveDocumentCustomLabel(label: ReporTrackDocumentLabel): Observable<DocumentLabelProduct> {
    return this.httpClient.post<DocumentLabelProduct>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentCustomLabelSet`,
      label
    );
  }

  /** D11 — delete a custom label; returns the custom product with its remaining labels. */
  public deleteDocumentCustomLabel(label: ReporTrackDocumentLabel): Observable<DocumentLabelProduct> {
    return this.httpClient.post<DocumentLabelProduct>(
      `${this.configuration?.basePath ?? ''}/api/ReporTrack/ReporTrackDocumentCustomLabelDelete`,
      label
    );
  }

  /** Maps a dictionary lookup result set onto document rows carrying Name + OID. */
  private static toDocumentRows(results: DictLookupResults): ReporTrackGroupItem[] {
    const table = results?.Results?.Tables?.[0];
    const rows: unknown[] = table?.Rows ?? [];
    return rows
      .map((row) => {
        const record = row as { Name?: unknown; Description?: unknown; OID?: unknown; Oid?: unknown };
        const name = (record.Name ?? record.Description ?? '') as string;
        const oid = Number(record.OID ?? record.Oid ?? 0);
        return { ReportName: name, ReportOID: oid } as ReporTrackGroupItem;
      })
      .filter((row) => !!row.ReportName && !!row.ReportOID);
  }
}
