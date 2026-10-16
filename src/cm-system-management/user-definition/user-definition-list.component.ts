import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { PillEntity } from 'src/cm-model/core';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';

/** Session-storage shape for the picker pill — the committed search text and sort the user left behind. */
interface UserDefinitionListStorageEntity extends PillEntity {
  search: string;
  sortField: string;
  sortOrder: number;
}

/**
 * The User Definition **landing page** — the searchable list of users, from which a row opens the detail
 * form and a row action starts a Duplicate (Copy From).
 *
 * ### Why a list page at all
 * Legacy has no landing page: `dicDesc` is a dictionary lookup in the detail form's own header, and
 * `dicCopyFrom` is a second lookup beside it. The target replaces the first with this page and the second
 * with this page's Duplicate action, which is a **UI-placement change only** — the Copy From field
 * contract (what is and is not copied) is unchanged and lives in the detail component.
 *
 * ### Why `OpenComponent` and not `ModuleComponent`
 * There is nothing to save here, no record and no lock, and `ModuleComponent.beforeOnInit` fetches patient
 * demographics for OIDs this page does not have. Precedent: `dictionary-maintenance`, which is the same
 * shape (picker pill -> per-record pill) and is what the routing here mirrors.
 *
 * ### Two columns the prototype asks for and this page cannot fill
 * The design's grid has **Linked employee** and **Provider** columns. The list is a dictionary lookup on
 * `Dictionary.UserDefn_2006`, which returns Name and Code only; the employee/provider links live on each
 * user's own record and there is no IRIS server method that returns them in bulk (`UserDefnList` does not
 * exist in either repo). Fetching them would mean one `UserDefnGet` per user — and each of those *takes
 * the record lock*, so loading the list would lock every user in the system. The two columns are therefore
 * **not rendered**, and closing the gap needs a new Cache server method rather than a client change.
 *
 * ### Two-phase load, then client-side operations (Role Maintenance pattern)
 * **Phase 1:** Load first 500 users (`LEGACY_PAGE_SIZE`) to check total count.
 * **Phase 2:** If total > 500, fetch ALL users in one call (up to server's `LEGACY_MAX_TO_RETURN` = 10,000).
 *
 * After load completes, **all search, sort, and pagination happen client-side** via reactive computed signals:
 * - `filteredUsers` — filters `allUsers` by committed search text (both Name and Code), then sorts
 * - `rows` — slices `filteredUsers` for the current page
 * - Search is committed, not instant-on-type: typing updates `searchInput`; `searchText` (what
 *   `filteredUsers` reads) only commits on Search/Enter (`onSearchSubmit`)
 * - Sorting toggles direction or changes field, all client-side with `localeCompare`
 * - Pagination just updates `currentPage`; `rows` computed auto-slices
 *
 * This matches `role-maintenance.component.ts` and fixes the non-working server-side sort that previously
 * existed. All 10,000 max users easily fit in browser memory, and client-side search/sort/pagination is a
 * better UX than the network delay the old server-side approach had.
 */
