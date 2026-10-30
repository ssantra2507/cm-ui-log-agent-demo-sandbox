import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  DictLookupResults,
  MidasFunctions,
  SmarTrackRulesSaveResponse,
} from 'projects/cm-midas-api';
import { Observable, of, Subject } from 'rxjs';
import { catchError, debounceTime, finalize, map, switchMap } from 'rxjs/operators';
import { ModalResponseButton } from 'src/cm-core/classes/utilities';
import { askSmarTrackMessage, buildSmarTrackSearch } from 'src/cm-core/classes/smartrack-definition-listing';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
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
  WorklistRuleAssignee,
  WorklistRuleDefinitionLandingStorageEntity,
  WorklistRuleListFilters,
  WorklistRuleListRow,
  WorklistRuleTypeCode,
} from 'src/cm-model/worklist-rule-definition';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import {
  SmarTrackDefinitionAccessLogService,
  SmarTrackDefinitionAccessSession,
} from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import {
  isEditableRuleType,
  NEW_RULE_MENU,
  EditableRuleType,
  WRD_HELP_KEY,
  WRD_MESSAGES,
  WRD_PAGE_TITLE,
} from '../models/worklist-rule-definition.constants';
import {
  ALL_STATUSES_KEY,
  ALL_TYPES_KEY,
  assigneeRulesText,
  buildWorklistAssigneeFilterParameter,
  toWorklistAssignees,
  WORKLIST_ASSIGNEE_DICT,
  worklistAssigneeParameters,
  stashWorklistRuleCopy,
  stashWorklistRulePreLoad,
  WORKLIST_RULE_LIST_DEFAULT_PAGE_SIZE,
  WORKLIST_RULE_LIST_PAGE_SIZES,
  WORKLIST_RULE_STATUS_FILTER_OPTIONS,
  WORKLIST_RULE_TYPE_FILTER_OPTIONS,
  toWorklistRuleRows,
  WORKLIST_RULE_LIST_COLUMNS,
  WORKLIST_RULE_LIST_DICT,
  worklistRuleListParameters,
} from './worklist-rule-definition-listing';
import { WorklistRuleDefinitionLandingTestIds } from './worklist-rule-definition-landing.testids';

/** The editor's route; `GetRouteParams` builds the landing's from `CMFunctionsTree.WorklistRuleDefinition`. */
const EDITOR_ROUTE = '/worklist-rule-definition';

/** "Search by assignee" applies to every type and Worklist rules — not to Focus rules or Patient tracking lists. */
const assigneeAppliesTo = (type: WorklistRuleTypeCode): boolean => type !== 'F' && type !== 'P';

/** An applied filter that has its own "Active filters:" chip. */
type ActiveFilterId = 'type' | 'status' | 'assignee';

/** One read of the listing: a new lookup (search / filter / size change / refresh), or a page of the current one. */
interface ListRequest {
  kind: 'search' | 'page';
  page: number;
}

/**
 * Worklist / Rule Definition (STDW) landing — built from Indicator Definition's landing
 * (`indicator-definition-landing.component.ts`, the reference form): a `cm-listing-page` (common-layout §8
 * Exception B) with search, the Type / Status filters, Create ▾ and the
 * Open / Duplicate / Delete row actions.
 *
 * Replaces legacy's "Rule to Edit:" lookup and "New Rule" drop-down (`WorklistRuleDefn.vb` L298-300, L624,
 * D-1 / D-24) with the core dictionary lookup on `SmarTrackRules_136` / `WorklistDefnList` (US 1776379, verified
 * on CMDEV1). Search and paging are server-side (the lookup's `WorkID` cursor, as Indicator Definition pages); sort
 * is `cm-listing-page`'s page-local client sort.
 *
 * Row actions:
 * - **Open** — Get-with-lock from the landing (CF-024: the real rule OID reaches the lock), the result stashed
 *   for the editor so it never takes a second lock; contention offers Cancel / Open as Read-Only.
 * - **Duplicate** — `SmarTrackDefnCopy`, then a new editor pill pre-filled from the copy.
 * - **Delete** — Get-with-lock → `SmarTrackDefnDelete` handshake → the lock released on every branch.
 */
