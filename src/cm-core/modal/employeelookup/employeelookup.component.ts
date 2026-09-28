import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { Router } from '@angular/router';
import { NgSelectModule } from '@ng-select/ng-select';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { TableModule } from 'primeng/table';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { Dictionary, DictLookupResults, MidasFunctions } from 'projects/cm-midas-api';
import { Paging } from 'src/cm-model/public-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Dictionaries, DictionaryColumn, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SelectCaseComponent, SelectCaseRow } from 'src/cm-core/modal/selectcase/selectcase.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EmployeeHealthService,
  EncounterService,
  LockingService,
  OpenitemsService,
  WorkersCompensationService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** A single employee row rendered in the results grid. Only `OID` and `Name` are fixed — the component
 *  itself needs those (navigation and the NonPatientName case lookup); every other cell is whatever the
 *  Employees dictionary returned, keyed by its own column header (see `columnDefs`). */
export interface EmployeeLookupResult {
  OID: number;
  Name: string;
  [column: string]: string | number;
}

/** A results-grid column. Extends the shared `DictionaryColumn` (header/field/server pixel `width`)
 *  with `widthPercent` for the one column this lookup sizes as a share of the table rather than in
 *  server pixels — see `EmployeeLookupComponent.buildColumns`. */
export interface EmployeeLookupColumn extends DictionaryColumn {
  /** Width as a percentage of the table. Takes precedence over `width` when set. */
  widthPercent?: number;
}

/** A single existing case row resolved for a Workers Comp employee. Passed to the Select Case popup.
 *  IsSecured carries the server's sub-level-security flag (EpisodeLUResultsEpisode.IsSecured) through
 *  so the case can be gated — dropping it here is what let blocked users through (AB#1707222). */
export interface EmployeeCaseResult {
  OID: number;
  Date: string;
  FileNo: string;
  InjuryIllness: string;
  IsSecured: boolean;
}

/**
 * EmployeeLookupComponent is the dedicated employee-selection dialog for the employee-keyed Risk
 * forms (Workers Compensation 9.4, Employee Health 9.5). It is a first-class core lookup — a modern
 * standalone parallel to PatientlookupComponent — built new (OnPush, inject() DI, signals) rather
 * than launching a preset patient lookup.
 *
 * It reuses only the existing employee-search *services* (no new API), mirroring PatientLookup's
 * non-patient path (which is a pure dictionary lookup — it has no Recent tab):
 *   - Employee search:  DictionaryService.getDictionary(Employees, { FunctionCode }) — the same
 *                       Employees dictionary the in-form header selector / PatientLookup's non-patient
 *                       `cm-dictionary [functionCode]` uses (the web employee source), scoped by the
 *                       target function code.
 *   - Select Case:      CoreService.getEpisodes(functionCode, ... NonPatientName) — the non-patient
 *                       episode path PatientLookup uses for non-patients (WorkersComp.vb ShowEpisodes).
 *                       When an employee has >1 case the dedicated SelectCaseComponent popup is shown.
 *
 * It is function-code / dictionary driven (title, target route, and whether the case step applies)
 * so Employee Health (9.5) can reuse it unchanged (EH has no case step).
 */