@Component({
  selector: 'cm-user-definition-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-definition-list.component.html',
  styleUrls: ['./user-definition-list.component.scss'],
  imports: [CommonModule, NgxSpinnerModule, TableModule, FormHeaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionListComponent
  extends OpenComponent<UserDefinitionListStorageEntity>
  implements OnInit
{
  readonly testIds = UserDefinitionTestIds.list;
  readonly title = 'User Definition';

  /** All users loaded from the server (complete dataset after two-phase load). */
  private readonly allUsers = signal<UserDefinitionLookupItem[]>([]);

  /** Committed search text — `filteredUsers` reads this; set from `searchInput` on Search/Enter. */
  protected readonly searchText = signal('');

  /** Live typed text, bound to the search box — not yet committed. */
  protected readonly searchInput = signal('');

  /** Current sort configuration. */
  protected readonly sortField = signal<'Name' | 'Code'>('Name');
  protected readonly sortOrder = signal(1);

  /** Current page number (1-indexed). */
  protected readonly currentPage = signal(1);

  /** Loading/error state. */
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);

  /**
   * Page size — used for both the initial load threshold (500) and client-side pagination (500).
   * Not user-configurable, so `sympl-paginator`'s size-changer is left off.
   */
  protected readonly pageSize = 500;

  /**
   * Filtered and sorted users — recomputes whenever allUsers, searchText, sortField, or sortOrder changes.
   * All filtering and sorting happens client-side after the bulk load completes.
   */
  protected readonly filteredUsers = computed(() => {
    let result = [...this.allUsers()];

    // 1. Filter by search text (both Name and Code)
    const term = this.searchText().toLowerCase().trim();
    if (term) {
      result = result.filter(
        (u) => u.Name.toLowerCase().includes(term) || u.Code.toLowerCase().includes(term)
      );
    }

    // 2. Sort
    const field = this.sortField();
    const order = this.sortOrder();
    result.sort((a, b) => {
      const aVal = (a[field] ?? '') as string;
      const bVal = (b[field] ?? '') as string;
      const cmp = aVal.localeCompare(bVal, undefined, { sensitivity: 'base' });
      return order === 1 ? cmp : -cmp;
    });

    return result;
  });

  /** Total pages based on filtered results. */
  protected readonly totalPages = computed(() => Math.ceil(this.filteredUsers().length / this.pageSize));

  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly spinner = inject(NgxSpinnerService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly userDefinitionService = inject(UserDefinitionService);
  private readonly helpService = inject(HelpService);

  private functionCode: MidasFunctions = MidasFunctions.DP;

  /**
   * Nonce for the `dup` matrix param — module-scoped (not an instance field) so it survives this
   * component being destroyed and recreated when the user navigates away to a duplicate pill and back.
   * Without it, two Duplicate clicks on the same source user (or any clicks landing in the same
   * millisecond) would compute the same `new-copy-<userOID>` pill key and collide on the second open.
   */
  private static duplicateNonce = 0;

  /** Same rationale as {@link duplicateNonce}, for the `new` matrix param Create sends. */
  private static createNonce = 0;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
  }

  /**
   * The current page of users to display — a slice of filteredUsers based on currentPage.
   * Recomputes automatically when filteredUsers or currentPage changes.
   */
  protected readonly rows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredUsers().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    // A Favorite / mega-menu click can re-navigate to this same path; without this Angular reuses the
    // instance and ngOnInit never re-runs. Mirrors system-security.component.ts and
    // files-and-interfaces.component.ts.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.DP;

    // CF-030: a system-level screen must drop any patient a previous pill left in the service, or the
    // shell keeps showing a patient banner this page has no context for.
    this.patientService.clearPatient();

    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: 'Users',
      Route: route,
      componentKey: this.functionCode,
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.searchText.set(stored.search ?? '');
        this.searchInput.set(stored.search ?? '');
        this.sortField.set((stored.sortField as 'Name' | 'Code') ?? 'Name');
        this.sortOrder.set(stored.sortOrder ?? 1);
      }
    }

    // CF-005: the pill "X" must actually close the page. There is nothing to save here, so the close
    // path is just "drop the pill and go home" — but it still has to be wired, or the X does nothing.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.saveDataToSessionStorage();
        this.openItemsService.removeItem(this.footerItemIndex);
        void this.router.navigate(['/home']);
      }
    });

    this.runSearch();
  }

  /**
   * `OpenComponent.ngOnDestroy` only unsubscribes — it does **not** persist pill state. Overridden so the
   * search text and sort survive a navigate-away, the same way `dictionary-maintenance` does.
   */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): UserDefinitionListStorageEntity {
    return {
      search: this.searchText(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
    } as UserDefinitionListStorageEntity;
  }

  /**
   * `cm-form-header`'s `helpDocumentKey` is left blank here (no static CSHID), so Help is wired
   * dynamically via `HelpService.getFieldHelp`, matching the live pattern in `userprompts.component.ts`.
   * `Function` = the readable function name, `Form` = the legacy VB.NET form class (`UserDefinition.vb`).
   */
  protected onHelp(): void {
    this.helpService.getFieldHelp('User Definition', 'UserDefinition', 'CareMgmt');
  }

  /** Tracks what's typed only — does not filter until `onSearchSubmit` commits it. */
  protected onSearch(event: Event | CustomEvent): void {
    const detail = (event as CustomEvent)?.detail as unknown;
    this.searchInput.set(typeof detail === 'string' ? detail : `${(event?.target as HTMLInputElement)?.value ?? ''}`);
  }

  /** Search button / Enter — commits `searchInput` into `searchText`. */
  protected onSearchSubmit(): void {
    this.searchText.set(this.searchInput());
    this.currentPage.set(1);
  }

  /** "Clear results" — empties both the search box and the committed filter. */
  protected clearResults(): void {
    this.searchInput.set('');
    this.searchText.set('');
    this.currentPage.set(1);
  }

  /** Toggles sort direction or changes sort field — all client-side. Resets to page 1. */
  protected onSort(field: 'Name' | 'Code'): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.currentPage.set(1);
  }

  /** Opens the detail form for an existing user. The detail route's OID is what keys its own pill. */
  protected openUser(userOID: number): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([`/user-definition/${this.functionCode}/${userOID}`]);
  }

  /**
   * Opens the detail form for a brand-new user. `new-<nonce>` rides the `UserOID` path segment itself
   * (not a query or matrix param — see `duplicateUser` below for why) as a per-click nonce: without it,
   * every New click would land on the same route/pill key, so a second New click would re-open (and
   * silently discard unsaved edits in) the first New pill instead of opening its own.
   * `UserDefinitionComponent.ngOnInit` parses this segment back out (`/^new-(\d+)$/`).
   */
  protected createUser(): void {
    this.saveDataToSessionStorage();
    void this.router.navigate(['/user-definition', this.functionCode, `new-${++UserDefinitionListComponent.createNonce}`]);
  }

  /**
   * Starts a Duplicate: a new record pre-populated from `copyFrom`. The detail component applies
   * legacy's exact `dicCopyFrom_Validated` field list — the row action only names the source.
   *
   * `dup-<copyFromOID>-<nonce>` rides the `UserOID` path segment itself, as plain path text rather than
   * a query param (`?copyFrom=`) or a matrix param (`;copyFrom=`):
   * - A query param is stripped off `router.url` before `OpenComponent.getOrInitializePill`'s pill-route
   *   comparison, which left Create and Duplicate (both landing on the same bare OID) with an identical
   *   stripped route — Duplicate silently took over Create's already-open pill.
   * - A matrix param survives that strip, but does NOT survive the footer's own
   *   `router.navigate([<the-whole-stored-route-as-one-string>])` call when a pill is reopened: Angular
   *   percent-encodes the `;` instead of matrix-parsing it, so the nonce is lost on revisit and a second,
   *   disconnected pill gets minted (the original is left stranded, its session data unreachable).
   * A plain path segment has neither problem — it round-trips through every navigation call exactly like
   * an OID digit does. `UserDefinitionComponent.ngOnInit` parses it back out (`/^dup-(\d+)-(\d+)$/`).
   *
   * The nonce itself is still a per-click counter, not derived from `userOID`: two Duplicate clicks on
   * the SAME source user (e.g. the first left unsaved, the user went back to the list, and duplicated it
   * again) must still land on two independent pills, not reopen the first one.
   */
  protected duplicateUser(userOID: number, event: Event): void {
    event.stopPropagation();
    this.saveDataToSessionStorage();
    void this.router.navigate([
      '/user-definition',
      this.functionCode,
      `dup-${userOID}-${++UserDefinitionListComponent.duplicateNonce}`,
    ]);
  }

  /**
   * Two-phase load pattern (matching Role Maintenance):
   * Phase 1: Load first 500 users quickly to check total count.
   * Phase 2: If TotalBatches > 1, fetch ALL users for client-side operations.
   * After load completes, all search/sort/pagination happens client-side via computed signals.
   */
  private runSearch(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);
    this.loading.set(true);

    // Phase 1: Load first pageSize (500) records to get total batch/page count
    // Don't pass pageSize override - use defaults (MaxToReturn: 10000, PageSize: 500) so server reports correct TotalBatches
    this.subSink.sink = this.userDefinitionService.searchUsers('', 'Name', 1).subscribe({
      next: ({ items, paging }) => {
        // TotalBatches is the number of pages; TotalCases is buggy server-side (returns current page count)
        const totalBatches = paging.TotalBatches || 0;

        if (totalBatches <= 1) {
          // All users fit in one page — no second call needed
          this.allUsers.set(items);
          this.spinner?.hide();
          this.loading.set(false);
          return;
        }

        // Phase 2: Fetch all users — derive total from TotalBatches * pageSize
        const estimatedTotal = totalBatches * this.pageSize;
        this.subSink.sink = this.userDefinitionService.searchUsers('', 'Name', 1, estimatedTotal).subscribe({
          next: (allResponse) => {
            this.allUsers.set(allResponse.items);
            this.spinner?.hide();
            this.loading.set(false);
          },
          error: () => {
            // Fall back to first page data
            this.allUsers.set(items);
            this.spinner?.hide();
            this.loading.set(false);
          },
        });
      },
      error: () => {
        // "No users" and "the list could not be read" are different facts on a page whose whole purpose
        // is to list users, so the failure is announced rather than rendered as an empty grid.
        this.loadFailed.set(true);
        this.allUsers.set([]);
        this.spinner?.hide();
        this.loading.set(false);
        this.toastService.genericToast('Users could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }

  /**
   * Page change — all client-side now. Just updates currentPage; the rows computed automatically
   * slices filteredUsers for the new page.
   */
  protected onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event?.detail?.page || 1;
    this.currentPage.set(page);
  }
}
