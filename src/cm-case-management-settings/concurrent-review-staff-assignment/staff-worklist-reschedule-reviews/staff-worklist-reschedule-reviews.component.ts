import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, Observable, filter, map, skip, switchMap, take, takeUntil } from 'rxjs';
import {
  DictTerm,
  HCMReschReview,
  HCMReschReviewAddCase,
  HCMReschReviewCase,
  HCMReschReviewOptions,
  HCMService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Reschedule pool options - map to the legacy HCMReschReviewOptions dialog radios. */
type RescheduleOption = 'ADD' | 'MD' | 'CE';

/**
 * Reschedule Reviews tab of the Concurrent Review Staff Assignment (URSD/URPR) screen.
 * Master-detail: an option gate selects the review pool, a Cases grid lists the reviews to
 * reschedule, "+ Add Review" opens an Encounter Lookup, and selecting a row opens the right-side
 * "Details for [patient]" drawer (via SidebarCommentsService) with the per-case reschedule fields.
 */
@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StaffWorklistRescheduleReviewsComponent extends MidasTabComponent<HCMReschReview> implements OnInit {
  private fb = inject(FormBuilder);
  private hcm = inject(HCMService);
  private patientService = inject(PatientService);
  private sidebarCommentsService = inject(SidebarCommentsService);
  private authenticationService = inject(AuthenticationService);
  private toastService = inject(ToastNotificationService);
  private cdRef = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  /** Selected reschedule pool. Defaults to Select Reviews (ADD). */
  readonly option = signal<RescheduleOption>('ADD');

  /** Visibility/enablement of the Missing Data Scan / Interface Events pools. */
  readonly options = signal<HCMReschReviewOptions | null>(null);

  /** Row FormGroups mirroring the Cases FormArray - signal-backed for OnPush rendering. */
  readonly rows = signal<FormGroup[]>([]);

  /** Index of the selected grid row (drawer target), or null when none selected. */
  readonly selectedIndex = signal<number | null>(null);

  /** Tracks unsaved changes for the parent shell's Save gating. */
  readonly dirty = signal<boolean>(false);

  /** Disables the parent Save / Save & close until there is at least one case with unsaved edits. */
  readonly saveDisabled = computed(() => !this.dirty() || this.rows().length === 0);

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  /** isDirty - exposed to the parent shell to mirror the Pending-Reviews wiring. */
  get isDirty(): boolean {
    return this.dirty();
  }

  set isDirty(value: boolean) {
    this.dirty.set(value);
  }

  override ngOnInit(): void {
    this.theForm = this.fb.group({
      Cases: this.fb.array([]),
    });

    this.loadOptions();
    this.registerDrawerUpdates();
  }

  override ngOnDestroy(): void {
    this.sidebarCommentsService.setRescheduleDetailsSidebarStatus(false);
    super.ngOnDestroy();
  }

  /** cases - the Cases FormArray backing the grid + save payload. */
  get cases(): FormArray {
    return this.theForm.get('Cases') as FormArray;
  }

  /** loadOptions - fetch which reschedule pools are available, then load the default pool's cases. */
  private loadOptions(): void {
    this.hcm
      .hCMReschReviewGetOptions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (opts) => {
          this.options.set(opts ?? null);
          this.loadCases(this.option());
          this.cdRef.markForCheck();
        },
        error: (err) => this.toastService.ErrorToast('Unable to load options', err?.message),
      });
  }

  /** selectOption - switch the active pool and reload its cases. */
  selectOption(code: RescheduleOption): void {
    if (this.option() === code) {
      return;
    }
    this.option.set(code);
    this.selectedIndex.set(null);
    this.sidebarCommentsService.setRescheduleDetailsSidebarStatus(false);
    this.loadCases(code);
  }

  /** loadCases - fetch the cases for the given pool and rebuild the grid. */
  private loadCases(optionCode: RescheduleOption): void {
    this.hcm
      .hCMReschReviewGet(optionCode)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: HCMReschReview) => {
          this.setLockMessages(response?.LockMessages);
          this.cases.clear();
          (response?.Cases ?? []).forEach((c) => this.cases.push(this.createCaseGroup(c)));
          this.syncRows();
          this.dirty.set(false);
          this.cdRef.markForCheck();
        },
        error: (err) => {
          this.cases.clear();
          this.syncRows();
          this.toastService.ErrorToast('Unable to load reviews', err?.message);
          this.cdRef.markForCheck();
        },
      });
  }

  /** createCaseGroup - build a row FormGroup from a case. RescheduleDate is the editable new date. */
  private createCaseGroup(c: HCMReschReviewCase): FormGroup {
    return this.fb.group({
      PatientName: [c?.PatientName ?? ''],
      EncounterNumber: [c?.EncounterNumber ?? ''],
      AssignedTo: [c?.AssignedTo ?? null],
      // Current review date - shown disabled in the drawer.
      ReviewDate: [c?.ReviewDate ?? ''],
      // New (rescheduled) date - editable in the drawer. Empty until the user picks one.
      RescheduleDate: [''],
      ReschReason: [c?.ReschReason ?? null],
      Comments: [c?.Comments ?? ''],
      ReviewOID: [c?.ReviewOID ?? 0],
      ReviewSubOID: [c?.ReviewSubOID ?? 0],
      EncounterOID: [c?.EncounterOID ?? 0],
      PreviousReviewDate: [c?.PreviousReviewDate ?? ''],
    });
  }

  /** syncRows - refresh the signal-backed row list from the FormArray for OnPush rendering. */
  private syncRows(): void {
    this.rows.set([...(this.cases.controls as FormGroup[])]);
  }

  /** setLockMessages - surface any URPR lock conflicts returned by the server. */
  private setLockMessages(messages: string[] | undefined): void {
    (messages ?? []).forEach((msg) => {
      if (msg) {
        this.toastService.ErrorToast('Lock conflict', msg);
      }
    });
  }

  /** assignedToName - display helper for the Assigned To grid column. */
  assignedToName(row: FormGroup): string {
    const term = row.get('AssignedTo')?.value as DictTerm;
    return term?.Name ?? term?.Code ?? '';
  }

  /** patientName - drawer title helper. */
  patientName(row: FormGroup): string {
    return (row.get('PatientName')?.value as string) ?? '';
  }

  /** selectRow - highlight the row and open the right-side Details drawer for it. */
  selectRow(index: number): void {
    this.selectedIndex.set(index);
    this.openRescheduleDrawer(index);
  }

  /** addReview - open the Encounter Lookup; on selection add the case via hCMReschReviewAddCase. */
  addReview(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
        LookupTitle: 'Reschedule Review',
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!d?.OID && !!d?.SelectedEncounter?.OID),
        takeUntil(this.modalService.onHidden),
        take(1),
        switchMap((details) => this.hcm.hCMReschReviewAddCase(details.OID, details.SelectedEncounter.OID)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result: HCMReschReviewAddCase) => this.applyAddedCase(result),
        error: (err) => this.toastService.ErrorToast('Unable to add review', err?.message),
      });
  }

  /** applyAddedCase - push the returned case onto the grid, or surface the server Message on failure. */
  private applyAddedCase(result: HCMReschReviewAddCase): void {
    if (!result || result.Message) {
      this.toastService.ErrorToast('Unable to add review', result?.Message ?? 'The review could not be added.');
      return;
    }
    this.cases.push(this.createCaseGroup(result));
    this.syncRows();
    this.dirty.set(true);
    const newIndex = this.cases.length - 1;
    this.selectRow(newIndex);
    this.cdRef.markForCheck();
  }

  /** openRescheduleDrawer - push the selected row's values into the shared right-side drawer. */
  private openRescheduleDrawer(index: number): void {
    const row = this.cases.at(index) as FormGroup;
    if (!row) {
      return;
    }
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setRescheduleDetailsSidebarStatus(true);
    this.sidebarCommentsService.setRescheduleDetails({
      title: `Details for ${this.patientName(row) || 'Review'}`,
      index,
      patientName: this.patientName(row),
      reviewDate: (row.get('ReviewDate')?.value as string) ?? '',
      rescheduleDate: (row.get('RescheduleDate')?.value as string) ?? '',
      reschReason: (row.get('ReschReason')?.value as DictTerm) ?? null,
      comments: (row.get('Comments')?.value as string) ?? '',
    });
  }

  /** registerDrawerUpdates - apply edits made in the drawer back onto the selected row.
   * A non-empty, changed Reschedule Date is validated for duplicates via hCMReschReviewExists. */
  private registerDrawerUpdates(): void {
    this.sidebarCommentsService.rescheduleDetailUpdate$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((update) => {
          const row = this.cases.at(update.index) as FormGroup;
          if (!row) {
            return EMPTY;
          }
          // Reason + Comments apply immediately.
          row.patchValue({ ReschReason: update.reschReason, Comments: update.comments }, { emitEvent: false });
          this.dirty.set(true);

          const encOID = row.get('EncounterOID')?.value as number;
          const currentDate = (row.get('RescheduleDate')?.value as string) ?? '';
          const newDate = update.rescheduleDate ?? '';

          if (newDate && newDate !== currentDate && encOID) {
            // Duplicate-date guard before committing the new reschedule date.
            return this.hcm
              .hCMReschReviewExists(encOID, newDate)
              .pipe(map((exists) => ({ row, newDate, exists })));
          }

          row.patchValue({ RescheduleDate: newDate }, { emitEvent: false });
          return EMPTY;
        })
      )
      .subscribe({
        next: ({ row, newDate, exists }) => {
          if (exists) {
            this.toastService.ErrorToast(
              'Duplicate reschedule date',
              'A review already exists for this encounter on the selected date.'
            );
            return;
          }
          row.patchValue({ RescheduleDate: newDate }, { emitEvent: false });
          this.dirty.set(true);
          this.cdRef.markForCheck();
        },
        error: (err) => this.toastService.ErrorToast('Unable to validate date', err?.message),
      });
  }

  /** save - persist the reschedule Cases set for the active pool. Returns an Observable for the parent shell. */
  save(): Observable<number> {
    const payload: HCMReschReview = {
      Option: this.option(),
      Cases: (this.cases.controls as FormGroup[]).map((row) => this.toCase(row)),
    };
    return this.hcm.hCMReschReviewSet(payload);
  }

  /** toCase - map a row FormGroup to the HCMReschReviewCase payload.
   * The editable RescheduleDate becomes the new ReviewDate; the loaded ReviewDate is kept as PreviousReviewDate. */
  private toCase(row: FormGroup): HCMReschReviewCase {
    const loadedReviewDate = (row.get('ReviewDate')?.value as string) ?? '';
    const rescheduleDate = (row.get('RescheduleDate')?.value as string) ?? '';
    return {
      PatientName: row.get('PatientName')?.value,
      EncounterNumber: row.get('EncounterNumber')?.value,
      AssignedTo: row.get('AssignedTo')?.value ?? null,
      ReviewDate: rescheduleDate || loadedReviewDate,
      ReschReason: row.get('ReschReason')?.value ?? null,
      ReviewOID: row.get('ReviewOID')?.value,
      ReviewSubOID: row.get('ReviewSubOID')?.value,
      EncounterOID: row.get('EncounterOID')?.value,
      Comments: row.get('Comments')?.value,
      PreviousReviewDate: row.get('PreviousReviewDate')?.value || loadedReviewDate,
    };
  }
}