@Component({
  selector: 'cm-app-worklist-rule-definition-landing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './worklist-rule-definition-landing.component.html',
  styleUrls: ['./worklist-rule-definition-landing.component.scss'],
  imports: [CommonModule, CmCoreModule, ListingPageComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { '(window:pagehide)': 'persistState()', '(document:click)': 'onDocumentClick($event)' },
})
export class WorklistRuleDefinitionLandingComponent
  extends OpenComponent<WorklistRuleDefinitionLandingStorageEntity>
  implements OnInit, OnDestroy
{
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleDefinitionLandingTestIds;
  readonly title = WRD_PAGE_TITLE;
  readonly createItems = NEW_RULE_MENU.map((t) => ({ key: t.key, text: t.text, icon: t.icon }));
  readonly menuOpen = signal(false);
  protected readonly typeOptions = WORKLIST_RULE_TYPE_FILTER_OPTIONS;
  protected readonly statusOptions = WORKLIST_RULE_STATUS_FILTER_OPTIONS;
  protected readonly allTypesKey = ALL_TYPES_KEY;
  protected readonly allStatusesKey = ALL_STATUSES_KEY;
  protected readonly filtersOpen = signal(false);
  protected readonly filterType = signal<WorklistRuleTypeCode>('');
  protected readonly filterStatus = signal('');
  /** The popover's uncommitted choices; `filterType` / `filterStatus` hold what the list was queried with. */
  protected readonly draftType = signal<WorklistRuleTypeCode>('');
  protected readonly draftStatus = signal('');
  protected functionCode: MidasFunctions = MidasFunctions.STDW;

  // ---- "Search by assignee" (outside the Filters popover, as the prototype) ----
  /** The assignee the list was queried with; `null` = every assignee. */
  protected readonly filterAssignee = signal<WorklistRuleAssignee | null>(null);
  /** The assignee box's text — what the user typed, or the picked assignee's name. */
  protected readonly assigneeText = signal('');
  protected readonly assigneeOpen = signal(false);
  protected readonly assigneeLoading = signal(false);
  private readonly assignees = signal<WorklistRuleAssignee[]>([]);
  /** The list's rows: the name on the left, "N rules" on the right. Each row carries its entry, so a pick never depends on the list still being the one rendered. */
  protected readonly assigneeOptions = computed(() =>
    this.assignees().map((assignee) => ({ assignee, rulesText: assigneeRulesText(assignee.Rules) }))
  );
  private readonly assigneeSearch$ = new Subject<string>();
  /** The grid criteria (`Type^Status^Search`) the assignee list was last requested for. */
  private assigneeCriteria: string | null = null;
  /** Assignees apply to worklist rules only: the box is hidden while the list is narrowed to Focus or Patient tracking. */
  protected readonly showAssigneeSearch = computed(() => assigneeAppliesTo(this.filterType()));

  // ---- listing state ----
  protected readonly rows = signal<WorklistRuleListRow[]>([]);
  protected readonly total = signal(0);
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(WORKLIST_RULE_LIST_DEFAULT_PAGE_SIZE);
  protected readonly sort = signal<ListingSort | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  private readonly searchTerm = signal('');
  /** The term the search box is seeded with — set on a pill restore only, never per keystroke. */
  private readonly searchSeed = signal('');
  /** `MaxToReturn` caps `NumResults`; a capped list says so (as the reference landing). */
  private readonly capped = signal(false);
  private workId = 0;
  private columnHeaders: string[] = [];

  private readonly filters = computed<WorklistRuleListFilters>(() => ({
    type: this.filterType(),
    status: this.filterStatus(),
    assigneeOid: this.filterAssignee()?.OID ?? 0,
  }));

  protected readonly columns = WORKLIST_RULE_LIST_COLUMNS;

  protected readonly subtitle = computed(() =>
    this.capped() ? `Showing the first ${this.total()} rules. Refine the search to see the rest.` : ''
  );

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
          pageSizeOptions: WORKLIST_RULE_LIST_PAGE_SIZES,
          showTotal: false,
        }
      : null;
  });

  /** Shown only for a narrowed list (a search term or a filter), never for the full list. */
  protected readonly resultCount = computed(() => {
    const narrowed =
      !!this.searchTerm().trim() || !!this.filterType() || !!this.filterStatus() || !!this.filterAssignee();
    if (!narrowed || (this.loading() && !this.rows().length)) {
      return '';
    }
    return `${this.total()} ${this.total() === 1 ? 'result' : 'results'}`;
  });

  /** The "Active filters:" chips — Assignee, Type and Status, in that order; each dismisses on its own. */
  protected readonly activeFilterChips = computed<{ id: ActiveFilterId; text: string }[]>(() => {
    const chips: { id: ActiveFilterId; text: string }[] = [];
    if (this.filterAssignee()) {
      chips.push({ id: 'assignee', text: `Assignee: ${this.filterAssignee()?.Name}` });
    }
    const type = this.typeOptions.find((o) => o.key === this.filterType());
    if (this.filterType() && type) {
      chips.push({ id: 'type', text: `Type: ${type.text}` });
    }
    if (this.filterStatus()) {
      chips.push({ id: 'status', text: `Status: ${this.filterStatus()}` });
    }
    return chips;
  });

  protected readonly filterCount = computed(() => (this.filterType() ? 1 : 0) + (this.filterStatus() ? 1 : 0));

  protected readonly rowMenu: ListingRowMenuItem[] = [
    { id: 'open', text: 'Open', icon: 'si-folder-open' },
    { id: 'copy', text: 'Duplicate', icon: 'si-copy-plus' },
    { id: 'delete', text: 'Delete', icon: 'si-trash-2' },
  ];

  private readonly route = inject(ActivatedRoute);
  /** The Filters button + popover and the assignee box + list: a click outside either closes it. */
  private readonly filtersBox = viewChild<ElementRef<HTMLElement>>('filtersBox');
  private readonly assigneeBox = viewChild<ElementRef<HTMLElement>>('assigneeBox');
  private readonly destroyRef = inject(DestroyRef);
  private readonly patientService = inject(PatientService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly lockingService = inject(LockingService);
  private readonly accessLog = inject(SmarTrackDefinitionAccessLogService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly helpService = inject(HelpService);
  private readonly listRequest$ = new Subject<ListRequest>();
  /** A row Delete in progress; a second one waits. */
  private deleting = false;
  /** Set once the pill is closing: its state is purged and must not be written back. */
  private closing = false;
  private accessSession: SmarTrackDefinitionAccessSession | null = null;

  /** Per-click nonce for a new editor pill; static and clock-seeded so it never repeats a restored pill's. */
  private static createNonce = Date.now();

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
    this.wireListStream();
    this.wireAssigneeStream();
  }

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STDW;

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
      this.accessLog.takeHandOff(this.functionCode) ??
      this.accessLog.restore(this.footerItemIndex, this.functionCode, stored?.accessLogId ?? 0) ??
      this.accessLog.open(this.functionCode);
    this.accessLog.attach(this.footerItemIndex, this.accessSession);

    // The list re-queries on every init, so a rule saved, copied or deleted elsewhere shows its new state.
    const term = `${stored?.search ?? ''}`;
    this.searchTerm.set(term);
    this.searchSeed.set(term);
    this.filterType.set((stored?.filterType ?? '') as WorklistRuleTypeCode);
    this.filterStatus.set(stored?.filterStatus ?? '');
    this.filterAssignee.set(
      stored?.filterAssignee?.OID && assigneeAppliesTo(this.filterType()) ? stored.filterAssignee : null
    );
    this.assigneeText.set(this.filterAssignee()?.Name ?? '');
    this.pageSize.set(stored?.pageSize || WORKLIST_RULE_LIST_DEFAULT_PAGE_SIZE);
    this.sort.set(stored?.sort ?? null);
    this.loadList(stored?.page || 1);

    // CF-005: the pill X closes the page.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closePage();
      }
    });
  }

  override ngOnDestroy(): void {
    this.accessLog.detach(this.footerItemIndex);
    this.persistState();
    super.ngOnDestroy();
  }

  /** Skipped once the pill is closing and when the user is logging out, as the reference landing does. */
  protected persistState(): void {
    if (this.closing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  protected getDataToStore(): WorklistRuleDefinitionLandingStorageEntity {
    return {
      search: this.searchTerm(),
      filterType: this.filterType(),
      filterStatus: this.filterStatus(),
      filterAssignee: this.filterAssignee(),
      page: this.currentPage(),
      pageSize: this.pageSize(),
      sort: this.sort(),
      accessLogId: this.accessSession?.id ?? 0,
    };
  }

  // ---------------------------------------------------------------------------
  // Listing — read
  // ---------------------------------------------------------------------------

  /**
   * One list request in flight, ever (the reference landing's shape): a superseded request is unsubscribed by
   * `switchMap`, so a stale response can never reach the grid. `catchError` sits inside the `switchMap` so a
   * failure does not end the stream.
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
          this.loadError.set('Worklist rule definitions could not be loaded.');
          this.toastService.genericToast('Unable to load worklist rule definitions', '', 'warning');
          return;
        }
        this.loadError.set('');
        if (response?.ColumnHeaders?.length) {
          this.columnHeaders = [...response.ColumnHeaders];
        }
        this.workId = response?.WorkID ?? this.workId;
        this.total.set(response?.NumResults ?? 0);
        const maxToReturn = this.authenticationService.Config?.DictLookupMaxToReturn ?? 0;
        this.capped.set(maxToReturn > 0 && (response?.NumResults ?? 0) >= maxToReturn);
        // The server may page differently from what was asked; the pager follows the server.
        if ((response?.PageSize ?? 0) > 0 && response.PageSize !== this.pageSize()) {
          this.pageSize.set(response.PageSize);
        }
        this.currentPage.set(response?.CurrentPage || request.page);
        this.rows.set(toWorklistRuleRows(response, this.columnHeaders));
      });
  }

  /**
   * A `search` request runs a new lookup (new `WorkID`) and, for a page past the first, then fetches that page of
   * the new cursor (clamped to `PageCount`). A `page` request reads a page of the current cursor — the Indicator
   * Definition landing's mechanism (`dictionary/page`).
   */
  private fetch(request: ListRequest): Observable<DictLookupResults> {
    if (request.kind === 'page' && this.workId) {
      return this.dictionaryService.getBatch('page', this.workId, request.page);
    }
    const maxToReturn = this.authenticationService.Config?.DictLookupMaxToReturn;
    return this.dictionaryService
      .getDictionary(
        WORKLIST_RULE_LIST_DICT,
        worklistRuleListParameters(this.searchTerm(), this.pageSize(), this.filters(), maxToReturn),
        true
      )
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

  private loadList(page = 1): void {
    this.loading.set(true);
    this.listRequest$.next({ kind: 'search', page: Math.max(1, page) });
  }

  protected onSearch(term: string): void {
    const next = `${term ?? ''}`.trim();
    if (buildSmarTrackSearch(next) === buildSmarTrackSearch(this.searchTerm())) {
      return; // the child re-emits on blur; don't spend a request on an unchanged term
    }
    this.searchTerm.set(next);
    this.loadList(1);
  }

  // ---------------------------------------------------------------------------
  // Search by assignee
  // ---------------------------------------------------------------------------

  /**
   * Typing re-queries `WorklistAssignees` (server-side, `Name` index); a superseded request is dropped by `switchMap`.
   * A failed lookup leaves an empty list rather than an error: the grid's own filters still work.
   */
  private wireAssigneeStream(): void {
    this.assigneeSearch$
      .pipe(
        debounceTime(300),
        switchMap((term) => {
          this.assigneeLoading.set(true);
          return this.dictionaryService
            // The grid's current Type / Status / search, so the list and its counts match the visible rows.
            .getDictionary(
              WORKLIST_ASSIGNEE_DICT,
              worklistAssigneeParameters(term, this.filters(), this.searchTerm()),
              false
            )
            .pipe(
              map((response) => toWorklistAssignees(response)),
              catchError(() => of([] as WorklistRuleAssignee[])),
              finalize(() => this.assigneeLoading.set(false))
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((assignees) => this.assignees.set(assignees));
  }

  /** Focusing the box lists every assignee (the prototype opens the list on focus), unless one is already picked. */
  protected onAssigneeFocus(): void {
    // The grid's search or filters changed since the list was loaded: its entries and counts are stale, so show
    // "Loading…" until the new lookup answers instead of flashing the previous result (AB#1788922).
    const criteria = buildWorklistAssigneeFilterParameter(this.filters(), this.searchTerm());
    if (criteria !== this.assigneeCriteria) {
      this.assigneeCriteria = criteria;
      this.assignees.set([]);
      this.assigneeLoading.set(true);
    }
    this.assigneeOpen.set(true);
    // A picked name is not a search term: show the whole list again, not just the match it narrowed to.
    this.assigneeSearch$.next(this.filterAssignee() ? '' : this.assigneeText().trim());
  }

  protected onAssigneeInput(event: Event): void {
    const text = `${(event as CustomEvent<string>)?.detail ?? ''}`;
    if (text === this.assigneeText()) {
      return;
    }
    this.assigneeText.set(text);
    this.assigneeOpen.set(true);
    if (this.filterAssignee() && text.trim() !== this.filterAssignee()?.Name) {
      // Editing away from the picked name drops the filter, and the grid follows (one request: the filter is
      // already null for the next keystroke) so the grid never shows rows for a filter that is no longer applied.
      this.clearAssignee(true);
    }
    this.assigneeSearch$.next(text.trim());
  }

  /** The box's clear (x): every assignee again. */
  protected onAssigneeClear(): void {
    this.assigneeText.set('');
    this.assigneeSearch$.next('');
    this.clearAssignee(true);
  }

  protected onAssigneeSelect(picked: WorklistRuleAssignee): void {
    this.assigneeOpen.set(false);
    this.showAssigneeText(picked.Name);
    if (this.filterAssignee()?.OID === picked.OID) {
      return;
    }
    this.filterAssignee.set(picked);
    this.loadList(1);
  }

  /** Escape closes the list and puts the applied assignee's name (or nothing) back in the box. */
  protected onAssigneeEscape(): void {
    this.closeAssigneeList();
  }

  private closeAssigneeList(): void {
    this.assigneeOpen.set(false);
    // Abandoned typing with no pick: put the applied assignee's name (or nothing) back in the box.
    this.showAssigneeText(this.filterAssignee()?.Name ?? '');
  }

  /**
   * Sets the assignee box's text. `sympl-search-box` skips its re-render when `value` goes from one non-empty
   * string to another (its `componentShouldUpdate`), so the input would keep the old name (AB#1788922). Such a
   * change passes through `''` first: blank → text always re-renders.
   */
  private showAssigneeText(text: string): void {
    const current = this.assigneeText();
    if (!current || !text || current === text) {
      this.assigneeText.set(text);
      return;
    }
    this.assigneeText.set('');
    setTimeout(() => {
      // Only the applied assignee's name goes back: a later keystroke owns the box, and an explicit clear
      // (box x, chip x, Clear all, a type without assignees) drops the filter, so it must stay blank.
      if (!this.assigneeText() && this.filterAssignee()?.Name === text) {
        this.assigneeText.set(text);
      }
    });
  }

  /** A chip's x: drops that one filter and re-queries from page 1. */
  protected removeFilter(id: ActiveFilterId): void {
    switch (id) {
      case 'type':
        this.filterType.set('');
        break;
      case 'status':
        this.filterStatus.set('');
        break;
      case 'assignee':
        this.assigneeText.set('');
        this.filterAssignee.set(null);
        break;
    }
    this.loadList(1);
  }

  /** "Clear all": every applied filter (and the assignee box) at once, one re-query. */
  protected clearAllFilters(): void {
    this.filterType.set('');
    this.filterStatus.set('');
    this.filterAssignee.set(null);
    this.assigneeText.set('');
    this.loadList(1);
  }

  /** Drops the applied assignee; `reload` re-queries the grid from page 1. */
  private clearAssignee(reload: boolean): void {
    if (!this.filterAssignee()) {
      return;
    }
    this.filterAssignee.set(null);
    if (reload) {
      this.loadList(1);
    }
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
    this.draftType.set((value === ALL_TYPES_KEY ? '' : value) as WorklistRuleTypeCode);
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

  /** Done: the draft becomes the applied filter. A changed selection is a new lookup from page 1. */
  protected applyFilters(): void {
    this.filtersOpen.set(false);
    if (this.draftType() === this.filterType() && this.draftStatus() === this.filterStatus()) {
      return;
    }
    this.filterType.set(this.draftType());
    this.filterStatus.set(this.draftStatus());
    if (!assigneeAppliesTo(this.filterType())) {
      // The box is hidden for this type: a picked assignee must not keep narrowing the list unseen.
      this.assigneeOpen.set(false);
      this.assigneeText.set('');
      this.filterAssignee.set(null);
    }
    this.loadList(1);
  }

  private filterValue(event: Event): string {
    const detail = (event as CustomEvent<unknown>)?.detail;
    return `${(typeof detail === 'object' && detail ? (detail as { key?: unknown }).key : detail) ?? ''}`;
  }

  /** Closes the Filters popover on a click anywhere outside it. */
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (!target) {
      return;
    }
    if (this.filtersOpen() && !this.filtersBox()?.nativeElement.contains(target)) {
      this.filtersOpen.set(false);
    }
    if (this.assigneeOpen() && !this.assigneeBox()?.nativeElement.contains(target)) {
      this.closeAssigneeList();
    }
  }

  protected onPage(event: ListingPageEvent): void {
    if (event?.pageSize && event.pageSize !== this.pageSize()) {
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

  /** Page-local client sort in `cm-listing-page`, as the reference landing; persisted for the pill restore. */
  protected onSort(sort: ListingSort): void {
    this.sort.set(sort);
  }

  protected onHelp(): void {
    this.helpService.loadHelpDocument(WRD_HELP_KEY);
  }

  // ---------------------------------------------------------------------------
  // Row actions
  // ---------------------------------------------------------------------------

  protected onRowActivate(row: unknown): void {
    this.openRow(row as WorklistRuleListRow);
  }

  protected onRowMenu(event: { id: string; row: unknown }): void {
    const row = event?.row as WorklistRuleListRow;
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

  /** The editor pill's key for a saved rule (`WorklistRuleDefinitionEditorComponent.initializePageTracking`). */
  private pillKey(oid: number): string {
    return `${CMFunctionsTree.WorklistRuleDefinition.GetPillKey(this.functionCode, oid, 0, 0)}|${oid}`;
  }

  /**
   * Opens a saved rule (CF-024): an already-open pill is re-activated; otherwise `SmarTrackDefnGet` runs here,
   * so the real rule OID reaches the `^MIDIC(136)` lock before navigating, and the result is stashed for the
   * editor so it does not take a second lock.
   */
  private openRow(row: WorklistRuleListRow): void {
    if (!(row?.OID > 0)) {
      return;
    }
    const openPillRoute = this.openItemsService.getItemByProp('componentKey', this.pillKey(row.OID))?.route;
    if (openPillRoute) {
      void this.router.navigate([openPillRoute]);
      return;
    }
    this.loading.set(true);
    this.api
      .getRule(row.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rule) => {
          this.loading.set(false);
          const lockId = rule?.LockID ?? 0;
          if (!(lockId > 0)) {
            // Another session, another app or the legacy client holds it — announced (CF-024 mechanism 3). No lock
            // and no message is announced too: an editable page without the lock would be unprotected.
            this.message('Record is Locked', `${rule?.LockMessage || WRD_MESSAGES.lockNotTaken}`, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: 'Open as Read-Only', value: 'oaro', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]).subscribe((value) => {
              if (value === 'oaro') {
                stashWorklistRulePreLoad(row.OID, { lockId: 0, rule: null, readOnly: true });
                this.navigateToEditor(`${row.OID}`);
              }
            });
            return;
          }
          stashWorklistRulePreLoad(row.OID, { lockId, rule, readOnly: false });
          this.navigateToEditor(`${row.OID}`);
        },
        error: () => {
          this.loading.set(false);
          this.toastService.genericToast(WRD_PAGE_TITLE, 'The rule could not be opened.', 'error');
        },
      });
  }

  /** Legacy "Copy From:" (`dicCopyRule`, L2942-3001) as a row action: a new editor pre-filled from the row. */
  private copyRow(row: WorklistRuleListRow): void {
    this.loading.set(true);
    this.api
      .copyRule(row.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (source) => {
          this.loading.set(false);
          const type = source?.TypeOfRule;
          if (!source || !isEditableRuleType(type)) {
            this.toastService.genericToast('Duplicate', 'The selected rule could not be duplicated.', 'error');
            return;
          }
          const nonce = ++WorklistRuleDefinitionLandingComponent.createNonce;
          stashWorklistRuleCopy(nonce, source, { OID: row.OID, Name: row.Name, Code: row.Code });
          this.openNew(type, nonce);
        },
        error: () => {
          this.loading.set(false);
          this.toastService.genericToast('Duplicate', 'The selected rule could not be duplicated.', 'error');
        },
      });
  }

  /**
   * Landing Delete (D-35): Get-with-lock → `SmarTrackDefnDelete` handshake → the lock released on **every**
   * branch through `finalize`. The cancel branches emit `null`; the success action runs only on a non-null
   * result (CF-008).
   */
  private deleteRow(row: WorklistRuleListRow): void {
    if (this.deleting) {
      return;
    }
    if (this.openItemsService.getItemByProp('componentKey', this.pillKey(row.OID))) {
      this.toastService.genericToast(WRD_PAGE_TITLE, WRD_MESSAGES.closeBeforeDelete, 'warning');
      return;
    }
    this.deleting = true;
    let lockId = 0;
    this.api
      .getRule(row.OID)
      .pipe(
        switchMap((rule) => {
          lockId = rule?.LockID ?? 0;
          if (!(lockId > 0)) {
            // Nothing is deleted without the lock (contention, or a Get that placed none).
            return this.message('Record is Locked', `${rule?.LockMessage || WRD_MESSAGES.lockNotTaken}`, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]).pipe(map((): SmarTrackRulesSaveResponse | null => null));
          }
          return this.message('Midas', WRD_MESSAGES.deleteConfirm, [
            { text: 'Cancel', value: 'cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Delete', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ]).pipe(
            switchMap((value) =>
              value === 'delete' ? this.deleteLoop(row.OID, false) : of<SmarTrackRulesSaveResponse | null>(null)
            )
          );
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
            this.afterListDelete(result);
          }
        },
        error: () => this.toastService.genericToast('Rule could not be deleted', 'Try again.', 'error'),
      });
  }

  /** The legacy delete loop (`btnDeleteRule_Click`, L3424-3457); the confirm text is server-supplied. */
  private deleteLoop(oid: number, confirmed: boolean): Observable<SmarTrackRulesSaveResponse | null> {
    return this.api.deleteRule(oid, confirmed).pipe(
      switchMap((result: SmarTrackRulesSaveResponse): Observable<SmarTrackRulesSaveResponse | null> => {
        if (result?.CannotBeProcessed) {
          return (
            result.ConfirmationMessage
              ? this.message(WRD_PAGE_TITLE, result.ConfirmationMessage, [
                  { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
                ])
              : of('')
          ).pipe(map((): SmarTrackRulesSaveResponse | null => null));
        }
        if (result?.NeedsConfirmation) {
          // Yes/No with No as the default (legacy `MessageBoxDefaultButton.Button2`).
          return this.message('Midas', result.ConfirmationMessage || WRD_MESSAGES.deleteConfirm, [
            { text: 'Yes', value: 'yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'No', value: 'no', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ]).pipe(
            switchMap((value) =>
              value === 'yes' ? this.deleteLoop(oid, true) : of<SmarTrackRulesSaveResponse | null>(null)
            )
          );
        }
        return of(result ?? {});
      })
    );
  }

  /** The access row closes as saved and a new one opens, then any server message, then the list re-queries. */
  private afterListDelete(result: SmarTrackRulesSaveResponse): void {
    this.restartAccess(true);
    const refresh = (): void => {
      this.toastService.genericToast('Rule deleted', '', 'success');
      this.loadList(this.currentPage());
    };
    const message = `${result?.ConfirmationMessage ?? ''}`;
    if (!message) {
      refresh();
      return;
    }
    this.message(WRD_PAGE_TITLE, message, [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]).subscribe(refresh);
  }

  private message(title: string, text: string, buttons: ModalResponseButton[]): Observable<string> {
    return askSmarTrackMessage(this.modalService, title, text, buttons);
  }

  // ---------------------------------------------------------------------------
  // Create
  // ---------------------------------------------------------------------------

  /** `sympl-contextual-menu (selected)`: `detail` is the item key (an item object on some versions). */
  protected onCreate(event: CustomEvent<unknown>): void {
    const detail = event?.detail as { key?: string } | string | number;
    const key = typeof detail === 'object' ? detail?.key : `${detail ?? ''}`;
    if (isEditableRuleType(key)) {
      this.openNew(key);
    }
  }

  /** Opens a new editor pill. The type and a per-click nonce ride the `:OID` path segment. */
  private openNew(type: EditableRuleType, nonce: number = ++WorklistRuleDefinitionLandingComponent.createNonce): void {
    this.accessLog.handOff(this.functionCode, this.accessSession);
    this.accessSession = null;
    this.navigateToEditor(`new-${type}-${nonce}`);
  }

  private navigateToEditor(segment: string): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([EDITOR_ROUTE, this.functionCode, segment]);
  }

  private restartAccess(dataSaved: boolean): void {
    this.accessLog.close(this.accessSession, dataSaved);
    this.accessSession = this.closing ? null : this.accessLog.open(this.functionCode);
    this.accessLog.attach(this.footerItemIndex, this.accessSession);
  }

  private closePage(): void {
    this.accessLog.close(this.accessSession, false);
    this.accessSession = null;
    this.closing = true;
    this.purgeSelf();
    void this.router.navigate(['/home']);
  }
}
