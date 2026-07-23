import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, skip, take, takeUntil } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DictTerm, HCMPendingReviewCase, HCMService, MidasFunctions } from 'projects/cm-midas-api';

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
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);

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

  /** addCases - opens the existing patient/encounter lookup, then adds the selected case via API */
  addCases(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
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
        filter((d) => !!d?.SelectedEncounter?.OID),
        takeUntil(this.modalService.onHidden),
        take(1)
      )
      .subscribe((details) => {
        const patOID = details.OID ?? 0;
        const encOID = details.SelectedEncounter.OID;
        this.addCase(patOID, encOID);
      });
  }

  /** addCase - calls the HCMReschReviewAddCase API for the selected patient/encounter */
  private addCase(patOID: number, encOID: number): void {
    this.hcmApiService.hCMReschReviewAddCase(patOID, encOID).subscribe({
      next: () => this.loadPendingCases(),
    });
  }
}
