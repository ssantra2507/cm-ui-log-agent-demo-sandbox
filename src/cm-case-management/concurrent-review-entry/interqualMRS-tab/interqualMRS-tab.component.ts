import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  TemplateRef,
  ViewEncapsulation,
} from '@angular/core';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReview, HCMService, PatDemographicInfo, PatDemographics } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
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

  currentFormGroup: UntypedFormGroup = null;
  modalRef: any;
  /** Monitors grid template. */
  @Input() interQualMRSTemplate;

  constructor(
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private utilities: Utilities,
    private uiControlService: UIControlComponentService,
    protected modalService: BsModalService,
    protected iqModalService: NgbModal
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.setCurrentRow(0);
    console.log('patientData', this.patientData);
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
  private buildPatientInfo(patDemo: Patient, restrictPHI: string = 'N'): PatientInfo {
    if (restrictPHI === 'Y') {
      // return patientInfo
    }
    let patientInfo: PatientInfo;
    if (patDemo) {
      patientInfo = {
        FirstName: patDemo?.Info?.Name?.slice(patDemo?.Info?.Name?.indexOf(',') + 1),
        LastName: patDemo?.Info?.Name?.slice(0, patDemo?.Info?.Name?.indexOf(',')),
        Gender: patDemo?.Info?.Sex === 'M' ? 'MALE' : patDemo?.Info?.Sex === 'F' ? 'FEMALE' : 'OTHER',
        DOB: this.formatDOBDate(patDemo?.Info?.DOB),
        // DOB: Date.parse

        UID: patDemo?.Info?.EncLevelID,
        Name: patDemo?.Info?.Name,
      };
    }

    this.encounterID = this.theModel?.EncounterOID;
    this.patientInfo = patientInfo;
    this.reviewMode = 'New';
    console.log('patientInfo', this.patientInfo);
    return patientInfo;
  }

  private formatDOBDate(patientDOB: string): string {
    let output: string = '';

    let patDOB: Date = new Date(patientDOB);

    output = patDOB
      .toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
      })
      .replace(/\//g, '-');
    console.log('output date', output);

    return output;
  }

  private getCurrentFormGroup() {
    const fa = this.getControls(this.theForm, 'InterQualMRS');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }
  public startInterQualMRS() {
    if (this.patientData) {
      this.patientInfo = this.buildPatientInfo(this.patientData);
    }
    const modalOptions = Utilities.getModalOptions<ReviewComponent>(
      {
        encounterId: this.theModel?.EncounterOID,
        patientInfo: this.patientInfo,
        reviewMode: 'New',
      },
      'patient-lookup-modal'
    );
    this.modalRef = this.modalService.show(ReviewComponent, modalOptions);
  }
  openFullscreen(content: TemplateRef<any>) {
    this.modalRef = this.iqModalService.open(content, { fullscreen: true });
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

  onReviewSaved(data: InterqualSaveReview) {
    //This is where you make a call to database and save the review.

    let result: string = `UUID:${data.uuid}\nReview: ${data.reviewXML}`;
    this.theForm.patchValue({ review: result });

    this.modalRef.close();
  }
}
