import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { tap } from 'rxjs/operators';
import { HCMCriticalEventScan, HCMService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

/** Scan message returned by the API when the scan finished without any critical events. */
const SCAN_COMPLETE_MESSAGE = 'Scan complete - check e-mail';

/** Bold leading part of the message displayed in place of SCAN_COMPLETE_MESSAGE. */
const NO_CRITICAL_EVENTS_HEADING = 'No critical events found.';

/** Normal weight trailing part of the message displayed in place of SCAN_COMPLETE_MESSAGE. */
const NO_CRITICAL_EVENTS_DETAIL = 'Nothing found for the selected date range.';

/** Message displayed in place of SCAN_COMPLETE_MESSAGE. */
const NO_CRITICAL_EVENTS_MESSAGE = `${NO_CRITICAL_EVENTS_HEADING} ${NO_CRITICAL_EVENTS_DETAIL}`;


export interface CriticalEventScanStorageEntity {
  StartDate: string | null;
  StartTime: string | null;
  EndDate: string | null;
  EndTime: string | null;
  scanResultMessage: string;
}

@Component({
  selector: 'cm-critical-event-scan',
  templateUrl: './critical-event-scan.component.html',
  styleUrls: ['./critical-event-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  providers: [CMValidators],
})
export class CriticalEventScanComponent implements OnInit {
  currentDateTime = new Date();
  theForm: FormGroup;
  scanResultMessage = '';
  /** Submitted Invalid flag - drives display of the required field messages */
  submittedInvalid = false;

  private destroyRef = inject(DestroyRef);

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private customValidators: CMValidators
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      StartDate: [
        null,
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('EndDate', 'End date'),
        ],
      ],
      StartTime: [
        null,
        [
          Validators.required,
          this.customValidators.validateTime(),
          this.customValidators.notBeforeTimeValidater(
            'StartDate',
            'EndTime',
            'EndDate',
            'Start time cannot be later than end time'
          ),
        ],
      ],
      EndDate: [
        null,
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('StartDate', 'Start date'),
        ],
      ],
      EndTime: [
        null,
        [
          Validators.required,
          this.customValidators.validateTime(),
          this.customValidators.notAfterTimeValidater(
            'EndDate',
            'StartTime',
            'StartDate',
            'End time cannot be earlier than start time'
          ),
        ],
      ],
    });
  }

  /** scanResultHeading - part of the scan result message displayed in bold, empty when there is nothing to bold. */
  get scanResultHeading(): string {
    return this.scanResultMessage === NO_CRITICAL_EVENTS_MESSAGE ? NO_CRITICAL_EVENTS_HEADING : '';
  }

  /** scanResultDetail - part of the scan result message displayed in normal weight. */
  get scanResultDetail(): string {
    return this.scanResultMessage === NO_CRITICAL_EVENTS_MESSAGE ? NO_CRITICAL_EVENTS_DETAIL : this.scanResultMessage;
  }

  /** isDirty - whether the entered criteria would be lost if the pill were closed now. */
  get isDirty(): boolean {
    return this.theForm?.dirty ?? false;
  }

  getDataToStore(): CriticalEventScanStorageEntity {
    return {
      StartDate: this.theForm?.value?.StartDate ?? null,
      StartTime: this.theForm?.value?.StartTime ?? null,
      EndDate: this.theForm?.value?.EndDate ?? null,
      EndTime: this.theForm?.value?.EndTime ?? null,
      scanResultMessage: this.scanResultMessage,
    };
  }

  assignDataFromStorage(state: CriticalEventScanStorageEntity): void {
    if (!state) {
      return;
    }
    this.theForm.patchValue({
      StartDate: state.StartDate ?? null,
      StartTime: state.StartTime ?? null,
      EndDate: state.EndDate ?? null,
      EndTime: state.EndTime ?? null,
    });
    this.scanResultMessage = state.scanResultMessage ?? '';
  }

  /** revalidateDateTimeRange re-runs the cross-field date/time validators when any of the four fields change,
   * since Angular only re-validates a control when its own value changes. */
  revalidateDateTimeRange(): void {
    ['StartDate', 'StartTime', 'EndDate', 'EndTime'].forEach((name) =>
      this.theForm.get(name)?.updateValueAndValidity({ onlySelf: true })
    );
  }

  /** hasError determines if the field has an error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** validationError returns the error message for the field in error
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }

  /** mapScanMessage returns the message to display for the scan message returned by the API.
   * "Scan complete - check e-mail" means nothing was found, so a clearer message is shown instead.
   *
   * @param scanMessage scan message returned by the API
   */
  private mapScanMessage(scanMessage: string | null | undefined): string {
    if (scanMessage?.trim().toLowerCase() === SCAN_COMPLETE_MESSAGE.toLowerCase()) {
      return NO_CRITICAL_EVENTS_MESSAGE;
    }
    return scanMessage ?? '';
  }

  /** runScan - validate the date/time range, then run the scan via hCMCriticalEventScanSet */
  runScan(): void {
    this.theForm.markAllAsTouched();
    this.submittedInvalid = this.theForm.invalid;
    if (this.theForm.invalid) {
      return;
    }

    this.scanResultMessage = '';
    const value = this.theForm.value;
    const payload: HCMCriticalEventScan = {
      LastScanDate: new DatePipe('en-US').transform(this.currentDateTime, 'MM/dd/yyyy hh:mm a') ?? '',
      StartDate: value.StartDate ?? null,
      StartTime: value.StartTime ?? null,
      EndDate: value.EndDate ?? null,
      EndTime: value.EndTime ?? null,
    };
    this.hcmApiService
      .hCMCriticalEventScanSet(payload)
      .pipe(
        tap((result) => {
          this.scanResultMessage = this.mapScanMessage(result?.ScanMessage);
          this.theForm.markAsPristine();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }
}
