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
import { isEmpty, Utilities } from 'src/cm-core/classes/utilities';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { finalize, Subscription } from 'rxjs';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';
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
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      encounterID: this.theModel?.EncounterOID,
      patientID: this.theModel?.PatientOID,
      userName: userInfo?.Name,
      appVersion: envConfig?.AppVersion,
    });
    // const mcgUrl = 'https://symplricmtest17.carewebqi.com/interface/interfacelogin.aspx?admittingProviderFirstname=Charles+Daniel&admittingProviderID=3904&admittingProviderLastname=Abbott+Sr.&attendingProviderFirstname=Charles+Daniel&attendingProviderID=3904&attendingProviderLastname=Abbott+Sr.&CSN=45645677&documentingUser=Pavani+Battula&encounterAdmitTime=7%3a30%3a00+AM&episodeAdmitDate=9%2f25%2f2011&episodeID=438A94B6-4D95-4D9F-965D-9DE98A0572E6&facilityID=MGH&facilityName=Midas+General+Hospital&MCG-Partner-ID=af212ff4-8b98-4d6d-b9f9-55d63d91ae71%7cMidas&MCG-Solution-ID=Care+Management&MCG-Solution-Version=11.2.3&patientDateOfBirth=07%2f09%2f1955&patientFirstname=Brian&patientGender=M&patientID=2344455556&patientLastname=Anderson&pcpFirstname=Charles+Daniel&pcpID=3904&pcpLastname=Abbott+Sr.&requestType=documentation&requestVersion=17.0&returnUrl=https%3a%2f%2fQ97MDHIDBCM20.MIDASNET.LOCAL%2fMidasWeb%2fQ97MDHIDBCM20.MIDASNET.LOCAL%2fQA%2fCMAngular%2f%23%2fcasemanagement%2fconcurrentreview%2fmcgexit&messageHash=k7Z26CiCWURkZntVevsTDZchNAXGxZTJ6pZngDl6UG25TUFBX6xTrw5%2frQtsWW5kna%2fIq8UVW9XE9CFhFlLbCQ%3d%3d';
    // Open the new tab with the constructed URL
    // window.open(`${baseHref}#/mcg-review?${params.toString()}`, '_blank', 'noopener');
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
        this.onExitClicked(this.mcgIntegrationInfo); // Call a method to handle the event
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
