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
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  HCMConcurrentReview,
  HCMService,
  MCGGuidelinesInfo,
  MCGIntegrationService,
  Patient,
  PatientService,
} from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormBuilder, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isEmpty, Utilities } from 'src/cm-core/classes/utilities';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { finalize, Subscription } from 'rxjs';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';
import { NgxSpinnerService } from 'ngx-spinner';
import { MCGReviewComponent } from '../mcg/mcgreview.component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';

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
  public userName: string;
  public appVersion: string = '11.1';

  currentFormGroup: UntypedFormGroup = null;

  finishedSubscriber: Subscription;
  getMCGSummarySub: Subscription;

  constructor(
    protected modalService: BsModalService,

    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    private spinner: NgxSpinnerService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    protected fb: FormBuilder,
    private mcgIntegrationService: MCGIntegrationService,
    public modalRef: BsModalRef
  ) {
    super(modalService, cdRef);
  }

  /** Launches MCG to Generate or Edit Review */
  public launchMCGReview() {
    const envConfig = JSON.parse(sessionStorage?.getItem('EnvConfig'));
    const userInfo = JSON.parse(sessionStorage?.getItem('MidasUser'));
    const modalOptions = Utilities.getModalOptions<MCGReviewComponent>(
      {
        encounterID: this.theModel?.EncounterOID,
        patientID: this.theModel?.PatientOID,
        userName: userInfo?.Name,
        appVersion: envConfig?.AppVersion,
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
  ismcgEditReview(): boolean {
    if (
      this.theModel?.ConcurrentReviews[0]?.MillimanGuidelines?.length > 0 ||
      this.theForm?.get('MillimanResults')?.value?.length > 0
    )
      return true;
  }

  /** Clear Empty
   * @param arrayObj is the array object to remove entries from
   */
  clearEmpty(arrayObj: unknown[]) {
    if (arrayObj) {
      for (let i = arrayObj.length - 1; i >= 0; i--) {
        if (isEmpty(arrayObj[i])) {
          arrayObj.splice(i, 1);
        }
      }
    }
  }

  updateMCGGrid(info: MCGGuidelinesInfo) {
    if (this.ismcgEditReview()) {
      // Edit review mode. So clear the existing data to reload the Data
      this.theForm?.get('MillimanGuidelines')?.setValue(null);
      this.theForm.get('MillimanResults')?.setValue(null);
    }
    for (let i = 0; i < info?.Guidelines.length; i++) {
      let fa = this.getControls(this.theForm, 'MillimanGuidelines');

      this.currentFormGroup = fa[i] as UntypedFormGroup;

      if (this.currentFormGroup !== undefined) {
        this.currentFormGroup.patchValue(info?.Guidelines[i]);
        this.currentFormGroup.updateValueAndValidity();
      }
      fa?.push(this.fb?.group(this.millimanGuidelinesTemplate));
    }
    this.theForm.get('MillimanResults')?.setValue(info?.mcgSummary?.Text);

    this.theForm.updateValueAndValidity();
  }

  protected getButtonText(): string {
    return this.ismcgEditReview() ? 'Edit review' : 'Generate review';
  }
  public ngOnDestroy(): void {
    if (this.getMCGSummarySub) {
      this.getMCGSummarySub.unsubscribe();
    }
    if (this.finishedSubscriber) {
      this.finishedSubscriber.unsubscribe();
    }
  }
}
