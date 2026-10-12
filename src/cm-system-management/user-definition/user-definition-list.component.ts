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
import { Paging } from 'src/cm-model/public-api';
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
 * ### Server-side paged, not a bulk fetch
 * This used to call `UserDefinitionService.getLookup(Users)` — `UserDefinition/lookup/Users`, which always
 * sends `MaxToReturn = 9999` and has no `PageSize` — once, holding the entire dictionary client-side and
 * virtual-scrolling it. Legacy's own picker over this same dictionary (`frmExpandedDLU`) pages server-side
 * at 500 rows via `DictLookupNextPage`/`PreviousPage`, so this page now goes through
 * `UserDefinitionService.searchUsers`/`pageUserDefnList`, which call the generic, already-paginated
 * `core/dictionarylookup` + `core/dictionary/next|previous/{workId}` endpoints instead (the same ones
 * `DictLookupComponent`, the app's generic dictionary-lookup modal, already uses) — no WebAPI change
 * needed. The Search button commits a new server search (page 1); Prev/Next walk the committed search's
 * `WorkID`, which already carries whatever sort that search was run with. Clicking a column header is
 * also a fresh server search (page 1) with `SortColumn`/`SortColumnDirection` set — not a local re-sort
 * of whatever page happens to be loaded — so sort order is correct across the whole result set, not just
 * the current page.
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

  protected readonly users = signal<UserDefinitionLookupItem[]>([]);
  /** Live text in the search box — updated on every keystroke, but does not trigger a search by itself. */
  protected readonly searchInput = signal('');
  /** The last-committed search — what the current page of results was actually fetched with. */
  protected readonly search = signal('');
  protected readonly sortField = signal<'Name' | 'Code'>('Name');
  protected readonly sortOrder = signal(1);
  protected readonly loadFailed = signal(false);

  /** `WorkID`/`BatchNumber`/`TotalBatches`/`TotalCases` for the committed search's current page. */
  protected readonly paging = signal<Paging>({
    WorkID: 0,
    BatchNumber: 1,
    TotalBatches: 0,
    TotalCases: 0,
    SelectedBatch: 1,
  });
  /** Fixed page size the server pages at — see {@link UserDefinitionService}'s `LEGACY_PAGE_SIZE`. Not
   * user-configurable, so `sympl-paginator`'s own size-changer is left off. */
  protected readonly pageSize = 500;
  protected readonly totalPages = computed(() => this.paging().TotalBatches);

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
   * The current page, as the server returned it. Neither `search` nor sort is applied here anymore —
   * both are the server's job now (see the class doc): `onSort` re-runs the search with
   * `SortColumn`/`SortColumnDirection` rather than re-ordering whatever page happens to be loaded.
   * `computed()` rather than a getter so the template reads a stable reference, not a fresh array every
   * CD cycle.
   */
  protected readonly rows = computed(() => this.users());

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
        this.searchInput.set(stored.search ?? '');
        this.search.set(stored.search ?? '');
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
      search: this.search(),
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

  /** Tracks what is typed; does not search. Searching only happens on {@link onSearchSubmit}. */
  protected onSearch(event: Event | CustomEvent): void {
    const detail = (event as CustomEvent)?.detail as unknown;
    this.searchInput.set(typeof detail === 'string' ? detail : `${(event?.target as HTMLInputElement)?.value ?? ''}`);
  }

  /** The Search button (or Enter in the box) commits `searchInput` and re-runs the search at page 1. */
  protected onSearchSubmit(): void {
    this.search.set(this.searchInput());
    this.runSearch();
  }

  /** "Clear results" — empties the search box and re-runs the default (unfiltered) page-1 load. */
  protected clearResults(): void {
    this.searchInput.set('');
    this.search.set('');
    this.runSearch();
  }

  /** Re-runs the committed search server-side with the new sort — see the class doc. */
  protected onSort(field: 'Name' | 'Code'): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.runSearch();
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

  /** Runs the committed `search()` as a fresh server-side search — always lands on page 1. */
  private runSearch(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);

    const sortDirection: 1 | -1 = this.sortOrder() === -1 ? -1 : 1;
    this.subSink.sink = this.userDefinitionService.searchUsers(this.search(), this.sortField(), sortDirection).subscribe({
      next: ({ items, paging }) => {
        this.users.set(items);
        this.paging.set(paging);
        this.spinner?.hide();
      },
      error: () => {
        // "No users" and "the list could not be read" are different facts on a page whose whole purpose
        // is to list users, so the failure is announced rather than rendered as an empty grid.
        this.loadFailed.set(true);
        this.users.set([]);
        this.spinner?.hide();
        this.toastService.genericToast('Users could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }

  /**
   * `sympl-paginator`'s numbered `<< < 1 2 3 … > >>` control (same widget `role-maintenance` and
   * `focus-search` already use) — jumps straight to the clicked page via the committed search's
   * `WorkID`, rather than walking Next/Previous one step at a time.
   */
  protected onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event?.detail?.page || 1;
    if (page === this.paging().BatchNumber) {
      return;
    }

    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.userDefinitionService.pageUserDefnList('page', this.paging().WorkID, page).subscribe({
      next: ({ items, paging }) => {
        this.users.set(items);
        this.paging.set(paging);
        this.spinner?.hide();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('Users could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }
}
