import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HCMMissingDataScan, HCMService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Observable } from 'rxjs';

export interface MissingDataScanStorageEntity {
  numberOfDays: number | null;
}

@Component({
  selector: 'cm-missing-data-scan',
  templateUrl: './missing-data-scan.component.html',
  styleUrls: ['./missing-data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class MissingDataScanComponent implements OnInit {
  theForm: FormGroup;
  isScanning = false;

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

  /** isDirty - whether the entered criteria would be lost if the pill were closed now. */
  get isDirty(): boolean {
    return this.theForm?.dirty ?? false;
  }

  getDataToStore(): MissingDataScanStorageEntity {
    return { numberOfDays: this.theForm?.value?.numberOfDays ?? null };
  }

  assignDataFromStorage(state: MissingDataScanStorageEntity): void {
    if (!state) {
      return;
    }
    this.theForm.patchValue({ numberOfDays: state.numberOfDays ?? null });
  }

  runScan(): Observable<HCMMissingDataScan> {
    this.theForm.markAllAsTouched();
    if (this.theForm.invalid) {
      return null;
    }

    const payload: HCMMissingDataScan = {
      DaysBack: this.theForm.value.numberOfDays,
    };

    this.isScanning = true;

    const scan$ = this.hcmApiService.hCMMissingDataScanSet(payload);

    scan$.subscribe({
      next: (response) => {
        this.isScanning = false;
        this.theForm.markAsPristine();
        const message = response?.ScanMessage ?? null;
        if (message) {
          this.toastService.genericToast('Scan Complete', message, 'success');
        } else {
          this.toastService.successToast();
        }
      },
      error: (err) => {
        this.isScanning = false;
        this.toastService.ErrorToast('Scan failed', err?.message ?? 'An error occurred');
      },
    });

    return scan$;
  }
}
