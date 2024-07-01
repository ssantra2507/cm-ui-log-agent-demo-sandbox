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
  InterQualMRSandMCGIntegrationService,
  MCGSummaryInfo,
  Patient,
  PatientService,
} from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { finalize, Subscription } from 'rxjs';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';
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
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private interQualMCGService: InterQualMRSandMCGIntegrationService,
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
  onExitClicked(data: MCGReviewInfo) {
    this.modalRef.hide();
    console.log('Exited from MCG', data);
    /*   const summaryUrl: string = `${environment.apiUrl}v1/mcgIntegration/summary/${data.episodeId}`;

    this.getMCGSummarySub = this.http
      .get<McgSummary>(summaryUrl)
      .pipe(
        finalize(() => {
          this.spinner.hide();
        })
      )
      .subscribe({
        next: (info) => {
          this.form.patchValue({ review: info.text });
        },
        error: (e) => {
          console.error('Error fetching Integration Info:', e);
        },
      }); */

    this.getMCGSummarySub = this.interQualMCGService
      .getMCGSummary(data?.episodeId)
      .pipe(
        finalize(() => {
          //this.spinner.hide();
        })
      )
      .subscribe({
        next: (info: MCGSummaryInfo) => {
          this.theForm.patchValue({ review: info?.Text });
        },
        error: (e) => {
          console.error('Error fetching Integration Info:', e);
        },
      });
  }
  protected getButtonText(): string {
    return this.theModel?.ConcurrentReviews[0]?.MillimanGuidelines?.length > 0 ? 'Edit review' : 'Generate review';
  }
  public ngOnDestroy(): void {}
}
