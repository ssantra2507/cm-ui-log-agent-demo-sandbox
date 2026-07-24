import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, skip, take, takeUntil } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { Dictionary, DictTerm, HCMPendingReviewCase, HCMService, MidasFunctions } from 'projects/cm-midas-api';

export interface PendingReviewRow {
  PatientName: string;
  EncounterNo: string;
  Location: string;
  StartDate: string;
  Reviewer: string;
  ReviewerTerm: DictTerm;
  Remove?: boolean;
  PatientOID: number;
  EncounterOID: number;
  ReviewDate: string;
  ReviewOID: number;
}

@Component({
  selector: 'cm-staff-worklist-pending-reviews',
  templateUrl: './staff-worklist-pending-reviews.component.html',
  styleUrls: ['./staff-worklist-pending-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
})
export class StaffWorklistPendingReviewsComponent implements OnInit, OnChanges {
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);

  theForm: FormGroup;
  pendingCases: PendingReviewRow[] = [];
  selectedCase: PendingReviewRow;
  patientEncDetails: { PatientOID: number; EncounterOID: number }[] = [];
  casesLoaded = false;

  ngOnChanges(changes: SimpleChanges): void {
    const t = changes['saveForm'];
    if (t && !t.firstChange && t.currentValue !== t.previousValue) {
      this.save();
    }
  }

  /** save - persist pending review cases */
  save(): void {
    // TODO: persist pendingCases via API when endpoint available
    
  }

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
          ReviewerTerm: c.Reviewer ?? null,
          Remove: c.Remove ?? false,
          PatientOID: c.PatientOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
          ReviewDate: response?.ReviewDate ?? '',
          ReviewOID: c.ReviewOID ?? 0,
        }));
        // Preselect the first row on load
        this.selectedCase = this.pendingCases[0] ?? null;
        this.patientEncDetails = (response?.Cases ?? []).map((c: HCMPendingReviewCase) => ({
          PatientOID: c.PatientOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
        }));
        this.casesLoaded = true;
      },
      error: () => {
        this.pendingCases = [];
        this.selectedCase = null;
        this.casesLoaded = false;
      },
    });
  }

  /** addCases - opens the existing patient/encounter lookup, then adds the selected case via API */
  addCases(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Patient',
      LookupOptions: {
        LookupTitle: 'Concurrent Review',
        FormLevel: 'Patient',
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
        this.addSelectedCaseRow(details);
      });
  }

  /** openReviewerLookup - opens the Employees dictionary lookup for the clicked row's reviewer */
  openReviewerLookup(row: PendingReviewRow, event: Event): void {
    event.stopPropagation();
    this.selectedCase = row;
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.Employees as unknown as Dictionary,
        lookuptitle: 'Employees',
        fieldLabelText: 'Employees',
        selectionMode: 'single',
        searchSelectors: ['Code', 'Description'],
        addlParams: {},
      },
      'dictionary-lookup-modal',
      false
    );
    const dictRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finished = this.modalService.onHide.subscribe(() => {
      finished.unsubscribe();
      const selected: DictTerm = dictRef.content?.selectedData?.[0];
      if (selected) {
        row.Reviewer = selected.Name;
      }
    });
  }

  /** removeCase - removes the selected pending review case */
  removeCase(row: PendingReviewRow): void {
    this.pendingCases = this.pendingCases.filter((c) => c !== row);
    if (this.selectedCase === row) {
      this.selectedCase = this.pendingCases[0] ?? null;
    }
  }

  /** openActions - opens the row actions menu */
  openActions(row: PendingReviewRow, event: Event): void {
    event.stopPropagation();
    this.selectedCase = row;
  }

  /** addSelectedCaseRow - inserts a new row at the top of the table from the lookup selection */
  private addSelectedCaseRow(details: PatientLookupDetails): void {
    const enc = details.SelectedEncounter;
    const newRow: PendingReviewRow = {
      PatientName: details.Name ?? '',
      EncounterNo: String(enc?.OID ?? ''),
      Location: enc?.FacilityName ?? '',
      StartDate: enc?.StartDate ?? '',
      Reviewer: '',
      ReviewerTerm: null,
      Remove: false,
      PatientOID: details.OID ?? 0,
      EncounterOID: enc?.OID ?? 0,
      ReviewDate: '',
      ReviewOID: 0,
    };
    this.pendingCases = [newRow, ...this.pendingCases];
    this.selectedCase = newRow;
    this.casesLoaded = true;
  }
}
