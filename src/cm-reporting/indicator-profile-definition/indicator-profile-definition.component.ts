import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  computed,
  effect,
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
import { switchMap } from 'rxjs/operators';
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
 * ### Data
 * `IndicatorProfileDefnService.loadAllProfiles` -> the **existing** `DictionaryService.getDictionary`
 * (`core/dictionarylookup`), with legacy's rule-type filter — one call for the whole list
 * (`DisplayFields: IndicatorProfiles`, `MaxToReturn` high, no `PageSize`), loaded on page load (instruction
 * #5b). Search, sort and the grid all read {@link rows}, the one computed predicate over that set, mirroring
 * `RPTRK`'s landing list (`report-document-definition.component.ts`) rather than a server round trip per
 * keystroke/page. `Title`/`Last Modified` are real now (`D-32`, landed) — `DictLookupExecute` with that
 * `DisplayFields` set returns `ProfileTitle`/`DateLastUpdate` as the `Title`/`LastModified` columns.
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

  /**
   * The whole list, loaded once (`RPTRK`/`report-document-definition.component.ts` pattern) via
   * `IndicatorProfileDefnService.loadAllProfiles` — one `DictLookupExecute` with a high `MaxToReturn`
   * instead of a server round trip per keystroke/page. {@link rows} is the one computed predicate search,
   * sort AND the grid all read, so none of the three can disagree.
   */
  protected readonly profiles = signal<IndicatorProfileRow[]>([]);
  /** Live text in the search box — filtering is live (no commit step; there is no server call left to defer). */
  protected readonly searchInput = signal('');
  protected readonly sortField = signal<IndicatorProfileSortField>('');
  protected readonly sortOrder = signal(1);
  protected readonly loadFailed = signal(false);
  /** "No silent caps" — the one-shot lookup stops at `MAX_TO_RETURN`, so a count at the cap means there may be more. */
  protected readonly truncated = signal(false);
  /** Search is name-OR-code, matching the search box's own "Search by name or code" label. */
  protected readonly filteredRows = computed(() => {
    const term = this.searchInput().trim().toLowerCase();
    if (!term) {
      return this.profiles();
    }
    return this.profiles().filter(
      (row) => (row.Name ?? '').toLowerCase().includes(term) || (row.Code ?? '').toLowerCase().includes(term)
    );
  });
  protected readonly rows = computed(() => {
    const field = this.sortField();
    const order = this.sortOrder();
    return [...this.filteredRows()].sort((a, b) => {
      // `LastModified` is a formatted date string ("MM/DD/YYYY…"), not sortable lexicographically
      // (e.g. "1/2/2026" < "10/3/2025" alphabetically but not chronologically) — compare as dates instead.
      const result =
        field === 'LastModified'
          ? (Date.parse(a.LastModified ?? '') || 0) - (Date.parse(b.LastModified ?? '') || 0)
          : // `numeric`: natural order for codes/names with numbers — "DV-2-1-2" before "DV-11-1-2" (plain text
            // order put "DV-11…" first because "1" < "2"). `sensitivity: 'base'` keeps it case-insensitive.
            `${a[field] ?? ''}`.localeCompare(`${b[field] ?? ''}`, undefined, { numeric: true, sensitivity: 'base' });
      return order === -1 ? -result : result;
    });
  });
  /** The "N results" line — the FILTERED count, not the fetched total (same one-predicate rule as RPTRK's list). */
  protected readonly resultCount = computed(() => this.filteredRows().length);
  /** `Last Modified` offers no sort while it carries no data (`D-22`) — real now `loadAllProfiles` populates it. */
  protected readonly lastModifiedSortable = computed(() => this.profiles().some((row) => !!row.LastModified));

  // ---- Paging (RPTRK's `report-document-list.component.ts` split, applied inline rather than as a separate
  // child component): the host filters/sorts, this is just the current page's slice.
  protected readonly currentPage = signal(1);
  protected readonly pageSize = signal(PAGE_SIZE);
  protected readonly pageCount = computed(() => Math.ceil(this.resultCount() / this.pageSize()));
  protected readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.rows().slice(start, start + this.pageSize());
  });

  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly spinner = inject(NgxSpinnerService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly profileService = inject(IndicatorProfileDefnService);
  private readonly accessLogService = inject(AccessLogService);

  private functionCode: MidasFunctions = MidasFunctions.DINP;
  /**
   * A page restored from storage, held until `loadList()`'s data lands. Applying it directly in the
   * `ngOnInit` restore block would be clamped straight back to 1 by the `pageCount()` effect below —
   * `profiles` (and so `pageCount()`) is still empty at that point, since the load is async.
   */
  private restoredPage: number | null = null;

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
    // A filter change can leave `currentPage` past the end of the (now smaller) result set — RPTRK's own
    // `project()` clamp (`report-document-list.component.ts`), reactive here since `resultCount` is a signal.
    effect(() => {
      const lastPage = Math.max(1, this.pageCount());
      if (this.currentPage() > lastPage) {
        this.currentPage.set(lastPage);
      }
    });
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

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.searchInput.set(stored.search ?? '');
        // AB#1783028: the old fallback (`... ? stored.sortField : 'Name'`) coerced the neutral/never-sorted
        // '' into 'Name', showing an active sort icon on a column nobody ever sorted. '' is a real member of
        // IndicatorProfileSortField (`rows()`'s comparator already treats it as a no-op sort) and must survive
        // the restore unchanged, same as the other two explicit values.
        this.sortField.set(
          stored.sortField === 'Name' || stored.sortField === 'Code' || stored.sortField === 'LastModified'
            ? stored.sortField
            : ''
        );
        this.sortOrder.set(stored.sortOrder === -1 ? -1 : 1);
        this.restoredPage = stored.currentPage > 0 ? stored.currentPage : null;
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

    // An editor saved or deleted a profile — keep the list honest without a manual reload. No `skip(1)`: this
    // component is destroyed/recreated on every navigate (`shouldReuseRoute` above), so a save made while this
    // instance didn't exist only ever reaches the next instance as the BehaviorSubject's replayed value on
    // subscribe — skipping that replay silently drops the one reload that matters. The `oid > 0` check alone
    // already excludes the subject's initial/unknown value, so skip(1) was never doing useful work.
    this.subSink.sink = this.profileService.lastSavedProfileOID$.subscribe((oid) => {
      if (oid > 0) {
        this.loadList();
      }
    });

    // Instruction #5b: the grid is populated on page load, not on a later user action.
    this.loadList();
  }

  /** `OpenComponent.ngOnDestroy` only unsubscribes — persist search/sort so a navigate-away keeps them. */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): IndicatorProfileListStorageEntity {
    return {
      search: this.searchInput(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
      currentPage: this.currentPage(),
    } as IndicatorProfileListStorageEntity;
  }

  /**
   * `sympl-search-box` emits `symplvalue` as a `CustomEvent`, but the same handler is reachable with a plain
   * string or a native input event (RPTRK's own `onSearchChange`), so all three shapes are normalised. No
   * dictionary lookup here — issue was deliberately dropped (RPTRK's landing list has none either); the term
   * never leaves the browser, filtering the already-loaded {@link profiles} in memory.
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
    this.currentPage.set(1);
    this.saveDataToSessionStorage();
  }

  /** The grid already filters live off `searchInput()` — Enter/the search-trigger button only persists state. */
  protected onSearchSubmit(): void {
    this.saveDataToSessionStorage();
  }

  protected clearResults(): void {
    this.searchInput.set('');
    this.currentPage.set(1);
    this.saveDataToSessionStorage();
  }

  /** Client-side — toggling the signal is enough, `rows()` re-sorts on the next read. */
  protected onSort(field: IndicatorProfileSortField): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.currentPage.set(1);
    this.saveDataToSessionStorage();
  }

  /** `sympl-paginator` — same event RPTRK's list uses for its own `onPageChange`. */
  protected onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event?.detail?.page || 1);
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
   * The whole-list load (`RPTRK`'s `loadList`/`loadReportDocumentList` pattern) — one
   * `IndicatorProfileDefnService.loadAllProfiles` call; search, sort and the grid all read {@link rows},
   * the one computed predicate over this set, so none of the three can disagree.
   */
  private loadList(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);
    this.subSink.sink = this.profileService.loadAllProfiles().subscribe({
      next: ({ items, truncated }) => {
        this.profiles.set(items);
        this.truncated.set(truncated);
        // Applied here, not in the ngOnInit restore block — see `restoredPage`'s own doc comment.
        if (this.restoredPage) {
          this.currentPage.set(this.restoredPage);
          this.restoredPage = null;
        }
        this.spinner?.hide();
      },
      error: () => {
        // "No profiles" and "the list could not be read" are different facts — announce the failure.
        this.loadFailed.set(true);
        this.profiles.set([]);
        this.spinner?.hide();
        this.toastService.genericToast('Profiles could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }
}