@Component({
  selector: 'cm-core-employeelookup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // NgSelectModule/TooltipModule are needed directly — CmCoreModule imports but does not re-export them.
  imports: [CommonModule, FormsModule, CmCoreModule, TableModule, NgxSpinnerModule, NgSelectModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './employeelookup.component.html',
  styleUrls: ['./employeelookup.component.scss'],
})
export class EmployeeLookupComponent implements OnInit {
  private readonly modalRef = inject(BsModalRef);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly coreService = inject(CoreService);
  private readonly authService = inject(AuthenticationService);
  private readonly helpService = inject(HelpService);
  private readonly router = inject(Router);
  private readonly toastr = inject(ToastrService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly modalService = inject(BsModalService);
  private readonly openItemsService = inject(OpenitemsService);
  private readonly lockingService = inject(LockingService);
  private readonly encounterService = inject(EncounterService);
  private readonly wcService = inject(WorkersCompensationService);
  private readonly employeeHealthService = inject(EmployeeHealthService);
  private readonly spinner = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);

  /** Grid message while a fetch is in flight (initial load, search, or reset). */
  private static readonly SEARCHING_MESSAGE = 'Search underway, please wait...';
  /** Grid message when a search ran but matched nothing — the app-wide wording (as PatientLookup). */
  private static readonly NO_RESULTS_MESSAGE = 'No results found.';
  /** Grid message when the dictionary lookup itself fails. */
  private static readonly ERROR_MESSAGE = 'Error encountered while searching.';

  /** The care-management function this lookup targets — set by the caller (menu.service). Drives
   *  the modal title, the target route/function code, and whether the Select-Case step is shown. */
  cmFunction: CMFunction;

  // ---- view state (signals) ----
  readonly searching = signal(false);
  readonly results = signal<EmployeeLookupResult[]>([]);
  readonly selectedEmployee = signal<EmployeeLookupResult | null>(null);
  // ngOnInit fetches immediately (mirrors legacy's wildcard fetch), so the grid is always either
  // fetching or showing a completed result — there is no reachable "no criteria entered yet" state.
  readonly statusMessage = signal(EmployeeLookupComponent.SEARCHING_MESSAGE);
  readonly opening = signal(false);

  /** Server-side paging state for the results grid (mirrors DictLookupComponent). The Employees
   *  dictionary lookup returns a stateful WorkID cursor plus PageCount/CurrentPage; subsequent pages
   *  are fetched by that WorkID via DictionaryService.getBatch — the same paged endpoints the Payer
   *  Dictionary modal uses. Rendered by the first/prev/[input]/next/last pager in the template. */
  readonly paging = signal<Paging>({ TotalCases: 0, TotalBatches: 0, BatchNumber: 0, WorkID: 0, SelectedBatch: 0 });
  /** Guards the pager against re-fetching the page already displayed. */
  private currentPageView = 0;
  /** Page size for the results grid. Sent explicitly to the dictionary lookup so the sympl-paginator's
   *  client-computed page count (total / pageSize) matches the server's batch cursor (mirrors focus-search). */
  readonly pageSize = 20;

  /** Result-grid columns, built from the server's `ColumnHeaders`/`ColumnWidths` as DictLookupComponent
   *  does — the Employees dictionary decides which columns exist, so the grid must not hardcode them. */
  readonly columnDefs = signal<EmployeeLookupColumn[]>([]);

  // ---- search fields (mirrors the generic dictionary lookup: Begins With / Contains / Search By) ----
  /** "Begins With" term — sent as the leading part of `Input`. */
  dictBeginsWith = '';
  /** "Contains" term — appended to `Input` after Cache's `[` contains delimiter. */
  dictContains = '';
  /** Which column the search terms apply to — sent as `SearchColumn`. */
  dictSearchBy = 'Description';
  /** Search By options — the same pair every dictionary lookup offers (name or code). */
  readonly searchSelectors: readonly string[] = ['Description', 'Code'];
  /** WC-only incident/file number — resolves an employee directly, so it stays a separate field. */
  fileNo = '';

  // ---- p-table [(selection)] bridges to the signals above ----
  get selectedEmployeeModel(): EmployeeLookupResult | null {
    return this.selectedEmployee();
  }
  set selectedEmployeeModel(value: EmployeeLookupResult | null) {
    this.selectedEmployee.set(value);
  }

  ngOnInit(): void {
    // Legacy (DictionaryLookup.vb DoDictionaryLookUp -> frmExpandedDLU/frmDLUDropdown.GetResults)
    // fetches the Employees_7 dictionary with a wildcard ("?") BEFORE the lookup dialog is even shown,
    // so the grid always opens already populated with the full employee list. Mirror that here rather
    // than starting empty and waiting on a search.
    this.fetchEmployees();
  }

  /** The employees-dictionary this lookup searches (kept dictionary-driven for reuse by EH). */
  private get employeeDictionary(): Dictionary {
    return DictionaryEnum.Employees as unknown as Dictionary;
  }

  /** Whether the Select-Case step applies to this function (Workers Comp yes; Employee Health no). */
  get hasCaseStep(): boolean {
    return this.cmFunction?.FunctionCode === MidasFunctions.WKCPE || this.cmFunction?.FunctionCode === MidasFunctions.WKCPI;
  }

  /** The active function code for the target form (defaults to the caller's function code). */
  private get functionCode(): MidasFunctions {
    return this.cmFunction?.FunctionCode;
  }

  // NOTE (AB#1707222): sub-level security is enforced entirely inside the Select Case popup
  // (SelectCaseComponent — isBlocked/rowStyle/rowTooltip/confirm, which own the legacy "You do not have
  // security to open this episode." message and the read-only inquiry-function fallback). Every
  // non-empty case list reaches that popup (AB#1705800 removed the single-case fast path so the Add
  // pathway stays reachable), so there is no case-selection branch left here to gate — this component
  // only has to pass IsSecured and the function code through. Sub-level level 2 ("Episode display
  // blocked, no data access") is covered by the same popup gate, because allowLookupForSecuredEntry()
  // already returns false for level 2 (authentication.service.ts:923-937).
  //
  // Security is deliberately NOT enforced at the *employee* step: the Employees dictionary rows carry no
  // per-employee secured flag (DictLookupResults.Results is an untyped dictionary row — see
  // mapEmployeeRow), so there is nothing to filter the list on. Security lives on the episode/case, not
  // the employee, in both legacy (EpisodeLookup.vb:345-350) and the API (EpisodeLUResultsEpisode.IsSecured).

  /** Modal title — e.g. "Employee Lookup - Worker's Compensation". */
  get title(): string {
    const suffix = this.cmFunction?.LookupOptions?.LookupTitle || this.moduleLabel;
    return suffix ? `Employee Lookup - ${suffix}` : 'Employee Lookup';
  }

  private get moduleLabel(): string {
    if (this.hasCaseStep) {
      return 'Worker\'s Compensation';
    }
    if (this.functionCode === MidasFunctions.EMHE || this.functionCode === MidasFunctions.EMHI) {
      return 'Employee Health';
    }
    return this.cmFunction?.DisplayName?.replace(' Entry', '').replace(' Inquiry', '') ?? '';
  }

  /** Confirm is disabled until an employee row is selected. */
  get confirmDisabled(): boolean {
    return !this.selectedEmployee();
  }

  /** Search is disabled until at least one criterion is entered — the unfiltered list is already
   *  shown (initial load / Reset), so a Search with no criteria would just re-fetch the same thing. */
  get searchDisabled(): boolean {
    return !(this.dictBeginsWith?.trim() || this.dictContains?.trim() || (this.hasCaseStep && this.fileNo?.trim()));
  }

  /** Status-message styling, mirroring PatientLookup's getSearchStatusClass(): an in-flight/neutral
   *  message reads as `happy-text`, a no-match/error message as the bolder `unhappy-text`. */
  get searchStatusClass(): string {
    return this.statusMessage() === EmployeeLookupComponent.NO_RESULTS_MESSAGE ||
      this.statusMessage() === EmployeeLookupComponent.ERROR_MESSAGE
      ? 'unhappy-text'
      : 'happy-text';
  }

  // ---------------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------------

  /** Runs the employee search against the Employees dictionary (the web employee source). When a
   *  File No. (WC incident number) is entered, resolve the employee via getWorkersCompInfo instead
   *  (WorkersComp.vb WorkersCompIncInfoGet), matching the legacy launch-by-number path. */
  search(): void {
    // Guard the keyboard path too (Enter bypasses the disabled button) — never search with no criteria.
    if (this.searchDisabled) {
      return;
    }
    if (this.hasCaseStep && this.fileNo?.trim()) {
      this.searchByFileNo(this.fileNo.trim());
      return;
    }
    this.fetchEmployees(this.buildSearchQuery());
  }

  /** Fetches the Employees dictionary — with an `Input` when the user searched, or unfiltered (the
   *  legacy wildcard fetch, `DictionaryLookup.vb` `DoDictionaryLookUp`/`GetResults`, which substitutes
   *  `"?"` for an empty box and runs the same lookup before the dialog is shown) for the initial load. */
  private fetchEmployees(query = ''): void {
    this.searching.set(true);
    this.selectedEmployee.set(null);
    // Clear stale rows before the round-trip: the template shows the grid only while `results()` is
    // non-empty (otherwise the status message), so leaving old rows in place during a reset/re-fetch
    // would hide the "Search underway" message behind a stale, still-selectable grid.
    this.results.set([]);
    this.statusMessage.set(EmployeeLookupComponent.SEARCHING_MESSAGE);
    // First page — getDictionary paginates by default (PageSize from Config.DictLookupDefaultPageSize),
    // returning the WorkID cursor + PageCount/CurrentPage we capture in applyResults for the pager.
    // `SearchColumn` + `Input` are what DictLookupComponent.searchDictionary sends; `FunctionCode` stays
    // this component's own (WKCPE/WKCPI/EMHE/EMHI), which scopes the employee source.
    this.dictionaryService
      .getDictionary(this.employeeDictionary, {
        FunctionCode: this.functionCode,
        PageSize: this.pageSize,
        ...(this.dictSearchBy ? { SearchColumn: this.dictSearchBy } : {}),
        ...(query ? { Input: query } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.applyResults(response),
        error: () => {
          this.results.set([]);
          this.paging.set(this.emptyPaging());
          this.currentPageView = 0;
          this.statusMessage.set(EmployeeLookupComponent.ERROR_MESSAGE);
          this.searching.set(false);
        },
      });
  }

  /** Navigate to another page of the current employee search. Fetches by the server WorkID cursor
   *  (the same getBatch first/prev/next/page endpoints the Payer Dictionary modal uses) and re-renders
   *  the grid. Guards against re-fetching the page already shown. */
  loadBatch(action: 'next' | 'previous' | 'page', batchNumber: number): void {
    const paging = this.paging();
    if (!paging.WorkID || !batchNumber || batchNumber === this.currentPageView) {
      return;
    }
    this.searching.set(true);
    this.selectedEmployee.set(null);
    this.dictionaryService
      .getBatch(action, paging.WorkID, batchNumber)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.applyResults(response),
        error: () => this.searching.set(false),
      });
  }

  /** Bridges the sympl-paginator `paginate` event to the server-side batch cursor. The paginator emits
   *  a 1-based target page; fetch that batch by the WorkID cursor via loadBatch (mirrors focus-search). */
  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event.detail?.page;
    if (page) {
      this.loadBatch('page', page);
    }
  }

  /** Maps a dictionary-lookup response into the grid rows + paging state (shared by the initial
   *  search and page navigation). */
  private applyResults(response: DictLookupResults): void {
    // Columns come from the response, not the template, and are rebuilt per search so a dictionary
    // change is picked up without code changes.
    if (response?.ColumnHeaders?.length) {
      this.columnDefs.set(this.buildColumns(response.ColumnHeaders, response.ColumnWidths));
    }
    const rows = response?.ColumnHeaders?.length ? this.mapEmployeeRows(response) : [];
    this.results.set(rows);
    if (response?.WorkID) {
      this.paging.set({
        TotalCases: response.NumResults,
        TotalBatches: response.PageCount,
        BatchNumber: response.CurrentPage,
        WorkID: response.WorkID,
        SelectedBatch: response.CurrentPage,
      });
      this.currentPageView = response.CurrentPage;
    } else {
      this.paging.set(this.emptyPaging());
      this.currentPageView = 0;
    }
    this.statusMessage.set(rows.length ? '' : EmployeeLookupComponent.NO_RESULTS_MESSAGE);
    this.searching.set(false);
  }

  private emptyPaging(): Paging {
    return { TotalCases: 0, TotalBatches: 0, BatchNumber: 0, WorkID: 0, SelectedBatch: 0 };
  }

  /** Resolves an employee (and opens the record) from a WC incident/file number. */
  private searchByFileNo(fileNo: string): void {
    this.searching.set(true);
    this.wcService
      .getWorkersCompInfo(fileNo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => {
          this.searching.set(false);
          if (info?.EmployeeOID) {
            this.selectedEmployee.set({
              OID: info.EmployeeOID,
              Name: '',
              Code: info.EmployeeNumber ?? '',
            });
            // Launch-by-incident-number resolves the specific case OID too (WorkersComp.vb:3402
            // miWorkersCompOID = objWorkersCompInfo.OID), so open that exact case, not a new one.
            this.navigateToForm(info.EmployeeOID, info.OID ?? 0);
          } else {
            this.results.set([]);
            this.statusMessage.set(EmployeeLookupComponent.NO_RESULTS_MESSAGE);
          }
        },
        error: () => {
          this.searching.set(false);
          this.statusMessage.set(EmployeeLookupComponent.ERROR_MESSAGE);
        },
      });
  }

  /** Runs the search on Enter within any search field. */
  searchOnEnter(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.search();
    }
  }

  /** Resets the search fields and reloads the unfiltered employee list — mirrors the initial load
   *  (legacy's wildcard fetch), rather than leaving the grid empty after a reset. */
  resetSearch(): void {
    this.dictBeginsWith = '';
    this.dictContains = '';
    this.fileNo = '';
    this.fetchEmployees();
  }

  /** Builds the dictionary `Input` from the Begins With / Contains terms, as
   *  DictLookupComponent.buildSearchQuery does (dictlookup.component.ts:412-434): the Begins With term
   *  goes verbatim (Cache left-anchors it), the Contains term is prefixed with Cache's `[` contains
   *  delimiter. Both can combine — `Bell[marvin` = begins with "Bell" AND contains "marvin". The
   *  contains form is what makes a first-name search work: it is not left-anchored, so it matches
   *  anywhere in the indexed `Last,First` string. */
  private buildSearchQuery(): string {
    let searchQuery = '';
    if (this.dictBeginsWith?.trim()) {
      searchQuery += this.dictBeginsWith.trim();
    }
    if (this.dictContains?.trim()) {
      const contains = this.dictContains.trim();
      searchQuery += contains.startsWith('[') ? contains : `[${contains}`;
    }
    return searchQuery;
  }

  /** Display-only header overrides for this lookup. The Employees dictionary returns the generic
   *  dictionary headers ('Code'/'Description'); in an employee context they read as the employee's
   *  badge number and name, so relabel them. Keyed by the row key (`field`), not the raw header, so
   *  the override survives the 'Description' → 'Name' normalisation. Display only — the row key,
   *  `SearchColumn` value and the Search By options are untouched. */
  private static readonly COLUMN_LABELS: Readonly<Record<string, string>> = {
    Code: 'Emp. ID',
    Name: 'Name',
  };

  /** Share of the table given to the two columns whose dictionary width does not suit this grid, keyed
   *  by row key (`field`): Description is sized far wider than employee names need, while Dept. is too
   *  narrow and wraps onto two lines.
   *
   *  Deliberately only these two. The Employees dictionary decides which columns exist and how wide
   *  they are, so anything not listed here keeps the width it always had (server pixels, or none — see
   *  `buildColumns`) and a dictionary change needs no code change. */
  private static readonly COLUMN_WIDTH_PERCENTS: Readonly<Record<string, number>> = {
    Name: 35,
    Dept: 25,
  };

  /** Builds the grid columns from the server's `ColumnHeaders`/`ColumnWidths`, as
   *  DictLookupComponent.buildColumns does: strip punctuation from the header to get the row key (Cache
   *  names the DataTable columns after the header strings) and map 'Description' → 'Name'. A width of
   *  9999 means "no explicit width" and is left to the table.
   *
   *  Columns in COLUMN_WIDTH_PERCENTS are the exception: they carry `widthPercent` (a share of the
   *  table) instead of the server's pixel width. The table uses `table-layout: fixed` (see the scss) so
   *  those shares are honoured exactly and the unsized columns divide what is left evenly — the same
   *  outcome as DictLookup's "distribute the remainder across the 9999 columns" (dictlookup.component
   *  .ts:213-221), but left to the browser rather than measured off the DOM. Without fixed layout the
   *  browser re-derives widths from content and Name absorbs all the slack again. */
  private buildColumns(headers?: string[], widths?: number[]): EmployeeLookupColumn[] {
    return (headers ?? []).map((rawHeader, i) => {
      const field = this.logicalName(rawHeader.replace(/[^A-Za-z0-9_]/g, ''));
      const header = EmployeeLookupComponent.COLUMN_LABELS[field] ?? rawHeader;
      const widthPercent = EmployeeLookupComponent.COLUMN_WIDTH_PERCENTS[field];
      if (widthPercent) {
        return { header, field, widthPercent };
      }
      const width = widths?.length === (headers?.length ?? 0) && widths[i] < 9999 ? widths[i] : undefined;
      return width ? { header, field, width } : { header, field };
    });
  }

  /** Row keys use 'Name' where the dictionary header says 'Description' (parseDictionary normalises it). */
  private logicalName(header: string): string {
    return header === 'Description' ? 'Name' : header;
  }

  /** Maps the dictionary response into grid rows via the canonical `Dictionaries.parseDictionary`, so the
   *  row keys always line up with `columnDefs`. `Name` must be non-empty and match the server: the case
   *  lookup keys episodes by NonPatientName (loadCasesThenAdvance). */
  private mapEmployeeRows(response: DictLookupResults): EmployeeLookupResult[] {
    return (Dictionaries.parseDictionary(response) ?? []).map(
      (row) => ({ ...row, OID: Number(row.OID) || 0, Name: row.Name ?? '' }) as EmployeeLookupResult
    );
  }

  // ---------------------------------------------------------------------------
  // Recent
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------

  selectEmployee(row: EmployeeLookupResult): void {
    this.selectedEmployee.set(row);
  }

  // ---------------------------------------------------------------------------
  // Confirm / navigate
  // ---------------------------------------------------------------------------

  /** Confirm proceeds: for Workers Comp it resolves the employee's existing cases and branches
   *  (0 → new blank record, 1 → open that case directly, >1 → open the Select Case popup); for
   *  Employee Health (no case step) it navigates straight to the employee's record. */
  confirm(): void {
    if (this.opening()) {
      return;
    }

    const employee = this.selectedEmployee();
    if (!employee?.OID) {
      return;
    }

    if (this.hasCaseStep) {
      this.loadCasesThenAdvance(employee);
    } else {
      this.navigateToForm(employee.OID);
    }
  }

  /** Resolve the employee's existing WC cases (WorkersComp.vb ShowEpisodes → WorkersCompFormDataLoad)
   *  and branch: no cases → open a new blank record; exactly one → open it directly; more than one →
   *  open the dedicated Select Case popup and act on its result. */
  private loadCasesThenAdvance(employee: EmployeeLookupResult): void {
    const userOID = this.authService.getUser()?.OID ?? 0;
    this.searching.set(true);
    // Show the full-screen spinner while the case lookup is in flight (before the popup / navigation).
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Mirror legacy WorkersComp.vb:3035 `ShowEpisodes(0, dicEmplName.OID, FuncCode)`, which sends the
    // EMPLOYEE OID in the EncounterOID slot (PatientLookupSupport.vb:235,270 → DBParams.EncounterOID)
    // alongside NonPatientName. Passing 0 here (the old code) made the cache middle tier find no WC
    // cases every time, so we always fell through to WorkersCompOID 0 (a blank record).
    this.coreService
      .getEpisodes(this.functionCode, employee.OID, 0, userOID, 0, false, { NonPatientName: employee.Name })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const episodes = response?.Episodes ?? [];
          this.searching.set(false);
          this.spinner.hide();
          if (episodes.length === 0) {
            // No existing case — open a new blank record for the employee (case OID 0).
            this.navigateToForm(employee.OID);
          } else {
            // One or more existing cases — always show Select Case so the user can open
            // an existing case OR add a new one (mirrors legacy ShowEpisodes behaviour,
            // WorkersComp.vb:3035). Bypassing the modal for the single-case scenario
            // removed the Add pathway, which is bug AB#1705800.
            //
            // IsSecured must ride along so the popup can gate the secured rows instead of silently
            // opening them (AB#1707222). Because EVERY non-empty case list now goes through the popup,
            // its own gate (SelectCaseComponent.isBlocked / rowTooltip / confirm) is the only gate
            // needed here — there is no single-case fast path left to guard separately.
            this.openSelectCase(
              employee,
              episodes.map((ep) => ({
                OID: ep.OID ?? 0,
                Date: ep.Fields?.[0] ?? '',
                FileNo: ep.Fields?.[1] ?? '',
                InjuryIllness: ep.Fields?.[2] ?? '',
                IsSecured: ep.IsSecured ?? false,
              }))
            );
          }
        },
        error: () => {
          this.searching.set(false);
          this.spinner.hide();
          // No case list available — fall through to a new record for the employee.
          this.navigateToForm(employee.OID);
        },
      });
  }

  /** Opens the dedicated Select Case popup STACKED OVER this lookup (mirroring PatientLookup's
   *  openEpisodeSelection, which shows EpisodeselectComponent without hiding the patient lookup).
   *  On close: Confirm → open that case, Add → new blank case, Cancel → just dismisses the case
   *  popup and reveals this employee lookup again (does NOT abort the whole employee selection). */
  private openSelectCase(employee: EmployeeLookupResult, cases: EmployeeCaseResult[]): void {
    const modalOptions = Utilities.getModalOptions<SelectCaseComponent>(
      {
        cases: cases as SelectCaseRow[],
        employeeName: employee.Name,
        // The popup resolves its own sub-level-security gate from this function code.
        functionCode: this.functionCode,
      },
      'select-case-modal'
    );
    // Show the case popup ON TOP of this lookup (do NOT hide the lookup first). This keeps the
    // employee lookup underneath so Cancel/X on the case popup returns to it instead of aborting.
    const caseModal = this.modalService.show(SelectCaseComponent, modalOptions);
    // Subscribe to THIS modal's own onHidden (per-modal EventEmitter) rather than the shared
    // modalService.onHidden, so this handler fires only for the case popup, not the lookup behind it.
    const finishedSubscriber = caseModal.onHidden?.subscribe(() => {
      finishedSubscriber?.unsubscribe();
      const result = caseModal.content?.result;
      if (!result || result.action === 'cancel') {
        // Cancel / dismissed — leave the employee lookup open underneath (no navigation). The user
        // is back on the employee picker and can choose a different employee or cancel out entirely.
        return;
      }
      // 'add' opens a new blank case (OID 0); 'select' opens the chosen case. navigateToForm closes
      // this employee lookup (it passes this.modalRef to nav.navigate). A secured-but-viewable case
      // opens read-only via the inquiry function code (SelectCaseResult.useInquiryFunction).
      this.navigateToForm(
        employee.OID,
        result.action === 'select' ? result.caseOID ?? 0 : 0,
        result.action === 'select' && !!result.useInquiryFunction
      );
    });
  }

  /** Navigate to the target form for the resolved employee. For Workers Comp the caller also passes
   *  the selected case/episode OID (0 = new case); Employee Health is one-record-per-employee so it
   *  omits it. The case OID rides the Navigation episodeOID slot (see WorkersComp.GetRouteParams).
   *
   *  Employee Health has no case-selection step, so the record OID isn't known here — but Navigation's
   *  pre-navigation lock check keys on that OID (FeatureLevel.Episode -> lockCheckID = episodeOID).
   *  Passing 0 makes the check a no-op, so a record locked by another user opens silently read-only
   *  instead of announcing itself. Resolve the OID first (legacy EmplHealth.vb:3564 EmplHealthGetOID)
   *  so the existing lock check has something real to check.
   *
   *  When `secured` is true the record is only viewable read-only, so it is launched with the INQUIRY
   *  function code — the same over-ride episodeselect/patientlookup apply for secured episodes. */
  private navigateToForm(employeeOID: number, workersCompOID = 0, secured = false): void {
    if (!employeeOID) {
      return;
    }
    if (!this.hasCaseStep && !workersCompOID) {
      this.opening.set(true);
      this.employeeHealthService
        .getEmployeeHealthOID(employeeOID)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (employeeHealthOID) => this.runNavigation(employeeOID, employeeHealthOID ?? 0, secured),
          // A failed OID lookup must not block the launch — fall back to the previous behaviour.
          error: () => this.runNavigation(employeeOID, 0, secured),
        });
      return;
    }
    this.runNavigation(employeeOID, workersCompOID, secured);
  }

  /** Performs the actual Navigation call once the target record OID is known.
   * @param employeeOID the selected employee's OID (rides the patientOID slot)
   * @param recordOID the target record/case OID (rides the episodeOID slot; 0 = new)
   * @param secured true when sub-level security limits the record to read-only, so it must be launched
   *        with the INQUIRY function code instead of the entry one
   */
  private runNavigation(employeeOID: number, recordOID: number, secured = false): void {
    this.opening.set(true);
    const targetFunctionCode = secured
      ? this.authService.cmFunctions.getViewFromEdit(this.functionCode) || this.functionCode
      : this.functionCode;
    const nav = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    // Reopen (AB#1705458): Navigation.openMessage's own onHidden handler only acts on the 'oaro'
    // button (it navigates and calls Navigation.close(), which destroys this whole component) — the
    // Cancel path does neither, so nothing else ever clears `opening`, leaving Confirm permanently
    // disabled. Subscribe once, before the lock-check modal can appear, so *every* outcome (Not
    // Locked with no modal shown at all, Open as Read-Only, or Cancel) resets the flag. Registered
    // ahead of Navigation's own onHidden subscriber (added only once the modal actually opens), so it
    // always fires first; setting a signal after this component has already been destroyed (the
    // success/oaro paths) is a silent no-op.
    this.modalService.onHidden
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.opening.set(false));
    // WorkersComp route: /<base>/:FunctionCode/:EmployeeOID[/:WorkersCompOID] (EmployeeOID in the
    // patientOID slot, case OID in the episodeOID slot). GetRouteParams builds it from the map.
    // Employee Health's GetRouteParams ignores the episodeOID slot, so the resolved record OID only
    // feeds the lock check and never reaches the EH route.
    nav.navigate(targetFunctionCode, employeeOID, 0, recordOID, this.selectedEmployee()?.Name ?? '', null, this.modalRef);
  }

  // ---------------------------------------------------------------------------
  // Footer / misc
  // ---------------------------------------------------------------------------

  cancel(): void {
    this.modalRef.hide();
  }

  loadHelp(): void {
    this.helpService.loadHelpDocument('RiskManagement_WorkersComp');
  }
}
