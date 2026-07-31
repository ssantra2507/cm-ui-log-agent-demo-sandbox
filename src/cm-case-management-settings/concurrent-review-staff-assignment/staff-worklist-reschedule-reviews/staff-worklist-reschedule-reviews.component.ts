import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, skip, take, takeUntil } from 'rxjs';
import { HCMReschReviewAddCase, HCMReschReviewCase, HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { SubSink } from 'subsink';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

export interface RescheduleReviewRow {
  PatientName: string;
  EncounterNo: string;
  AssignedTo: string;
  ReviewDate: string;
  ReviewOID: number;
  ReviewSubOID: number;
  EncounterOID: number;
}

@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
})
export class StaffWorklistRescheduleReviewsComponent implements OnInit, OnDestroy {
  theForm: FormGroup;

  rows: RescheduleReviewRow[] = [];
  selectedRowIndex: number | null = null;
  isLoading = false;
  selectedPatOID = 0;
  selectedEncOID = 0;
  optionCode = '';

  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);
  private subSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService,
    private hcmApiService: HCMService,
    private route: ActivatedRoute,
    private toastService: ToastNotificationService
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Reviewer: [null, Validators.required],
      Facility: [null],
      CurrentReviewDate: [null, Validators.required],
      NewReviewDate: [null, Validators.required],
      Reason: [null],
    });

    this.loadRescheduleReviews();
  }

  /** loadRescheduleReviews - fetches reschedule review cases for the current function */
  loadRescheduleReviews(): void {
    const optionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? '';
    this.optionCode = optionCode;
    this.isLoading = true;

    this.subSink.sink = this.hcmApiService.hCMReschReviewGet(optionCode).subscribe({
      next: (response) => {
        this.rows = (response?.Cases ?? []).map((c: HCMReschReviewCase) => ({
          PatientName: c.PatientName ?? '',
          EncounterNo: c.EncounterNumber ?? '',
          AssignedTo: c.AssignedTo?.Name ?? '',
          ReviewDate: c.PreviousReviewDate ?? '',
          ReviewOID: c.ReviewOID ?? 0,
          ReviewSubOID: c.ReviewSubOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
        }));
        this.selectedRowIndex = null;
        this.isLoading = false;
      },
      error: () => {
        this.rows = [];
        this.selectedRowIndex = null;
        this.isLoading = false;
      },
    });
  }

  ngOnDestroy(): void {
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
    this.subSink.unsubscribe();
  }

  /** selectRow marks the active row and opens/updates the detail sidebar */
  selectRow(index: number): void {
    this.selectedRowIndex = index;
    const row = this.rows[index];
    if (!row) return;

    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(true);
    this.sidebarCommentsService.setRescheduleReviewDetails({
      title: `Details for ${row.PatientName}`,
      PatientName: row.PatientName,
      EncounterNo: row.EncounterNo,
      AssignedTo: row.AssignedTo,
      ReviewDate: row.ReviewDate,
      ReviewOID: row.ReviewOID,
      ReviewSubOID: row.ReviewSubOID,
      EncounterOID: row.EncounterOID,
      Option: this.optionCode,
    });
  }

  /** addReview - opens the patient lookup for Concurrent Review (calls getFunctionDefn internally) */
  addReview(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
        LookupTitle: 'Concurrent Review',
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
      .subscribe((details: PatientLookupDetails) => {
        this.selectedPatOID = details.OID ?? 0;
        this.selectedEncOID = details.SelectedEncounter?.OID ?? 0;
        this.addReschReviewCase(this.selectedPatOID, this.selectedEncOID);
      });
  }

  /** addReschReviewCase - adds the selected case to reschedule reviews via API */
  private addReschReviewCase(patOID: number, encOID: number): void {
    if (!patOID || !encOID) {
      return;
    }

    this.subSink.sink = this.hcmApiService.hCMReschReviewAddCase(patOID, encOID).subscribe({
      next: (response: HCMReschReviewAddCase) => {
        const isEmpty = !response?.PatientName && !response?.EncounterNumber && !response?.EncounterOID;
        if (isEmpty) {
          this.toastService.genericToast('Add Review', response?.Message ?? '', 'warning');
          return;
        }

        this.rows = [
          {
            PatientName: response?.PatientName ?? '',
            EncounterNo: response?.EncounterNumber ?? '',
            AssignedTo: response?.AssignedTo?.Name ?? '',
            ReviewDate: response?.PreviousReviewDate ?? '',
            ReviewOID: response?.ReviewOID ?? 0,
            ReviewSubOID: response?.ReviewSubOID ?? 0,
            EncounterOID: response?.EncounterOID ?? 0,
          },
          ...this.rows,
        ];
      },
    });
  }
}
