import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { tap } from 'rxjs/operators';
import { HCMCriticalEventScan, HCMService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-critical-event-scan',
  templateUrl: './critical-event-scan.component.html',
  styleUrls: ['./critical-event-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class CriticalEventScanComponent implements OnInit {
  currentDateTime = new Date();
  theForm: FormGroup;
  scanResultMessage = '';
  /** Submitted Invalid flag - drives display of the required field messages */
  submittedInvalid = false;

  private destroyRef = inject(DestroyRef);

  constructor(private fb: FormBuilder, private hcmApiService: HCMService) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      StartDate: [null, Validators.required],
      StartTime: [null, Validators.required],
      EndDate: [null, Validators.required],
      EndTime: [null, Validators.required],
    });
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
          this.scanResultMessage = result?.ScanMessage ?? '';
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }
}
