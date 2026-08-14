import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictTerm, HCMPendingReviewCase, HCMService } from 'projects/cm-midas-api';

export interface PendingReviewRow {
  PatientName: string;
  EncounterNo: string;
  Location: string;
  StartDate: string;
  Reviewer: string;
  Remove?: boolean;
}

@Component({
  selector: 'cm-staff-worklist-pending-reviews',
  templateUrl: './staff-worklist-pending-reviews.component.html',
  styleUrls: ['./staff-worklist-pending-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
})
export class StaffWorklistPendingReviewsComponent implements OnInit {
  theForm: FormGroup;
  pendingCases: PendingReviewRow[] = [];

  constructor(private fb: FormBuilder, private hcmApiService: HCMService) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Date: [null],
      Reviewer: [null],
    });
  }

  get pendingCount(): number {
    return this.pendingCases?.length ?? 0;
  }

  loadPendingCases(): void {
    const rawDate: string = this.theForm.get('Date')?.value;
    if (!rawDate) {
      return;
    }
    const reviewDate = rawDate.replace(/\//g, '-');
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;
    const reviewerOID = reviewer?.OID ?? 0;

    this.hcmApiService.hCMPendingReviewGet(reviewDate, reviewerOID).subscribe({
      next: (response) => {
        this.pendingCases = (response?.Cases ?? []).map((c: HCMPendingReviewCase) => ({
          PatientName: c.PatientName ?? '',
          EncounterNo: c.EncounterNumber ?? '',
          Location: c.Location ?? '',
          StartDate: c.StartDate ?? '',
          Reviewer: c.Reviewer?.Name ?? '',
          Remove: c.Remove ?? false,
        }));
      },
      error: () => {
        this.pendingCases = [];
      },
    });
  }
}
