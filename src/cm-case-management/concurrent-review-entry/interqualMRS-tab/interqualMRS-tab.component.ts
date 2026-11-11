import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService, InterQualIntegrationService, ReviewData } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { Patient } from 'src/cm-model/patient';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { InterqualSaveReview } from 'src/cm-model/interqual-save-review.model';
import { Subscription } from 'rxjs';
import { Table } from 'primeng/table';
import { ReviewComponent } from '../interqual/review.component';

@Component({
  selector: 'cm-app-interqualMRS-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './interqualMRS-tab.component.html',
  styleUrls: ['./interqualMRS-tab.component.scss'],
  imports: [CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterqualMRSTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnChanges, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() patientData: Patient;
  @Input() interQualMRSTemplate;
  patientInfo: PatientInfo | null = null;
  @Input() theData;
  @Input() theModel;
  encounterID: number;
  patientID: number;
  reviewMode: string = 'New';
  episodeID: number = 0;
  finishedSubscriber: Subscription;

  currentFormGroup: UntypedFormGroup = null;
  /** selected rows array which is used to indicate which rows as selected */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private selectedRows: any[] = [];

  @Input() formBuilder: FormBuilder;
  interQualMRS: object;
  private interQualMRSSub: Subscription;
  private formValueSub: Subscription;
  interQualMRSData: object[] = [];
  /** lookup Grid view child used for the grid control */
  @ViewChild('interQualTable') interQualTable: Table;

  constructor(
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    protected modalService: BsModalService,
    protected iqModalService: NgbModal,
    private interQualMRSService: InterQualIntegrationService,
    public modalRef: BsModalRef,
    public fb: FormBuilder,
    private rulesService: RulesService
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    if (this.patientData) {
      this.patientInfo = this.buildPatientInfo(this?.patientData);
    }

    let arrayData =
      this.theData?.ConcurrentReviews[0]?.InterQualMRS ?? this.theModel?.ConcurrentReviews[0]?.InterQualMRS ?? [];
    this.interQualMRSData = arrayData?.filter((row) => row?.INTERQUALREVIEWID !== '');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes.theData?.firstChange === false) || (changes.theModel?.firstChange === false)) {
      let arrayData =
        this.theData?.ConcurrentReviews[0]?.InterQualMRS ?? this.theModel?.ConcurrentReviews[0]?.InterQualMRS ?? [];
      this.interQualMRSData = arrayData?.filter((row) => row?.INTERQUALREVIEWID !== '');
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();

    const formArray = this.theForm?.get('InterQualMRS');
    if (formArray) {
      this.formValueSub?.unsubscribe();
      this.formValueSub = formArray.valueChanges.subscribe(() => {
        let arrayData = this.theForm?.get('InterQualMRS')?.value ?? [];
        this.interQualMRSData = arrayData?.filter((row) => row?.INTERQUALREVIEWID !== '');
      });
    }
  }

  /** gets the row detail label which is dependant on the values of the relevant form fields in the selected row. */
  getRowDetailLabel() {
    let rowlabel = '';
    this.getCurrentFormGroup();
    if (this.currentFormGroup) {
      const thedate = this.currentFormGroup.get('INTERQUALEpisodeDay');
      if (thedate !== null && thedate !== undefined) {
        rowlabel = thedate?.value?.Name ? thedate.value?.Name : '';
      }
      if (rowlabel === '') {
        rowlabel = 'Details for ...';
      } else {
        rowlabel = 'Details for ' + rowlabel;
      }
    }
    return rowlabel;
  }
  /**
   * Strip the First Name , last Name and gender and also format the DOB
   * @param patDemo
   * @param restrictPHI
   * @returns PatientInfo
   */
  private buildPatientInfo(patDemo: Patient, restrictPHI: string = 'N'): PatientInfo {
    let patientInfo: PatientInfo;
    if (restrictPHI === 'Y') {
      patientInfo = {
        FirstName: '',
        LastName: '',
        Gender: '',
        DOB: '',
        UID: '',
        Name: '',
      };
    }
    if (patDemo) {
      patientInfo = {
        FirstName: patDemo?.Info?.Name?.slice(patDemo?.Info?.Name?.indexOf(',') + 1),
        LastName: patDemo?.Info?.Name?.slice(0, patDemo?.Info?.Name?.indexOf(',')),
        Gender: patDemo?.Info?.Sex === 'M' ? 'MALE' : patDemo?.Info?.Sex === 'F' ? 'FEMALE' : 'OTHER',
        DOB: Utilities.formatDOBDate(patDemo?.Info?.DOB),
        UID: patDemo?.Info?.EncLevelID,
        Name: patDemo?.Info?.Name,
      };
    }

    this.encounterID = this.theModel?.EncounterOID;
    this.patientInfo = patientInfo;
    this.reviewMode = '';
    return patientInfo;
  }

  private getCurrentFormGroup() {
    const fa = this.getControls(this.theForm, 'InterQualMRS');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }

  public startInterQualMRSBookView() {
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.theModel?.EncounterOID,
        patientInfo: this.patientInfo,
        reviewMode: 'Book',
      },
      'patient-lookup-modal'
    );
    this.modalRef = this.modalService.show(ReviewComponent, modalOptions);

    this.finishedSubscriber = this.modalRef?.content?.reviewSaved.subscribe((res) => {
      if (res) {
        this.onReviewSaved(res);
      }
    });
  }
  public addNewInterQualMRS() {
    this.reviewMode = 'New';
    this.currentRow = this.interQualMRSData?.length;
    this.getCurrentFormGroup();
    this.processInterQualMRS();
  }

  public bookViewInterQualMRS() {
    this.reviewMode = 'Book';
    this.processInterQualMRS();
  }

  public editInterQualMRS(rowIndex: number, rowData) {
    this.reviewMode =
      rowData?.INTERQUALReviewStatus?.Name === 'Completed' ||
      rowData?.INTERQUALReviewStatus?.Name === 'In Progress' ||
      rowData?.INTERQUALReviewStatus?.Name === 'In Primary' ||
      rowData?.INTERQUALReviewStatus?.Name === 'Pending Secondary'
        ? rowData?.INTERQUALREVIEWID
        : '';
    this.selectedRows = [this.interQualTable?.selection];
    this.setCurrentRow(rowIndex);
    this.processInterQualMRS();
  }
  processInterQualMRS() {
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.theModel?.EncounterOID,
        patientInfo: this.patientInfo,
        reviewMode: this.reviewMode,
      },
      'hcm-book-view-modal'
    );
    this.modalRef = this.modalService.show(ReviewComponent, modalOptions);

    this.finishedSubscriber = this.modalRef?.content?.reviewSaved.subscribe((res) => {
      if (res) {
        this.onReviewSaved(res);
      }
    });
  }

  /** sets the current row for the Referrals grid */
  setCurrentRow(index) {
    this.currentRow = index;
    this.getCurrentFormGroup();
  }
  /** Method to save Interqual Review data from the Interqual Review Template and show the results in Interqual MRS details sectio
   *
   * @param data
   */
  onReviewSaved(data: InterqualSaveReview): void {
    let reviewData: ReviewData = {};
    reviewData.ReviewID = data?.uuid;
    reviewData.ReviewXML = data?.reviewXML;
    this.interQualMRSSub = this.interQualMRSService
      .saveInterQualMRSReview(this.theModel?.EncounterOID, this.episodeID, reviewData)
      .subscribe((res) => {
        const interQualData = {
          INTERQUALReviewRESULTS: res?.Results,
          INTERQUALEpisodeDay: res?.EpisodeDay,
          INTERQUALReviewExpiration: res?.Expiration,
          INTERQUALReviewSource: res?.Source,
          INTERQUALCRITERIACriteriaStatus: res?.CriteriaStatus,
          INTERQUALReviewStatus: res?.ReviewStatus,
          INTERQUALCRITERIASubset: res?.CriteriaSubset,
          INTERQUALREVIEWID: res.ReviewID,
        };

        if (this.reviewMode === 'New') {
          this.currentFormGroup.patchValue(interQualData);
          this.interQualMRSData.push(interQualData);
          // If review mode is 'New' then add blank row
          const formArray = this.theForm.get('InterQualMRS') as UntypedFormArray;
          formArray.push(this.fb.group(this.interQualMRSTemplate));
          formArray.updateValueAndValidity();
          this.currentFormGroup.patchValue(this.interQualMRSData?.values()?.[this.currentRow]);
          this.rulesService?.setInterQualValue(this.interQualMRSData[this.currentRow], 'InterqualCriteriaStatus');
        } else if (reviewData.ReviewID !== '') {
          // Edit Mode
          this.currentFormGroup.markAsTouched();
          this.currentFormGroup.markAsDirty();
          this.interQualMRSData[this.currentRow] = { ...interQualData };
          this.currentFormGroup.patchValue(this.interQualMRSData?.values()?.[this.currentRow]);
          this.rulesService?.setInterQualValue(this.interQualMRSData[this.currentRow], 'InterqualCriteriaStatus');
          this.currentFormGroup.patchValue(interQualData);
          this.currentFormGroup.updateValueAndValidity();
        }
      });
    this.modalRef.hide();
  }
  onRowSelect(event) {
    if (event) {
      this.selectedRows = this.interQualTable?.selection;
    }
  }
  deleteItem(index) {
    this.setCurrentRow(index);
    this.currentFormGroup.reset();
    this.currentFormGroup.markAsTouched();
    this.currentFormGroup.markAsDirty();
    this.interQualMRSData?.splice(index, 1);
    if (index > 0) {
      this.setCurrentRow(index - 1);
    } else if (index === 0 && this.interQualMRSData?.length > 0) {
      this.setCurrentRow(this.interQualMRSData?.length - 1);
    }
  }

  ngOnDestroy(): void {
    if (this.interQualMRSSub) {
      this.interQualMRSSub.unsubscribe();
    }
    if (this.finishedSubscriber) {
      this.finishedSubscriber.unsubscribe();
    }
    if (this.formValueSub) {
      this.formValueSub.unsubscribe();
    }
  }
}
