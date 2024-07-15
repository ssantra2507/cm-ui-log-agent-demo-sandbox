import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  HCMConcurrentReview,
  HCMService,
  MCGGuidelinesInfo,
  MCGIntegrationService,
  Patient,
  PatientService,
} from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/app/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { PatientInfo } from 'src/app/cm-model/patient-info.model';
import { finalize, Subscription } from 'rxjs';
import { MCGReviewInfo } from 'src/app/cm-model/mcg-review-info';
import { NgxSpinnerService } from 'ngx-spinner';
import { MCGReviewComponent } from '../mcg/mcgreview.component';

@Component({
  selector: 'cm-mcg-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './mcg-tab.component.html',
  styleUrl: './mcg-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MCGTabComponent
  extends MidasTabPushComponent<HCMConcurrentReview>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() patientData: Patient;
  @Input() millimanGuidelinesTemplate;
  patientInfo: PatientInfo | null = null;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  finishedSubscriber: Subscription;
  getMCGSummarySub: Subscription;

  //currentFormGroup: UntypedFormGroup = null;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    private spinner: NgxSpinnerService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private mcgIntegrationService: MCGIntegrationService,
    public modalRef: BsModalRef
  ) {
    super(modalService, cdRef);
  }

  /** Launches MCG to Generate or Edit Review */
  public launchMCGReview() {
    const modalOptions = Utilities.getModalOptions<MCGReviewComponent>(
      {
        encounterID: this.theModel?.EncounterOID,
        patientID: this.theModel?.PatientOID,
      },
      'patient-lookup-modal'
    );
    this.modalRef = this.modalService.show(MCGReviewComponent, modalOptions);

    this.finishedSubscriber = this.modalRef?.content?.exitClicked.subscribe((res) => {
      if (res) {
        this.onExitClicked(res);
      }
    });
  }
  private getCurrentFormGroup() {
    const fa = this.getControls(this.theForm, 'MillimanGuidelines');
    this.currentFormGroup = fa[this.currentRow] as UntypedFormGroup;
  }
  onExitClicked(data: MCGReviewInfo) {
    this.getMCGSummarySub = this.mcgIntegrationService
      .getMCGSummary(data?.episodeId)
      .pipe(
        finalize(() => {
          this.spinner.hide();
        })
      )
      .subscribe({
        next: (info: MCGGuidelinesInfo) => {
          this.updateMCGGrid(info);
        },
        error: (e) => {
          console.error('Error fetching Integration Info:', e);
        },
      });
    this.modalRef.hide();
  }
  updateMCGGrid(info: MCGGuidelinesInfo) {
    this.theForm.get('MillimanResults')?.setValue(info?.mcgSummary?.Text);

    for (let i = 0; i < info?.Guidelines.length; i++) {
      const fa = this.getControls(this.theForm, 'MillimanGuidelines');
      this.currentFormGroup = fa[i] as UntypedFormGroup;
      if (this.currentFormGroup !== undefined) {
        if (info?.Guidelines[i].MillimanGuidelineCareDate !== undefined) {
          this.currentFormGroup
            ?.get('MillimanGuidelineCareDate')
            ?.setValue(info?.Guidelines[i]?.MillimanGuidelineCareDate);
        }
        if (info?.Guidelines[i]?.MillimanGuideline !== undefined) {
          this.currentFormGroup.get('MillimanGuideline')?.setValue(info?.Guidelines[i]?.MillimanGuideline);
        }
        if (info?.Guidelines[i].MillimanGuidelineLOS !== undefined) {
          this.currentFormGroup.get('MillimanGuidelineLOS')?.setValue(info?.Guidelines[i]?.MillimanGuidelineLOS);
        }

        if (info?.Guidelines[i].MillimanGuidelineDocument !== undefined) {
          this.currentFormGroup
            .get('MillimanGuidelineDocument')
            ?.setValue(info?.Guidelines[i]?.MillimanGuidelineDocument);
        }
        if (info?.Guidelines[i].MillimanGuidelineStatus !== undefined) {
          this.currentFormGroup.get('MillimanGuidelineStatus')?.setValue(info?.Guidelines[i]?.MillimanGuidelineStatus);
        }
        if (info?.Guidelines[i].MillimanGuidelineDay !== undefined) {
          this.currentFormGroup.get('MillimanGuidelineDay')?.setValue(info?.Guidelines[i]?.MillimanGuidelineDay);
        }
        this.currentFormGroup.patchValue(info?.Guidelines[i]);
        this.currentFormGroup.updateValueAndValidity();
      }
    }
  }
  protected getButtonText(): string {
    return this.theModel?.ConcurrentReviews[0]?.MillimanGuidelines?.length > 0 ? 'Edit review' : 'Generate review';
  }
  public ngOnDestroy(): void {}
}
