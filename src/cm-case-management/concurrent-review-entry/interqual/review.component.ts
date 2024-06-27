/* eslint-disable */
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription, finalize } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { HCMService, IntegrationInfo, InterQualMRSandMCGIntegrationService } from 'projects/cm-midas-api';
import { InterqualSaveReview } from 'src/cm-model/interqual-save-review.model';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { Patient } from 'src/cm-model/patient';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

@Component({
  selector: 'app-review',
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.scss'],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
})
export class ReviewComponent implements OnInit, OnDestroy {
  @Input() encounterId: number = 0;
  @Input() reviewMode: string = '';
  @Input() patientInfo: PatientInfo | null = null;
  @Input() patientData: Patient | null = null;

  @Output() reviewSaved = new EventEmitter<InterqualSaveReview>();
  @Output() reviewOpened = new EventEmitter<any>();

  integrationInfo: IntegrationInfo;

  getIntegrationInfoSub: Subscription;

  constructor(
    private http: HttpClient,
    private spinner: NgxSpinnerService,
    protected apiHCMService: HCMService,
    private interQualMRSService: InterQualMRSandMCGIntegrationService,
    public modalService: BsModalService,
    public modalRef: BsModalRef
  ) {}

  ngOnInit(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.getIntegrationInfoSub = this.interQualMRSService
      .uIUXGetInterQualMRSIntegrationInfo(this.encounterId)
      .pipe(
        finalize(() => {
          this.spinner.hide();
        })
      )
      .subscribe({
        next: (info) => {
          this.integrationInfo = info;
          this.initializeInterQual(info.SamlAssertion, info.EnvironmentBaseUrl);
        },
        error: (e) => {
          console.error('Error fetching Integration Info:', e);
        },
      });
  }

  private initializeInterQual(samlAssertion: string, baseUrl: string): void {
    const handlers = {
      appHandlers: {
        errorHandler: this.genericErrorHandler,
        initializedHandler: this.handleInitialized,
        applicationReadyHandler: this.handleApplicationReady.bind(this),
        applicationLogoutHandler: this.handleApplicationLogout,
      },
      reviewHandlers: {
        newReviewStartedHandler: this.handleNewReviewStarted,
        reviewSavedHandler: this.handleReviewSaved.bind(this),
        reviewOpenedHandler: this.handleReviewOpened,
        reviewSummaryPdfHandler: this.handleReviewSummaryPdf,
        reviewSharedHandler: this.handleReviewShared,
        reviewUnsharedHandler: this.handleReviewUnshared,
      },
    };

    InterQualOnline.loadIQFrame({
      samlAssertion: samlAssertion,
      guidelineRestricted: false,
      container: 'iqIframeWrapperDiv',
      appHandlers: handlers.appHandlers,
      reviewHandlers: handlers.reviewHandlers,
      environmentBaseUrl: baseUrl,
    });
  }
  public close(): void {
    this.modalRef?.hide();
  }
  private genericErrorHandler(message: string): void {
    console.error('Error:', message);
  }

  private handleInitialized(data: any): void {
    console.log('Initialized:', data);
  }

  private handleApplicationReady(data: any): void {
    console.log('Application Ready:');

    if (this.reviewMode === 'New') {
      InterQualOnline.newReview(
        {
          bookview: false,
          serviceState: this.integrationInfo.ServiceState,
          serviceDate: this.integrationInfo.ServiceDate,
          patient: {
            firstName: this.patientInfo.FirstName,
            lastName: this.patientInfo.LastName,
            dob: this.patientInfo.DOB,
            gender: this.patientInfo.Gender,
            externalID: this.patientInfo.UID,
            additionalIDs: [
              {
                type: 'PayerMemberID',
                id: this.integrationInfo.PayerMemberId,
              },
              {
                type: 'PayerID',
                id: this.integrationInfo.PayerId,
              },
            ],
          },
        },
        function (result) {},
        function (errorMessage) {
          console.error('Error while creating the review. Please try again.', errorMessage);
        }
      );
    } else if (this.reviewMode == 'Book') {
      InterQualOnline.newReview({
        bookview: true,
      });
    } else {
      InterQualOnline.openReview(
        { savedReviewId: this.reviewMode },
        function (result) {},
        function (errorMessage) {
          console.error('Error while opening the review. Please try again.', errorMessage);
        }
      );
    }
  }

  private handleApplicationLogout(data: any): void {
    console.log('Application Logout:', data);
  }

  private handleNewReviewStarted(data: any): void {
    console.log('New Review Started:', data);
  }

  private handleReviewSaved(data: any): void {
    console.log('Review Saved:');
    this.reviewSaved.emit({
      reviewXML: data.review_xml,
      uuid: data.UUID,
    });
  }

  private handleReviewOpened(data: any): void {
    console.log('Review Opened:', data);
    this.reviewOpened.emit(data);
    console.log('reached here', data);
  }

  private handleReviewSummaryPdf(data: any): void {
    console.log('Review Summary PDF:', data);
  }

  private handleReviewShared(data: any): void {
    console.log('Review Shared:', data);
  }

  private handleReviewUnshared(data: any): void {
    console.log('Review Unshared:', data);
  }

  ngOnDestroy(): void {
    this.getIntegrationInfoSub?.unsubscribe();
  }
}
