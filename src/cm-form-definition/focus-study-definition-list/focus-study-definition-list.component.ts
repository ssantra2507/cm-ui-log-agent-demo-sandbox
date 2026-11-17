import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { saveAs } from 'file-saver';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLog,
  AccessLogAction,
  AccessLogApplication,
  FocusCriteriaDefn,
  FocusDefnCriteriaOrigin,
  FocusImportDiscrepancy,
  FocusImportResult,
  FocusImportStatus,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { EMPTY, Subject, catchError, map, of, switchMap, take } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { Navigation } from 'src/cm-core/classes/navigation';
import { quickMenu } from 'src/cm-core/classes/constant';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { ListingPageComponent } from 'src/cm-core/layout/listing-page/listing-page.component';
import {
  ListingAction,
  ListingColumn,
  ListingPageEvent,
  ListingPaging,
  ListingRowMenuItem,
  ListingSort,
  ListingTagSeverity,
} from 'src/cm-core/layout/listing-page/listing-page.types';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { PillEntity } from 'src/cm-model/core';
import {
  AccessLogService,
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { QualifyingCreteriaModalComponent } from '../form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';
import { allocateNewDefinitionSlot } from './new-definition-slot';
import { DEFINITION_NO_ACCESS_MESSAGE, DefinitionListConfig, FD_LIST_CONFIG } from './definition-list-config';
import {
  DuplicateFocusStudyModalComponent,
  DuplicateFocusStudyResult,
} from './duplicate-focus-study-modal/duplicate-focus-study-modal.component';
import { FocusStudyDefinitionListTestIds } from './focus-study-definition-list.testids';

/** One listing row. The list call returns the same DTO the editor reads, so no row type of our own. */
export type FocusDefnRow = FocusCriteriaDefn;

/**
 * Fields of a `UserFormDefnCopy` response that must be dropped before the copy is saved as a new
 * definition. See `buildDuplicateSavePayload` for the legacy citations.
 *
 * The first three are existing-focus-only in legacy (`UserFormDefinition.vb:6950-6956`); the rest
 * are server-owned (audit stamps and read-only lock reporting).
 */
export const DUPLICATE_SAVE_OMITTED_FIELDS = [
  'SystemCode',
  'SystemFocus',
  'SaveValidation',
  'LastUpdate',
  'UpdateBy',
  'LockMessage',
  'LockItems',
] as const satisfies readonly (keyof FocusCriteriaDefn)[];

/**
 * The characters that make a focus name un-exportable: the path-reserved set, which cannot appear in
 * the `<name>.xml` download name the export writes.
 *
 * `noInvalidFormNameCharacters` now refuses these on create / edit / duplicate, so a name typed today
 * can never reach here — this guards the names stored **before** that rule, which are not migrated.
 * Export is the one action that turns a stored name into a file name, so it is the one action that has
 * to refuse them.
 *
 * The `^ ~` Caché delimiters the name validator also rejects are deliberately absent: they are legal
 * in a file name, so export has no reason to stop on them. Everything that *is* path-reserved belongs
 * here, `"` included — the message builds its character list from this array, so a character blocked
 * here is always one the toast names.
 */
export const EXPORT_BLOCKED_NAME_CHARACTERS: ReadonlyArray<string> = ['\\', '/', ':', '*', '?', '<', '>', '|', '"'];

/** What survives a pill switch-away (spec-02 §6.1). */
export interface FocusStudyDefnListEntity extends PillEntity {
  /** The page of rows that was on screen — restored as-is, so a switch-back refetches nothing. */
  pageRows: FocusDefnRow[];
  total: number;
  pageCount: number;
  searchTerm: string;
  currentPage: number;
  pageSize: number;
  sort: ListingSort | null;
}

/**
 * **spec-02 Q31 — Import is gated on `FDI`** (directed 2026-09-10; supersedes the earlier reading
 * that had Import riding on `FDE`).
 *
 * The function family is `FD`, `FDE`, `FDI` (`projects/cm-midas-api/model/midasFunctions.ts:184-186`,
 * mirrored in the WebAPI's `Security/Permissions.cs:179-183`). `FDI` is the Import node for the Focus
 * Study Definition listing; `FDE` gates Export only, and `FD` is too wide (it would show Import to
 * anyone who can edit a definition).
 *
 * Legacy is not the authority here: `Focus\UserFormDefinition.vb:9051-9057` reads `FDE` for the whole
 * Utilities button and `FocusExportImport.vb` checks nothing inside the dialog (`mbFocusImport` is
 * declared at `:5713` and never assigned), so legacy has one gate where the AC wants two. The
 * separate `FDI` gate is a **divergence from legacy**, by direction.
 *
 * Mirrored on the server: `FocusController.FocusImportFileUpload` / `FocusImport` carry
 * `[RequiredPermissions(MidasFunctions.FDI)]`.
 */
export const FOCUS_IMPORT_CODE = MidasFunctions.FDI;

/**
 * Focus Study Definition listing (spec-02).
 *
 * Replaces the `Focus Definition` lookup **modal** with a listing **pill**: search, sort, page,
 * open a definition in the editor, create a new one, and the four row actions
 * (Duplicate · Deactivate/Activate · Export · View qualifying criteria).
 *
 * Division of labour with `cm-listing-page` (spec-01 §8a): the shared component owns presentation
 * and interaction only. Fetching, permissions, locking, the pill lifecycle, toasts and modals are
 * all here.
 */
@Component({
  selector: 'cm-app-focus-study-definition-list',
  standalone: true,
  imports: [ListingPageComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './focus-study-definition-list.component.html',
  styleUrl: './focus-study-definition-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusStudyDefinitionListComponent extends OpenComponent<FocusStudyDefnListEntity> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = FocusStudyDefinitionListTestIds;

  /**
   * What this listing lists. The FD route passes nothing, so every value is FD's original literal;
   * the RDE host (`rde-definition-list`) passes the RDE values (Task 11.11, 3.2).
   */
  public readonly config = input<DefinitionListConfig>(FD_LIST_CONFIG);

  private readonly destroyRef = inject(DestroyRef);
  private readonly focusService = inject(FocusService);
  private readonly authService = inject(AuthenticationService);
  private readonly lockingService = inject(LockingService);
  private readonly helpService = inject(HelpService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly toastr = inject(ToastrService);
  private readonly encounterService = inject(EncounterService);
  private readonly formDefinitionService = inject(FormDefinitionService);
  private readonly accesslogService = inject(AccessLogService);

  /** Hidden file picker — Import has no visible input of its own. */
  private readonly importInput = viewChild<ElementRef<HTMLInputElement>>('importFile');

  // ---- state ----
  /**
   * The **current page only**, exactly as the API returned it — paging and search are server-side
   * (`GetFocusCriteriaDefnList?curPage=&pageSize=&searchText=`). Never sorted in place (§6.6).
   */
  public readonly pageRows = signal<FocusDefnRow[]>([]);
  /** Matching rows across all pages, from the response's `TotalCount` — never `pageRows().length`. */
  public readonly total = signal(0);
  /** The response's `PageCount`; used to clamp after a reload shrinks the list. */
  public readonly pageCount = signal(0);
  public readonly searchTerm = signal('');
  public readonly currentPage = signal(1);
  public readonly pageSize = signal(10);
  public readonly sort = signal<ListingSort | null>(null);
  public readonly loading = signal(false);
  public readonly loadError = signal('');

  /** Every list read is an emission here — see `wireListStream` for why it is a stream and not a call. */
  private readonly listRequest$ = new Subject<number>();

  /** `Navigation`, not `router.navigate` — it performs the pre-navigation `lockCheck` (§6.2). */
  private readonly nv: Navigation;

  /** `Navigation` needs these three; the listing itself raises no message modal. */
  private messageRef: BsModalRef = null;
  private navModalRef: BsModalRef = null;
  private navParams = {};

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    sessionStorage: SessionStorageService
  ) {
    super(openItemsService, modalService, router, null, sessionStorage);
    this.nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    this.wireListStream();
  }

  /**
   * **One list request in flight, ever.** Every read goes through this subject and a `switchMap`,
   * so a superseded request is *unsubscribed* rather than merely ignored.
   *
   * Why it has to be `switchMap` and not a fresh `subscribe` per call: search is debounced in the
   * child (`listing-page.component.ts:164` — `debounceTime` + `distinctUntilChanged`), but a debounce
   * only thins the emissions, it does not order the responses. Typing `b` → `be` → `bet` past the
   * 300 ms window, or paging 1 → 2 → 3 quickly, fires overlapping `GetFocusCriteriaDefnList` calls,
   * and the *last response* wins the grid rather than the *last request* — leaving rows for "be" under
   * a search box reading "bet". `switchMap` cancels the earlier HTTP subscription, so the stale
   * response can never reach `pageRows`.
   *
   * `catchError` is inside the `switchMap`, mapping the failure to a sentinel instead of letting it
   * reach the outer subscriber: an error on the outer stream would tear the pipeline down and every
   * later search/page would silently do nothing.
   */
  private wireListStream(): void {
    this.subSink.sink = this.listRequest$
      .pipe(
        switchMap((requestedPage) =>
          this.focusService
            .getFocusCriteriaDefnList(
              this.config().origin,
              requestedPage,
              this.pageSize(),
              this.searchTerm().trim()
            )
            .pipe(
              map((response) => ({ requestedPage, response, failed: false })),
              catchError(() => of({ requestedPage, response: null, failed: true }))
            )
        )
      )
      .subscribe(({ requestedPage, response, failed }) => {
        if (failed) {
          this.pageRows.set([]);
          this.total.set(0);
          this.pageCount.set(0);
          this.loading.set(false);
          this.loadError.set(this.config().loadError);
          this.toastService.genericToast(this.config().loadErrorToast, '', 'warning');
          return;
        }

        const pages = response?.PageCount ?? 0;

        // A reload can shrink the list under us (a definition deactivated in an editor pill, a
        // narrower search): asking for page 4 of a now-2-page list returns an empty page, so
        // re-request the last real page instead of showing "no definitions found" over live data.
        // Re-entering the subject is safe — the inner it would cancel has already completed.
        if (pages > 0 && requestedPage > pages) {
          this.listRequest$.next(pages);
          return;
        }

        this.pageRows.set(this.visibleRows(response?.FocusCriteriaDefnList ?? []));
        this.total.set(response?.TotalCount ?? 0);
        this.pageCount.set(pages);
        this.currentPage.set(requestedPage);
        this.loading.set(false);

        // Fresh rows have *landed*, so whatever an editor pill flagged is now superseded — dropped
        // here and not in `loadList` on purpose. Clearing at dispatch would re-enable the cache for
        // data that was never refreshed: the `failed` branch above returns without clearing, and a
        // request cancelled by `switchMap` or by this component being destroyed mid-flight never
        // reaches this line at all.
        this.formDefinitionService.clearStaleDefinitions();
      });
  }

  // ---- derived ----

  /** Menu access and every definition write. */
  private readonly canDefine = computed(() =>
    this.authService.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FD, true, false, false, true)
  );

  /**
   * Export has its own AC node: Focus Study → Utilities > Export → `FDE` (legacy `:9051`).
   *
   * `moduleFunction` is **false**: `FDE` is a button-level capability, not a navigable function, so
   * it is deliberately absent from `CareManagementFunctions.functionList` (adding it there would put
   * "Export" in the mega menu). With `moduleFunction = true` the check ANDs in `isFunctionSupported`,
   * which is `isInList('FDE')` → `false`, so the action stayed hidden even for a role that has the
   * permission. Same shape as `DLDEL` (`document-list.component.ts:321`) and `ESCM`
   * (`avoidable-denied.component.ts:692`).
   */
  private readonly canExport = computed(
    () =>
      this.config().showExport &&
      this.authService.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FDE, true, false, false, false)
  );

  /** Import has its own node — `FDI`, see `FOCUS_IMPORT_CODE`. Button-level, so `moduleFunction = false`. */
  private readonly canImport = computed(
    () =>
      this.config().showImport &&
      this.authService.hasFunctionOrWorklistFunctionSecurity(FOCUS_IMPORT_CODE, true, false, false, false)
  );

  /** Create: the config's own gate when it has one (RDE: any per-type grant), else FD's `canDefine()`. */
  private readonly canCreate = computed(() => {
    const canCreate = this.config().canCreate;
    return canCreate ? canCreate() : this.canDefine();
  });

  /**
   * Row writes (Duplicate, Activate/Deactivate). FD: `canDefine()`, as before. RDE: the row's own type
   * must resolve to a code the user holds, so one granted type never writes another type's row.
   */
  private canWriteRow(row: FocusDefnRow): boolean {
    const rowCode = this.config().rowCode;
    return rowCode ? rowCode(row) !== undefined : this.canDefine();
  }

  /**
   * The function code a row opens and is audited under. FD: always `FD`. RDE: the row's per-type code,
   * or `undefined` when the user lacks it (an explicit map, no fall-through to another type).
   */
  private codeForRow(row: FocusDefnRow): MidasFunctions | undefined {
    const rowCode = this.config().rowCode;
    return rowCode ? rowCode(row) : MidasFunctions.FD;
  }

  /**
   * The code an audit row falls back to when `codeForRow` resolves none — the listing's own create code
   * (`FD` for Focus, `MRS` for Medical Records), never a hard-coded `FD` (engg-task 11.12). Only reachable
   * defensively: every caller is a row action already hidden when the row has no code.
   */
  private auditCodeForRow(row: FocusDefnRow): MidasFunctions {
    return this.codeForRow(row) ?? this.config().createCode;
  }

  /** `pageRows` keeps only the rows the config accepts (RDE: granted, mapped types). FD keeps all. */
  private visibleRows(rows: FocusDefnRow[]): FocusDefnRow[] {
    const rowVisible = this.config().rowVisible;
    return rowVisible ? rows.filter((row) => rowVisible(row)) : rows;
  }

  /**
   * Read as a property (the template and the spec both use `columns`), backed by a `computed` so the
   * array keeps one identity per config and `cm-listing-page` does not see a new input every cycle.
   */
  public get columns(): ListingColumn[] {
    return this.columnDefs();
  }

  private readonly columnDefs = computed<ListingColumn[]>(() => {
    const typeLabel = this.config().typeLabel;
    const columns: ListingColumn[] = [
    {
      field: 'Name',
      header: 'Name',
      type: 'link',
      // The other three columns keep their existing 14.5% each, and the actions column absorbs the
      // remainder (`.actions-column` in listing-page.component.scss) — 48.5% leaves it ~8%, enough for
      // the meatball menu (Figma 17639:112283 had Name at 37.5%, leaving actions ~19%).
      width: '48.5%',
      dataType: 'string',
      // The stored name is shown verbatim, trailing '@' included — the '@' is the Deactivated
      // storage flag (the Status column states it in words), but the grid shows the real stored name.
      value: (row: unknown) => (row as FocusDefnRow)?.Name ?? '',
    },
    {
      field: 'Type',
      header: 'Type',
      type: 'text',
      width: '14.5%',
      dataType: 'string',
      // RDE (D-13): the label for the row's origin, so the cell and the sort (which compares
      // `value(row)`) both use `Risk` / `Patient Relations` / `Employee Health`. FD: the raw field.
      ...(typeLabel ? { value: (row: unknown) => typeLabel(row as FocusDefnRow) } : {}),
    },
    { field: 'LastUpdate', header: 'Last Modified', type: 'date', width: '14.5%', dataType: 'date' },
    {
      field: 'Status',
      header: 'Status',
      type: 'status-tag',
      width: '14.5%',
      dataType: 'string',
      // Server-supplied since the Cache pagination change; `statusText` falls back to the local
      // derivation only when the field is absent (§6.5 contract rule 3).
      value: (row: unknown) => this.statusText(row as FocusDefnRow),
      tagSeverity: (_value: unknown, row: unknown) => this.statusSeverity(row as FocusDefnRow),
    },
    ];
    if (this.config().showType !== false) {
      return columns;
    }
    // Medical Records Definition (engg-task 11.12): no `Type` column — every row is `Encounter`. Its 14.5%
    // goes to Name, so Last Modified / Status keep their widths and the actions column its remainder.
    return columns
      .filter((column) => column.field !== 'Type')
      .map((column) => (column.field === 'Name' ? { ...column, width: '63%' } : column));
  });

  /**
   * The term the search box is *seeded* with — set once, on the pill restore, and never on a
   * keystroke.
   *
   * Deliberately a second signal rather than reusing `searchTerm()`: feeding the live term back into
   * `sympl-search-box`'s `[value]` would re-write the input's value on every debounced emission,
   * fighting the caret while the user is still typing. `searchTerm` is the query; this is the
   * initial render value.
   */
  private readonly searchSeed = signal('');

  /**
   * `debounceMs` is stated rather than left to the child's default: it is the keystroke coalescer for
   * a server-side search, so it belongs next to the fetch it throttles. The out-of-order protection
   * is separate and lives in `wireListStream` — a debounce alone cannot give it.
   *
   * `value` is what carries the search text across a **pill switch**. The pill snapshot restores
   * `searchTerm` (so the rows on screen match the query), but the child renders its box from this
   * config — without `value` the restored grid came back filtered under an empty search box.
   */
  public readonly search = computed(() => ({
    label: 'Search by name',
    placeholder: 'Search hint text',
    debounceMs: 300,
    value: this.searchSeed(),
  }));

  public readonly toolbarActions = computed<ListingAction[]>(() => [
    ...(this.canImport() ? [{ id: 'import', text: 'Import', variant: 'tertiary' as const }] : []),
    ...(this.canCreate()
      ? [{ id: 'create', text: this.config().createLabel, icon: 'si-plus', variant: 'primary' as const }]
      : []),
    { id: 'help', text: 'Help', icon: 'si-help-circle', slot: 'title' as const },
  ]);

  public readonly rowMenu = computed<ListingRowMenuItem[]>(() => {
    const { showViewCriteria } = this.config();
    const items: ListingRowMenuItem[] = [
    // The one row action that is not an immediate write — it opens the §3a modal first.
    // AB#1793203: a system focus cannot be duplicated, same `SystemFocus` gate as toggle-active below.
    {
      id: 'duplicate',
      text: 'Duplicate',
      icon: 'si-copy',
      hidden: (row: unknown) => !this.canWriteRow(row as FocusDefnRow),
      disabled: (row: unknown) => !!(row as FocusDefnRow)?.SystemFocus,
    },

    // The label flips on the ACTIVE flag, not on the displayed status: a Draft row still carries
    // an underlying active/deactivated state, so binding to the status would show the wrong verb.
    {
      id: 'toggle-active',
      text: (row: unknown) => (this.isDeactivated(row as FocusDefnRow) ? 'Activate' : 'Deactivate'),
      icon: (row: unknown) => (this.isDeactivated(row as FocusDefnRow) ? 'si-power' : 'si-power-off'),
      hidden: (row: unknown) => !this.canWriteRow(row as FocusDefnRow),
      disabled: (row: unknown) => !!(row as FocusDefnRow)?.SystemFocus,
    },

    // Visibility is `FDE` only — a *permission* gate. Status is a separate *state* gate: only an
    // **Active** definition is exportable. Draft has nothing published to export yet and Deactivated
    // is out of service, so both render Export read-only (disabled) rather than hidden — hiding it
    // would read as permission-denied, and the row's own Status tag already says why it is inert.
    {
      id: 'export',
      text: 'Export',
      // `si-export`, not `si-download`: the design's glyph is the tray with a **gapped top edge** and
      // the arrow pointing **up out of** it. `si-download` is the same tray with the arrow pointing
      // down *into* it, which reads as "save a file here" rather than "send this out of the system".
      // `si-upload`/`si-share` draw an unbroken tray and do not match the design either (AB#1765616).
      icon: 'si-export',
      hidden: () => !this.canExport(),
      disabled: (row: unknown) => !this.isExportable(row as FocusDefnRow),
    },
    { id: 'view-criteria', text: 'View qualifying criteria', icon: 'si-list-checks' },
    ];
    // Export is already hidden through `canExport` (config `showExport`); View qualifying criteria
    // has no permission gate in FD, so the RDE config drops the item outright (D-4).
    return showViewCriteria ? items : items.filter((item) => item.id !== 'view-criteria');
  });

  public readonly paging = computed<ListingPaging>(() => ({
    currentPage: this.currentPage(),
    pageSize: this.pageSize(),
    total: this.total(),
    showTotal: false,
  }));

  // ---- lifecycle / pill ----

  public ngOnInit(): void {
    // `initializePageTracking` fetches only when there is nothing to restore.
    this.initializePageTracking();
  }

  protected override initializePageTracking(): void {
    const route = this.router.url;
    const fromStorage = this.getOrInitializePill({
      Name: this.config().pillName,
      Description: '',
      Route: route,
      componentKey: this.config().componentKey,
    });

    let restored = false;

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        // Restore the *view* state so a switch-back lands where the user left.
        this.searchTerm.set(stored.searchTerm ?? '');
        // …and the box itself, so the restored (filtered) rows are shown under the term that
        // produced them rather than under an empty search box.
        this.searchSeed.set(stored.searchTerm ?? '');
        this.currentPage.set(stored.currentPage || 1);
        this.pageSize.set(stored.pageSize || 10);
        this.sort.set(stored.sort ?? null);

        // Ask the *service* — not this instance — whether the snapshot is stale. This component was
        // destroyed while the editor pill saved, so it cannot have observed the notification itself;
        // `FormDefinitionService` is the singleton that survived to record it.
        // F-6 (Task 11.11, 3.11): **any** stale definition reloads, not only a row on the stored page,
        // so a definition created or moved onto this page by a save is picked up too.
        const hasStaleData = this.formDefinitionService.hasStaleDefinitions();

        if (!hasStaleData) {
          // Data is fresh, restore it
          // **And the rows.** Switching pills must not re-hit the API: the snapshot is replayed
          // exactly as it was, the same way the Avoidable/Denied Days form restores `theData` from
          // storage instead of re-reading it (`modulecomponent.ts:1977-1990` — the `fromStorage`
          // branch fetches nothing, and the `else` branch is the only one that calls the server).
          // `restored` is gated on rows actually being present, so a snapshot written before the
          // first response landed still triggers the initial fetch rather than showing an empty grid.
          this.pageRows.set(stored.pageRows ?? []);
          this.total.set(stored.total ?? 0);
          this.pageCount.set(stored.pageCount ?? 0);
          restored = (stored.pageRows?.length ?? 0) > 0;
        }
        // else: hasStaleData is true, so restored stays false → will reload below
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }

    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    // Anything that changes a definition from *this* pill (Duplicate, Activate/Deactivate, Import)
    // calls `loadList` itself; edits made in an *editor* pill land here, via the stale check above.
    if (!restored) {
      this.loadList();
    }
  }

  protected getDataToStore(): FocusStudyDefnListEntity {
    return {
      pageRows: this.pageRows(),
      total: this.total(),
      pageCount: this.pageCount(),
      searchTerm: this.searchTerm(),
      currentPage: this.currentPage(),
      pageSize: this.pageSize(),
      sort: this.sort(),
    } as FocusStudyDefnListEntity;
  }

  /**
   * Snapshots the page on the way out — **this is what makes a pill switch free.**
   *
   * A pill switch is a route change, and `shouldReuseRoute` is forced to `false`
   * (`modulecomponent.ts:1943`), so this component is destroyed and a brand-new instance is
   * constructed on the way back. `ngOnDestroy` is therefore the only hook that still has the state,
   * which is exactly where `ModuleComponent` saves it (`modulecomponent.ts:892`) — Avoidable/Denied
   * Days retains its data because it inherits that. This component extends `OpenComponent`, whose
   * `ngOnDestroy` only unsubscribes, so without this override the snapshot would be written **only**
   * by Open-a-definition and Create (which call `saveDataToSessionStorage` themselves) and a plain
   * footer pill switch would fall through to a refetch.
   */
  public override ngOnDestroy(): void {
    // Guarded like `ModuleComponent.pageCleanup`: `closeForm` has already purged the storage key,
    // and saving after that would resurrect a closed pill's data under the same index.
    if (!this.pageCleanup) {
      this.saveDataToSessionStorage();
    }
    this.closeModalsOnLogout(this.authService.isUserLoggedIn());
    super.ngOnDestroy();
  }

  /** Set by `closeForm` so the `ngOnDestroy` snapshot is skipped for a pill that is going away. */
  private pageCleanup = false;

  private closeForm(): void {
    this.pageCleanup = true;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  // ---- read ----

  /**
   * Fetches **one page**. The server does the filtering and the paging, so the page number, page
   * size and search term all travel with the request and the response's `TotalCount` / `PageCount`
   * drive the pager.
   *
   * The list call takes **no** lock — do not call `lockCheck` on load (§6.1).
   *
   * @param page the 1-based page to fetch; defaults to the page currently shown
   */
  public loadList(page: number = this.currentPage()): void {
    this.loading.set(true);
    this.loadError.set('');
    // Emit, don't subscribe — `wireListStream`'s `switchMap` owns the in-flight request and cancels
    // whatever it supersedes.
    this.listRequest$.next(Math.max(1, page));
    // Note: the stale markers are cleared by the *response*, in `wireListStream` — not here. A
    // request that fails or is superseded must leave them standing.
  }

  // ---- derivations ----

  /** Display name — the trailing `@` stripped. Kept on the model: Activate strips it, Deactivate must not double-append. */
  public displayName(row: FocusDefnRow): string {
    return (row?.Name ?? '').replace(/@+$/, '');
  }

  /** `Deactivated` is encoded as a trailing `@` on `Name` — this is the **Active flag**. */
  public isDeactivated(row: FocusDefnRow): boolean {
    return (row?.Name ?? '').endsWith('@');
  }

  /**
   * Derived here from the two **persisted** flags, `Draft` and the trailing-`@` Active marker, per
   * the AC truth table — **Draft wins** over Active/Deactivated.
   *
   * `FocusCriteriaDefn.Status` is deliberately *not* used. It is derived server-side and only by the
   * list method (`UserFormDefnCopy` / `UserFormDefnGet` return the same DTO without it), and it does
   * not honour Draft-wins: OID 578 comes back as `Draft: true` with `Status: 'Deactivated'`. Reading
   * the flags is both correct and available on every DTO.
   *
   * Alloy casing, never upper-case.
   */
  public statusText(row: FocusDefnRow): string {
    if (row?.Draft) {
      return 'Draft';
    }
    return this.isDeactivated(row) ? 'Deactivated' : 'Active';
  }

  /**
   * Only an **Active** definition can be exported — Draft and Deactivated cannot.
   *
   * Keyed off the resolved status **text**, the same single source the tag is keyed off, so the
   * greyed-out Export can never disagree with the status the user is reading on that row. Written as
   * an allow-list (`=== 'Active'`) rather than a deny-list of the two blocked words: if the server
   * ever returns a fourth status, a deny-list would silently make it exportable.
   */
  public isExportable(row: FocusDefnRow): boolean {
    return this.statusText(row) === 'Active';
  }

  /**
   * `severity` is the only thing that varies — no class, no icon, no colour override. Keyed off the
   * resolved status **text**, so the tag colour can never disagree with the word next to it.
   */
  public statusSeverity(row: FocusDefnRow): ListingTagSeverity {
    switch (this.statusText(row)) {
      case 'Draft':
        return 'draft';
      case 'Deactivated':
        return 'primary';
      default:
        return 'success';
    }
  }

  // ---- child events ----

  /** Server-side search: a new term is a new first page. The debounce lives in `cm-listing-page`. */
  public onSearch(term: string): void {
    // Stored trimmed, because trimmed is what goes to the server — otherwise "bet " followed by
    // "bet" reads as a change and spends a second request on an identical query.
    const next = (term ?? '').trim();
    if (next === this.searchTerm()) {
      return; // the child re-emits on blur; don't spend a request on an unchanged term
    }
    this.searchTerm.set(next);
    this.loadList(1);
  }

  public onPage(event: ListingPageEvent): void {
    if (event?.pageSize && event.pageSize !== this.pageSize()) {
      // A page-size change invalidates the page numbering, so go back to page 1 rather than
      // trying to keep the user's position across two different griddings of the same list.
      this.pageSize.set(event.pageSize);
      this.loadList(1);
      return;
    }
    const page = event?.page || 1;
    if (page === this.currentPage()) {
      return;
    }
    this.loadList(page);
  }

  /**
   * Sorting itself happens in the child; the host only persists it for the pill restore.
   *
   * ⚠ **Known limitation, not an oversight:** with paging now server-side, the child sorts only the
   * page it holds — sorting page 1 will not pull a row up from page 3. Cache's
   * `getFocusCriteriaDefnList` accepts `CurPage`/`PageSize` but no sort field, so this cannot be
   * fixed client-side; it needs a sort parameter added alongside the pagination ones.
   */
  public onSort(sort: ListingSort): void {
    this.sort.set(sort);
  }

  public onAction(id: string): void {
    switch (id) {
      case 'create':
        this.createDefinition();
        break;
      case 'import':
        this.chooseImportFile();
        break;
      case 'help':
        this.helpService.loadHelpDocument(this.config().helpTopic);
        break;
    }
  }

  public onRowMenu(event: { id: string; row: unknown }): void {
    const row = event?.row as FocusDefnRow;
    switch (event?.id) {
      case 'duplicate':
        this.duplicate(row);
        break;
      case 'toggle-active':
        if (this.isDeactivated(row)) {
          this.activate(row);
        } else {
          this.deactivate(row);
        }
        break;
      case 'export':
        this.exportDefinition(row);
        break;
      case 'view-criteria':
        this.viewQualifyingCriteria(row);
        break;
    }
  }

  // ---- navigation ----

  /** `CF-024` — never navigate a row with a non-positive OID: `navigation.ts:118-120` uses `formOID` **as** the lock id. */
  public onRowActivate(row: unknown): void {
    const definition = row as FocusDefnRow;
    if (!definition?.OID || definition.OID <= 0) {
      return;
    }
    const code = this.codeForRow(definition);
    if (!code) {
      // RDE: an unmapped origin or a type the user lacks opens nothing; never another type's code.
      this.toastService.genericToast(DEFINITION_NO_ACCESS_MESSAGE, '', 'warning');
      return;
    }
    this.saveDataToSessionStorage();
    this.nv.navigate(
      code,
      0,
      0,
      0,
      '',
      this.messageRef,
      this.navModalRef,
      this.navParams,
      definition.OID
    );
  }

  /**
   * Every Create opens a **new, additional** pill (directed 2026-09-04). The pill key for an
   * unsaved definition would otherwise be `FD|0|0|0|0` for all of them, so a synthetic negative
   * `FormOID` slot keeps the keys distinct without touching `GetPillKey` or `Navigation`.
   * The editor treats `formOID <= 0` as new mode and sends `0` to the server.
   */
  private createDefinition(): void {
    this.saveDataToSessionStorage();
    this.openItemsService.newPageStatus = true;
    const createCode = this.config().createCode;
    const slot = allocateNewDefinitionSlot(
      this.openItemsService.getItemList(),
      this.config().slotCodes ?? createCode
    );
    this.nv.navigate(createCode, 0, 0, 0, '', this.messageRef, this.navModalRef, this.navParams, slot);
  }

  private viewQualifyingCriteria(row: FocusDefnRow): void {
    if (!row?.OID || row.OID <= 0) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        // Verbatim stored name, trailing `@` included — the same text the Name column shows, so a
        // Deactivated definition's popup names the row the user clicked (AB#1796516).
        title: quickMenu.qcDisplay + (row.Name ?? ''),
        FocusID: row.OID,
      },
      'qualifying-criteria-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalService.show(QualifyingCreteriaModalComponent, modalOptions);
  }

  // ---- mutations ----

  /**
   * Get → mutate → save → **always** unlock.
   *
   * The GET acquires a record lock that nothing else releases — a listing has no pill to own it —
   * so the `finalize` is load-bearing, not defensive (G6). It runs on success, on error, and on
   * the `LockMessage` abort.
   */
  private mutateDefinition(
    oid: number,
    mutate: (dto: FocusCriteriaDefn) => FocusCriteriaDefn,
    successMsg: string,
    functionCode: MidasFunctions = MidasFunctions.FD
  ): void {
    if (!oid || oid <= 0) {
      return; // CF-024 — never act on a non-positive OID
    }
    this.loading.set(true);
    let lockId = 0;
    let savedName = ''; // post-mutation name (`@` appended/stripped) — what the audit row carries

    this.subSink.sink = this.focusService
      .getUserFormDefinition(oid, false)
      .pipe(
        switchMap((dto) => {
          // Captured BEFORE the branch: the abort path still holds a lock and still releases it.
          lockId = dto?.LockID ?? 0;

          // Deactivate/Activate write the SOURCE row, so committing over another user's
          // in-progress edit is real data loss. Q15a — this abort is deliberately kept for these
          // two actions only; Duplicate/Export/Import do not consult LockMessage at all.
          if (dto?.LockMessage) {
            this.toastService.genericToast('Cannot complete action', dto.LockMessage, 'warning');
            return EMPTY;
          }
          const payload = mutate(dto);
          savedName = payload?.Name ?? '';
          return this.focusService.setUserFormDefinition(payload, 0);
        }),
        finalize(() => {
          if (lockId > 0) {
            this.lockingService.removeLock(lockId);
          }
          this.loading.set(false);
        })
      )
      .subscribe({
        next: () => {
          this.logMutateAccess(oid, savedName, functionCode);
          this.toastService.genericToast(successMsg, '', 'success');
          this.loadList(); // reload, never patch (§6.5 contract rule 4)
        },
        error: () => this.toastService.genericToast('Action failed', '', 'warning'),
      });
  }

  /**
   * The Activate/Deactivate audit row — **directed:** the same `Modify` row a save inside the editor
   * posts, because it is the same write. Legacy has no headless toggle: `btnAddActDeact_Click`
   * (`Focus/FocusDefinition.vb:2438`) only flips the `@` and `MakeFormDirty()`
   * (`Utilities/MaintenanceBaseForm.vb:300-325`, auto-save deliberately commented out), so legacy's row
   * is the editor's ordinary save row. Moving the toggle to the listing dropped it.
   *
   * Called from the save's `next`, not before it — the toggle aborts on `LockMessage`, and a rejected
   * toggle must not be audited as a change. `EntryLog: true` / inert `OID`: same contract as
   * `logDuplicateAccess`.
   *
   * @param name the name as saved, so the row shows the `@` state the action produced
   * @param functionCode FD, or the RDE row's own per-type code (the code its editor opens under)
   */
  private logMutateAccess(oid: number, name: string, functionCode: MidasFunctions): void {
    const log: AccessLog = GetDefaultAccessLog();
    log.Action = AccessLogAction.Modify;
    log.DataSaved = true;
    log.EntryLog = true;
    log.OID = oid ?? 0;
    log.FunctionCode = functionCode;
    log.FocusName = name ?? '';
    log.Application = AccessLogApplication.Web;
    // AB#1778958: not on subSink - a quick pill close cancelled it before AccessLogService could close the row
    this.accesslogService.addAuditLog(log).subscribe({
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /** Duplicate is modal-first: nothing is requested until the user confirms. */
  private duplicate(row: FocusDefnRow): void {
    // `onRowMenuSelect` does not re-check `disabled`, so the system-focus gate is repeated here (AB#1793203).
    if (!row?.OID || row.OID <= 0 || row.SystemFocus) {
      return;
    }
    const modalRef = this.modalService.show(
      DuplicateFocusStudyModalComponent,
      Utilities.getModalOptions<DuplicateFocusStudyModalComponent>(
        {
          sourceName: this.displayName(row),
          // Uppercased up front so the prefill matches what the editor's ValidateFormName
          // would store, and NOT truncated — the full value is shown; over 35 characters the modal blocks
          // Duplicate and shows a validation message instead.
          proposedName: `COPY OF ${this.displayName(row)}`.toUpperCase(),
          // Display only: RDE shows its type label (`Risk` / �); the copy still uses `row.Type`.
          sourceType: this.config().typeLabel?.(row) ?? row.Type,
          isRDE: this.config().origin === FocusDefnCriteriaOrigin.RemoteDataEntry,
          // Medical Records Definition (engg-task 11.12): its own title / duplicate wording, no Type line
          // and no option checkboxes. Absent for FD/RDE, which keep the modal exactly as before.
          ...(this.config().duplicate
            ? {
                titleOverride: this.config().duplicate.title,
                showType: this.config().duplicate.showType,
                showOptions: this.config().duplicate.showOptions,
              }
            : {}),
          authentication: !!row.AuthenticationRequired,
          displayDeactivatedItems: !!row.DisplayDeactivatedItems,
          preview: !!row.Preview,
        },
        'duplicate-focus-study-modal modal-dialog-centered'
      )
    );

    this.subSink.sink = modalRef.content.confirmed
      .pipe(take(1))
      .subscribe((result: DuplicateFocusStudyResult) => this.commitDuplicate(row, result));
  }

  /**
   * Mirrors legacy exactly: Cache copies the definition (`UserFormDefnCopy`), the client overrides
   * the name, then an ordinary Set persists it (`UserFormDefinition.vb:6484-6489`, then `:7085`).
   *
   * Deliberately **not** routed through `mutateDefinition` — that helper aborts on `LockMessage`,
   * and Duplicate does not verify lock status at all (directed; legacy agrees at `:6555-6560`,
   * because the middle tier thinks the *copier* holds the source). The unlock obligation is
   * unaffected: the copy call returns a `LockID`, so it gets its own `finalize`.
   */
  private commitDuplicate(row: FocusDefnRow, result: DuplicateFocusStudyResult): void {
    this.loading.set(true);
    let lockId = 0;

    this.subSink.sink = this.focusService
      // Type is static in the modal — always the SOURCE's type, never a user choice. Medical Records
      // forces `Encounter`, as legacy does on every save (engg-task 11.12).
      .userFormDefnCopy(row.OID, this.config().duplicate?.newFocusType ?? row.Type)
      .pipe(
        switchMap((copy) => {
          // `UserFormDefnCopy` returns a scratch object with `OID: 0` and `LockID: 0` — a copy is
          // saved as a NEW definition, so there is nothing to lock and nothing to release. Legacy
          // agrees: `Me.LockID = mobjFocDefn.OID` is 0 (`UserFormDefinition.vb:6555`), the
          // `OID <> 0` branch at `:6950` is skipped, and `objFocDefnSave.LockID` goes out as 0
          // (`:6971`). This stays only so the `finalize` is harmless if Cache ever starts
          // returning a real lock.
          lockId = copy?.LockID ?? 0;
          return this.focusService.setUserFormDefinition(this.buildDuplicateSavePayload(copy, result), 0);
        }),
        finalize(() => {
          if (lockId > 0) {
            this.lockingService.removeLock(lockId);
          }
          this.loading.set(false);
        })
      )
      .subscribe({
        next: (newOID: number) => {
          // Audited before the toast/refetch: `loadList` is the only other work on this path and it
          // does not tear the component down, but the log belongs with the write that caused it.
          this.logDuplicateAccess(result.name, newOID, this.auditCodeForRow(row));
          // The copy is LISTED, not opened — no new pill.
          this.toastService.genericToast(`${this.config().itemNoun} duplicated`, '', 'success');
          this.loadList();
        },
        error: () => this.toastService.genericToast('Duplicate failed', '', 'warning'),
      });
  }

  /**
   * The duplicate's audit row.
   *
   * **Directed:** a duplicate is audited *exactly as creating a new focus study* — one `Create` row
   * naming the **copy**, `DataSaved: true`. Nothing about the source definition is logged, and there is
   * no second row.
   *
   * Legacy gets this for free because "copy from" opens the editor
   * (`Focus/UserFormDefinition.vb:6540-6560`), so the copy inherits that form's entry/exit logs. Here the
   * copy is created and listed without ever opening a pill, so this listing has to post the row itself —
   * which is why the row was missing entirely.
   *
   * `EntryLog: true` — a new, self-contained row. Never `false`: Cache takes `OID` on an exit log as a raw
   * `^MPLOG` subscript and rewrites *that* row's associated-log pointer (`src/mac/mmAccessLog.MAC:139-140`)
   * instead of appending, which is the same mechanism that made repeat saves invisible in the audit report.
   * `OID` is inert on an entry row (`mmAccessLog.MAC:118-119`) and carries the new definition's OID only
   * for symmetry with the editor's posts; a Focus Definition row is identified by `FocusName`
   * (`mmAccessLog.MAC:121`).
   *
   * `FunctionCode` is `FD` — the same function the editor is opened under for a new definition
   * (`:672`), and legacy's `MidasObj.CurrentFunction.Code` there. Not `FDE`/`FDI`, which gate
   * Export/Import only.
   *
   * Posted from a listing, so there is no `ModuleComponent` audit machinery to reuse
   * (`OpenComponent` has none) — `accesslogService.addAuditLog` is the direct equivalent, as in
   * `cm-registration/member-relations/member-relations.component.ts:1038-1043`.
   *
   * @param name the copy's name, as typed in the Duplicate modal
   * @param newOID the OID `UserFormDefnSet` allocated for the copy
   * @param functionCode FD, or for RDE the source row's per-type code (a copy keeps the source's type)
   */
  private logDuplicateAccess(name: string, newOID: number, functionCode: MidasFunctions): void {
    const log: AccessLog = GetDefaultAccessLog();
    log.Action = AccessLogAction.Create;
    log.DataSaved = true;
    log.EntryLog = true;
    log.OID = newOID ?? 0;
    log.FunctionCode = functionCode;
    log.FocusName = name ?? '';
    log.Application = AccessLogApplication.Web;
    // AB#1778958: not on subSink - a quick pill close cancelled it before AccessLogService could close the row
    this.accesslogService.addAuditLog(log).subscribe({
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /**
   * Builds the `UserFormDefnSet` payload for a duplicate the way legacy builds it.
   *
   * **The copy DTO must not be echoed back wholesale.** Legacy never sends the object Cache handed
   * it — `FormDataSave` allocates a *fresh, empty* `ServerClasses.FocusCriteriaDefn` and copies over
   * only a whitelist, and says why in its own header comment
   * (`Focus/UserFormDefinition.vb:6905-6909`): the fields it re-sets are the ones "that can't be
   * changed in .NET, but are needed in Cache when saved."
   *
   * The three that matter here are gated behind `If mobjFocDefn.OID <> 0` at `:6950-6956`, commented
   * "These system focus properties must be preserved **only on an existing focus**":
   * `SystemCode`, `SystemFocus`, `SaveValidation`. A duplicate is a NEW definition (`OID: 0`), so
   * legacy sends none of the three — while `{...copy}` forwarded all of them, inherited from the
   * source. Alongside those, `LastUpdate` / `UpdateBy` are audit fields Cache stamps itself and
   * legacy never populates, and `LockMessage` / `LockItems` are read-only lock reporting.
   *
   * Everything legacy DOES always send is preserved from the copy (`:6970-6979`): `LockID`,
   * `Origin`, `StandardFileNumber`, `Type`, `WorkID`, `Preview` — plus the definition's actual
   * content (`Criteria`, `Rules`, `QualifyingCriteria`, …), which in legacy comes from the editor's
   * controls but here can only come from what Cache's copy produced.
   */
  private buildDuplicateSavePayload(
    copy: FocusCriteriaDefn,
    result: DuplicateFocusStudyResult
  ): FocusCriteriaDefn {
    const content: FocusCriteriaDefn = { ...(copy ?? {}) };
    for (const field of DUPLICATE_SAVE_OMITTED_FIELDS) {
      delete content[field];
    }

    const savedFlags = this.config().duplicate?.savedFlags;
    if (savedFlags) {
      // Medical Records Definition (engg-task 11.12, D-5): no Draft / Authentication / Preview in legacy MR,
      // so the copy is saved Active with all three off, keeps the source's own `DisplayDeactivatedItems`
      // (the modal offers no options), and keeps the copy's `Origin` (`MedicalRecordsQM`) from Cache.
      return {
        ...content,
        OID: 0,
        Name: result.name,
        Origin: FocusDefnCriteriaOrigin.MedicalRecordsQM,
        Draft: savedFlags.draft,
        AuthenticationRequired: savedFlags.authentication,
        Preview: savedFlags.preview,
      };
    }

    return {
      ...content,
      // A duplicate is always a new record. Stated rather than inherited so the OID can never
      // ride in from the copy DTO and turn an insert into an overwrite of the source.
      OID: 0,
      Name: result.name,
      // Set explicitly: `UserFormDefnCopy` is not `UserFormDefnNew`, so it may well
      // inherit the source's Draft value rather than defaulting to true.
      Draft: true,
      AuthenticationRequired: result.authentication,
      DisplayDeactivatedItems: result.displayDeactivatedItems,
      Preview: result.preview,
    };
  }

  private deactivate(row: FocusDefnRow): void {
    this.mutateDefinition(
      row?.OID,
      (dto) => ({ ...dto, Name: (dto?.Name ?? '').endsWith('@') ? dto.Name : `${dto?.Name ?? ''}@` }),
      `${this.config().itemNoun} deactivated`,
      this.auditCodeForRow(row)
    );
  }

  private activate(row: FocusDefnRow): void {
    this.mutateDefinition(
      row?.OID,
      (dto) => ({ ...dto, Name: (dto?.Name ?? '').replace(/@+$/, '') }),
      `${this.config().itemNoun} activated`,
      this.auditCodeForRow(row)
    );
  }

  // ---- export / import ----

  /**
   * The XML is generated server-side; the client only saves the bytes. The download name must
   * equal the focus **stored** name — legacy's import identifies the definition from the file name
   * (the substring between the last `\` and the last `.`), so the `@` is part of the identity and
   * is deliberately not stripped here.
   *
   * The `isExportable` check repeats the row menu's `disabled` on purpose — the menu item is the only
   * visible path today, but the handler is what actually spends the request.
   *
   * The name-character refusal is raised **here** rather than through the menu item's `disabled`, and
   * that is the whole point: a greyed-out Export says nothing about why, whereas a legacy name is
   * fixable and the user needs to be told how. So the item stays clickable and the click is answered
   * with the reason. Checked against the **stored** name, which is what becomes the file name.
   */
  private exportDefinition(row: FocusDefnRow): void {
    if (!row?.OID || row.OID <= 0 || !row?.Name || !this.isExportable(row)) {
      return;
    }
    if (EXPORT_BLOCKED_NAME_CHARACTERS.some((char) => row.Name.includes(char))) {
      this.toastService.genericToast(
        `Cannot export focus because the focus name contains unsupported characters: ${EXPORT_BLOCKED_NAME_CHARACTERS.join(' ')}.`,
        'Rename the focus and try again.',
        'error'
      );
      return;
    }
    this.loading.set(true);
    this.subSink.sink = this.focusService
      .focusExport(row.Name)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (blob) => {
          if (!blob) {
            this.toastService.genericToast('Export failed', '', 'warning');
            return;
          }
          // The saved file keeps the STORED name (`@` and all) because import identifies the focus by
          // file name; the toast uses the DISPLAY name, which is what the user sees in the grid.
          saveAs(blob, `${row.Name}.xml`);
          // The browser's own download chrome is not feedback we control — with a suppressed download
          // bar the user gets no confirmation at all — so this toast is the only reliable signal.
          this.toastService.genericToast(`${this.displayName(row)} successfully exported`, '', 'success');
        },
        error: () => this.toastService.genericToast('Export failed', '', 'warning'),
      });
  }

  private chooseImportFile(): void {
    // eslint-disable-next-line @typescript-eslint/no-shadow
    const input = this.importInput()?.nativeElement;
    if (input) {
      input.value = ''; // so re-picking the same file still raises `change`
      input.click();
    }
  }

  public onImportFileSelected(event: Event): void {
    // eslint-disable-next-line @typescript-eslint/no-shadow
    const input = event?.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) {
      return;
    }
    if (!/\.xml$/i.test(file.name)) {
      this.toastService.genericToast('Import requires an XML file', `${file.name} is not an .xml file.`, 'warning');
      input.value = '';
      return;
    }
    this.confirmImport(file);
  }

  /** Import is destructive — legacy prompts *"This action cannot be undone."* Keep the confirmation. */
  private confirmImport(file: File): void {
    const buttons: ModalResponseButton[] = [
      { text: 'Import', value: 'Import', buttonType: MessageButtonType.primary, action: MessageAction.save },
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ];
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Import focus definition',
        message: `Import ${file.name}? This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const hidden = this.modalService.onHidden.subscribe(() => {
      hidden.unsubscribe();
      if (messageRef.content?.formsaved && messageRef.content?.value === 'Import') {
        this.runImport(file);
      }
    });
  }

  /**
   * Upload then import. The server identifies the focus from the **file name**, so the original
   * name travels with both calls. The proxy returns a typed DTO rather than legacy's
   * `*****`-delimited string, so the outcome is read from `Success` / `Message`, not parsed.
   */
  private runImport(file: File): void {
    this.loading.set(true);
    this.subSink.sink = this.focusService
      .focusImportFileUpload(file, file.name)
      .pipe(
        switchMap((fileOID) => this.focusService.focusImport({ FileOID: fileOID, FocusFileName: file.name })),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (result) => {
          if (result?.Success) {
            // Legacy parity: a fixed sentence, no focus name. `FocusExportImport.vb` shows
            // "File Imported Successfully" and never asks the server which focus it created —
            // `FocusImportResults` is a session-wide accumulator of *every* imported focus, so
            // naming the subject from it listed unrelated definitions.
            this.toastService.genericToast('File Imported Successfully', '', 'success');
            this.loadList();
          } else if (result?.Status === FocusImportStatus.MissingDictionariesOrTerms) {
            this.reportImportDiscrepancies(result, file);
          } else {
            this.toastService.genericToast('Import failed', this.importFailureDetail(result, file), 'warning');
          }
        },
        error: () => this.toastService.genericToast('Import failed', '', 'warning'),
      });
  }

  /**
   * Detail line for a failed import. A duplicate name gets the offending focus named, which legacy's
   * fixed *"A Focus Definition with this name already exists."* never did — the name is the file's own
   * (minus the extension), the same value `FocusImport` is keyed on, so no extra server round-trip is
   * needed. `DuplicateName` is the whole gate — the proxy already parses Cache's sentence into that
   * status (`FocusImportResult.FromCacheResponse`), so matching the text here too would duplicate a
   * decision the server owns. Every other status shows the message Cache returned, verbatim — except
   * `MissingDictionariesOrTerms`, which never reaches here (see `reportImportDiscrepancies`) because
   * Cache's sentence for it points at a report this app cannot open.
   */
  private importFailureDetail(result: FocusImportResult | null | undefined, file: File): string {
    if (result?.Status === FocusImportStatus.DuplicateName) {
      return `A Focus Definition with this name, ${file.name.replace(/\.xml$/i, '')}, already exists`;
    }
    return result?.Message ?? '';
  }

  // ---- import discrepancy report ----

  /**
   * The dictionary/term discrepancy outcome. Legacy asks *"Cannot copy Focus Definition. Discrepancies
   * exist between source and destination. View discrepancies now?"* and, on **Yes**, writes a temp file
   * and shells out to Notepad (`Focus\FocusExportImport.vb:236-320`). The browser has no Notepad, so the
   * report is downloaded **unconditionally** and the toast says so — directed on AB#1765190, and the
   * reason the Yes/No prompt is deliberately not carried forward.
   *
   * Cache's own message is **not** surfaced on this branch. It reads *"One or more dictionaries or terms
   * are missing. Run "Focus Import Discrepancies" Standard Report for more details"*
   * (`src/mac/mmFocusUtil.MAC:1025`) — authored for the legacy audience, where that Standard Report
   * exists. It is not reachable from this app, so following it leads nowhere.
   *
   * Nothing was imported here (Cache's `IMPORTSTATUS = 2`, `mmFocusUtil.MAC:1008`), so there is
   * deliberately no success toast and no refetch.
   */
  private reportImportDiscrepancies(result: FocusImportResult, file: File): void {
    const rows = result?.Discrepancies ?? [];

    // An empty report reads as "no problems found", which is worse than admitting we can't list them.
    // The server drops any row it cannot split into five fields, silently, so an empty list here means
    // the payload was lost in transit — not that the import was clean.
    if (rows.length === 0) {
      this.toastService.genericToast(
        'Import failed',
        'Discrepancies exist between the source and destination, but the discrepancy report could not be read.',
        'warning'
      );
      return;
    }

    saveAs(
      new Blob([this.buildDiscrepancyReport(rows, file.name)], { type: 'text/plain;charset=utf-8' }),
      `FocusImportExport${this.reportTimestamp(new Date())}.txt`
    );
    this.toastService.genericToast(
      'Import failed',
      'Discrepancies exist between the source and destination. The discrepancy report has been downloaded automatically.',
      'warning'
    );
  }

  /**
   * The legacy report, reproduced write-for-write from `FocusExportImport.vb:261-304`: three header
   * lines, the *mismatched* (`MH`) section, then the *missing* (`MG`) section. Both `Reason:` headers are
   * emitted unconditionally, including when their section has no rows — that is what legacy does, and the
   * reader needs to see that the empty half was considered.
   *
   * `writeLine` stands in for `StreamWriter.WriteLine`, so legacy's `WriteLine(Environment.NewLine)`
   * ports as `writeLine('\r\n')` and the blank-line spacing falls out identical instead of being
   * eyeballed off a screenshot of the legacy output.
   */
  private buildDiscrepancyReport(rows: FocusImportDiscrepancy[], fileName: string): string {
    const out: string[] = [];
    const writeLine = (text: string): void => {
      out.push(`${text}\r\n`);
    };

    writeLine(`Attempted to copy ${fileName}`);
    writeLine('Focus was not copied');
    writeLine('Please resolve discrepancies prior to copying');
    writeLine('\r\n');

    writeLine(
      'Reason: The following items are mismatched - code exists in the destination area but the description is different or is inactive'
    );
    writeLine('\r\n');
    this.writeDiscrepancySection(rows, 'Mismatched', writeLine);

    writeLine('\r\n');
    writeLine('Reason: The following items are missing from the destination area');
    writeLine('\r\n');
    this.writeDiscrepancySection(rows, 'Missing', writeLine);

    return out.join('');
  }

  /**
   * One `Reason:` section. `Kind` is the server's decode of Cache's `MH`/`MG` exception marker
   * (`Models/FocusImportResult.cs:157-159`, from `mmFocusUtil.MAC:1096-1098`).
   *
   * The `Dictionary <number> <name>` sub-header is written only when the dictionary **number** changes,
   * via legacy's running comparison seeded with a single space (`FocusExportImport.vb:272`, `:278-281`).
   * That only groups correctly if rows arrive ordered by dictionary — which they do: Cache builds them
   * with `$ORDER` over the dictionary subscript (`mmFocusUtil.MAC:1010-1023`).
   */
  private writeDiscrepancySection(
    rows: FocusImportDiscrepancy[],
    kind: 'Mismatched' | 'Missing',
    writeLine: (text: string) => void
  ): void {
    let lastDictionary = ' ';
    for (const row of rows) {
      if (row?.Kind !== kind) {
        continue;
      }
      const dictionaryNumber = row.DictionaryNumber ?? '';
      if (dictionaryNumber !== lastDictionary) {
        writeLine(
          `Dictionary\t${this.toLen(dictionaryNumber, 5)}${' '.repeat(16)}${this.toLen(row.DictionaryName ?? '', 45)}\r\n`
        );
        lastDictionary = dictionaryNumber;
      }
      writeLine(
        `Code: ${this.toLen(row.TermCode ?? '', 15)}${' '.repeat(16)}Desc: ${this.toLen(row.TermDescription ?? '', 210)}\r\n`
      );
    }
  }

  /**
   * Legacy's `ToLen` (`FocusExportImport.vb:328-342`), quirk included: the 120-char wrap is tested
   * **first** and returns early, so a value longer than 120 is split and continued under a 43-space
   * indent rather than padded or truncated to `length`. Column alignment is the whole point of this
   * report being plain text, so the padding is not cosmetic.
   */
  private toLen(value: string, length: number): string {
    const text = value ?? '';
    if (text.length > 120) {
      return `${text.substring(0, 120)}\r\n${' '.repeat(43)}${text.substring(120)}`;
    }
    return text.length < length ? text.padEnd(length, ' ') : text.substring(0, length);
  }

  /**
   * Legacy's file-name stamp: `DateTime.Now.ToString()` with `/` and `:` replaced by `-`
   * (`FocusExportImport.vb:244-248`) — e.g. `FocusImportExport9-28-2026 10-29-53 AM.txt`. Written out
   * explicitly rather than through `toLocaleString()`, which would vary the shape by browser locale.
   */
  private reportTimestamp(now: Date): string {
    const pad = (n: number): string => `${n}`.padStart(2, '0');
    const hours12 = now.getHours() % 12 || 12;
    const meridiem = now.getHours() < 12 ? 'AM' : 'PM';
    return `${now.getMonth() + 1}-${now.getDate()}-${now.getFullYear()} ${hours12}-${pad(now.getMinutes())}-${pad(now.getSeconds())} ${meridiem}`;
  }
}
