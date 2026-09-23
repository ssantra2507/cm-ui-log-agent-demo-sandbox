import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Raw wire shapes for api/InterfaceStatus/*.
 *
 * Declared locally rather than imported from `projects/cm-midas-api` because the generated client is
 * produced by `projects/cm-midas-api/build.bat` (swagger-codegen against a running WebAPI) and must
 * never be hand-edited. Once the client is regenerated these interfaces can be replaced by the
 * generated models and the generated `InterfaceStatusService`; the public surface of this service does
 * not change. Same precedent as `src/cm-services/system-manager/system-manager.service.ts` and
 * `src/cm-services/reporting/file-structure-explorer.service.ts`.
 *
 * PascalCase members, deliberately: the WebAPI serialises with Newtonsoft using the default
 * (unchanged) member names, so the wire really does carry `IconColor`, not `iconColor`.
 */

/** One Cache area the screen can be pointed at. */
export interface InterfaceNamespace {
  /**
   * The **area code** (legacy `msAreaCode`, e.g. `DEV`) — the value every server call takes. Never send
   * {@link Name} to the API; it is a caption only.
   */
  Code: string;
  /** Display caption. */
  Name: string;
}

/** The area picker's payload. */
export interface InterfaceNamespaceList {
  Server: string;
  Namespaces: InterfaceNamespace[];
  /**
   * The namespace this session's own Cache connection is on. Used as the screen's default area,
   * standing in for the area Processor Status Monitor would have passed in — legacy Interface Status
   * has no picker because it can only be opened with an area already chosen.
   */
  SessionNamespace: string;
}

/** The live Link / Processor status strings. */
export interface InterfaceProcessorStatus {
  Link: string;
  Processor: string;
}

/** One transaction, as it appears in the tree. */
export interface InterfaceTransactionSummary {
  /** The transaction code — the only correct input to {@link InterfaceStatusService.getTransaction}. */
  Code: string;
  DisplayText: string;
  /**
   * Lower-cased server-side. Legacy's four legend colours are the whole domain:
   * `green` processed successfully · `yellow` problems in activity log · `red` rejected, no data
   * entered into MIDAS+ · `blue` requeued, delayed until the case is unlocked. **Anything else,
   * including empty, means unprocessed** — an empty string is a real state, not missing data.
   */
  IconColor: string;
}

/** One day's transactions under one interface. */
export interface InterfaceDay {
  /** Server-formatted date string. Never parsed — it is a caption and a group key. */
  Date: string;
  DTH: number;
  DisplayText: string;
  Total: number;
  Rejected: number;
  Txns: InterfaceTransactionSummary[];
}

/** One interface node. */
export interface InterfaceNode {
  Node: string;
  /** Gates the HL7 segment picker: a non-HL7 interface has no segments to search within. */
  IsHL7: boolean;
  DisplayText: string;
  Days: InterfaceDay[];
}

/** The ten search criteria, exactly as `ServerClasses.InterfaceSearch` carries them. */
export interface InterfaceSearchCriteria {
  /** Area code. Mandatory. */
  Namespace: string;
  /** The interface to narrow to, or empty for all. */
  SearchNode: string;
  Search1: string;
  Search2: string;
  /** `'OR'` (legacy default) or `'AND'`. Anything else is normalised to `OR` server-side. */
  Conditional: string;
  /** One of the nine legacy segments, or empty for none. */
  HL7Segment: string;
  /** `M/d/yyyy`. Optional. */
  StartDate: string;
  /** `M/d/yyyy`. Mandatory — legacy refuses the search without it. */
  EndDate: string;
  ProblemsOnly: boolean;
  RejectedOnly: boolean;
}

/**
 * The tree, filtered or not, plus the criteria echoed back.
 *
 * The echo is not redundant: legacy reads the criteria off the **returned** object into its own
 * controls after `InterfaceSearchGo`, so the server is the authority on what it actually searched.
 */
export interface InterfaceSearchResult extends InterfaceSearchCriteria {
  NumberOfTxnsFound: number;
  /**
   * The server's own truncation flag. Legacy words its message around a limit of 100 and **still
   * renders the tree** — the number is message text, never a value on the wire.
   */
  MaxLimitReached: boolean;
  Interfaces: InterfaceNode[];
}

