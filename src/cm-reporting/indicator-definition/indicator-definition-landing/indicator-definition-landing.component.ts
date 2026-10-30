import { CommonModule } from '@angular/common';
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  DictLookupResults,
  IndicatorDefinitionService,
  MidasFunctions,
  SmarTrackRulesSaveResponse,
  SmarTrackRuleType,
} from 'projects/cm-midas-api';
import { Observable, of, Subject } from 'rxjs';
import { catchError, finalize, map, switchMap } from 'rxjs/operators';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { ListingPageComponent } from 'src/cm-core/layout/listing-page/listing-page.component';
import {
  ListingPageEvent,
  ListingPaging,
  ListingRowMenuItem,
  ListingSort,
} from 'src/cm-core/layout/listing-page/listing-page.types';
import { MessageAction, MessageButtonType } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  INDICATOR_CREATE_TYPES,
  INDICATOR_DELETE_CONFIRM_MSG,
  INDICATOR_DELETE_RATE_CONFIRM_MSG,
  IndicatorDefinitionLandingStorageEntity,
  IndicatorListRow,
  ManualIndicatorDraft,
} from 'src/cm-model/indicator-definition';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService, SmarTrackDefinitionAccessSession } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { ManualIndicatorModalComponent } from '../manual-indicator-modal/manual-indicator-modal.component';
import {
  ALL_STATUSES_KEY,
  ALL_TYPES_KEY,
  askIndicatorMessage,
  buildIndicatorSearch,
  INDICATOR_LIST_COLUMNS,
  INDICATOR_LIST_DEFAULT_PAGE_SIZE,
  INDICATOR_LIST_DICT,
  INDICATOR_LIST_PAGE_SIZES,
  INDICATOR_STATUS_FILTER_OPTIONS,
  INDICATOR_TYPE_FILTER_OPTIONS,
  indicatorListParameters,
  indicatorTypeHasStatus,
  isManualIndicatorRow,
  IndicatorListFilters,
  stashIndicatorCopySource,
  stashIndicatorPreLoad,
  toIndicatorRows,
} from './indicator-definition-listing';
import { IndicatorDefinitionLandingTestIds } from './indicator-definition-landing.testids';

const HELP_KEY = 'SmarTrackReporting_IndicatorRuleDefn';

/** One read of the listing: a new lookup (search / size change / refresh), or a page of the current one. */
interface ListRequest {
  kind: 'search' | 'page';
  page: number;
}

/**
 * Indicator Definition (STDF) landing — the indicator **listing** (15.10b) plus the 15.10a Create ▾ menu.
 *
 * Replaces legacy's "Indicator to Edit:" `DictLookup` popup (`IndicatorRuleDefn.vb:236-285`) with a
 * `cm-listing-page` over the same `DictLookupExecute`: DictNum `SmarTrackRules_136`, Filter `IndicatorDefnList` (+ `FilterParameter` `TypeCode^Status`),
 * DisplayFields `IndicatorDefnList`. Search and paging are server-side (a `WorkID` cursor, as Focus Search pages);
 * sort is `cm-listing-page`'s page-local client sort (engg-task D-7, as the Focus Study Definition list).
 *
 * Row actions:
 * - **Open** — Count / Sum / Rate / Days At Risk open the editor pill (`/:oid`), whose Get takes the record lock;
 *   an already-open pill is simply re-activated. Manual Entry opens {@link ManualIndicatorModalComponent} with the OID.
 * - **Copy** — `SmarTrackDefnCopy`, then a new editor pill pre-filled from the copy (hidden for Manual Entry).
 * - **Delete** — Get-with-lock → `SmarTrackDefnDelete` handshake → the lock released on every branch.
 *
 * A Manual Entry modal left open when the pill is switched away from is stored with the pill and reopened on return.
 */
