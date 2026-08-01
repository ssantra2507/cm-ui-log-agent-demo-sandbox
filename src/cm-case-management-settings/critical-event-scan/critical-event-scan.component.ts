import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { HCMCriticalEventScan, HCMService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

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

  private destroyRef = inject(DestroyRef);

  constructor(private fb: FormBuilder, private hcmApiService: HCMService) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      StartDate: [null],
      StartTime: [null],
      EndDate: [null],
      EndTime: [null],
    });
  }

  /** save - persist the critical event scan criteria via hCMCriticalEventScanSet */
  save(): Observable<HCMCriticalEventScan> {
    const value = this.theForm.value;
    const payload: HCMCriticalEventScan = {
      LastScanDate: new DatePipe('en-US').transform(this.currentDateTime, 'MM/dd/yyyy hh:mm a') ?? '',
      StartDate: value.StartDate ?? null,
      StartTime: value.StartTime ?? null,
      EndDate: value.EndDate ?? null,
      EndTime: value.EndTime ?? null,
    };
    return this.hcmApiService.hCMCriticalEventScanSet(payload).pipe(
      tap((result) => {
        this.scanResultMessage = result?.ScanMessage ?? '';
      }),
      takeUntilDestroyed(this.destroyRef)
    );
  }
}
