import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { ListingPageComponent } from 'src/cm-core/layout/listing-page/listing-page.component';
import {
  ListingAction,
  ListingColumn,
  ListingPageEvent,
  ListingPaging,
  ListingRowMenuItem,
  ListingSort,
} from 'src/cm-core/layout/listing-page/listing-page.types';
import { PillEntity } from 'src/cm-model/core';
import { HelpService } from 'src/cm-help/service/help.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import { UserFieldsDefinitionListTestIds } from './user-fields-definition-list.testids';

/** One listing row — an extended screen, with its definition's OID (0 = not defined yet). */
export type UserFieldsDefnRow = UserFieldItem;

/** What survives a pill switch-away. Same shape as the Focus Study listing's snapshot. */
export interface UserFieldsDefnListEntity extends PillEntity {
  /** The page of rows that was on screen — restored as-is, so a switch-back refetches nothing. */
  pageRows: UserFieldsDefnRow[];
  total: number;
  pageCount: number;
  searchTerm: string;
  currentPage: number;
  pageSize: number;
  sort: ListingSort | null;
}

/** The listing pill's component key — the bare function code, per `CMFunctionsTree.UserFieldDef.GetPillKey`. */
export const USER_FIELDS_LISTING_KEY = MidasFunctions.ESD + '|';

/**
 * User Fields Definition listing (engg-task 11.4).
 *
 * Replaces the legacy-style `User Fields Definition` selector **modal** (`ExtScreenDefn.vb`) with a
 * listing **pill** on the shared `cm-listing-page`: search by name, sort, page, and open a screen's
 * definition in the shared Form Designer editor. A **sibling** of the Focus Study Definition listing,
 * not a copy of it: User Fields screens are a fixed set, so there is no Create, Duplicate,
 * Activate/Deactivate, Export, Import or qualifying criteria here.
 *
 * Division of labour with `cm-listing-page`: the shared component owns presentation and interaction
 * only. Fetching, locking, the pill lifecycle and toasts are all here.
 */