@Component({
  selector: 'cm-indicator-definition-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicator-definition-landing.component.html',
  styleUrls: ['./indicator-definition-landing.component.scss'],
  imports: [CommonModule, ListingPageComponent, ManualIndicatorModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // A browser refresh destroys the page without a navigation, so the open modal's draft is flushed here too.
  host: { '(window:pagehide)': 'persistState()', '(document:click)': 'onDocumentClick($event)' },
})
export class IndicatorDefinitionLandingComponent
  extends OpenComponent<IndicatorDefinitionLandingStorageEntity>
  implements OnInit
{
  /** Test IDs for e2e testing */
  public readonly testIds = IndicatorDefinitionLandingTestIds;
  readonly title = 'Indicator Definition';
  readonly createItems = INDICATOR_CREATE_TYPES.map((t) => ({ key: t.key, text: t.text, icon: t.icon }));
  readonly menuOpen = signal(false);
  readonly columns = INDICATOR_LIST_COLUMNS;
  protected readonly typeOptions = INDICATOR_TYPE_FILTER_OPTIONS;
  protected readonly allStatusesKey = ALL_STATUSES_KEY;
  protected readonly allTypesKey = ALL_TYPES_KEY;
  protected readonly statusOptions = INDICATOR_STATUS_FILTER_OPTIONS;
  protected readonly filtersOpen = signal(false);
  protected readonly filterType = signal('');
  protected readonly filterStatus = signal('');
  /** The popover's uncommitted choices; `filterType` / `filterStatus` hold what the list was queried with. */
  protected readonly draftType = signal('');
  protected readonly draftStatus = signal('');
  /** The Status dropdown follows the draft Type: hidden for Rate and Manual. */
  protected readonly showStatusFilter = computed(() => indicatorTypeHasStatus(this.draftType()));
  private readonly filters = computed<IndicatorListFilters>(() => ({
    type: this.filterType(),
    status: this.filterStatus(),
  }));

  protected readonly manualOpen = signal(false);
  /** The draft to reopen the modal with after a pill restore; null for a fresh Create. */
  protected readonly manualDraft = signal<ManualIndicatorDraft | null>(null);
  /** The existing Manual Entry indicator the modal edits; 0 for a new one. */
  protected readonly manualOid = signal(0);
  protected functionCode: MidasFunctions = MidasFunctions.STDF;

  // ---- listing state ----
  protected readonly rows = signal<IndicatorListRow[]>([]);
  protected readonly total = signal(0);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(INDICATOR_LIST_DEFAULT_PAGE_SIZE);
  protected readonly sort = signal<ListingSort | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  private readonly searchTerm = signal('');
  /** The term the search box is seeded with — set on a pill restore only, never per keystroke. */
  private readonly searchSeed = signal('');
  /** `MaxToReturn` caps `NumResults`; a capped list says so (engg-task BL-2 / OQ-4). */
  private readonly capped = signal(false);
  private workId = 0;
  private pageCount = 0;
  private columnHeaders: string[] = [];

  protected readonly search = computed(() => ({
    label: 'Search by name or code',
    placeholder: 'Search by name or code',
    debounceMs: 300,
    value: this.searchSeed(),
  }));

  protected readonly paging = computed<ListingPaging | null>(() => {
    const total = this.total();
    return total
      ? {
          currentPage: this.currentPage(),
          pageSize: this.pageSize(),
          total,
          pageSizeOptions: INDICATOR_LIST_PAGE_SIZES,
          showTotal: false,
        }
      : null;
  });

  protected readonly subtitle = computed(() =>
    this.capped() ? `Showing the first ${this.total()} indicators. Refine the search to see the rest.` : ''
  );

  /** One chip per applied filter (`filterType` / `filterStatus`, not the popover's draft). */
  protected readonly activeFilters = computed(() => {
    const chips: { id: 'type' | 'status'; text: string }[] = [];
    const type = this.typeOptions.find((o) => o.key === this.filterType());
    if (this.filterType() && type) {
      chips.push({ id: 'type', text: `Type: ${type.text}` });
    }
    const status = this.statusOptions.find((o) => o.key === this.filterStatus());
    if (this.filterStatus() && status) {
      chips.push({ id: 'status', text: `Status: ${status.text}` });
    }
    return chips;
  });

  /** Shown only for a narrowed list (a search term or a filter), never for the full unfiltered list. */
  protected readonly resultCount = computed(() => {
    const narrowed = !!this.searchTerm().trim() || !!this.filterType() || !!this.filterStatus();
    if (!narrowed || (this.loading() && !this.rows().length)) {
      return '';
    }
    return `${this.total()} ${this.total() === 1 ? 'result' : 'results'}`;
  });

  /** Copy is offered only for the types legacy can copy — not Manual Entry (engg-task BL-4). */
  protected readonly rowMenu: ListingRowMenuItem[] = [
    { id: 'open', text: 'Open', icon: 'si-folder-open' },
    { id: 'copy', text: 'Duplicate', icon: 'si-copy-plus', hidden: (row: unknown) => isManualIndicatorRow(row as IndicatorListRow) },
    { id: 'delete', text: 'Delete', icon: 'si-trash-2' },
  ];

  private readonly manualModal = viewChild(ManualIndicatorModalComponent);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly patientService = inject(PatientService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly indicatorService = inject(IndicatorDefinitionService);
  private readonly lockingService = inject(LockingService);
  private readonly indicatorAccessLog = inject(SmarTrackDefinitionAccessLogService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly helpService = inject(HelpService);
  private readonly listRequest$ = new Subject<ListRequest>();
  /** A row Delete in progress; a second one waits. */
  private deleting = false;
  /** Set once the pill is closing: its state is purged and must not be written back. */
  private closing = false;
  private accessSession: SmarTrackDefinitionAccessSession | null = null;

  /**
   * Per-click nonce for a new editor pill. Static so it survives this component being recreated, and
   * seeded from the clock so it cannot repeat a nonce of a pill restored from session storage after a
   * page reload.
   */
  private static createNonce = Date.now();

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
    this.wireListStream();
  }

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDF;

    // CF-030: a system-level screen drops any patient a previous pill left in the service.
    this.patientService.clearPatient();

    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: this.functionCode,
    });
    const stored = fromStorage ? this.getStoredData() : null;
    this.accessSession =
      this.indicatorAccessLog.takeHandOff(this.functionCode) ??
      this.indicatorAccessLog.restore(this.footerItemIndex, this.functionCode, stored?.accessLogId ?? 0) ??
      this.indicatorAccessLog.open(this.functionCode);
    this.indicatorAccessLog.attach(this.footerItemIndex, this.accessSession);
    const draft = stored?.manualDraft ?? null;
    if (draft) {
      this.manualDraft.set(draft);
      this.manualOid.set(draft.oid ?? 0);
      this.manualOpen.set(true);
    }
    // The list re-queries on every init, so an indicator saved, copied or deleted elsewhere shows its new state.
    // The view state (search, size, page, sort) is restored; the server cursor (WorkID) is not — it may have expired.
    const term = `${stored?.search ?? ''}`;
    this.searchTerm.set(term);
    this.searchSeed.set(term);
    this.filterType.set(stored?.filterType ?? '');
    this.filterStatus.set(indicatorTypeHasStatus(this.filterType()) ? (stored?.filterStatus ?? '') : '');
    this.pageSize.set(stored?.pageSize || INDICATOR_LIST_DEFAULT_PAGE_SIZE);
    this.sort.set(stored?.sort ?? null);
    this.loadList(stored?.page || 1);

    // CF-005: the pill X must close the page — through the modal's unsaved-changes prompt when it is open.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id !== this.footerItemIndex) {
        return;
      }
      const modal = this.manualOpen() ? this.manualModal() : undefined;
      this.closing = true;
      if (modal && !event.closeDirtyForm) {
        modal.confirmClose().subscribe((closed) => (closed ? this.closePage() : (this.closing = false)));
        return;
      }
      modal?.discard();
      this.closePage();
    });
  }

  override ngOnDestroy(): void {
    this.indicatorAccessLog.detach(this.footerItemIndex);
    this.persistState();
    super.ngOnDestroy();
  }

  /** Skipped once the pill is closing and when the user is logging out, as the other settings screens do. */
  protected persistState(): void {
    if (this.closing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  protected getDataToStore(): IndicatorDefinitionLandingStorageEntity {
    return {
      manualDraft: this.manualOpen() ? (this.manualModal()?.snapshot() ?? this.manualDraft()) : null,
      search: this.searchTerm(),
      filterType: this.filterType(),
      filterStatus: this.filterStatus(),
      page: this.currentPage(),
      pageSize: this.pageSize(),
      sort: this.sort(),
      accessLogId: this.accessSession?.id ?? 0,
    };
  }

  /**
   * The lock an open Manual Entry modal holds, stored as the pill's `DataLockID` — so closing this pill from the
   * footer while another pill is selected still releases it (`OpenitemsService.removeLock`).
   */
  protected override get dataLockId(): number {
    if (!this.manualOpen()) {
      return 0;
    }
    return this.manualModal()?.heldLockId() ?? this.manualDraft()?.lockId ?? 0;
  }

  // ---------------------------------------------------------------------------
  // Listing — read
  // ---------------------------------------------------------------------------

  /**
   * **One list request in flight, ever** (the Focus Study Definition list's shape): a superseded request is
   * unsubscribed by `switchMap`, so a stale response can never reach the grid. `catchError` sits inside the
   * `switchMap` so a failure does not tear the stream down.
   */
  private wireListStream(): void {
    this.listRequest$
      .pipe(
        switchMap((request) =>
          this.fetch(request).pipe(
            map((response) => ({ request, response, failed: false })),
            catchError(() => of({ request, response: null as DictLookupResults | null, failed: true }))
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ request, response, failed }) => {
        this.loading.set(false);
        if (failed) {
          this.rows.set([]);
          this.total.set(0);
          this.loadError.set('Indicator definitions could not be loaded.');
          this.toastService.genericToast('Unable to load indicator definitions', '', 'warning');
          return;
        }
        this.loadError.set('');
        if (response?.ColumnHeaders?.length) {
          this.columnHeaders = [...response.ColumnHeaders];
        }
        this.workId = response?.WorkID ?? this.workId;
        this.pageCount = response?.PageCount ?? 0;
        this.total.set(response?.NumResults ?? 0);
        const maxToReturn = this.authenticationService.Config?.DictLookupMaxToReturn ?? 0;
        this.capped.set(maxToReturn > 0 && (response?.NumResults ?? 0) >= maxToReturn);
        // The server may page differently from what was asked (PageSize 5 came back as 10 on CMDEV1, OQ-3);
        // the pager follows the server so its page numbers match the cursor's.
        if ((response?.PageSize ?? 0) > 0 && response.PageSize !== this.pageSize()) {
          this.pageSize.set(response.PageSize);
        }
        this.currentPage.set(response?.CurrentPage || request.page);
        this.rows.set(toIndicatorRows(response, this.columnHeaders));
      });
  }

  /**
   * A `search` request runs a new lookup (new `WorkID`) and, for a page past the first, then fetches that page
   * of the new cursor (clamped to `PageCount` — a list that shrank under a stored page lands on its last page).
   * A `page` request reads a page of the current cursor.
   */
  private fetch(request: ListRequest): Observable<DictLookupResults> {
    if (request.kind === 'page' && this.workId) {
      return this.dictionaryService.getBatch('page', this.workId, request.page);
    }
    const maxToReturn = this.authenticationService.Config?.DictLookupMaxToReturn;
    return this.dictionaryService
      .getDictionary(INDICATOR_LIST_DICT, indicatorListParameters(this.searchTerm(), this.pageSize(), maxToReturn, this.filters()), true)
      .pipe(
        switchMap((first: DictLookupResults) => {
          const pages = first?.PageCount ?? 0;
          const target = Math.min(Math.max(1, request.page), Math.max(1, pages));
          if (target <= 1 || !first?.WorkID) {
            return of(first);
          }
          if (first?.ColumnHeaders?.length) {
            this.columnHeaders = [...first.ColumnHeaders];
          }
          this.workId = first.WorkID;
          return this.dictionaryService.getBatch('page', first.WorkID, target);
        })
      );
  }

  /** A new lookup (fresh `WorkID`) at the given page. */
  private loadList(page = 1): void {
    this.loading.set(true);
    this.listRequest$.next({ kind: 'search', page: Math.max(1, page) });
  }

  protected onSearch(term: string): void {
    const next = `${term ?? ''}`.trim();
    // Compared as the lookup `Input` it becomes, so `''`, `'?'` and `'/'` (all "list everything") don't each cost a request.
    if (buildIndicatorSearch(next) === buildIndicatorSearch(this.searchTerm())) {
      return; // the child re-emits on blur; don't spend a request on an unchanged term
    }
    this.searchTerm.set(next);
    this.loadList(1);
  }

  protected toggleFilters(): void {
    if (this.filtersOpen()) {
      this.filtersOpen.set(false);
      return;
    }
    // Each opening starts from what is applied, so an abandoned draft never lingers.
    this.draftType.set(this.filterType());
    this.draftStatus.set(this.filterStatus());
    this.filtersOpen.set(true);
  }

  protected onTypeFilter(event: Event): void {
    const value = this.filterValue(event);
    this.draftType.set(value === ALL_TYPES_KEY ? '' : value);
    // A hidden Status must not keep narrowing the list.
    if (!indicatorTypeHasStatus(this.draftType())) {
      this.draftStatus.set('');
    }
  }

  protected onStatusFilter(event: Event): void {
    const value = this.filterValue(event);
    this.draftStatus.set(value === ALL_STATUSES_KEY ? '' : value);
  }

  /** Clears the draft only; nothing is applied until Done. */
  protected clearFilters(): void {
    this.draftType.set('');
    this.draftStatus.set('');
  }

  /** Done: the draft becomes the applied filter. A changed selection is a new lookup from page 1 (the cursor was built for the old filter). */
  protected applyFilters(): void {
    this.filtersOpen.set(false);
    if (this.draftType() === this.filterType() && this.draftStatus() === this.filterStatus()) {
      return;
    }
    this.filterType.set(this.draftType());
    this.filterStatus.set(this.draftStatus());
    this.loadList(1);
  }

  /** Removes one applied filter from its chip: a new lookup from page 1. */
  protected removeFilter(id: 'type' | 'status'): void {
    (id === 'type' ? this.filterType : this.filterStatus).set('');
    this.syncDrafts();
    this.loadList(1);
  }

  /** "Clear all" on the chips row: drops both applied filters at once (one re-query). */
  protected clearAppliedFilters(): void {
    this.filterType.set('');
    this.filterStatus.set('');
    this.syncDrafts();
    this.loadList(1);
  }

  /** Keeps an open popover's draft in step with what is applied. */
  private syncDrafts(): void {
    this.draftType.set(this.filterType());
    this.draftStatus.set(this.filterStatus());
  }

  private filterValue(event: Event): string {
    const detail = (event as CustomEvent<unknown>)?.detail;
    return `${(typeof detail === 'object' && detail ? (detail as { key?: unknown }).key : detail) ?? ''}`;
  }

  /** Closes the Filters popover on a click anywhere outside it. */
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.filtersOpen()) {
      return;
    }
    const target = event.target as Node | null;
    if (target && !this.host.nativeElement.querySelector('.filters')?.contains(target)) {
      this.filtersOpen.set(false);
    }
  }

  protected onPage(event: ListingPageEvent): void {
    if (event?.pageSize && event.pageSize !== this.pageSize()) {
      // A size change re-runs the lookup with the new PageSize, as Focus Search does (BL-2).
      this.pageSize.set(event.pageSize);
      this.loadList(1);
      return;
    }
    const page = event?.page || 1;
    if (page === this.currentPage()) {
      return;
    }
    this.loading.set(true);
    this.listRequest$.next({ kind: 'page', page });
  }

  /**
   * Sorting happens in `cm-listing-page`, over the current page only; the host persists it for the pill restore.
   * ⚠ engg-task D-7: a whole-set sort would re-query with `SortColumn`/`SortColumnDirection` (new `WorkID`).
   */
  protected onSort(sort: ListingSort): void {
    this.sort.set(sort);
  }

  protected onHelp(): void {
    this.helpService.loadHelpDocument(HELP_KEY);
  }

  // ---------------------------------------------------------------------------
  // Row actions
  // ---------------------------------------------------------------------------

  protected onRowActivate(row: unknown): void {
    this.openRow(row as IndicatorListRow);
  }

  protected onRowMenu(event: { id: string; row: unknown }): void {
    const row = event?.row as IndicatorListRow;
    if (!(row?.OID > 0)) {
      return;
    }
    switch (event.id) {
      case 'open':
        this.openRow(row);
        break;
      case 'copy':
        this.copyRow(row);
        break;
      case 'delete':
        this.deleteRow(row);
        break;
    }
  }

  /**
   * Opens a saved indicator with the same pre-navigation lock check as the form designer's
   * `Navigation.navigate()` / `lockCheck` (§6.2, CF-024):
   *
   * 1. If the editor pill is already open in the background, re-activate it (no new Get).
   * 2. Otherwise call `SmarTrackDefnGet` from the **listing** before navigating:
   *    - Locked by another session → "Record is Locked — Cancel / Open as Read-Only" dialog.
   *    - Not locked → stash the taken lock + record so the editor skips a duplicate Get.
   */
  private openRow(row: IndicatorListRow): void {
    if (!(row?.OID > 0)) {
      return;
    }
    if (isManualIndicatorRow(row)) {
      if (this.manualOpen()) {
        return;
      }
      this.manualDraft.set(null);
      this.manualOid.set(row.OID);
      this.manualOpen.set(true);
      return;
    }
    // 1. Already open in a background pill — re-activate it rather than opening a fresh instance.
    const key = `${CMFunctionsTree.IndicatorDefinition.GetPillKey(this.functionCode, row.OID, 0, 0)}|${row.OID}`;
    const openPillRoute = this.openItemsService.getItemByProp('componentKey', key)?.route;
    if (openPillRoute) {
      void this.router.navigate([openPillRoute]);
      return;
    }
    // 2. Pre-navigation lock check — mirrors Navigation.lockCheck for the form designer.
    this.loading.set(true);
    this.indicatorService
      .indicatorDefnGet(row.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rule) => {
          this.loading.set(false);
          const lockId = rule?.LockID ?? 0;
          if (!(lockId > 0) && `${rule?.LockMessage ?? ''}`.trim()) {
            // Another session holds the lock — same dialog as Navigation.showRecordIsLockedMessage:
            // Cancel (secondary) + Open as Read-Only (primary).
            this.message('Record is Locked', `${rule.LockMessage}`, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              {
                text: 'Open as Read-Only',
                value: 'oaro',
                buttonType: MessageButtonType.primary,
                action: MessageAction.save,
              },
            ]).subscribe((value) => {
              if (value === 'oaro') {
                // No lock was taken (LockID = 0). Stash the read-only intent so the editor
                // calls loadExisting(true) instead of taking a lock it cannot get.
                stashIndicatorPreLoad(row.OID, { lockId: 0, rule: null, readOnly: true });
                this.saveDataToSessionStorage();
                void this.router.navigate(['/reporting/indicator-definition', this.functionCode, `${row.OID}`]);
              }
              // Cancel: stay on the listing — nothing to release (no lock was taken).
            });
            return;
          }
          // We hold the lock — stash it with the full record so the editor consumes it directly
          // and does not call SmarTrackDefnGet a second time (which would take a duplicate lock).
          stashIndicatorPreLoad(row.OID, { lockId, rule, readOnly: false });
          this.saveDataToSessionStorage();
          void this.router.navigate(['/reporting/indicator-definition', this.functionCode, `${row.OID}`]);
        },
        error: () => {
          this.loading.set(false);
          this.toastService.genericToast('Indicator Definition', 'The indicator could not be opened.', 'error');
        },
      });
  }

  /** Legacy "Copy from" (`dicCopyRule_Validated`, `:2825-2853`) as a row action: a new editor pre-filled from the row. */
  private copyRow(row: IndicatorListRow): void {
    if (isManualIndicatorRow(row)) {
      return;
    }
    this.loading.set(true);
    this.indicatorService
      .indicatorDefnCopy(row.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (source) => {
          this.loading.set(false);
          const type = source?.TypeOfRule;
          if (!source || !type || type === SmarTrackRuleType.ManualIndicator) {
            this.toastService.genericToast('Duplicate', 'The selected indicator could not be duplicated.', 'error');
            return;
          }
          const nonce = ++IndicatorDefinitionLandingComponent.createNonce;
          stashIndicatorCopySource(nonce, source, { OID: row.OID, Name: row.Name, Code: row.Code });
          this.openNew(type, nonce);
        },
        error: () => {
          this.loading.set(false);
          this.toastService.genericToast('Duplicate', 'The selected indicator could not be duplicated.', 'error');
        },
      });
  }

  /** The editor pill's key for a saved indicator (`indicator-definition-editor.component.ts initializePageTracking`). */
  private isOpenInPill(oid: number): boolean {
    const key = `${CMFunctionsTree.IndicatorDefinition.GetPillKey(this.functionCode, oid, 0, 0)}|${oid}`;
    return !!this.openItemsService.getItemByProp('componentKey', key);
  }

  /**
   * List-side Delete (engg-task D-5): Get-with-lock → `SmarTrackDefnDelete` handshake → the lock released on
   * **every** branch through `finalize` (Cancel, No, CannotBeProcessed, HTTP error, success, teardown).
   * The cancel branches emit `null` and the success action runs only on a non-null result (CF-008).
   */
  private deleteRow(row: IndicatorListRow): void {
    if (this.deleting) {
      return;
    }
    if (this.isOpenInPill(row.OID)) {
      // engg-task D-14: a stale open editor would otherwise save a deleted record back.
      this.toastService.genericToast('Indicator Definition', 'Close the open indicator before deleting it.', 'warning');
      return;
    }
    this.deleting = true;
    let lockId = 0;
    this.indicatorService
      .indicatorDefnGet(row.OID)
      .pipe(
        switchMap((rule) => {
          lockId = rule?.LockID ?? 0;
          if (!(lockId > 0) && `${rule?.LockMessage ?? ''}`.trim()) {
            // Another session, another app or the legacy client holds it: announced, nothing deleted.
            return this.message('Record is Locked', `${rule.LockMessage}`, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]).pipe(map((): SmarTrackRulesSaveResponse | null => null));
          }
          if (rule?.TypeOfRule === SmarTrackRuleType.Rate) {
            return this.message('Midas', INDICATOR_DELETE_RATE_CONFIRM_MSG, [
              { text: 'Yes', value: 'yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
              { text: 'No', value: 'no', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]).pipe(
              switchMap((value) =>
                value === 'yes' ? this.deleteLoop(row.OID, false) : of<SmarTrackRulesSaveResponse | null>(null)
              )
            );
          }
          return this.deleteLoop(row.OID, false);
        }),
        finalize(() => {
          this.deleting = false;
          if (lockId > 0) {
            this.lockingService.removeLock(lockId);
          }
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result) => {
          if (result !== null) {
            this.afterListDelete(row, result);
          }
        },
        error: () => this.toastService.genericToast('Indicator could not be deleted', 'Try again.', 'error'),
      });
  }

  /** The legacy delete loop (`btnDeleteRule_Click`, `:2483-2516`); the confirm text is server-supplied. */
  private deleteLoop(oid: number, confirmed: boolean): Observable<SmarTrackRulesSaveResponse | null> {
    return this.indicatorService.indicatorDefnDelete(oid, confirmed).pipe(
      switchMap((result: SmarTrackRulesSaveResponse): Observable<SmarTrackRulesSaveResponse | null> => {
        if (result?.CannotBeProcessed) {
          return (
            result.ConfirmationMessage
              ? this.message('Indicator Definition', result.ConfirmationMessage, [
                  { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
                ])
              : of('')
          ).pipe(map((): SmarTrackRulesSaveResponse | null => null));
        }
        if (result?.NeedsConfirmation) {
          // Yes/No with No as the default (legacy `MessageBoxDefaultButton.Button2`).
          return this.message('Midas', result.ConfirmationMessage || INDICATOR_DELETE_CONFIRM_MSG, [
            { text: 'Yes', value: 'yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'No', value: 'no', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ]).pipe(switchMap((value) => (value === 'yes' ? this.deleteLoop(oid, true) : of<SmarTrackRulesSaveResponse | null>(null))));
        }
        return of(result ?? {});
      })
    );
  }

  /** The access row closes as saved and a new one opens (legacy recursion), then any server message, then the list re-queries. */
  private afterListDelete(row: IndicatorListRow, result: SmarTrackRulesSaveResponse): void {
    this.restartAccess(true);
    const refresh = (): void => {
      this.toastService.genericToast('Indicator deleted', '', 'success');
      // A new lookup: the old cursor still holds the deleted row. A page left empty clamps to the last page.
      this.loadList(this.currentPage());
    };
    const message = `${result?.ConfirmationMessage ?? ''}`;
    if (!message) {
      refresh();
      return;
    }
    this.message('Indicator Definition', message, [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]).subscribe(refresh);
  }

  private message(
    title: string,
    text: string,
    buttons: Parameters<typeof askIndicatorMessage>[3]
  ): Observable<string> {
    return askIndicatorMessage(this.modalService, title, text, buttons);
  }

  // ---------------------------------------------------------------------------
  // Create (15.10a, unchanged) and the Manual Entry modal
  // ---------------------------------------------------------------------------

  /** `sympl-contextual-menu (selected)`: `detail` is the item key (an item object on some versions). */
  protected onCreate(event: CustomEvent<unknown>): void {
    const detail = event?.detail as { key?: string } | string | number;
    const key = (typeof detail === 'object' ? detail?.key : `${detail ?? ''}`) as SmarTrackRuleType;
    if (!INDICATOR_CREATE_TYPES.some((t) => t.key === key)) {
      return;
    }
    if (key === SmarTrackRuleType.ManualIndicator) {
      this.openManual();
      return;
    }
    this.openNew(key);
  }

  /** `saved` is true once the indicator was saved or deleted — the list then shows its new state. */
  protected onManualClosed(saved: boolean): void {
    this.restartAccess(saved);
    this.manualOpen.set(false);
    this.manualDraft.set(null);
    this.manualOid.set(0);
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.saveDataToSessionStorage();
    if (saved) {
      this.loadList(this.currentPage());
    }
  }

  /** The pill carries the modal's dirty state, so the footer X and logout prompt for it like any form pill. */
  protected onManualDirtyChange(dirty: boolean): void {
    this.openItemsService.setItemIsDirty(this.footerItemIndex, dirty);
  }

  private openManual(): void {
    if (this.manualOpen()) {
      return;
    }
    this.manualDraft.set(null);
    this.manualOid.set(0);
    this.manualOpen.set(true);
  }

  /** Opens a new editor pill. The type and a per-click nonce ride the `:OID` path segment. */
  private openNew(type: SmarTrackRuleType, nonce: number = ++IndicatorDefinitionLandingComponent.createNonce): void {
    this.handOffAccess();
    this.saveDataToSessionStorage();
    const segment = `new-${type}-${nonce}`;
    void this.router.navigate(['/reporting/indicator-definition', this.functionCode, segment]);
  }

  private handOffAccess(): void {
    this.indicatorAccessLog.handOff(this.functionCode, this.accessSession);
    this.accessSession = null;
  }

  private restartAccess(dataSaved: boolean): void {
    this.indicatorAccessLog.close(this.accessSession, dataSaved);
    this.accessSession = this.closing ? null : this.indicatorAccessLog.open(this.functionCode);
    this.indicatorAccessLog.attach(this.footerItemIndex, this.accessSession);
  }

  private closePage(): void {
    this.indicatorAccessLog.close(this.accessSession, false);
    this.accessSession = null;
    this.closing = true;
    this.manualOpen.set(false);
    this.manualDraft.set(null);
    this.purgeSelf();
    void this.router.navigate(['/home']);
  }
}
