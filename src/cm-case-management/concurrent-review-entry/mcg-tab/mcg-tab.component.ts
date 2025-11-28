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
import { FormBuilder, FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isEmpty } from 'src/cm-core/classes/utilities';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { finalize, Subscription } from 'rxjs';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';
import { NgxSpinnerService } from 'ngx-spinner';
// import { MCGReviewComponent } from '../mcg/mcgreview.component';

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
  @Input() theModel;
  @Input() theData;
  patientInfo: PatientInfo | null = null;

  public encounterID: number;
  public patientID: number;
  public userName: string;
  public appVersion: string = '11.1';

  currentFormGroup: UntypedFormGroup = null;

  finishedSubscriber: Subscription;
  getMCGSummarySub: Subscription;
  mcgGuidelines: object[] = [];
  getMCGIntegrationInfoSub: Subscription;
  mcgIntegrationInfo;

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

  ngOnInit(): void {
    this.mcgGuidelines =
      (this.theData?.ConcurrentReviews[0]?.MillimanGuidelines ||
        this.theModel?.ConcurrentReviews[0]?.MillimanGuidelines) ??
      [];
  }

  /** Launches MCG to Generate or Edit Review */
  public launchMCGReview() {
    const envConfig = JSON.parse(localStorage?.getItem('EnvConfig'));
    const userInfo = JSON.parse(sessionStorage?.getItem('MidasUser'));

    // Construct the URL with the required parameters
    this.getMCGIntegrationInfoSub = this.mcgIntegrationService
      .getMCGIntegrationInfo(this.theModel?.EncounterOID, this.theModel?.PatientOID, userInfo?.Name, envConfig?.AppVersion)
      .pipe(
        finalize(() => {
          this.spinner.hide();
        })
      )
      .subscribe({
        next: (info) => {
          this.mcgIntegrationInfo = info.Url;
          window.open(this.mcgIntegrationInfo, '_blank', 'noopener,noreferrer');

        },
        error: (e) => {
          console.error('Error fetching MCG Integration Info:', e);
        },
      });

    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin) {
        console.warn('Received message from untrusted origin:', event.origin);
        return;
      }

      // Handle messages from the new tab
      switch (event.data) {
        case 'MCG workflow complete':
          console.log('MCG workflow completed successfully.');
          this.onExitClicked(this.mcgIntegrationInfo);
          break;

        case 'MCG workflow error':
          console.error('An error occurred in the MCG workflow.');
          break;

        default:
          console.log('Received unknown message:', event.data);
          break;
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
    this.mcgGuidelines = info?.Guidelines;
    this.theForm.get('MillimanResults')?.setValue(info?.mcgSummary?.Text);
    if (this.theModel?.ConcurrentReviews[0] !== null && this.theModel?.ConcurrentReviews[0] !== undefined) {
      this.theModel.ConcurrentReviews[0].MillimanGuidelines = info?.Guidelines;
      this.theModel.ConcurrentReviews[0].MillimanResults = info?.mcgSummary?.Text;
    }
    if (this.theData?.ConcurrentReviews[0] !== null && this.theData?.ConcurrentReviews[0] !== undefined) {
      this.theData.ConcurrentReviews[0].MillimanGuidelines = info?.Guidelines;
      this.theData.ConcurrentReviews[0].MillimanResults = info?.mcgSummary?.Text;
    }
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
