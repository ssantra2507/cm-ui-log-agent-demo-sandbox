import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  DictLookupResults,
  FileFolderItem,
  FileItem,
  SystemManagerService as SystemManagerApiService,
} from 'projects/cm-midas-api';
/*
 * Imported from their own files, not from the `projects/cm-midas-api` barrel: the build.bat run that
 * generated these models added them under `model/` but did NOT add them to `model/models.ts`, so the barrel
 * re-exports only `dictLookupResults`, `fileFolderItem`, `fileFolders` and `fileItem` out of this whole set.
 * Direct model imports are the existing workaround for that gap (see
 * `src/cm-services/system-management/user-definition.service.ts`, which imports
 * `model/userDefnSystemSecurities` the same way) — the generated client is never hand-edited to fix it.
 */
import { DeleteFileManagerFileRequest } from 'projects/cm-midas-api/model/deleteFileManagerFileRequest';
import { FileFolder } from 'projects/cm-midas-api/model/fileFolder';
import { FileLoadGetFilename } from 'projects/cm-midas-api/model/fileLoadGetFilename';
import { FileLoadProcessFile } from 'projects/cm-midas-api/model/fileLoadProcessFile';
import { InterfaceDictMappings } from 'projects/cm-midas-api/model/interfaceDictMappings';
import { OutboundInterface } from 'projects/cm-midas-api/model/outboundInterface';
import { OutboundInterfaceExportResult } from 'projects/cm-midas-api/model/outboundInterfaceExportResult';
import { RenameFileManagerFileRequest } from 'projects/cm-midas-api/model/renameFileManagerFileRequest';
import { Observable, from, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Public shapes for System Management -> Files and Interfaces.
 *
 * The HTTP calls now go through the **generated** `SystemManagerService`
 * (`projects/cm-midas-api/api/systemManager.service.ts`, produced by `projects/cm-midas-api/build.bat`
 * via swagger-codegen against a running WebAPI — never hand-edited), following the same
 * wrapper-over-generated-client pattern as `src/cm-services/system-management/user-definition.service.ts`.
 *
 * The interfaces below stay: they are this service's public surface — what every component in the module
 * imports — and several are **projections**, not wire shapes. Where a generated model now backs one, the
 * mapping notes it. Three calls deliberately still use `HttpClient` directly, each for a reason the
 * generated method cannot cover; they are marked `NOT ROUTED THROUGH THE GENERATED CLIENT` below.
 *
 * Where the generated model is a strict subset of what the mapping reads, the extra members are read
 * through a narrow cast rather than dropped, so a server that does send them keeps working. Those places
 * are called out individually — each one is a spec/implementation disagreement worth resolving, not a
 * detail to bury.
 */

/** One ^MIDILD load specification — a row of the Dictionary Data Load table. */
export interface FileLoadDictionary {
  /** ^MIDILD OID. The only correct input to the filename / version / preview calls. */
  OID: number;
  Name: string;
  /**
   * The specification's own dictionary code. NOT the code `Process Now` needs — that one only comes
   * back from the preview (`FileLoadPreviewResult.Code`), which is why it is never sent from here.
   */
  Code: string;
}

/**
 * One row of `DictLookupResults.Results.Dict`.
 *
 * `DictLookupResults.Results` is typed `any` by the generator (the swagger schema leaves it open), so the
 * three dictionary reads on this screen narrow it here instead of indexing into `any` — which the repo's
 * `no-unsafe-member-access` lint would reject anyway. `OID` really is a string on the wire.
 */
interface DictLookupRow {
  OID?: string;
  DisplayValue?: string;
  Code?: string;
  Description?: string;
  SuggestedFilename?: string;
}

/** Default disk-file name a specification suggests. */
export interface FileLoadFileNameInfo {
  Filename: string;
}

/** Whether the upload modal has to collect a version before it may preview. */
export interface FileLoadVersionRequirement {
  IsVersioned: boolean;
  VersionVariableDefined: boolean;
  /**
   * `IsVersioned && !VersionVariableDefined`. Legacy prompts on exactly this conjunction
   * (SystemManager/FileLoad.vb:610-632) — `IsVersioned` alone over-prompts.
   */
  VersionSelectionRequired: boolean;
  DictionaryNumber: number;
  /** True once the server has primed the DictionaryVersions lookup for `DictionaryNumber`. */
  VersionLookupPrimed: boolean;
}

/**
 * Wire shape of `fileload/versionrequirement/{oid}`. Kept local: the generated method returns `any` (no
 * schema in swagger), so there is no model to import — and the `Results`-or-flat ambiguity has to be
 * handled either way.
 */
interface FileLoadVersionRequirementResponse {
  DictionaryNumber?: number;
  IsVersioned?: boolean;
  Results?: Partial<FileLoadVersionRequirement>;
  VersionLookupPrimed?: boolean;
  VersionSelectionRequired?: boolean;
  VersionVariableDefined?: boolean;
}

/** Projection of ServerClasses.FileLoad_ProcessFile — the dry-run result. */
export interface FileLoadPreviewResult {
  OK: boolean;
  Message: string;
  Description: string;
  /** The Fileman dictionary number `Process Now` must be started with. */
  Code: string;
  NumRecsLoaded: number;
  LastRecNum: number;
  Node: string;
  ProcessDate: string;
  UserOID: number;
}

/**
 * One ^MIDIC(2019) interface — a row of the Patient Data Load table.
 * A different dictionary and a different server family from `FileLoadDictionary`: every call this
 * OID reaches is `PatLoad*`.
 */
export interface PatientDataInterface {
  /** ^MIDIC(2019) OID — the `InterfaceTypeOID` every PatLoad* method takes. */
  OID: number;
  Name: string;
  /** The term's own code column, when the lookup returns one. Display only. */
  Code: string;
  /** Filename this interface is normally loaded from. Guidance only. */
  SuggestedFilename: string;
}


/** Suggested filename + last-load date for one interface, re-read when the load dialog opens. */
export interface PatientDataFileNameInfo {
  Filename: string;
  LastProcessDate: string;
  /**
   * Server-resolved "last loaded date is today". Gates the duplicate-load warning (D-5). Resolved
   * on the server because the comparison is against a Cache-formatted date string — see
   * `PatientDataFileNameInfo.LoadedToday` in CM.Contracts.
   */
  LoadedToday: boolean;
}

/**
 * What {@link SystemManagerService.getPatientDataFileName} reads, on top of the generated
 * `FileLoadGetFilename`.
 *
 * **The generated model has only `Filename` and `LastProcessDate`** — no `LoadedToday`, and no `Results`
 * envelope. `LoadedToday` is what gates the duplicate-load warning (D-5), so it is read through this shape
 * rather than dropped; it simply stays `false` if the deployed API does not send it. Worth resolving in the
 * WebAPI/swagger rather than leaving as a silent default.
 */
interface PatientDataFileNameInfoResponse extends FileLoadGetFilename {
  LoadedToday?: boolean;
  Results?: Partial<PatientDataFileNameInfo>;
}

/**
 * Result of the load itself. There is no preview/start pair on this tab — `PatLoadProcessFile` IS
 * the load (legacy SystemManager/PatDataBatchLoad.vb:334), and `EndMessage` is what legacy writes
 * into its note box (:342-343).
 */
export interface PatientDataProcessResult {
  OK: boolean;
  EndMessage: string;
  Message: string;
  Description: string;
  Code: string;
  NumRecsLoaded: number;
  LastRecNum: number;
  Node: string;
  ProcessDate: string;
  UserOID: number;
}

/**
 * One folder the File Manager tab may show — a visible `FileFolders` member.
 * Legacy keys every operation off the folder NAME (it stores the combo's text and re-parses it with
 * `[Enum].Parse`, Utilities/FileManager.vb:1072-1073), so the name is the contract here too.
 */
export interface FileManagerFolder {
  /** `FileFolders` member name. Case-sensitive — the server parses it back without `ignoreCase`. */
  Name: string;
  /** Parent folder's name for the tree (divergence D-2), or `''` for a root. */
  ParentName: string;
}

/** One row of the file list — projection of `ServerClasses.FileFolder_Item`. */
export interface FileManagerFile {
  OID: number;
  Name: string;
  FileSize: number;
  FileSizeDisplay: string;
  DateModifiedDisplay: string;
  /** ISO round-trip form of the same date, so the grid sorts chronologically not alphabetically. */
  DateModifiedSort: string;
  /** Lower-case, dot-less extension — what `FileViewerComponent` expects. */
  Extension: string;
  /**
   * True for legacy's synthetic `"<Maximum number of files returned.>"` row (:1041-1048). Not a real
   * file: it has no OID and must not be selectable, openable, renameable or deletable.
   */
  IsMaxReachedPlaceholder: boolean;
}

/** One folder's contents plus legacy's two independent status lines (:1041-1057). */
export interface FileManagerFileList {
  FolderName: string;
  Lookup: string;
  Files: FileManagerFile[];
  MaxReached: boolean;
  /**
   * The count only — `"N files"` / `"1 file"` (legacy's StatusStrip item 0, FileManager.vb:1053-1057).
   * Never the truncation warning: that is {@link MaxReachedMessage}, a separate slot.
   */
  StatusMessage: string;
  /**
   * `"Maximum number of files returned.  Refine your search."` (legacy's item 1, :1046 — the doubled
   * space is legacy's) and **empty when the cap was not hit**, so it is safe to bind directly.
   */
  MaxReachedMessage: string;
}

/** Whether a folder already holds a file of a given name — the pre-import replace check. */
export interface FileManagerFileInfo {
  Exists: boolean;
  OID: number;
  Name: string;
  FileSizeDisplay: string;
  /** Carries legacy's literal `"modified: "` prefix (:1314) — render verbatim, do not re-format. */
  DateModifiedDisplay: string;
}

/** Whether a User Defined Report references the file, blocking delete/rename. */
export interface FileManagerReferenceCheck {
  IsReferenced: boolean;
  Message: string;
}

/** Result of importing one file. */
export interface FileManagerImportResult {
  OK: boolean;
  OID: number;
  Filename: string;
  FileSize: number;
  ErrorMessage: string;
  /** Legacy's success line: `"Imported {name}, {bytes} bytes, {seconds} seconds."` (:1369). */
  StatusMessage: string;
}

/** Result of deleting one file. */
export interface FileManagerDeleteResult {
  OK: boolean;
  IsReferenced: boolean;
  ErrorMessage: string;
  /** Legacy's `"Deleted {name}."` (:1481). */
  StatusMessage: string;
}

/** Result of renaming one file. `Filename` is the name the row should settle on either way. */
export interface FileManagerRenameResult {
  OK: boolean;
  IsReferenced: boolean;
  ErrorMessage: string;
  Filename: string;
}

/**
 * The two read-only code boxes on the Interface Mapping tab, resolved server-side.
 * Legacy fills them from `DictPropertyGet(..., DictProperty.Code)` in the two `_Validated` handlers
 * (SystemManager/InterfaceDictMapping.vb:634 and :651).
 */
export interface InterfaceMappingCodes {
  /** `Facility_501` term's Code — legacy's read-only `txtFacilityCode` (:634). */
  FacilityCode: string;
  /**
   * `MidsDictDirectory_0` term's Code — legacy's read-only `txtDictionaryNo` (:651). Display form of
   * {@link MIDICNum}; kept as the string legacy renders so a non-numeric code still shows.
   */
  DictionaryNumber: string;
  /**
   * {@link DictionaryNumber} parsed to an integer. **This, not the dictionary term's OID, is the key**
   * legacy passes to `InterfaceDictMappingGet`/`Set` (:583, :540) — it is `CType(txtDictionaryNo.Text,
   * Integer)`. 0 when the code is absent or non-numeric, in which case no mappings can be loaded.
   */
  MIDICNum: number;
}

/** One row of the "Mapped Codes" grid — projection of `ServerClasses.InterfaceDictMappings_Mapping`. */
export interface InterfaceDictMappingRow {
  /** Column 0, mandatory, MaxLength 40 (:264-283). The incoming HIS/foreign code. */
  HISCode: string;
  /**
   * Column 1, mandatory, DictionaryLookup with `<DictFetch>Code</DictFetch>` (:285-307) — so this is
   * the MIDAS term's **Code**, not its display name and not its OID.
   */
  MidasCode: string;
  /** Column 2, read-only (:309-328). The term's Name, filled from the lookup — but persisted (:688). */
  MidasDescription: string;
  /**
   * Column 3, `<Visible>false</Visible>` (:330-349). Never rendered (divergence D-3) but retained and
   * round-tripped: legacy persists and re-reads it (:594, :689), so dropping it would be data loss.
   */
  MidasOID: number;
}

/** One Facility + MIDAS-dictionary pair's whole mapping set. */
export interface InterfaceDictMappingList {
  /** Legacy's `chkUnmapped.Checked` — "Default unmapped codes to Midas codes:". */
  DefaultUnmappedCodes: boolean;
  MIDICNum: number;
  FacilityOID: number;
  Mappings: InterfaceDictMappingRow[];
  /**
   * VB enum NAME of the dictionary the Midas Code column looks up, e.g. `'Providers_1'`. Resolved
   * server-side by `DictionaryMIDICNumToEnum` (Midas.Models/Server/ServerFactory.vb:2203), which is a
   * Cache round-trip and therefore **cannot** be derived in the browser. `''` when the dictionary
   * number maps to `Dictionary.None`, i.e. the column has nothing to look up.
   */
  MidasCodeDictionary: string;
  /**
   * How many mappings the pair already had. Seeds legacy's `If iRowCount = 0 Then chkUnmapped.Checked
   * = True` (:598) — a default applied once on load, not a derived display value.
   */
  ExistingMappingCount: number;
}

/**
 * Result of the whole-set save. `OK` is synthesised by the server: the legacy setter
 * `InterfaceDictMappingSet` is a `Sub` and reports nothing (ServerFactory.vb:7571), so `OK` means
 * "the call completed", never "Cache accepted every row".
 */
export interface InterfaceDictMappingSaveResult {
  OK: boolean;
  ErrorMessage: string;
}

/** Body of the save — the two keys, the checkbox, and the whole grid (legacy `FormDataSave`, :523-551). */
export interface InterfaceDictMappingSaveRequest {
  FacilityOID: number;
  MIDICNum: number;
  DefaultUnmappedCodes: boolean;
  Mappings: InterfaceDictMappingRow[];
}

// -----------------------------------------------------------------------------------------------
// Tab 5 — Outbound Interface Export (legacy SystemManager/OutboundInterfaceExport.vb, code OUTB)
// -----------------------------------------------------------------------------------------------

/**
 * One entry of the "Interface to Export" picker — a `Dictionary.OutboundInterfaces` term.
 *
 * **`Name` is the key, not `OID`.** Every server method on this form is subscripted by the interface
 * name: `OutboundInterfaceExportLast(dicInterface.Text)` (:676),
 * `OutboundInterfaceDefaultDirectory(.dicInterface.Text)` (:678) and `obi.Interface =
 * dicInterface.Text` (:488) all pass the displayed string. `OID` travels only so the picker has a
 * stable value to bind, and `Code` only if the term has one.
 */
export interface OutboundInterfaceItem {
  OID: number;
  Name: string;
  Code: string;
}

/**
 * The date this interface's files were last created.
 * Legacy stores it in `mLastDate`, shows it in the read-only `datLastLoaded` (:371, :677) **and**
 * seeds `datModified` from it for Include Type 0 (:578) — so it is both a label and a default.
 */
export interface OutboundExportLastDate {
  InterfaceName: string;
  LastExportedDate: string;
}

/**
 * The interface's default export directory, used to prefill Directory (legacy :678, :703).
 * Legacy additionally blanks it when the path does not exist on the *client* machine (:679-681);
 * that test is not reproduced, because the migrated field names a path on the server side.
 */
export interface OutboundExportDefaultDirectory {
  InterfaceName: string;
  Directory: string;
}

/** Body of the export request — the seven members of `ServerClasses.OutboundInterface` (:488-503). */
export interface OutboundExportRequest {
  /** `obi.Interface` (:488) — the interface NAME. Renamed to match ServerClasses.OutboundInterface. */
  Interface: string;
  /** `obi.Directory` (:490). */
  Directory: string;
  /** `obi.IncludeType` = `cboInclude.SelectedIndex` (:489): 0 modified, 1 admit, 2 discharge. */
  IncludeType: number;
  /** Include Type 0 only — `obi.DateOnOrAfter` (:496). */
  DateOnOrAfter: string;
  /** Include Types 1 and 2 — `obi.FromDate` (:498, :501). Same member, two different control pairs. */
  FromDate: string;
  /** Include Types 1 and 2 — `obi.ThroughDate` (:499, :502). */
  ThroughDate: string;
  /** `obi.IncludeAllDictionaries` (:493) — only ever set for `"HBO TRENDSTAR"` (:492). */
  IncludeAllDictionaries: boolean;
}

/**
 * Result of *starting* the export, not of finishing it. `OutboundInterfaceExport` is a `Sub`
 * (Midas.Models/Server/ServerFactory.vb:9327) and reports nothing, so `OK` means "Cache accepted the
 * request" — completion is discovered by polling {@link SystemManagerService.getOutboundExportStatus}.
 */
export interface OutboundExportStartResult {
  OK: boolean;
  ErrorMessage: string;
}

/**
 * One poll of the in-flight export (`OutboundInterfaceExportCheck`, OutboundExportStatus.vb:315).
 *
 * `ProcessComplete` with `NumberOfFiles === 0` is a real, successful outcome — legacy says
 * "There are no files to export." (:325) — and must not be rendered as a failure.
 */
export interface OutboundExportStatus {
  ProcessComplete: boolean;
  NumberOfFiles: number;
  Files: string[];
  ServerDirectory: string;
  ClientDirectory: string;
  InterfaceType: string;
}

/**
 * Body of the last-exported stamp. Carries only the interface name: the date is taken from the
 * server clock, as legacy takes it from the client clock (`Format(Now.Today, "M/d/yyyy")`, :808).
 */
export interface OutboundExportSetLastRequest {
  InterfaceName: string;
  DateLastCreated: string;
}

/** Result of the stamp. Unlike the export, the underlying setter is a `Function ... As Boolean`. */
export interface OutboundExportSetLastResult {
  OK: boolean;
  DateLastCreated: string;
  ErrorMessage: string;
}

/** Data-access for System Management -> Files and Interfaces (all five tabs). */
@Injectable({
  providedIn: 'root',
})
export class SystemManagerService {
  private api = inject(SystemManagerApiService);
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  /**
   * Only for the three calls the generated client cannot express (see the file header). Everything else
   * gets its base path from the generated client's own `Configuration`.
   */
  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  // ---------------------------------------------------------------------------------------------
  // Tab 1 — Dictionary Data Load (legacy SystemManager/FileLoad.vb, function code FLOAD)
  // ---------------------------------------------------------------------------------------------

  /**
   * Every load specification the tab can load into.
   * Legacy: the `dicFileLoad` DictLookup over Dictionary.FileLoadSpecifications.
   */
  getFileLoadDictionaries(): Observable<FileLoadDictionary[]> {
    return this.api.getFileLoadDictionaries().pipe(
      map((response: DictLookupResults) =>
        this.dictRows(response).map((dictionary) => ({
          Code: dictionary.Code ?? '',
          Name: dictionary.DisplayValue ?? '',
          OID: parseInt(dictionary.OID ?? '', 10) || 0,
        }))
      ),
      catchError(() => of([] as FileLoadDictionary[]))
    );
  }

  /**
   * The disk-file name a specification suggests, shown as guidance in the upload modal.
   * Legacy: `dicFileLoad_Validated` (SystemManager/FileLoad.vb:511-530).
   */
  getFileLoadFileName(fileLoadOID: number): Observable<string> {
    // The generated method is typed `Observable<string>` and negotiates `application/json`
    // (`Configuration.selectHeaderAccept` prefers a JSON mime), so the raw string arrives as a JSON string
    // and Angular parses it — no `responseType: 'text'` needed any more.
    return this.api.getFileLoadFileName(fileLoadOID).pipe(
      map((response) => response ?? ''),
      catchError(() => of(''))
    );
  }

  /**
   * Whether a version must be chosen before previewing, plus the dictionary number the
   * DictionaryVersions lookup has been primed for.
   */
  getFileLoadVersionRequirement(fileLoadOID: number): Observable<FileLoadVersionRequirement> {
    // No catchError on purpose. Falling back to "no version needed" would let the caller preview a
    // versioned file with VersionOID 0 and blame the server for the resulting failure; the error is
    // left to propagate so the modal can report it.
    return (
      this.api.getFileLoadVersionRequirement(fileLoadOID) as Observable<FileLoadVersionRequirementResponse>
    ).pipe(
      map((response) => {
        // Try Results wrapper first (standard pattern), fallback to direct property
        const data = response?.Results ?? response;
        return {
          DictionaryNumber: data?.DictionaryNumber ?? 0,
          IsVersioned: data?.IsVersioned === true,
          VersionLookupPrimed: data?.VersionLookupPrimed === true,
          VersionSelectionRequired: data?.VersionSelectionRequired === true,
          VersionVariableDefined: data?.VersionVariableDefined === true,
        };
      })
    );
  }

  /**
   * Dry-runs the file at a server-visible path. `versionOID` is 0 unless the version step collected
   * one. There is no upload step: legacy passes the path straight to `FileLoadProcessFile`
   * (SystemManager/FileLoad.vb:429) and the server does the reading.
   * Legacy: `PreProcessFile` (SystemManager/FileLoad.vb:411-467).
   */
  previewFileLoad(serverFilename: string, fileLoadOID: number, versionOID: number): Observable<FileLoadPreviewResult> {
    // Body typed by the generated `PreviewFileLoadRequest`; response by `FileLoadProcessFile`, which is
    // this method's own `FileLoadPreviewResult` plus `EndMessage` (the member tab 2 uses).
    return (
      this.api.previewFileLoad({
        FileLoadOID: fileLoadOID,
        ServerFilename: serverFilename,
        VersionOID: versionOID,
      }) as Observable<FileLoadProcessFile>
    )
      .pipe(
        map((response) => ({
          Code: response?.Code ?? '',
          Description: response?.Description ?? '',
          LastRecNum: response?.LastRecNum ?? 0,
          Message: response?.Message ?? '',
          Node: response?.Node ?? '',
          NumRecsLoaded: response?.NumRecsLoaded ?? 0,
          OK: response?.OK === true,
          ProcessDate: response?.ProcessDate ?? '',
          UserOID: response?.UserOID ?? 0,
        })),
        catchError(() =>
          of({
            Code: '',
            Description: '',
            LastRecNum: 0,
            Message: 'The file could not be previewed. No data was processed.',
            Node: '',
            NumRecsLoaded: 0,
            OK: false,
            ProcessDate: '',
            UserOID: 0,
          })
        )
      );
  }

  /**
   * Starts the production load. `code` must be the `Code` the preview returned — legacy never lets
   * the user supply it (SystemManager/FileLoad.vb:436-439, :556-580).
   */
  startFileLoad(serverFilename: string, code: string): Observable<boolean> {
    return (
      this.api.startFileLoad({ Code: code, ServerFilename: serverFilename }) as Observable<{ Success?: boolean }>
    ).pipe(
      map((response) => response?.Success === true),
      catchError(() => of(false))
    );
  }

  /**
   * Uploads a file from the browser to the server for Dictionary Data Load.
   * Returns the server file path for use in preview/process calls.
   */
  uploadFileLoad(
    file: File
  ): Observable<{ OK: boolean; ServerFilename: string; ClientFilename: string; FileSize: number }> {
    // The generated method builds the multipart body and sets the `originalFileName` header. The name is
    // still percent-encoded HERE, not left to the generated method: an HTTP header cannot carry non-ASCII,
    // so a file named with an accent or a space would otherwise throw in the browser before the request
    // left. The generated method sets whatever string it is handed, so encoding travels as before.
    return this.api.uploadFileLoadFileForm(file, encodeURIComponent(file.name)) as Observable<{
      OK: boolean;
      ServerFilename: string;
      ClientFilename: string;
      FileSize: number;
    }>;
  }

  /**
   * Cleans up a temp file after Dictionary Data Load processing.
   */
  cleanupFileLoad(serverFilename: string): Observable<{ OK: boolean }> {
    return this.api.cleanupFileLoadFile({ ServerFilename: serverFilename }) as Observable<{ OK: boolean }>;
  }

  // ---------------------------------------------------------------------------------------------
  // Tab 2 — Patient Data Load (engg-task 18.30, legacy SystemManager/PatDataBatchLoad.vb, LOAD)
  //
  // A different server family from tab 1 — PatLoadGetFilename / PatLoadProcessFile / PatLoadEndMessage
  // — reached through its own /patientdataload/* endpoints. Nothing here may be routed through a
  // fileload/* endpoint: the two tabs are gated by different function codes (LOAD vs FLOAD) and the
  // Cache message log records a different function name for each.
  //
  // SessionID is deliberately not a parameter on any of these: the server reads it from the bearer
  // token (this.Token.SessionId), so a client can never load against someone else's session.
  // ---------------------------------------------------------------------------------------------

  /**
   * Every interface a patient-data batch can be loaded into, each with its suggested filename and
   * the date it was last loaded.
   * Legacy: the `dicInterface` DictLookup over Dictionary.SysMgrInterfaceTypes_2019
   * (SystemManager/PatDataBatchLoad.vb:124).
   */
  getPatientDataInterfaces(): Observable<PatientDataInterface[]> {
    return this.api.getPatientDataInterfaces().pipe(
      map((response: DictLookupResults) =>
        this.dictRows(response).map((item) => ({
          Code: item.Code ?? '',
          Name: item.DisplayValue ?? '',
          OID: parseInt(item.OID ?? '', 10) || 0,
          SuggestedFilename: item.SuggestedFilename ?? '',
        }))
      ),
      catchError(() => of([] as PatientDataInterface[]))
    );
  }

  /**
   * Re-reads one interface's suggested filename and last-load date when the load dialog opens.
   * Legacy: `dicInterface_Validated` (SystemManager/PatDataBatchLoad.vb:428-453).
   *
   * No catchError on purpose — same reasoning as `getFileLoadVersionRequirement`. `LoadedToday` gates
   * the duplicate-load warning (D-5); defaulting it to false on an error would silently *skip* a
   * warning the user is required to acknowledge, so the error is left to propagate and the modal
   * refuses the load instead.
   */
  getPatientDataFileName(interfaceTypeOID: number): Observable<PatientDataFileNameInfo> {
    // Generated response model is `FileLoadGetFilename`; widened to read `LoadedToday` — see
    // {@link PatientDataFileNameInfoResponse} for why that member is read through a cast.
    return (
      this.api.getPatientDataFileName(interfaceTypeOID) as Observable<PatientDataFileNameInfoResponse>
    ).pipe(
      map((response) => {
        // Try Results wrapper first (standard pattern), fallback to direct property
        const data = response?.Results ?? response;
        return {
          Filename: data?.Filename ?? '',
          LastProcessDate: data?.LastProcessDate ?? '',
          LoadedToday: data?.LoadedToday === true,
        };
      })
    );
  }

  /**
   * Loads the batch file at a server-visible path. This is the load, not a dry run: legacy makes ONE
   * server call
   * (`PatLoadProcessFile`, SystemManager/PatDataBatchLoad.vb:334) and renders the outcome through
   * `PatLoadEndMessage` (:342).
   */
  processPatientDataLoad(serverFilename: string, interfaceTypeOID: number): Observable<PatientDataProcessResult> {
    // `ProcessPatientDataLoadRequest` in, `FileLoadProcessFile` out — the same generated response model as
    // tab 1's preview, and it does carry `EndMessage`, which is the member this tab renders.
    return (
      this.api.processPatientDataLoad({
        InterfaceTypeOID: interfaceTypeOID,
        ServerFilename: serverFilename,
      }) as Observable<FileLoadProcessFile>
    )
      .pipe(
        map((response) => ({
          Code: response?.Code ?? '',
          Description: response?.Description ?? '',
          EndMessage: response?.EndMessage ?? '',
          LastRecNum: response?.LastRecNum ?? 0,
          Message: response?.Message ?? '',
          Node: response?.Node ?? '',
          NumRecsLoaded: response?.NumRecsLoaded ?? 0,
          OK: response?.OK === true,
          ProcessDate: response?.ProcessDate ?? '',
          UserOID: response?.UserOID ?? 0,
        })),
        catchError(() =>
          of({
            Code: '',
            Description: '',
            // Legacy's own refusal wording (SystemManager/PatDataBatchLoad.vb:546) so a transport
            // failure reads the same way as a server-side refusal rather than as an empty dialog.
            EndMessage: 'Invalid file cannot be processed.',
            LastRecNum: 0,
            Message: 'Invalid file cannot be processed.',
            Node: '',
            NumRecsLoaded: 0,
            OK: false,
            ProcessDate: '',
            UserOID: 0,
          })
        )
      );
  }

  /**
   * Uploads a file from the browser to the server for Patient Data Load.
   * Returns the server file path for use in process calls.
   */
  uploadPatientDataFile(
    file: File
  ): Observable<{ OK: boolean; ServerFilename: string; ClientFilename: string; FileSize: number }> {
    // Percent-encoded here for the same reason as `uploadFileLoad` — see that method.
    return this.api.uploadPatientDataFileForm(file, encodeURIComponent(file.name)) as Observable<{
      OK: boolean;
      ServerFilename: string;
      ClientFilename: string;
      FileSize: number;
    }>;
  }

  /**
   * Cleans up a temp file after Patient Data Load processing.
   */
  cleanupPatientDataFile(serverFilename: string): Observable<{ OK: boolean }> {
    // Distinct generated method (`cleanupPatientDataFile`), distinct endpoint — NOT tab 1's
    // `cleanupFileLoadFile`, even though both take the same `CleanupFileLoadRequest` body. The two tabs are
    // gated by different function codes (LOAD vs FLOAD), which is the rule stated at the top of this block.
    return this.api.cleanupPatientDataFile({ ServerFilename: serverFilename }) as Observable<{ OK: boolean }>;
  }

  // ---------------------------------------------------------------------------------------------
  // Tab 3 — File Manager (engg-task 19.6, legacy Utilities/FileManager.vb, FM)
  //
  // Three function codes, not one: FM reads, FMI imports, FMD deletes/renames (legacy
  // Utilities/FileManager.vb:893-897). Each endpoint carries exactly the narrow code it needs, so a
  // read-only user reaching an import/delete/rename call gets a 403 from the server rather than
  // relying on the tab hiding the button.
  //
  // Folder is passed by NAME everywhere, because legacy does: it stores the combo's text and
  // re-parses it with [Enum].Parse on every operation (FolderChanged, :1065-1100).
  // ---------------------------------------------------------------------------------------------

  /**
   * One folder the File Manager tree may show.
   * Legacy: `GetFileFolders` (Utilities/FileManager.vb:929-999), which builds the flat combo. The
   * tree (divergence D-2) is composed client-side from `ParentName`.
   */
  getFileManagerFolders(): Observable<FileManagerFolder[]> {
    // The endpoint returns a bare `FileFolders[]` — a flat array of enum-member NAME strings
    // (Newtonsoft `StringEnumConverter`), already filtered server-side (None/Seeker/DataVision
    // removed). The generated model agrees: `FileFolders` is a string-union type, so the generated method's
    // `Array<FileFolders>` IS the `string[]` this used to declare by hand. The tree is flat here: legacy's
    // SMIDS-only visibility rule is sunsetted, so there is no `ParentName` metadata on the wire and every
    // folder is a root.
    return this.api.getFileManagerFolders().pipe(
      map((names) => (names ?? []).map((name) => ({ Name: `${name ?? ''}`, ParentName: '' }))),
      catchError(() => of([] as FileManagerFolder[]))
    );
  }

  /**
   * The files in one folder, optionally narrowed by legacy's Lookup box.
   *
   * `lookup` is passed to the SERVER, not applied here: legacy's Lookup is a server-side argument
   * (`MidasObj.Server.FolderGet(Folder, txtLookup.Text)`, :1011), and it is what decides whether the
   * folder's row cap is hit. Filtering client-side would silently change which files are returned.
   */
  getFileManagerFiles(folder: string, lookup: string): Observable<FileManagerFileList> {
    // Generated response model is `FileFolder` = `{ Name, Files: FileFolderItem[], MaxReached }`, and
    // `FileFolderItem` is `{ OID, Name, DateModified, DateModifiedDisplay, FileSize, FileSizeDisplay }`.
    // {@link FileManagerFileList} is a **projection over that**, not the wire shape: `Lookup`,
    // `StatusMessage`, `MaxReachedMessage`, `Extension`, `DateModifiedSort` and `IsMaxReachedPlaceholder`
    // have no counterpart in the generated model. `mapFileManagerFileList` already reads every field
    // defensively off `unknown`, so it is unchanged and nothing is lost either way — but the three status
    // strings the tab binds are NOT in the generated contract, which is worth settling in the WebAPI.
    return (this.api.getFileManagerFiles(folder, lookup ?? '') as Observable<FileFolder>).pipe(
      map((response) => this.mapFileManagerFileList(response, folder, lookup)),
      catchError(() =>
        of({
          Files: [],
          FolderName: folder ?? '',
          Lookup: lookup ?? '',
          MaxReached: false,
          MaxReachedMessage: '',
          StatusMessage: 'The file list could not be loaded.',
        })
      )
    );
  }

  /**
   * Does this folder already hold a file of this name — the pre-import question that decides whether
   * the "Confirm File Replace" prompt appears.
   * Legacy: `cFile = MidasObj.Server.FileInfoGet(info.Name, mCurrentFolder)` (:1315).
   *
   * No catchError on purpose. Reporting "does not exist" after a failed lookup would overwrite a
   * file the user was never asked about, so the error propagates and the caller abandons that file.
   */
  getFileManagerFileInfo(folder: string, filename: string): Observable<FileManagerFileInfo> {
    // Generated response model is `FileFolderItem`, which has **no `Exists`** — so the flag is read if the
    // server sends it and otherwise derived from the OID: `FileInfoGet` answers a miss with an empty item,
    // and a real file always has an OID. The derivation only ever runs when `Exists` is absent, so a server
    // that does send the flag still wins.
    return (
      this.api.getFileManagerFileInfo(folder, filename ?? '') as Observable<FileFolderItem & { Exists?: boolean }>
    ).pipe(
      map((response) => ({
        DateModifiedDisplay: response?.DateModifiedDisplay ?? '',
        Exists: response?.Exists === undefined ? (response?.OID ?? 0) > 0 : response.Exists === true,
        FileSizeDisplay: response?.FileSizeDisplay ?? '',
        Name: response?.Name ?? filename ?? '',
        OID: response?.OID ?? 0,
      }))
    );
  }

  /**
   * Whether a User Defined Report points at this file, i.e. whether delete/rename must be refused.
   * Legacy: `UserReportIsReferenced` (:1469-1474 for delete, :1772-1777 for rename), asked BEFORE the
   * confirmation prompt — which is why it is a separate call here too.
   *
   * No catchError: the same guard re-runs inside both commands, so a failed courtesy check must not
   * be read as "not referenced". The caller stops instead.
   *
   * Callers only ever check the boolean, so the response body is normalized to that regardless of
   * shape: a bare boolean body is read as-is, and a `{ IsReferenced, Message }` body is unwrapped. A
   * bare boolean body previously read as `response?.IsReferenced`, i.e. `undefined`, i.e. **never
   * referenced**, which would have waved through a delete legacy refuses.
   */
  getFileManagerReferenceCheck(folder: string, filename: string): Observable<boolean> {
    return (
      this.api.getFileManagerReferenceCheck(folder, filename ?? '') as Observable<FileManagerReferenceCheck | boolean>
    ).pipe(map((response) => (typeof response === 'boolean' ? response : response?.IsReferenced === true)));
  }

  /**
   * Exports one file's bytes.
   * Legacy: `btnExport_Click` (:1681) -> `ExportListViewFileItem` (:1225-1233) -> `ExportFile`
   * (:1235-1277). The browser owns the destination path, so only the bytes travel.
   *
   * Deliberately NOT `FileService.downloadFile`, which routes through the guest-accessible
   * `api/Core/file/download/{OID}` and names the download from `OriginalFilename` — a field legacy's
   * own imports never set (ServerFactory.vb:4404-4424). The FM-gated endpoint falls back to `Name`.
   *
   * **NOT ROUTED THROUGH THE GENERATED CLIENT.** No generated method sets `responseType`, so
   * `downloadFileManagerFile` there issues a JSON request; Angular would then try to parse the file's bytes
   * as JSON and fail. A binary download needs `responseType: 'blob'`, which only a direct call can set.
   */
  downloadFileManagerFile(fileOID: number): Observable<Blob> {
    const url = `${this.baseUrl}/api/SystemManager/filemanager/download/${fileOID}`;

    return this.http.get(url, { responseType: 'blob' });
  }

  /**
   * Imports one file into a folder. The caller loops its own selection, one call per file, because
   * legacy prompts and reports per file inside its own loop (`ImportFile`, :1279-1386).
   *
   * `replaceExisting` is the answer already collected from the replace prompt; the server refuses
   * rather than overwriting when it is false and a file of that name is present.
   *
   * **NOT ROUTED THROUGH THE GENERATED CLIENT**, for two independent reasons:
   *  - the generated `importFileManagerFileForm(file, originalFileName, folder, replace)` cannot send the
   *    `fileLastModified` header, and that header is the only way the workstation file's last-write time
   *    reaches the server at all (see below);
   *  - it names the flag **`replace`**, while this call sends **`replaceExisting`**. One of the two is wrong
   *    against `SystemManagerController`, and if it is this one the flag has been arriving as its default
   *    the whole time — i.e. every confirmed replace silently refused. Flagged rather than guessed: the
   *    WebAPI branch carrying these endpoints is not the one checked out here, so the parameter name could
   *    not be verified.
   */
  importFileManagerFile(folder: string, file: File, replaceExisting: boolean): Observable<FileManagerImportResult> {
    const url = `${this.baseUrl}/api/SystemManager/filemanager/import`;
    const formData = new FormData();
    formData.append('file', file, file.name);

    return this.http
      .post<FileManagerImportResult>(url, formData, {
        // `fileLastModified` exists because legacy reads FileInfo.LastWriteTime off the workstation
        // (ServerFactory.vb:4421) and the server cannot: only the browser knows it. Round-trip
        // format, matching the server's DateTimeStyles.RoundtripKind parse.
        headers: new HttpHeaders({
          originalFileName: file.name,
          fileLastModified: new Date(file.lastModified).toISOString(),
        }),
        params: { folder: folder ?? '', replaceExisting },
      })
      .pipe(
        map((response) => ({
          ErrorMessage: response?.ErrorMessage ?? '',
          FileSize: response?.FileSize ?? 0,
          Filename: response?.Filename ?? file.name,
          OID: response?.OID ?? 0,
          OK: response?.OK === true,
          StatusMessage: response?.StatusMessage ?? '',
        })),
        catchError(() =>
          of({
            ErrorMessage: 'The file could not be transferred to the server. It was not imported.',
            FileSize: 0,
            Filename: file.name,
            OID: 0,
            OK: false,
            StatusMessage: '',
          })
        )
      );
  }

  /**
   * Saves one local file into a folder by sending the caller-built `ServerClasses.FileItem` shape
   * directly — a straight wrap of `CacheFactory.FileSetFromObject(objFile, Folder)`
   * (Midas.Models/Server/ServerFactory.vb:4438), the same RPC legacy's own `FileSet` ends in once
   * `FileItemCreate` has read the local file (ServerFactory.vb:4404-4424: `Name`, `FileStream`,
   * `DateModified`). Legacy's WinForms client has direct disk access and reads that file itself;
   * here the BROWSER is what reads it (`file.arrayBuffer()`), because nothing server-side ever sees a
   * browser-local path — so `DateModified` is set here too, from `file.lastModified`, the only place
   * the local file's actual last-write time is visible at all. `Folder` travels as a header, matching
   * the WebAPI side, because the request body is the `FileItem` payload itself.
   *
   * The caller loops its own selection, one call per file, because legacy prompts and reports per
   * file inside its own loop (`ImportFile`, :1279-1386). No `replaceExisting` flag: like legacy's own
   * `FileSetFromObject`, this call is unconditional — the existence check and replace confirmation
   * are {@link getFileManagerFileInfo} and the caller's own dialog, both run BEFORE this.
   */
  fileSetFromObject(folder: string, file: File): Observable<FileManagerImportResult> {
    return from(file.arrayBuffer()).pipe(
      switchMap((buffer) => {
        // `FileItem.FileStream` is a .NET `Byte()`; Newtonsoft (de)serialises byte arrays as base64
        // strings, so the bytes are base64-encoded here rather than sent as a JSON number array.
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (const byte of bytes) {
          binary += String.fromCharCode(byte);
        }

        // Body typed by the generated `FileItem` model, and the generated method puts `folder` in the
        // `folder` HEADER — the same place this call always sent it, because the body is the payload.
        const body: FileItem = {
          Name: file.name,
          FileStream: window.btoa(binary),
          // Legacy: FileItemCreate sets `obj.DateModified = File.GetLastWriteTime(Filename).ToString`
          // (ServerFactory.vb:4421) — the WORKSTATION file's own last-write time, which only the
          // browser can see, in legacy's exact "M/D/YYYY H:MM:SS AM/PM" shape — see
          // {@link formatDateModified}.
          DateModified: this.formatDateModified(new Date(file.lastModified)),
        };

        return this.api.fileSetFromObject(body, folder ?? '') as Observable<FileManagerImportResult>;
      }),
      map((response) => ({
        ErrorMessage: response?.ErrorMessage ?? '',
        FileSize: response?.FileSize ?? 0,
        Filename: response?.Filename ?? file.name,
        OID: response?.OID ?? 0,
        OK: response?.OK === true,
        StatusMessage: response?.StatusMessage ?? '',
      })),
      catchError(() =>
        of({
          ErrorMessage: 'The file could not be transferred to the server. It was not imported.',
          FileSize: 0,
          Filename: file.name,
          OID: 0,
          OK: false,
          StatusMessage: '',
        })
      )
    );
  }

  /**
   * `"M/D/YYYY H:MM:SS AM/PM"` (local time) — legacy's own format, .NET's default en-US
   * `DateTime.ToString()` shape: month/day/hour un-padded, minutes/seconds zero-padded, 12-hour clock,
   * a space (not a comma) before the AM/PM suffix. Built manually rather than via `toLocaleString()`:
   * its locale-dependent comma before the time made the receiving IRIS routine
   * (`$$DTHDateTimeLogical^mmDate`) return null.
   */
  private formatDateModified(date: Date): string {
    const pad = (value: number): string => value.toString().padStart(2, '0');

    const month = date.getMonth() + 1;
    const day = date.getDate();
    const year = date.getFullYear();
    const hours24 = date.getHours();
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    const meridiem = hours24 < 12 ? 'AM' : 'PM';

    return `${month}/${day}/${year} ${hours12}:${minutes}:${seconds} ${meridiem}`;
  }

  /**
   * Deletes one file. Called once per selected row, mirroring legacy's `btnDelete_Click` loop over
   * `SelectedFileOIDs` (:1689-1698); the per-file confirmation stays in the component because legacy
   * asks per file, defaulting to No (:1477-1478).
   */
  deleteFileManagerFile(folder: string, oid: number, filename: string): Observable<FileManagerDeleteResult> {
    // The generated `DeleteFileManagerFileRequest` declares **only `OID`**. `Filename` and `Folder` are kept
    // on the body through a cast rather than dropped: they cost nothing if the server ignores them, and
    // removing a field a server might read is not a refactor — it is a behaviour change made blind. Same
    // reasoning on rename below.
    return (
      this.api.deleteFileManagerFile({
        Filename: filename,
        Folder: folder,
        OID: oid,
      } as DeleteFileManagerFileRequest) as Observable<FileManagerDeleteResult>
    ).pipe(
      map((response) => ({
        ErrorMessage: response?.ErrorMessage ?? '',
        IsReferenced: response?.IsReferenced === true,
        OK: response?.OK === true,
        StatusMessage: response?.StatusMessage ?? '',
      })),
      catchError(() =>
        of({
          ErrorMessage: 'The file could not be deleted.',
          IsReferenced: false,
          OK: false,
          StatusMessage: '',
        })
      )
    );
  }

  /**
   * Renames one file. Single-file by contract, as legacy is (`If Me.SelectedFileOID = 0 Then Exit
   * Sub`, :1766). Uniqueness is Cache's decision — legacy's own comment at :1815 says so.
   *
   * `NewName` (not `NewFilename`) in the body — it must match `RenameFileManagerFileRequest.NewName`
   * (SystemManagerController.cs), which in turn matches `CacheFactory.FileRename(OID, NewName)`'s own
   * parameter name (ServerFactory.vb:4324). A mismatched key here left `request.NewName` null
   * server-side, so every rename silently renamed to nothing and reported failure.
   */
  renameFileManagerFile(
    folder: string,
    oid: number,
    currentFilename: string,
    newFilename: string
  ): Observable<FileManagerRenameResult> {
    // `RenameFileManagerFileRequest` declares `OID` + `NewName`; `CurrentFilename`/`Folder` are retained for
    // the reason given on delete above. The generated model confirms the key really is `NewName`, which is
    // the mismatch documented in this method's own note.
    return (
      this.api.renameFileManagerFile({
        CurrentFilename: currentFilename,
        Folder: folder,
        NewName: newFilename,
        OID: oid,
      } as RenameFileManagerFileRequest) as Observable<FileManagerRenameResult>
    )
      .pipe(
        map((response) => ({
          ErrorMessage: response?.ErrorMessage ?? '',
          Filename: response?.Filename ?? currentFilename,
          IsReferenced: response?.IsReferenced === true,
          OK: response?.OK === true,
        })),
        catchError(() =>
          of({
            ErrorMessage: 'The file could not be renamed.',
            Filename: currentFilename,
            IsReferenced: false,
            OK: false,
          })
        )
      );
  }

  /**
   * Normalises one file-list response. Every field is defaulted because the WebAPI serialises with
   * `NullValueHandling.Ignore` — a null string is ABSENT from the JSON and arrives as `undefined`,
   * not `''`, and these values are bound straight into the template.
   */
  private mapFileManagerFileList(response: unknown, folder: string, lookup: string): FileManagerFileList {
    // Unwrap Results if present (standard API pattern)
    const data = (response as Record<string, unknown>)?.Results ?? response;

    return {
      Files: (((data as Record<string, unknown>)?.Files as unknown[]) ?? []).map((file: unknown) => {
        const f = file as Record<string, unknown>;
        const name = (f?.Name as string) ?? '';
        return {
          DateModifiedDisplay: (f?.DateModifiedDisplay as string) ?? '',
          DateModifiedSort: (f?.DateModifiedSort as string) ?? '',
          // `FolderGet` never populates this field server-side, so it always arrives empty — derived
          // from `Name` here instead (a server value, if one is ever sent, still wins). `openRow`
          // (file-manager.component.ts) needs a lower-case, dot-less extension to pass to
          // `FileViewerComponent`, which switches on exactly that shape.
          Extension: (f?.Extension as string) || this.deriveFileExtension(name),
          FileSize: (f?.FileSize as number) ?? 0,
          FileSizeDisplay: (f?.FileSizeDisplay as string) ?? '',
          IsMaxReachedPlaceholder: f?.IsMaxReachedPlaceholder === true,
          Name: name,
          OID: (f?.OID as number) ?? 0,
        };
      }),
      FolderName: ((data as Record<string, unknown>)?.FolderName as string) ?? folder ?? '',
      Lookup: ((data as Record<string, unknown>)?.Lookup as string) ?? lookup ?? '',
      MaxReached: (data as Record<string, unknown>)?.MaxReached === true,
      MaxReachedMessage: ((data as Record<string, unknown>)?.MaxReachedMessage as string) ?? '',
      StatusMessage: ((data as Record<string, unknown>)?.StatusMessage as string) ?? '',
    };
  }

  /** Lower-case, dot-less extension from a filename (`"Report.PDF"` -> `"pdf"`), or `''` if none. */
  private deriveFileExtension(name: string): string {
    const match = /\.([^.]+)$/.exec(name ?? '');
    return match ? match[1].toLowerCase() : '';
  }

  // ---------------------------------------------------------------------------------------------
  // Tab 4 — Interface Mapping (engg-task 18.33, legacy SystemManager/InterfaceDictMapping.vb, IFDM)
  // Tab 5 — Outbound Interface Export (engg-task 18.34, legacy .../OutboundInterfaceExport.vb, OUTB)
  //
  // Add each tab's methods as its own block below this comment, keeping the per-tab grouping — this
  // service is shared by all five tabs of the Files and Interfaces screen and is meant to be
  // extended, not replaced or forked.
  // ---------------------------------------------------------------------------------------------

  // ---------------------------------------------------------------------------------------------
  // Tab 4 — Interface Mapping (legacy SystemManager/InterfaceDictMapping.vb, function code IFDM)
  // ---------------------------------------------------------------------------------------------

  /**
   * The Facility Code and Dictionary No. boxes for the currently selected pair.
   * Mirrors legacy's two `_Validated` handlers (:625-657), which each read one code and leave the
   * other alone — hence both OIDs are optional and a 0 simply yields an empty code.
   *
   * The Dictionary No. this returns is load-bearing, not decoration: {@link
   * InterfaceMappingCodes.MIDICNum} is the key every subsequent Get/Save uses.
   */
  getInterfaceMappingCodes(facilityOID: number, dictionaryOID: number): Observable<InterfaceMappingCodes> {
    // Generated return type is `any` (no response schema in swagger), so the local interface stays as the
    // read shape.
    return (
      this.api.getInterfaceMappingCodes(facilityOID ?? 0, dictionaryOID ?? 0) as Observable<InterfaceMappingCodes>
    )
      .pipe(
        map((response) => ({
          DictionaryNumber: response?.DictionaryNumber ?? '',
          FacilityCode: response?.FacilityCode ?? '',
          MIDICNum: response?.MIDICNum ?? 0,
        })),
        catchError(() =>
          of({
            DictionaryNumber: '',
            FacilityCode: '',
            MIDICNum: 0,
          })
        )
      );
  }

  /**
   * The pair's existing mappings plus the dictionary the Midas Code column looks up.
   * Legacy: `LoadFormData` (:578-619) — one `InterfaceDictMappingGet` (:583) followed by
   * `DictionaryMIDICNumToEnum` (:608) to point the grid's DictLookup at the right dictionary.
   *
   * No `catchError` fallback to an empty list: an empty list is indistinguishable from "this pair has
   * no mappings yet", and that distinction decides whether the unmapped-codes checkbox auto-checks
   * (:598). The error is left to propagate so the caller can say so instead of silently defaulting.
   */
  getInterfaceDictMappings(facilityOID: number, midicNum: number): Observable<InterfaceDictMappingList> {
    // Generated return type is `any`. The generated `InterfaceDictMappings` model is deliberately NOT used
    // as the read type: it lacks `MidasCodeDictionary` and `ExistingMappingCount`, and both are load-bearing
    // here (the first points the grid's DictLookup at a dictionary, the second decides whether the
    // unmapped-codes checkbox auto-checks). It IS used for the save body below, where it matches exactly.
    return (this.api.getInterfaceDictMappings(facilityOID, midicNum) as Observable<InterfaceDictMappingList>).pipe(
      map((response) => ({
        DefaultUnmappedCodes: response?.DefaultUnmappedCodes === true,
        ExistingMappingCount: response?.ExistingMappingCount ?? 0,
        FacilityOID: response?.FacilityOID ?? facilityOID,
        Mappings: (response?.Mappings ?? []).map((row) => ({
          HISCode: row?.HISCode ?? '',
          MidasCode: row?.MidasCode ?? '',
          MidasDescription: row?.MidasDescription ?? '',
          MidasOID: row?.MidasOID ?? 0,
        })),
        MidasCodeDictionary: response?.MidasCodeDictionary ?? '',
        MIDICNum: response?.MIDICNum ?? midicNum,
      }))
    );
  }

  /**
   * Saves the whole mapping set for one pair. Whole-set by contract, not per row: legacy hands Cache
   * one `ServerClasses.InterfaceDictMappings` containing the entire grid and calls
   * `InterfaceDictMappingSet` once (:533-540). A row is removed by being absent from the next save,
   * which is why the legacy grid has no delete (`AllowDelete = False`, :234).
   */
  saveInterfaceDictMappings(request: InterfaceDictMappingSaveRequest): Observable<InterfaceDictMappingSaveResult> {
    // {@link InterfaceDictMappingSaveRequest} is member-for-member the generated `InterfaceDictMappings`
    // (`FacilityOID`, `MIDICNum`, `DefaultUnmappedCodes`, `Mappings[]` of
    // `InterfaceDictMappingsMapping` = HISCode/MidasCode/MidasDescription/MidasOID), so the body goes over
    // as the generated model and the hidden `MidasOID` column still round-trips.
    return (
      this.api.saveInterfaceDictMappings(request as InterfaceDictMappings) as Observable<InterfaceDictMappingSaveResult>
    ).pipe(
      map((response) => ({
        ErrorMessage: response?.ErrorMessage ?? '',
        OK: response?.OK === true,
      })),
      catchError(() =>
        of({
          ErrorMessage: 'The mappings could not be saved.',
          OK: false,
        })
      )
    );
  }

  // ---------------------------------------------------------------------------------------------
  // Tab 5 — Outbound Interface Export (legacy SystemManager/OutboundInterfaceExport.vb +
  // SystemManager/OutboundExportStatus.vb, function code OUTB)
  //
  // The export is asynchronous: `startOutboundExport` only *begins* it, and
  // `getOutboundExportStatus` is polled until `ProcessComplete` — exactly as legacy's
  // `tmrProcess` timer polls (OutboundExportStatus.vb:311-330).
  // ---------------------------------------------------------------------------------------------

  /**
   * The "Interface to Export" list.
   * Legacy: `OutboundInterfacesLoad(MidasObj.SessionID)` in `FormDataLoad` (:457) primes the
   * session-scoped node, and then the `dicInterface` DictLookup over `Dictionary.OutboundInterfaces`
   * (:156) reads it. **The order matters**, which is why this is a dedicated endpoint rather than a
   * generic `cm-dictionary` binding — the same reason tab 2 has `getPatientDataInterfaces`.
   */
  getOutboundInterfaces(): Observable<OutboundInterfaceItem[]> {
    return this.api.getOutboundInterfaces().pipe(
      map((response: DictLookupResults) =>
        this.dictRows(response).map((item) => ({
          Code: item?.Code ?? '',
          Name: item?.DisplayValue ?? '',
          OID: parseInt(item?.OID ?? '', 10) || 0,
        }))
      ),
      catchError(() => of([] as OutboundInterfaceItem[]))
    );
  }

  /**
   * The interface's "Last Date Exported", which is also the default for "Modified On or After".
   * Legacy: `dicInterface_Validated` → `OutboundInterfaceExportLast(dicInterface.Text)` (:676).
   */
  getOutboundExportLastDate(interfaceName: string): Observable<OutboundExportLastDate> {
    return this.api.getOutboundExportLastDate(interfaceName ?? '').pipe(
      map((response: string) => ({
        InterfaceName: interfaceName ?? '',
        LastExportedDate: response ?? '',
      })),
      catchError(() =>
        of({
          InterfaceName: interfaceName ?? '',
          LastExportedDate: '',
        })
      )
    );
  }

  /**
   * The interface's default export directory, used to prefill Directory.
   * Legacy: `dicInterface_Validated` → `OutboundInterfaceDefaultDirectory(.dicInterface.Text)`
   * (:678), assigned to `txtDirectory` at :703.
   */
  getOutboundExportDefaultDirectory(interfaceName: string): Observable<OutboundExportDefaultDirectory> {
    return this.api.getOutboundExportDefaultDirectory(interfaceName ?? '').pipe(
      map((response: string) => ({
        Directory: response ?? '',
        InterfaceName: interfaceName ?? '',
      })),
      catchError(() =>
        of({
          Directory: '',
          InterfaceName: interfaceName ?? '',
        })
      )
    );
  }

  /**
   * Starts the export. Legacy: `FormDataSave` → `DoExport` (:505, :796-816) →
   * `OutboundInterfaceExport(mOutBoundInterface, MidasObj.SessionID)` (OutboundExportStatus.vb:302).
   *
   * Returns "accepted", never "finished" — poll {@link getOutboundExportStatus} afterwards.
   *
   * **The generated `OutboundInterface` model is deliberately not used as the body type.** Swagger-codegen
   * renamed the interface-name member to `_Interface` because `Interface` is a reserved word — and a TS
   * interface carries no serialisation mapping, so an object keyed `_Interface` would go over the wire
   * keyed `_Interface` and `obi.Interface` (OutboundInterfaceExport.vb:488) would arrive null: an export of
   * nothing, reported as accepted. {@link OutboundExportRequest} keeps the real wire key and is sent
   * through a cast for exactly that reason.
   */
  startOutboundExport(request: OutboundExportRequest): Observable<OutboundExportStartResult> {
    return (
      this.api.startOutboundExport(request as unknown as OutboundInterface) as Observable<OutboundExportStartResult>
    ).pipe(
      map((response) => ({
        ErrorMessage: response?.ErrorMessage ?? '',
        OK: response?.OK === true,
      })),
      catchError(() =>
        of({
          ErrorMessage: 'The export could not be started.',
          OK: false,
        })
      )
    );
  }

  /**
   * One poll of the export in flight for this session.
   * Legacy: `OutboundInterfaceExportCheck(MidasObj.SessionID)` (OutboundExportStatus.vb:315).
   *
   * On error this resolves to `ProcessComplete: false`, i.e. "no answer yet" rather than
   * "finished with nothing" — the caller's poll budget, not this fallback, is what ends the wait.
   */
  getOutboundExportStatus(): Observable<OutboundExportStatus> {
    return this.api.getOutboundExportStatus().pipe(
      map((response: OutboundInterfaceExportResult) => ({
        ClientDirectory: response?.ClientDirectory ?? '',
        // The generated model types `Files` as `OutboundInterfaceExportedFile[]` (`{ FileName }` objects),
        // not `string[]` — the previous `response?.Files ?? []` would have handed the component objects
        // where it renders strings, producing a list of `[object Object]`. Both shapes are flattened here.
        Files: this.exportedFileNames(response?.Files),
        InterfaceType: response?.InterfaceType ?? '',
        NumberOfFiles: response?.NumberOfFiles ?? 0,
        ProcessComplete: response?.ProcessComplete === true,
        ServerDirectory: response?.ServerDirectory ?? '',
      })),
      catchError(() =>
        of({
          ClientDirectory: '',
          Files: [] as string[],
          InterfaceType: '',
          NumberOfFiles: 0,
          ProcessComplete: false,
          ServerDirectory: '',
        })
      )
    );
  }

  /**
   * Stamps today as the interface's "date files last created", after a completed export.
   * Legacy: `DoExport` (:806-810) — done only once the export dialog has finished and been
   * acknowledged, so a failed or abandoned export leaves the previous stamp alone.
   */
  setOutboundExportLastDate(request: OutboundExportSetLastRequest): Observable<OutboundExportSetLastResult> {
    // `SetOutboundExportLastDateRequest` is member-identical to {@link OutboundExportSetLastRequest}
    // (`InterfaceName`, `DateLastCreated`), and the generated method's return type confirms the endpoint
    // really does answer with a bare boolean — which is what the mapping below already assumed.
    return this.api.setOutboundExportLastDate(request).pipe(
      map((response) => ({
        DateLastCreated: '', // Server returns only bool, not an object with DateLastCreated
        ErrorMessage: '',
        OK: response === true,
      })),
      catchError(() =>
        of({
          DateLastCreated: '',
          ErrorMessage: 'The export completed, but the last-exported date could not be updated.',
          OK: false,
        })
      )
    );
  }

  /**
   * Downloads one exported file from the server.
   * Legacy: TransferFiles (SystemManager/OutboundExportStatus.vb:487-527).
   *
   * **NOT ROUTED THROUGH THE GENERATED CLIENT** — `responseType: 'blob'`, same reason as
   * {@link downloadFileManagerFile}.
   */
  downloadOutboundExportFile(filename: string): Observable<Blob> {
    const url = `${this.baseUrl}/api/SystemManager/outboundexport/download/${encodeURIComponent(filename)}`;

    return this.http.get(url, { responseType: 'blob' });
  }

  /**
   * The `Results.Dict` rows of a dictionary lookup, narrowed off `DictLookupResults.Results` (typed `any`
   * by the generator). One helper for the three lookups on this screen rather than an `any` walk in each.
   */
  private dictRows(response: DictLookupResults): DictLookupRow[] {
    return (response?.Results as { Dict?: DictLookupRow[] })?.Dict ?? [];
  }

  /**
   * Flattens the export's file list to names, accepting either wire shape — the generated
   * `OutboundInterfaceExportedFile[]` (`{ FileName }`) or a bare `string[]`. See
   * {@link getOutboundExportStatus} for why both are handled.
   */
  private exportedFileNames(files: OutboundInterfaceExportResult['Files'] | string[] | undefined): string[] {
    // Narrowed to ONE array type before mapping: `.map` over a union of two array types resolves to `any`,
    // which the repo's `no-unsafe-return` lint rejects — and rightly, since the element type is the whole
    // point here.
    const rows = (files ?? []) as Array<string | { FileName?: string }>;

    return rows.map((file) => (typeof file === 'string' ? file : file?.FileName ?? '')).filter((name) => name !== '');
  }
}
