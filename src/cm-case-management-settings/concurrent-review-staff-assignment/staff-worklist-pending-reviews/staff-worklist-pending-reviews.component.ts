import { Component, CUSTOM_ELEMENTS_SCHEMA, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, Observable, skip, take, takeUntil, tap } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { Dictionary, DictTerm, HCMPendingReview, HCMPendingReviewCase, HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { SubSink } from 'subsink';

export interface PendingReviewRow {
  PatientName: string;
  EncounterNo: string;
  Location: string;
  StartDate: string;
  Reviewer: string;
  ReviewerTerm: DictTerm;
  OriginalReviewerTerm: DictTerm;
  Remove?: boolean;
  PatientOID: number;
  EncounterOID: number;
  ReviewDate: string;
  ReviewOID: number;
  ReviewSubOID: number;
}

@Component({
  selector: 'cm-staff-worklist-pending-reviews',
  templateUrl: './staff-worklist-pending-reviews.component.html',
  styleUrls: ['./staff-worklist-pending-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
})
export class StaffWorklistPendingReviewsComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);
  private SubSink = new SubSink();

  theForm: FormGroup;
  pendingCases: PendingReviewRow[] = [];
  selectedCase: PendingReviewRow;
  patientEncDetails: { PatientOID: number; EncounterOID: number }[] = [];
  casesLoaded = false;
  isDirty = false;
  openActionsIndex: number | null = null;
  private clipboardCase: PendingReviewRow | null = null;

  /** markDirty - flags the table as having unsaved row changes */
  markDirty(): void {
    this.isDirty = true;
    this.updatePendingCount();
  }

  /** onReviewerChange - updates the row reviewer, marking dirty only on a real change */
  onReviewerChange(row: PendingReviewRow, term: DictTerm): void {
    const newName = term?.Name ?? '';
    if (row.Reviewer === newName) {
      return;
    }
    row.Reviewer = newName;
    this.markDirty();
  }

  /** save - persist pending review cases via hCMPendingReviewSet */
  save(): Observable<number> {
    const rawDate: string = this.theForm.get('Date')?.value;
    const reviewDate = rawDate ? rawDate.replace(/\//g, '-') : '';
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;

    const payload: HCMPendingReview = {
      ReviewDate: reviewDate,
      Reviewer: reviewer ?? null,
      Cases: this.pendingCases.map((c) => ({
        PatientName: c.PatientName,
        EncounterNumber: c.EncounterNo,
        Location: c.Location,
        StartDate: c.StartDate,
        Reviewer: c.ReviewerTerm ?? null,
        OriginalReviewer: c.OriginalReviewerTerm ?? null,
        ReviewOID: c.ReviewOID,
        ReviewSubOID: c.ReviewSubOID,
        EncounterOID: c.EncounterOID,
        Remove: c.Remove ?? false,
        PatientOID: c.PatientOID,
      })),
    };

    return this.hcmApiService.hCMPendingReviewSet(payload).pipe(
      tap({
        next: (response) => {
          if (response === 1) {
            this.toastService.successToast();
          } else {
            this.toastService.ErrorToast();
          }
        },
        error: () => this.toastService.ErrorToast(),
      })
    );
  }

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Date: [null],
      Reviewer: [null],
    });
  }

  ngOnDestroy(): void {
    this.SubSink.unsubscribe();
  }

  pendingCount = 0;
  visibleCases: PendingReviewRow[] = [];

  /** updatePendingCount - recomputes the active (non-removed) cases and their count */
  private updatePendingCount(): void {
    this.visibleCases = this.pendingCases?.filter((c) => !c.Remove) ?? [];
    this.pendingCount = this.visibleCases.length;
  }

  loadPendingCases(): void {
    const rawDate: string = this.theForm.get('Date')?.value;
    if (!rawDate) {
      return;
    }
    const reviewDate = rawDate.replace(/\//g, '-');
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;
    const reviewerOID = reviewer?.OID ?? 0;

    this.SubSink.sink = this.hcmApiService.hCMPendingReviewGet(reviewDate, reviewerOID).subscribe({
      next: (response) => {
        if(response){
          this.pendingCases = (response?.Cases ?? []).filter((c: HCMPendingReviewCase) => !c.Remove).map((c: HCMPendingReviewCase) => ({
          PatientName: c.PatientName ?? '',
          EncounterNo: c.EncounterNumber ?? '',
          Location: c.Location ?? '',
          StartDate: c.StartDate ?? '',
          Reviewer: c.Reviewer?.Name ?? '',
          ReviewerTerm: c.Reviewer ?? null,
          OriginalReviewerTerm: c.OriginalReviewer ?? null,
          Remove: c.Remove ?? false,
          PatientOID: c.PatientOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
          ReviewDate: response?.ReviewDate ?? '',
          ReviewOID: c.ReviewOID ?? 0,
          ReviewSubOID: c.ReviewSubOID ?? 0,
        }));
        // Preselect the first row on load
        this.selectedCase = this.pendingCases[0] ?? null;
        this.patientEncDetails = (response?.Cases ?? []).map((c: HCMPendingReviewCase) => ({
          PatientOID: c.PatientOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
        }));
        this.casesLoaded = true;
        this.isDirty = false;
        this.updatePendingCount();
        }
      },
      error: () => {
        this.pendingCases = [];
        this.selectedCase = null;
        this.casesLoaded = false;
        this.updatePendingCount();
      },
    });
  }

  /** addCases - opens the existing patient/encounter lookup, then adds the selected case via API */
  addCases(): void {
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

    this.SubSink.sink = this.patientService.patientLookupDetails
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
        this.markDirty();
      }
    });
  }

  /** removeCase - marks the selected pending review case as removed (Remove = true) */
  removeCase(row: PendingReviewRow, remove = true): void {
    const target = this.pendingCases.find((c) => c === row);
    if (target) {
      target.Remove = remove;
      this.pendingCount = this.pendingCases?.filter((c) => !c.Remove).length ?? 0;
    }
    this.markDirty();
  }

  /** toggleActions - opens/closes the row actions menu for the given row */
  toggleActions(index: number, row: PendingReviewRow, event: Event): void {
    event.stopPropagation();
    this.selectedCase = row;
    this.openActionsIndex = this.openActionsIndex === index ? null : index;
  }

  /** closeActions - closes the row actions menu */
  closeActions(): void {
    this.openActionsIndex = null;
  }

  /** onDocumentClick - closes the row actions menu when clicking outside the table */
  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.openActionsIndex !== null) {
      this.openActionsIndex = null;
    }
  }

  /** clipboardEmpty - true when no case is on the clipboard */
  get clipboardEmpty(): boolean {
    return !this.clipboardCase;
  }

  /** insertCase - inserts a new blank case row below the given index */
  insertCase(index: number): void {
    const newRow = this.createBlankRow();
    this.pendingCases = [...this.pendingCases.slice(0, index + 1), newRow, ...this.pendingCases.slice(index + 1)];
    this.selectedCase = newRow;
    this.casesLoaded = true;
    this.markDirty();
  }

  /** cutCase - copies the row to the clipboard and removes it */
  cutCase(row: PendingReviewRow): void {
    this.clipboardCase = { ...row };
    this.removeCase(row);
  }

  /** copyCase - copies the row to the clipboard */
  copyCase(row: PendingReviewRow): void {
    this.clipboardCase = { ...row };
    this.markDirty();
  }

  /** pasteCase - inserts the clipboard case below the given index */
  pasteCase(index: number): void {
    if (!this.clipboardCase) {
      return;
    }
    const pasted: PendingReviewRow = { ...this.clipboardCase };
    this.pendingCases = [...this.pendingCases.slice(0, index + 1), pasted, ...this.pendingCases.slice(index + 1)];
    this.selectedCase = pasted;
    this.casesLoaded = true;
    this.markDirty();
  }

  /** createBlankRow - returns an empty pending review row */
  private createBlankRow(): PendingReviewRow {
    return {
      PatientName: '',
      EncounterNo: '',
      Location: '',
      StartDate: '',
      Reviewer: '',
      ReviewerTerm: null,
      OriginalReviewerTerm: null,
      Remove: false,
      PatientOID: 0,
      EncounterOID: 0,
      ReviewDate: '',
      ReviewOID: 0,
      ReviewSubOID: 0,
    };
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
      OriginalReviewerTerm: null,
      Remove: false,
      PatientOID: details.OID ?? 0,
      EncounterOID: enc?.OID ?? 0,
      ReviewDate: '',
      ReviewOID: 0,
      ReviewSubOID: 0,
    };
    this.pendingCases = [newRow, ...this.pendingCases];
    this.selectedCase = newRow;
    this.casesLoaded = true;
    this.markDirty();
  }

  /** hasPendingCases - returns true if there are active (non-removed) pending cases */
  hasPendingCases(): boolean {
    return this.pendingCount > 0;
  }

  /** allReviewersAssigned - returns true if all visible cases have a reviewer assigned */
  allReviewersAssigned(): boolean {
    if (this.visibleCases.length === 0) {
      return false;
    }
    return this.visibleCases.every(c => c.Reviewer && c.Reviewer.trim() !== '');
  }
}
