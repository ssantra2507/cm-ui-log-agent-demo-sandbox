import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  Inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';

import { NgxSpinnerService } from 'ngx-spinner';
import { Subscription, finalize } from 'rxjs';
import { CommonModule, DOCUMENT } from '@angular/common';
import { HCMService, InterQualMRSandMCGIntegrationService, Patient } from 'projects/cm-midas-api';
import { MCGIntegrationInfo } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';

@Component({
  /*  selector: 'app-mcg-review',
  templateUrl: './review.component.html',
  styleUrls: ['./review.component.scss'], */
  selector: 'app-mcg-review',
  templateUrl: './mcgreview.component.html',
  styleUrls: ['./mcgreview.component.scss'],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
})
export class MCGReviewComponent implements OnInit, OnDestroy {
  @Input() encounterID: number = 0;
  @Input() patientID: number = 0;
  @Input() patientData: Patient | null = null;
  @Output() exitClicked = new EventEmitter<MCGReviewInfo>();

  mcgIntegrationInfo: MCGIntegrationInfo;
  iframeUrl: string = null;
  exitHandleUrl: string = 'http://localhost:4200/handlemcgexit';

  private getMCGIntegrationInfoSub: Subscription;

  constructor(
    private spinner: NgxSpinnerService,
    protected apiHCMService: HCMService,
    private interQualMRSService: InterQualMRSandMCGIntegrationService,
    public modalService: BsModalService,
    public modalRef: BsModalRef,
    @Inject(DOCUMENT) private document: Document // Inject DOCUMENT
  ) {}

  ngOnInit(): void {
    this.spinner.show();
    this.getMCGIntegrationInfoSub = this.interQualMRSService
      .getMCGIntegrationInfo(this.encounterID, this.patientID)
      .pipe(
        finalize(() => {
          this.spinner.hide();
        })
      )
      .subscribe({
        next: (info) => {
          this.mcgIntegrationInfo = info;
          this.iframeUrl = info?.Url;
          console.log('reached here', this.document);
          this.document?.defaultView?.addEventListener('message', this.receiveMessage.bind(this), false);
        },
        error: (e) => {
          console.error('Error fetching MCG Integration Info:', e);
        },
      });
  }

  receiveMessage(event: MessageEvent): void {
    // Ensure the message is from the expected origin
    if (event.origin !== this.document.location.origin) {
      return;
    }

    if (event.data === 'MCG workflow complete') {
      this.exitClicked.emit({
        episodeId: this.mcgIntegrationInfo.EpisodeId,
      });
    }
  }
  public close(): void {
    this.modalRef?.hide();
  }
  ngOnDestroy(): void {
    if (this.document !== undefined) {
      this.document?.defaultView?.removeEventListener('message', this.receiveMessage.bind(this));
      this.getMCGIntegrationInfoSub?.unsubscribe();
    }
  }
}
