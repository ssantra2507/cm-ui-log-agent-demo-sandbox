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
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { Observable, of } from 'rxjs';
import { skip, switchMap } from 'rxjs/operators';
import { AccessLogAction, IndicatorProfiles, MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { GetDefaultAccessLog } from 'src/cm-model/accesslog';
import {
  IndicatorProfileListStorageEntity,
  IndicatorProfileRow,
  IndicatorProfileSortField,
} from 'src/cm-model/indicator-profile-definition';
import { Paging } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';

/** CF-008: the confirm-modal cancel branch must not share the delete call's own success value. */
const DELETE_CANCELLED = Symbol('delete-cancelled');

/** Fixed page size, matching RPTRK's list (`report-document-list.component.ts`) and its "1-10 of N" range. */
const PAGE_SIZE = 10;

/**
 * SmarTrack Reporting -> **Indicator Profile Definition** — the landing page (`DINP`).
 *
 * Legacy (`SmarTrackReporting/IndicatorProfileDefn.vb`) has no landing page: a profile is picked through the
 * `Description` field's own dictionary lookup over `IndicatorProfiles_137`, which can run only once per form
 * (`DisableLookup = True` after the first load). This page **is** that lookup's data, rendered inline (`D-33`),
 * so profiles can be switched freely and opened side by side (`D-1`, `D-10`).
 *
 * ### Copied from the Role Definition list, verbatim where it matters
 * `ROLEDF` is this form's structural twin — non-patient `FeatureLevel.System`, no inquiry code, list -> per-record
 * pills — so the three navigations, the per-click `new-`/`dup-` nonces riding the path segment, the
 * `saveDataToSessionStorage()` before each navigate, and `OpenComponent` (not `ModuleComponent`: there is nothing
 * to save here, no record and no lock) are all taken from `role-definition-list.component.ts`. Each clause exists
 * because a specific bug was fixed there; see that file's `duplicateRole` for why the nonce is a path segment.
 *
 * ### Data (AB#1790102 — hybrid: real server paging while browsing, bulk fetch while searching)
 * Two independent data paths, chosen by whether a search is committed ({@link isSearching}), so the
 * template's own `pagedRows()`/`resultCount()`/`pageCount()` stay the single source either mode reads:
 *
 * - **Browsing** (no committed search) — `IndicatorProfileDefnService.loadProfilesPage`/`pageProfiles`,
 *   real per-page `DictLookupExecute` calls via a `WorkID` (the same `core/dictionarylookup`/`getBatch`
 *   primitives `app-dictlookup`'s own `loadDictionaryData`/`loadBatch` split uses for every other dictionary
 *   lookup in the app). Replaces the earlier one-shot `loadAllProfiles()` (still on the service, still
 *   covered by its own tests, just no longer called from here) because that single uncapped
 *   `MaxToReturn: 10000` call was the slow path reported in AB#1790102.
 * - **Searching** (committed, non-empty `searchText`) — `IndicatorProfileDefnService.searchAllProfiles`,
 *   a bulk fetch of every matching row, sorted/paginated client-side from here exactly like the original
 *   design did. Required because Cache's `DictLookupExecute` needs `SearchColumn: 'Both'` to search the
 *   Code *and* Description indices, and `CoreController.cs:100-141`'s handling for `'Both'`
 *   unconditionally overwrites the response's `NumResults` with just that response's own row count
 *   (`:138`) — confirmed live: real per-page paging under an active search reported "10 results" instead
 *   of the true total. A bulk fetch never reads `NumResults` for anything (just `items.length`), so the bug
 *   doesn't apply to it.
 *
 * `Title`/`Last Modified` come through in both paths (`D-32`): both services send
 * `DisplayFields: IndicatorProfiles`, same as `loadAllProfiles` always did.
 */
@Component({
  selector: 'cm-app-indicator-profile-definition',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicator-profile-definition.component.html',
  styleUrls: ['./indicator-profile-definition.component.scss'],
  imports: [CommonModule, NgxSpinnerModule, TableModule, TooltipModule, FormHeaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorProfileDefinitionComponent
  extends OpenComponent<IndicatorProfileListStorageEntity>
  implements OnInit
{
  readonly title = 'Indicator Profile Definition';
  /** Same topic the editor's own Help uses — `cm-form-header`'s built-in Help button loads it directly. */
  readonly helpTopic = 'Indicator_Profile_Definition';

  /** Live text in the search box — typing only updates this; filtering doesn't run until `onSearchSubmit`/
   * `clearResults` commits it into {@link searchText} (AB#1790102: a committed search is now a bulk fetch,
   * not something to re-run on every keystroke) — the same split `user-definition-list.component.ts` uses. */
  protected readonly searchInput = signal('');
  /** Committed search text. Non-empty switches the whole page into search mode — see {@link isSearching}. */
  protected readonly searchText = signal('');
  protected readonly sortField = signal<IndicatorProfileSortField>('');
  protected readonly sortOrder = signal(1);
  protected readonly loadFailed = signal(false);
  /** "No silent caps" — the lookup stops at `MAX_TO_RETURN`, so a count at the cap means there may be more. */
  protected readonly truncated = signal(false);

  /** A committed search switches the page from server-paged browsing to a client-paginated bulk result. */
  protected readonly isSearching = computed(() => this.searchText().trim().length > 0);

  // ---- Browsing (no committed search): `browseRows`/`browsePaging` hold exactly the page the server last
  // returned via `IndicatorProfileDefnService.loadProfilesPage`/`pageProfiles` — real per-page fetches, no
  // full in-memory array.
  protected readonly browseRows = signal<IndicatorProfileRow[]>([]);
  private static readonly EMPTY_PAGING: Paging = { TotalCases: 0, TotalBatches: 0, WorkID: 0, BatchNumber: 1, SelectedBatch: 1 };
  protected readonly browsePaging = signal<Paging>(IndicatorProfileDefinitionComponent.EMPTY_PAGING);

  // ---- Searching (committed search present): `searchRows` holds every matching row from one bulk
  // `IndicatorProfileDefnService.searchAllProfiles` call; sort and paging both happen here, client-side,
  // exactly like the form's original (pre-AB#1790102) design.
  protected readonly searchRows = signal<IndicatorProfileRow[]>([]);
  protected readonly sortedSearchRows = computed(() => {
    const field = this.sortField();
    const order = this.sortOrder();
    return [...this.searchRows()].sort((a, b) => {
      // `LastModified` is a formatted date string ("MM/DD/YYYY…"), not sortable lexicographically
      // (e.g. "1/2/2026" < "10/3/2025" alphabetically but not chronologically) — compare as dates instead.
      const result =
        field === 'LastModified'
          ? (Date.parse(a.LastModified ?? '') || 0) - (Date.parse(b.LastModified ?? '') || 0)
          : `${a[field] ?? ''}`.localeCompare(`${b[field] ?? ''}`, undefined, { sensitivity: 'base' });
      return order === -1 ? -result : result;
    });
  });

  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(PAGE_SIZE);

  /** The current page's rows — the server's own page while browsing, a client-side slice while searching. */
  protected readonly pagedRows = computed(() => {
    if (!this.isSearching()) {
      return this.browseRows();
    }
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.sortedSearchRows().slice(start, start + this.pageSize());
  });
  /** The "N results" line — the server's own total while browsing, the full matched-set length while searching. */
  protected readonly resultCount = computed(() =>
    this.isSearching() ? this.searchRows().length : this.browsePaging().TotalCases ?? 0
  );
  protected readonly pageCount = computed(() =>
    this.isSearching() ? Math.ceil(this.resultCount() / this.pageSize()) : this.browsePaging().TotalBatches ?? 0
  );
  /** `Last Modified` offers no sort while the active data set carries no data for it (`D-22`). */
  protected readonly lastModifiedSortable = computed(() =>
    (this.isSearching() ? this.searchRows() : this.browseRows()).some((row) => !!row.LastModified)
  );

  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly spinner = inject(NgxSpinnerService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly profileService = inject(IndicatorProfileDefnService);
  private readonly accessLogService = inject(AccessLogService);

  private functionCode: MidasFunctions = MidasFunctions.DINP;

  /** Module-scoped, not instance fields, so they survive this page being destroyed and recreated. */
  private static duplicateNonce = 0;
  private static createNonce = 0;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
  }

  ngOnInit(): void {
    // A Favorite / mega-menu click re-navigates to this same path; without this Angular reuses the instance.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.DINP;

    // CF-030: a non-patient Reporting screen must drop any patient a previous pill left behind.
    this.patientService.clearPatient();

    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: 'Profiles',
      Route: route,
      componentKey: this.functionCode,
    });

    let restoredPage = 1;
    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.searchInput.set(stored.search ?? '');
        this.searchText.set(stored.search ?? '');
        // AB#1783028: the old fallback (`... ? stored.sortField : 'Name'`) coerced the neutral/never-sorted
        // '' into 'Name', showing an active sort icon on a column nobody ever sorted. '' is a real member of
        // IndicatorProfileSortField and must survive the restore unchanged, same as the other two explicit
        // values — both `sortedSearchRows()` and `IndicatorProfileDefnService.loadProfilesPage` already
        // treat '' as a no-op/Name-default sort without the component ever claiming one was active.
        this.sortField.set(
          stored.sortField === 'Name' || stored.sortField === 'Code' || stored.sortField === 'LastModified'
            ? stored.sortField
            : ''
        );
        this.sortOrder.set(stored.sortOrder === -1 ? -1 : 1);
        restoredPage = stored.currentPage > 0 ? stored.currentPage : 1;
      }
    }

    // CF-005: the pill "X" must close the page. Nothing to save here — drop the pill and go home.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.saveDataToSessionStorage();
        this.openItemsService.removeItem(this.footerItemIndex);
        void this.router.navigate(['/home']);
      }
    });

    // An editor saved or deleted a profile WHILE THIS SAME INSTANCE stays mounted (e.g. this grid's own
    // Delete action) — keep the list honest without a manual reload. AB#1790102 follow-up: `skip(1)` now,
    // unlike the reasoning that used to justify leaving it out — a `BehaviorSubject` replays its current
    // value synchronously on every `subscribe()`, and once any profile anywhere has ever been
    // saved/deleted this session, that replay is a non-zero OID on every single future mount, firing a
    // second, fully redundant `loadData()` right alongside the unconditional one below (confirmed live:
    // this is exactly where the extra "2 dictionarylookup + 1 pagination" calls on a pill revisit came
    // from). The replay was never actually needed: the unconditional `loadData(restoredPage)` a few lines
    // down already fetches fresh data on every mount regardless of whether a save happened. `skip(1)`
    // drops only that first, always-stale-or-redundant emission — a genuine later one (this instance's own
    // Delete, while it stays mounted) still comes through.
    this.subSink.sink = this.profileService.lastSavedProfileOID$.pipe(skip(1)).subscribe((oid) => {
      if (oid > 0) {
        // Refresh in place — stay on the current page/mode rather than snapping back to page 1 after a save.
        this.loadData(this.currentPage());
      }
    });

    // Instruction #5b: the grid is populated on page load, not on a later user action.
    this.loadData(restoredPage);
  }

  /** `OpenComponent.ngOnDestroy` only unsubscribes — persist search/sort so a navigate-away keeps them. */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): IndicatorProfileListStorageEntity {
    return {
      search: this.searchText(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
      currentPage: this.currentPage(),
    } as IndicatorProfileListStorageEntity;
  }

  /**
   * `sympl-search-box` emits `symplvalue` as a `CustomEvent`, but the same handler is reachable with a plain
   * string or a native input event, so all three shapes are normalised. AB#1790102: tracks what's typed
   * only — committing (`onSearchSubmit`/`clearResults`) is what switches the page in/out of search mode.
   */
  protected onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail as string;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchInput.set(value ?? '');
  }

  /** Enter / the search-trigger button — commits `searchInput` into `searchText`, switching into (or
   * refreshing) search mode. */
  protected onSearchSubmit(): void {
    this.searchText.set(this.searchInput());
    this.loadData();
    this.saveDataToSessionStorage();
  }

  /** Clears the committed search too — switches back into browse mode (real server paging resumes). */
  protected clearResults(): void {
    this.searchInput.set('');
    this.searchText.set('');
    this.loadData();
    this.saveDataToSessionStorage();
  }

  /**
   * Searching: client-side only — `sortedSearchRows()` re-sorts the already-fetched set on the next read,
   * no network call needed. Browsing: the server does the sort, so toggling re-runs {@link loadData}.
   */
  protected onSort(field: IndicatorProfileSortField): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.currentPage.set(1);
    if (!this.isSearching()) {
      this.loadData(1);
    }
    this.saveDataToSessionStorage();
  }

  /**
   * Searching: the full matched set is already in memory — just move the client-side window. Browsing:
   * `sympl-paginator` only ever reports an absolute target page, so — matching `app-dictlookup`'s own
   * `loadBatch` — every jump (adjacent or not) walks the committed search's `WorkID` via the `'page'`
   * action rather than special-casing next/previous.
   */
  protected onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event?.detail?.page || 1;
    if (page === this.currentPage()) {
      return;
    }
    if (this.isSearching()) {
      this.currentPage.set(page);
      this.saveDataToSessionStorage();
      return;
    }
    if (!this.browsePaging().WorkID) {
      return;
    }
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.profileService.pageProfiles('page', this.browsePaging().WorkID, page).subscribe({
      next: (result) => {
        this.browseRows.set(result.items);
        this.browsePaging.set(result.paging);
        this.currentPage.set(page);
        this.spinner?.hide();
        this.saveDataToSessionStorage();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('Profiles could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }

  /** Opens an existing profile. The route's OID is what keys its own pill. */
  protected openProfile(profileOID: number): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([`/reporting/indicator-profile-definition/${this.functionCode}/${profileOID}`]);
  }

  /** Create. `new-<nonce>` is a per-click nonce — without it a second Create re-opens the first New pill. */
  protected createProfile(): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([
      '/reporting/indicator-profile-definition',
      this.functionCode,
      `new-${++IndicatorProfileDefinitionComponent.createNonce}`,
    ]);
  }

  /**
   * Duplicate (instruction #5a). The row action only NAMES the source; the editor applies legacy's
   * `IndicatorProfileDefnCopy` — the whole graph, not just the name (`D-14`). The nonce rides the path segment
   * (`dup-<src>-<nonce>`): a query param is stripped before the pill-route match and a matrix param does not
   * survive the footer's re-navigate — both were tried on Role Definition and both failed.
   *
   * `IndicatorProfileDefnCopy` blanks `Name`/`Code` on its OWN response (`D-14` — the server strips identity
   * before handing back the graph), so the editor cannot read the source's name off that call. The landing
   * row is the one place that still has it — stashed here (`setDuplicateSourceName`) for the editor's
   * `applyCopyFrom` to read once, rather than a second `…Get` round trip that would also re-take the
   * source's lock just to read a label.
   */
  protected duplicateProfile(row: IndicatorProfileRow): void {
    this.profileService.setDuplicateSourceName(row.Name);
    this.saveDataToSessionStorage();
    void this.router.navigate([
      '/reporting/indicator-profile-definition',
      this.functionCode,
      `dup-${row.OID}-${++IndicatorProfileDefinitionComponent.duplicateNonce}`,
    ]);
  }

  /**
   * Hard delete from the list (`D-16`). Legacy deletes from inside the loaded form, i.e. **while holding the
   * record lock** — so this takes it first with `…Get` and refuses, announced, when another session (web or the
   * legacy client) holds the profile. Confirm defaults to **Cancel**, as legacy's `MessageBoxDefaultButton.Button2`
   * does (:1105).
   */
  protected deleteProfile(row: IndicatorProfileRow): void {
    const confirm = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Delete Indicator Profile',
          message: `${row.Name} will be deleted.`,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );

    const onHide = this.modalService.onHide.subscribe(() => {
      onHide.unsubscribe();
      if ((confirm?.content as { value?: string })?.value !== 'OK') {
        return;
      }
      this.runDelete(row);
    });
  }

  private runDelete(row: IndicatorProfileRow): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    let lockId = 0;
    this.subSink.sink = this.profileService
      .get(row.OID, this.functionCode)
      .pipe(
        switchMap((profile: IndicatorProfiles | null): Observable<boolean | typeof DELETE_CANCELLED> => {
          lockId = profile?.LockID ?? 0;
          if (profile?.LockMessage) {
            this.spinner?.hide();
            this.showMessage(
              'Record is Locked',
              `${profile.LockMessage}\n\nThe profile cannot be deleted at this time.`
            );
            return of(DELETE_CANCELLED);
          }
          return this.profileService.delete(row.OID);
        })
      )
      .subscribe({
        next: (result) => {
          // Fire-and-forget, not on subSink: a release must not be cancelled by a later navigation.
          this.profileService.releaseLock(lockId).subscribe({ error: () => undefined });
          if (result === DELETE_CANCELLED) {
            return;
          }
          this.spinner?.hide();
          this.logDelete(row);
          this.toastService.genericToast('Profile deleted', `${row.Name} was deleted.`, 'success');
          this.profileService.notifyProfileChanged(row.OID);
        },
        error: () => {
          this.profileService.releaseLock(lockId).subscribe({ error: () => undefined });
          this.spinner?.hide();
          this.toastService.genericToast('The profile could not be deleted', 'Try again, or contact support.', 'error');
        },
      });
  }

  /**
   * The audit pair legacy writes for a delete — an entry (Access) row, then an exit row with
   * `DataDeletedUsingFunction` (`ModuleBaseForm.vb:2207-2225`). Non-patient: patient/encounter zeroed,
   * `GenericID` = the profile's Code.
   */
  private logDelete(row: IndicatorProfileRow): void {
    const base = (): ReturnType<typeof GetDefaultAccessLog> => ({
      ...GetDefaultAccessLog(),
      FunctionCode: this.functionCode,
      GenericID: row.Code,
      PatientOID: 0,
      EncounterOID: 0,
      EmployeeOID: 0,
      IncorrectPatientOID: 0,
      NonPatientName: null,
    });
    const entry = this.accessLogService.setAccessLogAction(AccessLogAction.Access, 0, base());
    this.accessLogService.addAuditLog(entry).subscribe({
      next: (accessLogID: number) => {
        const exit = this.accessLogService.setAccessLogAction(AccessLogAction.Delete, accessLogID, base());
        this.accessLogService.addAuditLog(exit).subscribe({ error: () => undefined });
      },
      error: () => undefined,
    });
  }

  private showMessage(title: string, message: string): void {
    this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title,
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      )
    );
  }

  /**
   * AB#1790102: dispatches to whichever data path {@link isSearching} selects. `targetPage` lets the
   * initial load, a restored pill, and a post-save/delete refresh all land on the page the user was on
   * (clamped to the new result set's own last page if it shrank) instead of always resetting to page 1.
   */
  private loadData(targetPage: number = 1): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);

    if (this.isSearching()) {
      this.subSink.sink = this.profileService.searchAllProfiles(this.searchText()).subscribe({
        next: ({ items, truncated }) => {
          this.truncated.set(truncated);
          this.searchRows.set(items);
          const lastPage = Math.max(1, Math.ceil(items.length / this.pageSize()));
          this.currentPage.set(Math.min(Math.max(1, targetPage), lastPage));
          this.spinner?.hide();
        },
        error: () => {
          // "No profiles" and "the list could not be read" are different facts — announce the failure.
          this.loadFailed.set(true);
          this.searchRows.set([]);
          this.spinner?.hide();
          this.toastService.genericToast('Profiles could not be loaded', 'Try again, or contact support.', 'error');
        },
      });
      return;
    }

    this.subSink.sink = this.profileService
      .loadProfilesPage(this.sortField(), this.sortOrder() as 1 | -1, this.pageSize())
      .subscribe({
        next: ({ items, paging, truncated }) => {
          this.truncated.set(truncated);
          const lastPage = Math.max(1, paging.TotalBatches || 1);
          const page = Math.min(Math.max(1, targetPage), lastPage);
          if (page > 1) {
            this.goToBrowsePage(paging, items, page);
            return;
          }
          this.browseRows.set(items);
          this.browsePaging.set(paging);
          this.currentPage.set(1);
          this.spinner?.hide();
        },
        error: () => {
          this.loadFailed.set(true);
          this.browseRows.set([]);
          this.browsePaging.set(IndicatorProfileDefinitionComponent.EMPTY_PAGING);
          this.spinner?.hide();
          this.toastService.genericToast('Profiles could not be loaded', 'Try again, or contact support.', 'error');
        },
      });
  }

  /** The page-1-and-beyond leg of {@link loadData}'s browse path — walks the just-opened `WorkID` to
   * `page`. Falls back to the page-1 data already in hand (rather than leaving the grid stuck loading) if
   * that walk fails. */
  private goToBrowsePage(page1Paging: Paging, page1Items: IndicatorProfileRow[], page: number): void {
    this.subSink.sink = this.profileService.pageProfiles('page', page1Paging.WorkID, page).subscribe({
      next: (result) => {
        this.browseRows.set(result.items);
        this.browsePaging.set(result.paging);
        this.currentPage.set(page);
        this.spinner?.hide();
      },
      error: () => {
        this.browseRows.set(page1Items);
        this.browsePaging.set(page1Paging);
        this.currentPage.set(1);
        this.spinner?.hide();
      },
    });
  }
}
