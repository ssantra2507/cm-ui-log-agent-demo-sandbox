import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService, InterQualMRSandMCGIntegrationService } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DomSanitizer } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { Patient } from 'src/cm-model/patient';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { InterqualSaveReview } from 'src/cm-model/interqual-save-review.model';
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
  patientInfo: PatientInfo | null = null;

  encounterID: number;
  patientID: number;
  reviewMode: string = 'New';
  episodeID: number = 0;
  finishedSubscriber: Subscription;

  currentFormGroup: UntypedFormGroup = null;
  /** InterQualMRS grid template. */
  @Input() interQualMRSTemplate;
  @Input() formBuilder: FormBuilder;
  @ViewChild(ReviewComponent) reviewComp: ReviewComponent;
  interQualMRS: object;
  private interQualMRSSub: Subscription;

  constructor(
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private utilities: Utilities,
    private uiControlService: UIControlComponentService,
    protected modalService: BsModalService,
    protected iqModalService: NgbModal,
    private interQualMRSService: InterQualMRSandMCGIntegrationService,
    public modalRef: BsModalRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.setCurrentRow(0);
    this.buildPatientInfo(this.patientData);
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
    this.reviewMode = 'New';
    return patientInfo;
  }

  private getCurrentFormGroup() {
    const fa = this.getControls(this.theForm, 'InterQualMRS');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }
  public startInterQualMRS(reviewMode: string) {
    if (this.patientData) {
      this.patientInfo = this.buildPatientInfo(this.patientData);
    }
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.theModel?.EncounterOID,
        patientInfo: this.patientInfo,
        reviewMode,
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
  /** sets the current row for the Referrals grid */
  setCurrentRow(index) {
    this.currentRow = index;
    this.getCurrentFormGroup();
  }

  public checkStatus(i: number, buttonLabel: string): boolean {
    const fa = this.getControls(this.theForm, 'InterQualMRS');
    if (fa) {
      this.currentFormGroup = fa[i] as UntypedFormGroup;
    }
    if (this.currentFormGroup?.get('INTERQUALReviewStatus')?.value?.Name === 'In Primary') {
      if (buttonLabel === 'Edit') return true;
    } else if (this.currentFormGroup?.get('INTERQUALReviewStatus')?.value?.Name === 'Completed') {
      if (buttonLabel === 'View') return true;
    }
  }
  /** Method to save Interqual Review data from the Interqual Review Template and show the results in Interqual MRS details sectio
   *
   * @param data
   */
  onReviewSaved(data: InterqualSaveReview): void {
    this.interQualMRSSub = this.interQualMRSService
      .saveInterQualMRSReview(data.uuid, data.reviewXML, this.theModel?.EncounterOID, this.episodeID)
      .subscribe((res) => {
        this.getCurrentFormGroup();
        this.currentFormGroup.get('INTERQUALReviewRESULTS')?.setValue(res?.Results);
        this.currentFormGroup.get('INTERQUALEpisodeDay')?.setValue(res?.EpisodeDay?.Name);
        this.currentFormGroup.get('INTERQUALReviewExpiration')?.setValue(res?.Expiration);
        this.currentFormGroup.get('INTERQUALReviewSource')?.setValue(res?.Source?.Name);
        this.currentFormGroup.get('INTERQUALCRITERIACriteriaStatus')?.setValue(res?.CriteriaStatus?.Name);
        this.currentFormGroup.get('INTERQUALReviewStatus')?.setValue(res?.ReviewStatus?.Name);
        this.currentFormGroup.get('INTERQUALCRITERIASubset')?.setValue(res?.CriteriaSubset?.Name);
        this.currentFormGroup.get('INTERQUALCRITERIACriteriaStatus')?.setValue(res?.CriteriaStatus?.Name);
        this.currentFormGroup.updateValueAndValidity();
        this.theForm.updateValueAndValidity();
        const formValue = this.theForm.value;

        this.theModel = { ...this.theModel, ...formValue };
        if (this.theModel?.ConcurrentReviews) {
          if (!this.theModel?.ConcurrentReviews[0]?.InterQualMRS) {
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
            // this.theModel['InterQualMRS'] = [];
          }

          const formArray = this.theForm.get('InterQualMRS') as UntypedFormArray;
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
          for (let i = 0; i < this.theModel.ConcurrentReviews[0]?.InterQualMRS?.length; i++) {
            formArray.push(this.formBuilder.group('interQualMRSTemplate'));
          }
        }
      });
    this.modalRef.hide();
  }
  ngOnDestroy(): void {
    if (this.interQualMRSSub) {
      this.interQualMRSSub.unsubscribe();
    }
  }
}
