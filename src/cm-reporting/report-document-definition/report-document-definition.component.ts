import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, take } from 'rxjs';
import { saveAs } from 'file-saver';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { AccessLogAction } from 'projects/cm-midas-api/model/accessLogAction';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { OpenComponent, PillParameter } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { GetDefaultAccessLog, PillEntity } from 'src/cm-model/public-api';
import { closePillEventData, OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportDocumentRow, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { PasswordEntryModalComponent } from '../document-definition-editor/components/password-entry-modal/password-entry-modal.component';
import { ReportDocumentDefinitionTestIds } from './report-document-definition.testids';
import {
  ImportReportDocumentComponent,
  ImportReportDocumentOutcome,
} from './import-report-document/import-report-document.component';
import {
  DuplicateReportDocumentComponent,
  DuplicateReportDocumentOutcome,
} from './duplicate-report-document/duplicate-report-document.component';
import { ReporTrackViewsComponent } from './reportrack-views/reportrack-views.component';
import {
  ReportDocumentListComponent,
  ReportDocumentRowActionEvent,
} from './report-document-list/report-document-list.component';

/** The three type chips. */
export type ReportDocumentFilter = 'ALL' | 'REPORT' | 'DOCUMENT';

/**
 * The landing chip — `REPORT`, not `ALL` (SUP: perceived load time). `loadList()` paints the Report rows
 * as soon as that lookup alone answers, before the Document one has even been issued, so the chip the user
 * lands on has to be the one whose data is ready first. A restored pill's own chip still wins.
 */
const DEFAULT_TYPE_FILTER: ReportDocumentFilter = 'REPORT';

/**
 * What the pill restores on re-open (3.2 / launch path 6).
 *
 * `extends PillEntity` is required, not cosmetic: `OpenComponent<S extends PillEntity>`
 * (`cm-core/classes/opencomponent.ts:20`) constrains its type parameter, and the base's `getStoredData()`
 * reads framework members (`ShowRules`, `DataLockID`) off the parsed session blob. A bare interface
 * fails to compile with TS2559.
 */
export interface ReportDocumentDefinitionPillState extends PillEntity {
  searchTerm: string;
  typeFilter: ReportDocumentFilter;
  pageNumber: number;
  sortField: string;
  sortOrder: number;
  cachedRows?: ReportDocumentRow[];
}

/**
 * Report & Document Definition (17.13) — legacy `SQLReporting/ReporTrack.vb`, function code `RPTRK`.
 *
 * The landing LIST plus Delete, Export, Import and Duplicate. Open / Create ▾ → Report definition open the
 * Report Definition editor (`src/cm-reporting/report-definition-editor/`); the Document designer (17.18) is
 * still a stub. Group definitions belong to 17.15.
 *
 * `FeatureLevel.System` ⇒ extends `OpenComponent`, not `ModuleComponent`: there is no patient/encounter
 * record, `lockCheckID` resolves to the constant `1`, and there is consequently no `cleanupPage(lockId)`
 * obligation. Modelled on 17.1's `user-report-definition.component.ts`, the closest sibling (same module,
 * same feature level, same landing-list shape).
 *
 * `ChangeDetectionStrategy.Default`, deliberately: `OnPush` here would strand the grid child's delayed row
 * publish (CF-032), exactly as documented on 17.1's host.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-app-report-document-definition',
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [CommonModule, NgxSpinnerModule, ReportDocumentListComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-document-definition.component.html',
  styleUrl: './report-document-definition.component.scss',
})
export class ReportDocumentDefinitionComponent
  extends OpenComponent<ReportDocumentDefinitionPillState>
  implements OnInit
{
  private route = inject(ActivatedRoute);
  private reportingService = inject(ReportingService);
  private authenticationService = inject(AuthenticationService);
  /**
   * `MenuService.openDefaultRouteFunction` is the same dispatcher the mega menu and the Favorites rail
   * use, so a traverse goes through one code path (pill reuse, feature-level lock check, development-status
   * gating) instead of a bare `router.navigate` that would bypass all three.
   */
  private menuService = inject(MenuService);
  private patientService = inject(PatientService);
  private toastService = inject(ToastNotificationService);
  private helpService = inject(HelpService);
  private accessLogService = inject(AccessLogService);
  private spinner = inject(NgxSpinnerService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = ReportDocumentDefinitionTestIds;

  readonly functionCode = signal<string>(MidasFunctions.RPTRK);

  /** The fetched union of the two dictionary sets. */
  readonly rows = signal<ReportDocumentRow[]>([]);

  /**
   * Three load states, never two. `AuthenticationGuard` checks only `isAuthenticated()`
   * (`cm-core/guards/authentication.guard.ts`) and no route in `cm-reporting.routes.ts` declares a feature
   * gate, so a hand-typed URL DOES mount this component for a user without `RPTRK` — the prime then
   * answers 401. Rendering that as "No results found." is the defect these two flags exist to prevent.
   */
  readonly loading = signal(false);
  readonly loadFailed = signal(false);

  // ---- The single filter predicate. It lives HERE, not in the grid, so the "N results" line and the
  // grid's row set are computed from one source of truth and cannot disagree.
  readonly searchTerm = signal('');
  readonly typeFilter = signal<ReportDocumentFilter>(DEFAULT_TYPE_FILTER);

  /**
   * What `filteredRows` actually reads. `searchTerm` updates on every keystroke (drives the box's own
   * `[value]`, so it must stay immediate), but re-filtering several thousand rows on every keystroke is
   * wasted work the user never sees individually — only the settled term matters. `onSearchChange` debounces
   * writes here; Enter/search-icon (`onSearch`), Clear (`onSearchCleared`) and pill restore all flush
   * immediately, so no explicit user action ever waits on the debounce.
   */
  private readonly debouncedSearchTerm = signal('');
  private searchDebounceHandle?: ReturnType<typeof setTimeout>;

  /** Restored view state handed down to the grid on first render. */
  readonly restoredPage = signal(1);
  readonly restoredSortField = signal('name');
  readonly restoredSortOrder = signal(1);

  private listPage = 1;
  private listSortField = 'name';
  private listSortOrder = 1;

  /**
   * `getDataToStore()` carries `cachedRows` — the FULL fetched set (thousands of rows for this list) — so
   * every `saveDataToSessionStorage()` call pays a `JSON.stringify` + `sessionStorage.setItem` of that whole
   * array. Called synchronously right after `rows.set()` (both a fresh `loadList()` and the grid's own
   * `viewStateChanged` emission on its first projection, which fires on a PILL RESTORE too, not just a fresh
   * load), that write was blocking the main thread for seconds AFTER the rows signal was already set — the
   * grid had the data but couldn't paint it until this finished (SUP: 5-8s to open from the mega menu or
   * switch pills back). Deferred one macrotask so the already-updated signals paint first.
   */
  private persistStateHandle?: ReturnType<typeof setTimeout>;

  /**
   * Deferred persist — for any write that happens while the user is still looking at this screen, so the
   * paint wins the race. NOT for the traverse path, which leaves immediately and must write synchronously
   * (`openDefinitionEditor`): there is no paint left to protect there, and a deferred write would land
   * after the component is gone.
   */
  private persistState(): void {
    if (this.persistStateHandle) {
      clearTimeout(this.persistStateHandle);
    }
    this.persistStateHandle = setTimeout(() => this.saveDataToSessionStorage(), 0);
  }

  /**
   * True from the start of a load until the FULL set (Reports *and* Documents) has landed —
   * `loadReportDocumentListProgressive()` emits the Report rows first so they can paint, so there is a
   * window where `rows()` is deliberately incomplete. Two things must respect it:
   *  - `listLoading`, so a chip with nothing to show yet says "Loading…" and not "No results found.";
   *  - `getDataToStore()`, which must never cache a partial set as if it were the whole list.
   */
  private readonly rowsPartial = signal(false);

  readonly filteredRows = computed<ReportDocumentRow[]>(() => {
    const term = this.debouncedSearchTerm().toLowerCase().trim();
    const chip = this.typeFilter();
    return this.rows().filter((row) => {
      // Search is NAME-ONLY, deliberately: matching the Type column too would make the chip redundant and
      // let a search for "document" return every document row.
      if (term && !(row.name ?? '').toLowerCase().includes(term)) {
        return false;
      }
      if (chip === 'REPORT') {
        return row.reportType === 'ReporTrack Report';
      }
      if (chip === 'DOCUMENT') {
        return row.reportType === 'ReporTrack Document';
      }
      return true;
    });
  });

  /** The "N results" line between the toolbar and the grid — the FILTERED count, not the fetched total. */
  readonly resultCount = computed(() => this.filteredRows().length);
  readonly resultCountLabel = computed(() =>
    this.resultCount() === 1 ? '1 result' : `${this.resultCount()} results`
  );

  /**
   * What the grid and the "N results" line actually read, rather than `loading()` directly.
   *
   * The Report rows now paint before the Document lookup has even been issued, so `loading()` is already
   * false while `rows()` is still missing every document. On the REPORT chip that is exactly the win we
   * want; but a user who clicks DOCUMENT (or ALL, in a document-only system) inside that window would be
   * told "No results found." for a set that is still in flight — the same lie D-17's three load states
   * exist to prevent. So an EMPTY filtered set still reads as loading until the full set has landed; a
   * non-empty one never does, which is what keeps the fast path fast.
   */
  readonly listLoading = computed(() => this.loading() || (this.rowsPartial() && this.filteredRows().length === 0));

  // ---- Permission gates.
  //
  // Each resolves the code that governs the ACTION (CF-026): `FSE` for the File Structure Explorer traverse, `RTKI`
  // / `RTKE` / `RTKD` for Import / Export / Delete, and `RPTRK` for Open and Duplicate, which legacy runs under the
  // form's own code. Absent permission HIDES the affordance — it is never rendered disabled.
  //
  // `(code, true, false, false, false)` matches the cm-reporting convention
  // (`user-report-processing.component.ts:452`): no worklist OR (this screen has no worklist launch path),
  // no edit-from-view expansion (none of these codes has a view variant), and no `isFunctionSupported`
  // narrowing — `RTKI`/`RTKE`/`RTKD` are action-level codes with no `functionList` entry of their own.
  readonly canOpenFileStructureExplorer = signal(false);
  readonly canOpenDefinition = signal(false);
  readonly canImport = signal(false);
  readonly canExport = signal(false);
  readonly canDelete = signal(false);
  /** `SQLVM` gates both the Views button and view delete — legacy `ReporTrackUtilities.vb:642-646`, `:1015-1032`. */
  readonly canMaintainViews = signal(false);
  /**
   * Open and Duplicate are gated on `RPTRK` (user decision 2026-09-28: ReporTrack actions use the RTK* or RPTRK family,
   * never `RPD`). Legacy opens a definition under the form's own `RPTRK`, and Duplicate — which has no legacy
   * counterpart — maps to legacy Save As on an unedited saved report, enabled by form state alone under `RPTRK`
   * (`ReporTrack.vb:8322-8515`); `ProcessUserAccess` (`:8893-8899`) gates only Import/Export/Delete/Rename. The
   * endpoint behind Duplicate carries the same `RPTRK` gate.
   */
  readonly canDuplicate = computed(() => this.canOpenDefinition());

  constructor(
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    protected router: Router
  ) {
    super(openItemsService, modalService, router);
  }

  ngOnInit(): void {
    this.functionCode.set(this.route.snapshot.params.FunctionCode || MidasFunctions.RPTRK);

    // CF-030 — BOTH clears. A `FeatureLevel.System` screen has no patient and no non-patient context, and
    // leaving either behind makes the next patient-scoped screen open against a stale header.
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();

    this.resolvePermissions();
    this.initializePill();

    // Cached rows (if any) painted instantly from initializePill(). Only force a fresh load when there's
    // nothing cached yet, or an editor wrote since the rows were cached. Editors set two flags at every
    // save/rename/delete call site: `markReportDocumentListStale` (sessionStorage, survives the editor's
    // separate route — AB#1779232, otherwise a saved Tracer/Last Modified never reaches the list) and
    // `reportDocumentListDirty` (an in-memory signal for a same-session pill switch). Checking only one
    // would leave the other set but never consumed.
    const stale = this.reportingService.isReportDocumentListStale();
    const dirty = this.reportingService.reportDocumentListDirty();
    if (dirty) {
      this.reportingService.reportDocumentListDirty.set(false);
    }
    if (this.rows().length === 0 || stale || dirty) {
      this.loadList(stale || dirty);
    }
  }

  private resolvePermissions(): void {
    this.canOpenFileStructureExplorer.set(this.hasCode(MidasFunctions.FSE));
    this.canOpenDefinition.set(this.hasCode(MidasFunctions.RPTRK));
    this.canImport.set(this.hasCode(MidasFunctions.RTKI));
    this.canExport.set(this.hasCode(MidasFunctions.RTKE));
    this.canDelete.set(this.hasCode(MidasFunctions.RTKD));
    this.canMaintainViews.set(this.hasCode(MidasFunctions.SQLVM));
  }

  private hasCode(code: MidasFunctions): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false, false);
  }

  private initializePill(): void {
    const pillParams: PillParameter = {
      Name: 'Report & Document Definition',
      Description: '',
      Route: `/reporting/report-document-definition/${this.functionCode()}`,
      componentKey: this.functionCode(),
    };
    const foundPill = this.getOrInitializePill(pillParams);
    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.searchTerm.set(storedData.searchTerm ?? '');
        this.debouncedSearchTerm.set(storedData.searchTerm ?? '');
        this.typeFilter.set(storedData.typeFilter ?? DEFAULT_TYPE_FILTER);
        this.listPage = storedData.pageNumber || 1;
        this.listSortField = storedData.sortField || 'name';
        this.listSortOrder = storedData.sortOrder || 1;
        this.restoredPage.set(this.listPage);
        this.restoredSortField.set(this.listSortField);
        this.restoredSortOrder.set(this.listSortOrder);

        // Restore cached rows if available
        if (storedData.cachedRows && storedData.cachedRows.length > 0) {
          this.rows.set(storedData.cachedRows);
          this.loading.set(false);
        }
      }
    }

    // CF-005 — the footer only EMITS pill-close; nothing happens unless this component subscribes and
    // runs the close path itself.
    this.openItemsService.pillCloseEvent
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: closePillEventData) => {
        if (event?.id === this.footerItemIndex) {
          this.closePill();
        }
      });

    // A pending search debounce must not fire a `set()` on a signal whose component has already gone,
    // and a pending deferred persist must not write state back for a pill that has since been closed
    // (`closePill` → `purgeSelf`). Anything that genuinely needs to survive the teardown writes
    // synchronously instead — see `openDefinitionEditor`.
    this.destroyRef.onDestroy(() => {
      if (this.searchDebounceHandle) {
        clearTimeout(this.searchDebounceHandle);
      }
      if (this.persistStateHandle) {
        clearTimeout(this.persistStateHandle);
      }
    });
  }

  /**
   * No lock release here, unlike 17.1's close path: `FeatureLevel.System` takes no record lock, so there is
   * no `LockID` to hand back — the pill teardown is the whole contract.
   */
  private closePill(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**
   * Load the list. The prime lands before either lookup and a failed prime surfaces as an error, so a
   * user without `RPTRK` sees the "unable to load" copy rather than an empty grid.
   *
   * `loadReportDocumentListProgressive()` (not `loadReportDocumentList()`) — the landing opens on the
   * REPORT chip, so the first emission (Report rows only) is already enough to paint it; the Document
   * lookup runs afterwards and a second emission merges both sets in, same union as before. So `next`
   * runs TWICE here, and the difference matters: the first run is a deliberately partial set, so the
   * "this refresh is finished" bookkeeping (`clearReportDocumentListStale`, and letting
   * `getDataToStore()` bank the rows) must wait for the emission that says otherwise. Doing it on the
   * first emission would mark the list fresh while it was still missing every document — and if the
   * user traversed in that window, the partial set would be cached as the whole list and never
   * re-fetched.
   *
   * Driven off the emission's own `partial` flag rather than the stream's `complete`: `takeUntilDestroyed`
   * completes the stream on teardown too, so a `complete` handler would run — and bank a partial set —
   * every time the user navigated away mid-load.
   * @param forceFresh If true, bypasses cache and forces a fresh API call
   */
  loadList(forceFresh = false): void {
    // If not forcing a fresh load and we have cached data, use it
    if (!forceFresh && this.rows().length > 0) {
      return;
    }

    this.loading.set(true);
    this.rowsPartial.set(true);
    this.loadFailed.set(false);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .loadReportDocumentListProgressive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (chunk) => {
          this.rows.set(chunk?.rows ?? []);
          this.rowsPartial.set(!!chunk?.partial);
          this.loading.set(false);
          this.spinner.hide();
          this.persistState();
          if (!chunk?.partial) {
            // The full union has landed, so an editor's write has now actually been honoured.
            this.reportingService.clearReportDocumentListStale();
          }
        },
        error: () => {
          this.rows.set([]);
          this.loadFailed.set(true);
          this.loading.set(false);
          // Must clear, or `listLoading` would stay true on an empty set and render "Loading…" over the
          // top of the D-17 failure copy for good.
          this.rowsPartial.set(false);
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to load report & document definitions.');
        },
      });
  }

  // ---- Toolbar

  /**
   * `sympl-search-box` emits `symplvalue` as a `CustomEvent`, but the same handler is reachable with a
   * plain string or a native input event, so all three shapes are normalised before filtering.
   *
   * No `noInvalidCacheCharacters()` here and no character-set filtering of rows: the term is never sent to
   * the server (the whole set is already in memory) so there is nothing for a Cache-character rule to
   * protect, and rejecting characters would silently hide rows whose names contain them.
   */
  onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail as string;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchTerm.set(value ?? '');
    this.persistState();

    // Debounced: `filteredRows` re-filters the whole in-memory set on every write to `debouncedSearchTerm`,
    // so a keystroke-driven update here waits for a pause in typing. `onSearch`/`onSearchCleared`/restore all
    // flush immediately, so no explicit action is ever delayed by this.
    if (this.searchDebounceHandle) {
      clearTimeout(this.searchDebounceHandle);
    }
    const settled = this.searchTerm();
    this.searchDebounceHandle = setTimeout(() => this.debouncedSearchTerm.set(settled), 200);
  }

  /** `search` already fires on Enter, and the predicate is live, so this flushes the debounce and persists state. */
  onSearch(): void {
    if (this.searchDebounceHandle) {
      clearTimeout(this.searchDebounceHandle);
      this.searchDebounceHandle = undefined;
    }
    this.debouncedSearchTerm.set(this.searchTerm());
    this.persistState();
  }

  /** `sympl-search-box` emits `clear` but NOT `search`, so the term must be reset explicitly. */
  onSearchCleared(): void {
    if (this.searchDebounceHandle) {
      clearTimeout(this.searchDebounceHandle);
      this.searchDebounceHandle = undefined;
    }
    this.searchTerm.set('');
    this.debouncedSearchTerm.set('');
    this.persistState();
  }

  onFilterChange(filter: ReportDocumentFilter): void {
    this.typeFilter.set(filter);
    this.persistState();
  }

  /**
   * Cross-connection to File Structure Explorer (legacy `btnFSE`, `ReporTrack.vb:801`) — CF-026: the
   * traverse carries the TARGET's code `FSE`, never `RPTRK`, and goes through the shared dispatcher.
   *
   * No save-before-traverse gate: this surface persists nothing, so there is no dirty state to lose.
   */
  openFileStructureExplorer(): void {
    this.markTraversal();
    this.menuService.openDefaultRouteFunction({
      DisplayName: 'File Structure Explorer',
      FunctionCode: MidasFunctions.FSE,
      ClickAction: 'openDefaultRouteFunction',
    });
  }

  /** Views (`SQLVM`) — list + delete dialog; legacy `ReporTrackUtilities` Views radio. */
  openViews(): void {
    const modalOptions = Utilities.getModalOptions<ReporTrackViewsComponent>(
      { canDelete: this.canMaintainViews() },
      'reportrack-views-dialog'
    );
    this.modalService.show(ReporTrackViewsComponent, modalOptions);
  }

  /**
   * Import (`RTKI`) — opens the import dialog. The button's `RTKI` gate is unchanged; the two endpoints
   * behind the dialog are gated on the same code server-side, so a user who never sees the button cannot
   * reach the import by any other route either.
   *
   * The dialog emits ONLY on a server-acknowledged import (CF-008): Cancel, the X and a backdrop dismiss
   * emit nothing, so there is no path on which this refreshes the list or claims success for an abort.
   */
  onImport(): void {
    const modalOptions = Utilities.getModalOptions<ImportReportDocumentComponent>(
      {},
      'modal-dialog-centered import-report-document-dialog'
    );
    const modalRef = this.modalService.show(ImportReportDocumentComponent, modalOptions);
    modalRef.content?.imported
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((outcome: ImportReportDocumentOutcome) => this.afterImport(outcome));
  }

  /**
   * Report the outcome and re-fetch.
   *
   * The re-fetch is not cosmetic: the two dictionary sets this list unions are session-scoped
   * (`primeReportDocumentLookups`), so a freshly imported definition is absent from them until the prime
   * runs again — `loadList()` re-primes first, which is exactly what makes the new row appear.
   *
   * `UnresolvedElements` is a PARTIAL success: the definition IS stored, so it is reported as a warning
   * with the element list and the list still refreshes — never as an error.
   */
  private afterImport(outcome: ImportReportDocumentOutcome): void {
    const entity = outcome.isDocument ? 'Document' : 'Report';
    if (outcome.unresolvedElements.length) {
      this.toastService.genericToast(
        outcome.message || `${entity} imported with unresolved elements.`,
        outcome.unresolvedElements.join(', '),
        'warning'
      );
    } else {
      this.toastService.genericToast(`${outcome.importedAs} has been imported.`, '', 'success');
    }
    // AB#1770391 — a partial import is still stored, so both branches are audited.
    this.logReportDocumentAction(AccessLogAction.Create, outcome.importedAs);
    this.loadList(true); // Force fresh load after import
  }

  /**
   * Duplicate (`RPTRK`) — opens the copy-name confirm dialog. No legacy counterpart; the endpoint behind it
   * carries the same `RPTRK` gate, so a user who never sees the button cannot reach it another way.
   */
  private onDuplicate(row: ReportDocumentRow): void {
    const modalOptions = Utilities.getModalOptions<DuplicateReportDocumentComponent>(
      { source: row },
      'modal-dialog-centered duplicate-report-document-dialog'
    );
    const modalRef = this.modalService.show(DuplicateReportDocumentComponent, modalOptions);
    modalRef.content?.duplicated
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((outcome: DuplicateReportDocumentOutcome) => this.afterDuplicate(outcome));
  }

  /** The re-fetch re-primes the session-scoped dictionary sets, which is what makes the copy appear. */
  private afterDuplicate(outcome: DuplicateReportDocumentOutcome): void {
    const entity = outcome.isDocument ? 'Document' : 'Report';
    if (outcome.unresolvedElements.length) {
      // PARTIAL success — the copy IS stored, so this is a warning and the list still refreshes.
      this.toastService.genericToast(
        outcome.message || `${entity} duplicated with unresolved elements.`,
        outcome.unresolvedElements.join(', '),
        'warning'
      );
    } else {
      this.toastService.genericToast(
        `${outcome.sourceName} has been duplicated as ${outcome.duplicatedAs}.`,
        '',
        'success'
      );
    }
    // AB#1770391 — the copy is a new definition, audited as a Create under its new name.
    this.logReportDocumentAction(AccessLogAction.Create, outcome.duplicatedAs);
    this.loadList(true); // Force fresh load after duplicate
  }

  // ---- Create menu
  //
  // Two options, matching the two dictionary sets this list unions. Legacy's third ReporTrack type
  // (Linked Document) is deliberately absent — it never appears in this list either.
  readonly createMenuItems: ISymplMenuItem[] = [
    { key: 'report', text: 'Report definition', icon: 'si-file-text' },
    { key: 'document', text: 'Document definition', icon: 'si-file-text' },
  ];

  readonly createMenuVisible = signal(false);
  /**
   * `sympl-tiered-menu` has no `[visible]`/`[target]` inputs (unlike `sympl-contextual-menu`) — it is
   * driven imperatively via `toggle(target)` on the element, so the anchor is resolved from this ref
   * rather than a bound signal.
   */
  private readonly createMenuRef = viewChild<ElementRef<HTMLElement & { toggle(target: HTMLElement): Promise<void> }>>(
    'createMenu'
  );

  onCreateMenuToggle(event: Event): void {
    this.createMenuRef()?.nativeElement.toggle(event.currentTarget as HTMLElement);
  }

  onCreateMenuOpened(): void {
    this.createMenuVisible.set(true);
  }

  /** Alloy emits `menuClose` for both an outside click and Escape, so this is the only close path needed. */
  onCreateMenuClosed(): void {
    this.createMenuVisible.set(false);
  }

  onCreateOptionSelected(event: Event): void {
    const key = (event as CustomEvent<string | number>).detail;
    this.createMenuVisible.set(false);
    this.openDefinitionEditor(key === 'document' ? 'Document' : 'Report');
  }

  // ---- Grid

  onRowAction(event: ReportDocumentRowActionEvent): void {
    switch (event.action) {
      case 'open':
        this.openDefinitionEditor(
          event.row?.reportType === 'ReporTrack Document' ? 'Document' : 'Report',
          event.row
        );
        break;
      case 'duplicate':
        this.guardProtectedDocument(event.row, () => this.onDuplicate(event.row));
        break;
      case 'export':
        this.exportRow(event.row);
        break;
      case 'delete':
        this.guardProtectedDocument(event.row, () => this.confirmDelete(event.row));
        break;
    }
  }

  /**
   * One row's protected/encrypted check at a time, PER ROW — a rapid double-click on the same row's
   * Duplicate/Delete must not queue a second status check (and so a second password modal, and on success
   * a second Duplicate dialog / delete-confirm) stacked behind the first.
   */
  private readonly guardedRowsInFlight = new Set<string>();

  /**
   * AB#1794499 — Duplicate and Delete must not run against a protected or encrypted document without the
   * user re-entering its password first (legacy never checked either for delete, `ReporTrackUtilities.vb:1312`,
   * but duplicating/deleting sensitive content silently is the defect here).
   *
   * Reports have no Word body, so neither concept applies to them — `proceed` runs SYNCHRONOUSLY and
   * immediately for a report row, deliberately not routed through the async check below at all: a report
   * can never be protected or encrypted, so the two extra round trips the check needs would be pure waste
   * on every single report Duplicate/Delete.
   */
  private guardProtectedDocument(row: ReportDocumentRow, proceed: () => void): void {
    if (row.reportType !== 'ReporTrack Document') {
      proceed();
      return;
    }
    if (this.guardedRowsInFlight.has(row.name)) {
      return;
    }
    this.guardedRowsInFlight.add(row.name);
    void this.verifyProtectedDocumentAccess(row)
      .then((allowed) => {
        if (allowed) {
          proceed();
        }
      })
      .finally(() => this.guardedRowsInFlight.delete(row.name));
  }

  /**
   * `getDocumentDefinition(name, true)` — INQUIRY MODE: without it this call IS the edit-lock acquisition
   * (`ReporTrackDocumentDefinitionGet`'s own contract), which would leave a stray lock on every single
   * Duplicate/Delete click, never released, since this path never reaches the editor's own lock-release
   * lifecycle.
   *
   * FAILS CLOSED on an error from either call: this check exists specifically to require a password before
   * a protected/encrypted document is duplicated or deleted, so answering "proceed" when we could not even
   * determine whether it IS protected/encrypted would silently defeat the entire guard on every network
   * hiccup — exactly the kind of gap AB#1794499 is about closing, not a corner case to shrug off. A
   * genuinely plain, unprotected, unencrypted document (the common case) still needs no prompt at all.
   */
  private async verifyProtectedDocumentAccess(row: ReportDocumentRow): Promise<boolean> {
    let report: ReporTrackReport | null;
    try {
      const loaded = await firstValueFrom(this.reportingService.getDocumentDefinition(row.name, true));
      report = loaded?.Document?.Report ?? null;
    } catch {
      this.toastService.ErrorToast(`Unable to verify whether ${row.name} is protected or encrypted. Please try again.`);
      return false;
    }
    if (!report) {
      // No such document any more — let the real Duplicate/Delete call surface that properly.
      return true;
    }
    const isProtected = !!report.IsProtected;
    let isEncrypted: boolean;
    try {
      const body = await firstValueFrom(this.reportingService.getDocumentBody(row.name, report.ReportStyle ?? 2));
      isEncrypted = !!body?.IsEncrypted;
    } catch {
      if (isProtected) {
        // Already know enough to act on regardless of encryption status — proceed with what IS known.
        return this.verifyProtectionPassword(report);
      }
      this.toastService.ErrorToast(`Unable to verify whether ${row.name} is encrypted. Please try again.`);
      return false;
    }
    if (!isProtected && !isEncrypted) {
      return true;
    }
    if (isEncrypted) {
      return this.verifyEncryptionPassword(row.name, report.ReportStyle ?? 2);
    }
    return this.verifyProtectionPassword(report);
  }

  /**
   * The real, server-verified check (D2b) — the same "Enter its password to open it" round trip the
   * document editor runs when opening an encrypted body, just without mounting the editor to show it.
   * A failed check (network error) is treated as an unverifiable attempt, not a wrong password, so it gets
   * the "unable to verify" wording rather than "Password is not correct." on retry.
   */
  private verifyEncryptionPassword(name: string, style: number): Promise<boolean> {
    return this.askPasswordUntilVerified(
      'Password',
      `This document is password-encrypted. Enter its password to continue:\n${name}`,
      async (password) => {
        const result = await firstValueFrom(this.reportingService.openEncryptedDocumentBody(name, style, password));
        return !(result?.IsEncrypted && !result.DocxBase64);
      },
      'Unable to verify the password. Please try again.'
    );
  }

  /**
   * Word's edit-protection password is a property of the live DOCX, checked by the document editor's own
   * iframe (`rtd:checkProtectionPassword`) — not reachable from this list, which never loads a document
   * body. Verified here against the stored `ProtectPassword` instead, the best available check outside the
   * editor. A document whose protection was set somewhere its metadata was never updated to match would not
   * be caught by this — opening it in the editor remains the authoritative check.
   */
  private verifyProtectionPassword(report: ReporTrackReport): Promise<boolean> {
    const expected = (report.ProtectPassword ?? '').trim();
    return this.askPasswordUntilVerified(
      'Password',
      `This document is protected. Enter its password to continue:\n${report.Name ?? ''}`,
      (password) => Promise.resolve(password.trim() === expected)
    );
  }

  /**
   * One modal instance for the whole attempt, however many tries it takes — `verifyBeforeClose` on
   * `PasswordEntryModalComponent` is what keeps it open: a wrong password shows the error INLINE in the
   * same dialog (`showError`) instead of closing it and opening a fresh one just to display the same
   * message, which read as the whole dialog flickering shut and reappearing for one continuous attempt.
   * `entered` fires once per OK click here — deliberately not `take(1)`, since this one instance can submit
   * more than once — manually torn down once `onHidden` settles this method's own Promise.
   */
  private askPasswordUntilVerified(
    title: string,
    prompt: string,
    verify: (password: string) => Promise<boolean>,
    verifyErrorText = 'Unable to verify the password. Please try again.'
  ): Promise<boolean> {
    return new Promise((resolve) => {
      let verified = false;
      const ref = this.modalService.show(
        PasswordEntryModalComponent,
        Utilities.getModalOptions<PasswordEntryModalComponent>(
          { title, prompt, verifyBeforeClose: true },
          'modal-dialog-centered dde-password-dialog'
        )
      );
      const content = ref.content;
      const enteredSub = content?.entered
        ?.pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((password: string) =>
          verify(password).then(
            (ok) => {
              if (ok) {
                verified = true;
                content.close();
              } else {
                content.showError('Password is not correct.');
              }
            },
            () => content.showError(verifyErrorText)
          )
        );
      ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        enteredSub?.unsubscribe();
        resolve(verified);
      });
    });
  }

  /**
   * Full port of legacy `ReporTrackUtilities.btnDelete_Click`'s report/document branch
   * (`ReporTrackUtilities.vb:1321-1370`): check for an associated SQL view FIRST (`:1322-1326`), pick the
   * matching one of the two confirm messages, then delete (`:1332-1343` / `:1351-1369`) and reload the
   * list so the row is gone.
   */
  private confirmDelete(row: ReportDocumentRow): void {
    this.reportingService
      .reportDocumentHasAssociatedView(row)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (hasAssociatedView) => this.showDeleteConfirm(row, hasAssociatedView),
        // A failed check must not silently skip the confirm — fall back to the NO-VIEW message, which is
        // the safer of the two (it never claims a view will be removed).
        error: () => this.showDeleteConfirm(row, false),
      });
  }

  private showDeleteConfirm(row: ReportDocumentRow, hasAssociatedView: boolean): void {
    const entityLabel = row.reportType === 'ReporTrack Document' ? 'document' : 'report';
    const message = hasAssociatedView
      ? `You are about to delete ${row.name}.\n\nThere is a view associated with this ${entityLabel} that will be deleted and \nany User Report Processing entries using this ${entityLabel} will also be deleted.\n\nThis action cannot be undone.\n\nAre you sure you wish to proceed?`
      : `You are about to delete ${row.name}.\nAny User Report Processing entries using this ${entityLabel} will also be deleted.\nThis action cannot be undone.\n\nAre you sure you wish to proceed?`;
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value mutates anything; a dismiss leaves `value` unset.
      if (messageRef?.content?.value !== 'Yes') {
        return;
      }
      this.deleteRow(row);
    });
  }

  private deleteRow(row: ReportDocumentRow): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .deleteReportDocument(row)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result.Deleted) {
            this.toastService.genericToast(
              result.Message || `${row.name} has been deleted.`,
              '',
              'success'
            );
            // AB#1770391 — audited only once the server confirms the delete.
            this.logReportDocumentAction(AccessLogAction.Delete, row.name);
            this.loadList(true); // Force fresh load after delete
          } else {
            this.spinner.hide();
            this.toastService.ErrorToast(result.Message || `${row.name} has NOT been deleted.`);
          }
        },
        error: () => {
          this.spinner.hide();
          this.toastService.ErrorToast(`${row.name} has NOT been deleted.`);
        },
      });
  }

  /**
   * AB#1770391 — writes the Access/Audit log row for a landing action (Import, Duplicate, Delete). This screen
   * extends `OpenComponent`, so it has no `ModuleComponent.accessLogAdd`; it posts the same one-shot entry+exit
   * pair Group reports use (`user-report-processing.component.ts`): an entry log, then an exit log carrying the
   * entry's id as `OID` — the server's "LogID > 0 means exit" contract (`AccessLogService.setAccessLogAction`).
   *
   * Shaped like `accessLogAdd`'s RPTRK branch: a system-level definition, so only `FunctionCode` and
   * `ReportName` are set and every patient/encounter field keeps its 0/empty default.
   *
   * Deliberately NOT piped through `takeUntilDestroyed`: closing the pill right after the action must not
   * cancel the audit POST in flight (the AB#1731676 race described on `ModuleComponent.logAccessOnSave`).
   * Both requests are single-emission HTTP calls, so nothing is left subscribed.
   * @param action Create for an import/duplicate, Delete for a delete
   * @param reportName the definition's name as stored (the new name for an import/duplicate)
   */
  private logReportDocumentAction(action: AccessLogAction, reportName: string): void {
    const buildLog = (isEntry: boolean, logID = 0) => {
      const log = GetDefaultAccessLog();
      log.Action = action;
      log.FunctionCode = this.functionCode() as MidasFunctions;
      log.ReportName = reportName ?? '';
      log.EntryLog = isEntry;
      log.DataSaved = !isEntry;
      log.OID = logID;
      log.DataDeletedUsingFunction = !isEntry && action === AccessLogAction.Delete;
      return log;
    };

    this.accessLogService.addAuditLog(buildLog(true)).subscribe({
      next: (accessLogID) => {
        if (accessLogID && accessLogID > 0) {
          this.accessLogService.addAuditLog(buildLog(false, accessLogID)).subscribe({
            error: (err) => console.error('Error adding audit log', err),
          });
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /** Legacy `ReporTrackUtilities.ReportExport` (`:670-711`) — downloads the row as `<name>.xml`. */
  private exportRow(row: ReportDocumentRow): void {
    this.reportingService
      .exportReportDocument(row)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (item) => {
          const blob = ReportDocumentDefinitionComponent.toBlob(item?.FileStream ?? '');
          if (!blob) {
            this.toastService.ErrorToast(`Unable to export ${row.name}`, 'The server returned no file content.');
            return;
          }
          saveAs(blob, `${row.name}.xml`);
        },
        error: () => this.toastService.ErrorToast(`Unable to export ${row.name}`, 'Please try again.'),
      });
  }

  /** `FileItem.FileStream` is base64 — same decode as `crystal-file-maintenance.component.ts`'s `toBlob`. */
  private static toBlob(base64: string): Blob | null {
    if (!base64) {
      return null;
    }
    try {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: 'application/xml' });
    } catch {
      return null;
    }
  }

  /**
   * The Create Definition editor — the single target of BOTH the Create menu and a row's name/Open action,
   * as in the design: creating and opening land on the same surface, blank or populated.
   *
   * **This deliberately no longer traverses to User Report Definition (`RPD`).** That was wrong, not just
   * imprecise: 17.1 is a *different* legacy screen (the Crystal/SQL report-definition list), it has no
   * record slot on its route (`user-report-definition/:FunctionCode`), and it opens on its own landing
   * list — so a row click left the user on an unrelated list with their selection silently discarded.
   *
   * **Report** rows and Create ▾ → Report definition now open the Report Definition editor
   * (`report-definition-editor`, §6 Phase 1). It is a sub-page of THIS function, not a sibling form: legacy's
   * landing and editor are one form (`SQLReporting/ReporTrack.vb`) under `RPTRK`, so the editor runs under the
   * same code, reached by route with the landing marked as the traversal source (the in-module precedent is
   * `indicator-landing` → `profile-details`). `MenuService.openDefaultRouteFunction` cannot carry the report —
   * it navigates with all-zero OIDs (`menu.service.ts:482`) — and `RPTRK`'s `CMFunctionsTree` entry already
   * routes to this landing. The record lock is taken by the editor's own load (`Get^mmReporTrack`), so no
   * pre-navigation lock check is skipped.
   *
   * **Document** rows and Create ▾ → Document definition open the Document Definition editor (plan 17.18).
   */
  private openDefinitionEditor(type: 'Report' | 'Document', row?: ReportDocumentRow): void {
    // Document rows / Create ▾ → Document definition open the Document Definition editor (17.18), same mechanism.
    const editor = type === 'Document' ? 'document-definition-editor' : 'report-definition-editor';
    const base = `/reporting/${editor}/${this.functionCode()}`;
    const route = row?.name ? `${base}/${encodeURIComponent(row.name)}` : base;
    // Synchronous, NOT `persistState()`: this navigates away immediately, so there is no paint left for a
    // deferred write to get out of the way of — and a deferred one would be cancelled by the teardown.
    this.saveDataToSessionStorage();
    this.markTraversal();
    this.router.navigate([route]);
  }

  onListViewStateChanged(state: { pageNumber: number; sortField: string; sortOrder: number }): void {
    this.listPage = state.pageNumber;
    this.listSortField = state.sortField;
    this.listSortOrder = state.sortOrder;
    this.persistState();
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('ReporTrack_RPTRK');
  }

  /** No lock is taken — `FeatureLevel.System` resolves `lockCheckID` to a constant, not a record OID. */
  protected override get dataLockId(): number {
    return null;
  }

  protected getDataToStore(): ReportDocumentDefinitionPillState {
    return {
      searchTerm: this.searchTerm(),
      typeFilter: this.typeFilter(),
      pageNumber: this.listPage,
      sortField: this.listSortField,
      sortOrder: this.listSortOrder,
      // Left undefined while the Document half is still in flight: a re-open restores `cachedRows` and
      // then SKIPS the fetch (`ngOnInit`), so caching the Report-only set would strand this pill with
      // the documents permanently missing.
      cachedRows: this.rowsPartial() ? undefined : this.rows(),
    };
  }
}