@Component({
  selector: 'cm-app-user-fields-definition-list',
  standalone: true,
  imports: [ListingPageComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-fields-definition-list.component.html',
  styleUrl: './user-fields-definition-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFieldsDefinitionListComponent extends OpenComponent<UserFieldsDefnListEntity> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = UserFieldsDefinitionListTestIds;

  private readonly destroyRef = inject(DestroyRef);
  private readonly userFieldDefinitionService = inject(UserFieldDefinitionService);
  private readonly authService = inject(AuthenticationService);
  private readonly lockingService = inject(LockingService);
  private readonly helpService = inject(HelpService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly toastr = inject(ToastrService);
  private readonly encounterService = inject(EncounterService);
  private readonly formDefinitionService = inject(FormDefinitionService);
  private readonly patientService = inject(PatientService);

  // ---- state ----
  /** The **current page only**, exactly as the API returned it — paging and search are server-side. */
  public readonly pageRows = signal<UserFieldsDefnRow[]>([]);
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

  /** `Navigation`, not `router.navigate` — it performs the pre-navigation `lockCheck`. */
  private readonly nv: Navigation;

  /** `Navigation` needs these three; the listing itself raises no message modal. */
  private readonly messageRef: BsModalRef = null;
  private readonly navModalRef: BsModalRef = null;
  private readonly navParams = {};

  /** Set by `closeForm` so the `ngOnDestroy` snapshot is skipped for a pill that is going away. */
  private pageCleanup = false;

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
   * **One list request in flight, ever** — mirrors the Focus Study listing's `wireListStream`.
   *
   * Search is debounced in the child, but a debounce does not order responses: overlapping requests
   * would let the *last response* win the grid rather than the *last request*. `switchMap` cancels the
   * superseded HTTP subscription. `catchError` sits inside the `switchMap` so one failure cannot tear
   * the outer stream down and leave every later search/page silently dead.
   */
  private wireListStream(): void {
    this.listRequest$
      .pipe(
        switchMap((requestedPage) =>
          this.userFieldDefinitionService
            .getUserFieldDefinitionList(requestedPage, this.pageSize(), this.searchTerm().trim())
            .pipe(
              map((response) => ({ requestedPage, response, failed: false })),
              catchError(() => of({ requestedPage, response: null, failed: true }))
            )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ requestedPage, response, failed }) => {
        if (failed) {
          this.pageRows.set([]);
          this.total.set(0);
          this.pageCount.set(0);
          this.loading.set(false);
          this.loadError.set('User field definitions could not be loaded.');
          this.toastService.genericToast('Unable to load user field definitions', '', 'warning');
          return;
        }

        const pages = response?.PageCount ?? 0;

        // A narrower search can shrink the list under us: asking for page 4 of a now-2-page list
        // returns an empty page, so re-request the last real page instead.
        if (pages > 0 && requestedPage > pages) {
          this.listRequest$.next(pages);
          return;
        }

        this.pageRows.set(response?.UserFieldItems ?? []);
        this.total.set(response?.TotalCount ?? 0);
        this.pageCount.set(pages);
        this.currentPage.set(requestedPage);
        this.loading.set(false);

        // Fresh rows have *landed*, so whatever an editor pill flagged is superseded (cleared here,
        // not at dispatch — a failed or cancelled request must leave the markers standing).
        this.formDefinitionService.clearStaleDefinitions();
      });
  }

  // ---- presentation ----

  /**
   * Three columns (U-1): Name · Last Modified · the `Open` action. No Status and no In Use column.
   * Name takes the width the Focus listing splits across Name + Type + Status; Last Modified keeps
   * the Focus listing's 14.5%; the actions column absorbs the remainder (~8%, as on the Focus listing).
   */
  public readonly columns: ListingColumn[] = [
    {
      field: 'Name',
      header: 'Name',
      type: 'link',
      width: '77.5%',
      dataType: 'string',
      value: (row: unknown) => (row as UserFieldsDefnRow)?.Name ?? '',
    },
    // `UserFieldItem.LastUpdate` — when the definition was last edited. A screen with no definition
    // yet (OID 0) renders whatever Cache returns for it; blank when it returns nothing (task Q2).
    { field: 'LastUpdate', header: 'Last Modified', type: 'date', width: '14.5%', dataType: 'date' },
  ];

  /**
   * The term the search box is *seeded* with — set once, on the pill restore, never on a keystroke
   * (feeding the live term back into the box would fight the caret while the user types).
   */
  private readonly searchSeed = signal('');

  public readonly search = computed(() => ({
    label: 'Search by name',
    placeholder: 'Search hint text',
    debounceMs: 300,
    value: this.searchSeed(),
  }));

  /** Help only — no Create / Import: User Fields screens are a fixed set. */
  public readonly toolbarActions: ListingAction[] = [
    { id: 'help', text: 'Help', icon: 'si-help-circle', slot: 'title' },
  ];

  /** The single row action, rendered as a `sympl-tertiary-button` (`rowActionMode="button"`). */
  public readonly rowMenu: ListingRowMenuItem[] = [{ id: 'open', text: 'Open' }];

  public readonly paging = computed<ListingPaging>(() => ({
    currentPage: this.currentPage(),
    pageSize: this.pageSize(),
    total: this.total(),
    showTotal: false,
  }));

  // ---- lifecycle / pill ----

  public ngOnInit(): void {
    // CF-030: an administrative screen with no patient banner — purge any patient context carried
    // over from a previously-visited patient-keyed form before anything else runs.
    this.patientService.clearPatient();
    // `initializePageTracking` fetches only when there is nothing to restore.
    this.initializePageTracking();
  }

  protected override initializePageTracking(): void {
    const route = this.router.url;
    const fromStorage = this.getOrInitializePill({
      Name: 'User Fields Definition',
      Description: '',
      Route: route,
      componentKey: USER_FIELDS_LISTING_KEY,
    });

    let restored = false;

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.searchTerm.set(stored.searchTerm ?? '');
        this.searchSeed.set(stored.searchTerm ?? '');
        this.currentPage.set(stored.currentPage || 1);
        this.pageSize.set(stored.pageSize || 10);
        this.sort.set(stored.sort ?? null);

        // Ask the *service* whether the snapshot is stale — this instance was destroyed while the
        // editor pill saved or deleted. A row is stale when either its OID or its standard file number
        // was flagged: a definition created on an undefined screen still has OID 0 on this row.
        const hasStaleData =
          stored.pageRows?.some(
            (row) =>
              this.formDefinitionService.isDefinitionStale(row?.OID) ||
              this.formDefinitionService.isStandardFileNumberStale(row?.StandardFileNumber)
          ) ?? false;

        if (!hasStaleData) {
          // Switching pills must not re-hit the API: replay the snapshot exactly as it was. Gated on
          // rows being present, so a snapshot written before the first response still fetches.
          this.pageRows.set(stored.pageRows ?? []);
          this.total.set(stored.total ?? 0);
          this.pageCount.set(stored.pageCount ?? 0);
          restored = (stored.pageRows?.length ?? 0) > 0;
        }
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }

    // CF-005: the pill "X" only emits for the selected pill; the owner has to close itself.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    if (!restored) {
      this.loadList();
    }
  }

  protected getDataToStore(): UserFieldsDefnListEntity {
    return {
      pageRows: this.pageRows(),
      total: this.total(),
      pageCount: this.pageCount(),
      searchTerm: this.searchTerm(),
      currentPage: this.currentPage(),
      pageSize: this.pageSize(),
      sort: this.sort(),
    } as UserFieldsDefnListEntity;
  }

  /**
   * Snapshots the page on the way out — this is what makes a pill switch free. `OpenComponent`'s own
   * `ngOnDestroy` only unsubscribes, so without this a footer pill switch would fall through to a
   * refetch (same reasoning as the Focus Study listing).
   */
  public override ngOnDestroy(): void {
    if (!this.pageCleanup) {
      this.saveDataToSessionStorage();
    }
    this.closeModalsOnLogout(this.authService.isUserLoggedIn());
    super.ngOnDestroy();
  }

  private closeForm(): void {
    this.pageCleanup = true;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  // ---- read ----

  /**
   * Fetches **one page**. The list call takes **no** lock.
   *
   * @param page the 1-based page to fetch; defaults to the page currently shown
   */
  public loadList(page: number = this.currentPage()): void {
    this.loading.set(true);
    this.loadError.set('');
    this.listRequest$.next(Math.max(1, page));
  }

  // ---- child events ----

  /** Server-side search: a new term is a new first page. The debounce lives in `cm-listing-page`. */
  public onSearch(term: string): void {
    const next = (term ?? '').trim();
    if (next === this.searchTerm()) {
      return; // the child re-emits on blur; don't spend a request on an unchanged term
    }
    this.searchTerm.set(next);
    this.loadList(1);
  }

  public onPage(event: ListingPageEvent): void {
    if (event?.pageSize && event.pageSize !== this.pageSize()) {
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
   * Sorting happens in the child; the host only persists it for the pill restore. As on the Focus
   * listing, it sorts only the page on screen — Cache takes no sort parameter.
   */
  public onSort(sort: ListingSort): void {
    this.sort.set(sort);
  }

  public onAction(id: string): void {
    if (id === 'help') {
      this.helpService.loadHelpDocument('');
    }
  }

  /** The Name link. Exactly the same path as `Open` — one navigation, so the two cannot drift. */
  public onRowActivate(row: unknown): void {
    this.openDefinition(row as UserFieldsDefnRow);
  }

  public onRowMenu(event: { id: string; row: unknown }): void {
    if (event?.id === 'open') {
      this.openDefinition(event.row as UserFieldsDefnRow);
    }
  }

  // ---- navigation ----

  /**
   * Opens a screen's definition in the editor pill.
   *
   * Seeds exactly what the retired selector modal seeded (`user-fields-definition.component.ts`):
   * the **last two digits** of `StandardFileNumber` and the screen name, which the editor reads for a
   * definition that does not exist yet (`assignUDFName`, `theData.StandardFileNumber`).
   *
   * - **OID > 0** — a defined screen: navigate by OID, which `Navigation` also uses as the `MIDPFC`
   *   lock id, so the lock check receives the real record id (CF-024).
   * - **OID 0** — no definition yet: `0` now means "the listing", so the editor opens on the
   *   deterministic negative slot `-StandardFileNumber` instead. Reopening the same undefined screen
   *   resolves to the same pill key and activates the existing pill rather than starting a second
   *   draft definition for it. `Navigation` skips the lock check for a non-positive `MIDPFC` id.
   *
   * `newPageStatus` is forced **false**: it is the Focus "Create" flag that raises the Study details
   * name/type prompt, and a User Fields definition has a fixed name and no type.
   */
  public openDefinition(row: UserFieldsDefnRow): void {
    const fileNumber = Number(row?.StandardFileNumber);
    if (!row || !(fileNumber > 0)) {
      return;
    }
    const sfn = String(row.StandardFileNumber);
    this.openItemsService.standardFileNumber = sfn.slice(sfn.length - 2);
    this.openItemsService.userSelectedValue = row.Name;
    this.openItemsService.newPageStatus = false;
    this.saveDataToSessionStorage();
    const formOID = row.OID > 0 ? row.OID : -Math.abs(fileNumber);
    this.nv.navigate(
      MidasFunctions.ESD,
      0,
      0,
      0,
      '',
      this.messageRef,
      this.navModalRef,
      this.navParams,
      formOID
    );
  }
}
