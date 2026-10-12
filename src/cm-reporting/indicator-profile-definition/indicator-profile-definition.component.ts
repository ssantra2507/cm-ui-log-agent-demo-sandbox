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
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadMatch, TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { TableModule } from 'primeng/table';
import { Observable, of } from 'rxjs';
import { skip, switchMap } from 'rxjs/operators';
import { AccessLogAction, DictFilter, IndicatorProfiles, MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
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
 * `IndicatorProfileDefnService.searchProfiles` -> the **existing** `DictionaryService.getDictionary`
 * (`core/dictionarylookup`) with legacy's rule-type filter, server-side search and sort, and paging via
 * `getBatch`. Loaded on page load (instruction #5b). `Title`/`Last Modified` render blank — a provision for the
 * pending Cache change (`D-32`).
 */
@Component({
  selector: 'cm-app-indicator-profile-definition',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicator-profile-definition.component.html',
  styleUrls: ['./indicator-profile-definition.component.scss'],
  imports: [CommonModule, FormsModule, NgxSpinnerModule, TableModule, TooltipModule, TypeaheadModule, FormHeaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorProfileDefinitionComponent extends OpenComponent<IndicatorProfileListStorageEntity> implements OnInit {
  readonly title = 'Indicator Profile Definition';

  protected readonly profiles = signal<IndicatorProfileRow[]>([]);
  /** Live text in the search box — does not search by itself. */
  protected readonly searchInput = signal('');
  /** The committed search the current page was fetched with. */
  protected readonly search = signal('');
  protected readonly sortField = signal<IndicatorProfileSortField>('Name');
  protected readonly sortOrder = signal(1);
  protected readonly loadFailed = signal(false);
  protected readonly truncated = signal(false);
  protected readonly paging = signal<Paging>({
    WorkID: 0,
    BatchNumber: 1,
    TotalBatches: 0,
    TotalCases: 0,
    SelectedBatch: 1,
  });
  protected readonly pageSize = IndicatorProfileDefnService.PAGE_SIZE;
  /** Pager is a provision (`D-12`): hidden until the Cache side actually returns more than one page. */
  protected readonly showPager = computed(() => this.paging().TotalBatches > 1);
  protected readonly rows = computed(() => this.profiles());
  /** `Last Modified` offers no sort while it carries no data (`D-22`). */
  protected readonly lastModifiedSortable = computed(() => this.profiles().some((row) => !!row.LastModified));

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

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.searchInput.set(stored.search ?? '');
        this.search.set(stored.search ?? '');
        this.sortField.set(stored.sortField === 'Code' ? 'Code' : 'Name');
        this.sortOrder.set(stored.sortOrder === -1 ? -1 : 1);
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

    // An editor saved or deleted a profile — keep the list honest without a manual reload. `skip(1)` drops the
    // BehaviorSubject's replay of an earlier change, which the initial search below already reflects.
    this.subSink.sink = this.profileService.lastSavedProfileOID$.pipe(skip(1)).subscribe((oid) => {
      if (oid > 0) {
        this.runSearch();
      }
    });

    // Instruction #5b: the grid is populated on page load, not on a later user action.
    this.runSearch();
  }

  /** `OpenComponent.ngOnDestroy` only unsubscribes — persist search/sort so a navigate-away keeps them. */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): IndicatorProfileListStorageEntity {
    return {
      search: this.search(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
    } as IndicatorProfileListStorageEntity;
  }

  /**
   * Live typeahead suggestions as the user types — reuses the same server-side search the grid below runs,
   * limited to a short preview. Reads `searchInput()` fresh on every subscription, mirroring how
   * `CommonDictionaryComponent`'s own `dictData` closes over `valueName` for its typeahead (`typeaheadAsync`
   * re-subscribes per keystroke after the debounce).
   */
  protected readonly profileTypeahead: Observable<IndicatorProfileRow[]> = new Observable((observer) => {
    const term = this.searchInput().trim();
    if (!term) {
      observer.next([]);
      observer.complete();
      return undefined;
    }
    const subscription = this.profileService.searchProfiles(term).subscribe({
      next: (result) => {
        observer.next(result.items);
        observer.complete();
      },
      error: () => {
        observer.next([]);
        observer.complete();
      },
    });
    return () => subscription.unsubscribe();
  });

  /** Picking a specific suggestion identifies one exact profile — jump straight to it, like a grid-row click. */
  protected onProfileTypeaheadSelect(event: TypeaheadMatch): void {
    const item = event?.item as IndicatorProfileRow;
    if (item?.OID) {
      this.openProfile(item.OID);
    }
  }

  /**
   * The magnifier opens the same `DictLookupComponent` every other dictionary field in the app uses
   * (`cm-dictionary`'s own `openDictionarySearch()`), scoped to this dictionary/filter/function code. Picking a
   * single result jumps straight to that profile — the deep-search equivalent of a typeahead pick.
   */
  protected openProfileLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.IndicatorProfiles,
        lookuptitle: 'Indicator Profiles',
        fieldLabelText: this.title,
        selectionMode: 'single',
        searchSelectors: ['Code', 'Description'],
        dictSearchBy: 'Description',
        filter: DictFilter.IndicatorProfileDefnRuleType,
        functionCode: this.functionCode,
        showDeactivate: false,
      },
      'dictionary-lookup-modal',
      false
    );
    const openedModalRef = this.modalService.show(DictLookupComponent, modalOptions);
    const onHide = this.modalService.onHide.subscribe(() => {
      onHide.unsubscribe();
      const selected = openedModalRef.content?.selectedData;
      if (selected?.length === 1 && selected[0]?.OID) {
        this.openProfile(selected[0].OID);
      }
    });
  }

  protected onSearchSubmit(): void {
    this.search.set(this.searchInput());
    this.runSearch();
  }

  protected clearResults(): void {
    this.searchInput.set('');
    this.search.set('');
    this.runSearch();
  }

  /** A header click is a fresh server search at page 1, so the order is right across every page. */
  protected onSort(field: IndicatorProfileSortField): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.runSearch();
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
   */
  protected duplicateProfile(profileOID: number): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([
      '/reporting/indicator-profile-definition',
      this.functionCode,
      `dup-${profileOID}-${++IndicatorProfileDefinitionComponent.duplicateNonce}`,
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
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.primary, action: MessageAction.close },
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.save },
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
            this.showMessage('Record is Locked', `${profile.LockMessage}\n\nThe profile cannot be deleted at this time.`);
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

  /** Runs the committed search as a fresh server-side search — always page 1. */
  private runSearch(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);
    const sortDirection: 1 | -1 = this.sortOrder() === -1 ? -1 : 1;
    this.subSink.sink = this.profileService.searchProfiles(this.search(), this.sortField(), sortDirection).subscribe({
      next: ({ items, paging, truncated }) => {
        this.profiles.set(items);
        this.paging.set(paging);
        this.truncated.set(truncated);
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

  /** `sympl-paginator` — a provision wired to the existing `getBatch` (`D-12`). */
  protected onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event?.detail?.page || 1;
    if (page === this.paging().BatchNumber) {
      return;
    }
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.profileService.pageProfiles('page', this.paging().WorkID, page).subscribe({
      next: ({ items, paging, truncated }) => {
        this.profiles.set(items);
        this.paging.set(paging);
        this.truncated.set(truncated);
        this.spinner?.hide();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.genericToast('Profiles could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }
}
