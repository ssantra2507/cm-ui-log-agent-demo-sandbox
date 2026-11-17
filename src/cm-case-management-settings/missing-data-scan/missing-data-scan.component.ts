import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HCMMissingDataScan, HCMService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Scan message returned by the API when the scan finished without finding any missing data. */
const NO_DATA_FOUND_MESSAGE = 'Scan complete - no data found';

/** Bold leading part of the message displayed in place of NO_DATA_FOUND_MESSAGE. */
const NO_MISSING_DATA_HEADING = 'No missing data found.';

/** Normal weight trailing part of the message displayed in place of NO_DATA_FOUND_MESSAGE. */
const NO_MISSING_DATA_DETAIL = 'Nothing found for the specified number of days.';

/** Message displayed in place of NO_DATA_FOUND_MESSAGE. */
const NO_MISSING_DATA_MESSAGE = `${NO_MISSING_DATA_HEADING} ${NO_MISSING_DATA_DETAIL}`;

export interface MissingDataScanStorageEntity {
  numberOfDays: number | null;
  scanResultMessage: string;
}

@Component({
  selector: 'cm-missing-data-scan',
  templateUrl: './missing-data-scan.component.html',
  styleUrls: ['./missing-data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class MissingDataScanComponent implements OnInit {
  theForm: FormGroup;
  isScanning = false;
  scanResultMessage = '';

  private destroyRef = inject(DestroyRef);

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      numberOfDays: [
        null,
        [Validators.required, Validators.pattern(/^[1-9]\d*$/), Validators.min(1), Validators.max(999)],
      ],
    });
  }

  /** scanResultHeading - part of the scan result message displayed in bold, empty when there is nothing to bold. */
  get scanResultHeading(): string {
    return this.scanResultMessage === NO_MISSING_DATA_MESSAGE ? NO_MISSING_DATA_HEADING : '';
  }

  /** scanResultDetail - part of the scan result message displayed in normal weight. */
  get scanResultDetail(): string {
    return this.scanResultMessage === NO_MISSING_DATA_MESSAGE ? NO_MISSING_DATA_DETAIL : this.scanResultMessage;
  }

  getDataToStore(): MissingDataScanStorageEntity {
    return {
      numberOfDays: this.theForm?.value?.numberOfDays ?? null,
      scanResultMessage: this.scanResultMessage,
    };
  }

  assignDataFromStorage(state: MissingDataScanStorageEntity): void {
    if (!state) {
      return;
    }
    this.theForm.patchValue({ numberOfDays: state.numberOfDays ?? null });
    this.scanResultMessage = state.scanResultMessage ?? '';
  }

  /** mapScanMessage returns the message to display for the scan message returned by the API.
   * "Scan complete - no data found" means nothing was found, so a clearer message is shown instead;
   * anything else — including "Scan complete - check e-mail" — is shown as the API worded it.
   *
   * @param scanMessage scan message returned by the API
   */
  private mapScanMessage(scanMessage: string | null | undefined): string {
    const message = scanMessage?.trim() ?? '';
    if (message.toLowerCase() === NO_DATA_FOUND_MESSAGE.toLowerCase()) {
      return NO_MISSING_DATA_MESSAGE;
    }
    return message;
  }

  /** runScan - validate the number of days, then run the scan via hCMMissingDataScanSet. The outcome is
   * shown on the page rather than in a toast, so it stays readable after the scan finishes. */
  runScan(): void {
    this.theForm.markAllAsTouched();
    if (this.theForm.invalid) {
      return;
    }

    const payload: HCMMissingDataScan = {
      DaysBack: this.theForm.value.numberOfDays,
    };

    this.scanResultMessage = '';
    this.isScanning = true;

    this.hcmApiService
      .hCMMissingDataScanSet(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.isScanning = false;
          this.theForm.markAsPristine();
          this.scanResultMessage = this.mapScanMessage(response?.ScanMessage);
        },
        error: (err) => {
          this.isScanning = false;
          this.toastService.ErrorToast('Scan failed', err?.message ?? 'An error occurred');
        },
      });
  }
}