/** One transaction's full detail — the legacy TransactionView window's whole payload. */
export interface InterfaceTransactionDetail {
  Code: string;
  Namespace: string;
  Node: string;
  PatientName: string;
  UniversalID: string;
  AccountNumber: string;
  FacilityName: string;
  EncounterType: string;
  Location: string;
  DateProcessed: string;
  TimeProcessed: string;
  /** True when the message is HL7 — legacy only offers the Raw/Segmented toggle for these. */
  IsHL7: boolean;
  /** Activity-log problem lines. Empty when {@link ProblemsExist} is false. */
  Problems: string[];
  ProblemsExist: boolean;
  /**
   * The raw message in chunks that concatenate with **no separator at all** (legacy's `Chr(10)` is
   * commented out at `TransactionView.vb:631`). Empty chunks are significant and must not be dropped.
   */
  RawData: string[];
  /** The same message in segments, joined with a **blank line** between each in legacy. */
  RawDataSeparated: string[];
}

/**
 * Data-access for the System Management → Interface Status screen (legacy
 * `SystemManager/InterfaceStatus.vb` plus its `SystemManager/TransactionView.vb` detail window).
 * Server side is `Midas.WebAPI/Controllers/InterfaceStatusController.cs`.
 *
 * Calls `HttpClient` directly rather than a generated `projects/cm-midas-api` service, because the
 * generated client has not been regenerated since these endpoints were added. Regeneration requires
 * `projects/cm-midas-api/build.bat` (swagger-codegen, needs Java and a WebAPI running locally); the
 * client is never hand-edited. When it is next regenerated, this service's method bodies delegate to
 * the generated `InterfaceStatusService` and nothing above changes.
 *
 * Errors are deliberately **not** swallowed (no `catchError(of(...))`): every call here feeds a
 * monitoring screen, and a failed poll rendered as an empty tree would read as "the queue is clear"
 * — the single most misleading thing this screen could show. The caller owns error presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class InterfaceStatusService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /**
   * Every area the screen can be pointed at, plus the session's own as the default.
   *
   * Has no legacy counterpart on this form, by design: legacy arrives from Processor Status Monitor
   * with `msAreaCode` already resolved, and the Angular screen is reachable from the mega menu with
   * nothing resolved.
   */
  getNamespaces(): Observable<InterfaceNamespaceList> {
    return this.http.get<InterfaceNamespaceList>(`${this.baseUrl}/api/SystemManager/interfacestatus/namespaces`);
  }

  /**
   * The unfiltered interface → day tree. Legacy `LoadBasicTree` → `InterfaceSearchBuildTree`.
   *
   * This is what the refresh timer re-polls — but only while **no search is active**. Legacy's
   * `TimerTick` gates the reload on `Not mbSearchMode` precisely so a tick never clobbers a search
   * result the user is reading.
   */
  getTree(areaCode: string): Observable<InterfaceSearchResult> {
    const url = `${this.baseUrl}/api/SystemManager/interfacestatus/tree?namespace=${encodeURIComponent(areaCode)}`;
    return this.http.get<InterfaceSearchResult>(url);
  }

  /**
   * The live Link / Processor strings. Legacy `Status()` → `InterfaceStatus`.
   *
   * Re-polled on **every** tick, unlike the tree — legacy re-reads these even while a search is
   * displayed, because they describe the interface engine rather than the result set.
   */
  getStatus(areaCode: string): Observable<InterfaceProcessorStatus> {
    const url = `${this.baseUrl}/api/SystemManager/interfacestatus/status?namespace=${encodeURIComponent(areaCode)}`;
    return this.http.get<InterfaceProcessorStatus>(url);
  }

  /**
   * Runs a filtered search. Legacy `PerformSearch` → `InterfaceSearchGo`.
   *
   * A POST despite being a read: the criteria are one ten-member object, exactly as legacy sends them,
   * and the result is neither cacheable nor bookmarkable in legacy either.
   */
  search(criteria: InterfaceSearchCriteria): Observable<InterfaceSearchResult> {
    return this.http.post<InterfaceSearchResult>(`${this.baseUrl}/api/SystemManager/interfacestatus/search`, criteria);
  }

  /**
   * One transaction's detail. Legacy `TransactionView.vb` → `InterfaceTxnGet(code, area)`.
   *
   * Both raw forms arrive from the server. Do **not** derive one from the other client-side: a
   * regex re-split cannot reproduce the server's own segment boundaries, and getting it wrong
   * silently misrepresents the message an interface analyst is diagnosing.
   */
  getTransaction(transactionCode: string, areaCode: string): Observable<InterfaceTransactionDetail> {
    const url =
      `${this.baseUrl}/api/SystemManager/interfacestatus/transaction` +
      `?transactionCode=${encodeURIComponent(transactionCode)}&namespace=${encodeURIComponent(areaCode)}`;
    return this.http.get<InterfaceTransactionDetail>(url);
  }
}
