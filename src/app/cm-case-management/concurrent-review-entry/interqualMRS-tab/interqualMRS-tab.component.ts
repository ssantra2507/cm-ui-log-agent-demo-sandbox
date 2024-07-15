import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { FormBuilder, FormGroup, UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/app/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService, InterQualIntegrationService, ReviewData } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { PatientService } from 'src/app/cm-services/core/patient.service';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { PatientInfo } from 'src/app/cm-model/patient-info.model';
import { Patient } from 'src/app/cm-model/patient';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { InterqualSaveReview } from 'src/app/cm-model/interqual-save-review.model';
import { Subscription } from 'rxjs';
import { ReviewComponent } from '../interqual/review.component';

@Component({
  selector: 'cm-app-interqualMRS-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './interqualMRS-tab.component.html',
  styleUrls: ['./interqualMRS-tab.component.scss'],
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterqualMRSTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() patientData: Patient;
  @Input() interQualMRSTemplate;
  patientInfo: PatientInfo | null = null;

  encounterID: number;
  patientID: number;
  reviewMode: string = 'New';
  episodeID: number = 0;
  finishedSubscriber: Subscription;

  currentFormGroup: UntypedFormGroup = null;
  /* iconStyle: string = '';
  buttonText: string = '';
  buttonVisible: boolean = false; */
  /** InterQualMRS grid template. */

  @Input() formBuilder: FormBuilder;
  interQualMRS: object;
  private interQualMRSSub: Subscription;

  constructor(
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    protected modalService: BsModalService,
    protected iqModalService: NgbModal,
    private interQualMRSService: InterQualIntegrationService,
    public modalRef: BsModalRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.setCurrentRow(0);
    if (this.patientData) {
      this.patientInfo = this.buildPatientInfo(this?.patientData);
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

  public startInterQualMRS(i: number, item) {
    this.setCurrentRow(i);
    this.reviewMode =
      this.getReviewMode(item) === 'New'
        ? 'New'
        : this.getReviewMode(item) === 'Edit'
        ? item.get('INTERQUALREVIEWID')?.value
        : 'Book';
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.theModel?.EncounterOID,
        patientInfo: this.patientInfo,
        reviewMode: this.reviewMode,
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
  getReviewMode(item): string {
    return item.get('INTERQUALREVIEWID')?.value !== '' ? 'Edit' : 'New';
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
        this.getCurrentFormGroup();
        this.currentFormGroup.get('INTERQUALReviewRESULTS')?.setValue(res?.Results);
        this.currentFormGroup.get('INTERQUALEpisodeDay')?.setValue(res?.EpisodeDay);
        this.currentFormGroup.get('INTERQUALReviewExpiration')?.setValue(res?.Expiration);
        this.currentFormGroup.get('INTERQUALReviewSource')?.setValue(res?.Source);
        this.currentFormGroup.get('INTERQUALCRITERIACriteriaStatus')?.setValue(res?.CriteriaStatus);
        this.currentFormGroup.get('INTERQUALReviewStatus')?.setValue(res?.ReviewStatus);
        this.currentFormGroup.get('INTERQUALCRITERIASubset')?.setValue(res?.CriteriaSubset);
        this.currentFormGroup.get('INTERQUALCRITERIACriteriaStatus')?.setValue(res?.CriteriaStatus);
        this.currentFormGroup.get('INTERQUALREVIEWID')?.setValue(res.ReviewID);
        this.currentFormGroup.updateValueAndValidity();
      });
    this.modalRef.hide();
  }

  ngOnDestroy(): void {
    if (this.interQualMRSSub) {
      this.interQualMRSSub.unsubscribe();
    }
    if (this.finishedSubscriber) {
      this.finishedSubscriber.unsubscribe();
    }
  }
}
