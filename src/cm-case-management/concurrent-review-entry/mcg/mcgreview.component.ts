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
import { Subscription } from 'rxjs';
import { CommonModule, DOCUMENT } from '@angular/common';
import { HCMService, MCGIntegrationService, Patient } from 'projects/cm-midas-api';
import { MCGIntegrationInfo } from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MCGReviewInfo } from 'src/cm-model/mcg-review-info';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-mcg-review',
  templateUrl: './mcgreview.component.html',
  styleUrls: ['./mcgreview.component.scss'],
  encapsulation: ViewEncapsulation.None,
  imports: [CmCoreModule, CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
})
export class MCGReviewComponent implements OnInit, OnDestroy {
  // @Input() encounterID: number = 0;
  // @Input() patientID: number = 0;
  // @Input() userName: string = '';
  // @Input() appVersion: string = '';
  @Input() patientData: Patient | null = null;
  @Output() exitClicked = new EventEmitter<MCGReviewInfo>();

  mcgIntegrationInfo: MCGIntegrationInfo;
  iframeUrl: string = null;
  sanitizeURL: string | SafeResourceUrl;
  public encounterID: number = 0;
  public patientID: number = 0;
  public userName: string = '';
  public appVersion: string = '';

  private getMCGIntegrationInfoSub: Subscription;
  mcgContent;

  constructor(
    private spinner: NgxSpinnerService,
    protected apiHCMService: HCMService,
    private mcgIntegrationService: MCGIntegrationService,
    public modalService: BsModalService,
    public modalRef: BsModalRef,
    private sanitizer: DomSanitizer,
    private route: ActivatedRoute ,
    @Inject(DOCUMENT) private document: Document // Inject DOCUMENT
  ) {}

  ngOnInit(): void {
    this.spinner.show();

    // Fetch the data directly from the external source
    // this.route.queryParams.subscribe((params) => {
    //   this.encounterID = +params['encounterID'];
    //   this.patientID = +params['patientID'];
    //   this.userName = params['userName'];
    //   this.appVersion = params['appVersion'];

    //   // Fetch the MCG integration info
    //   this.getMCGIntegrationInfoSub = this.mcgIntegrationService
    //     .getMCGIntegrationInfo(this.encounterID, this.patientID, this.userName, this.appVersion)
    //     .pipe(
    //       finalize(() => {
    //         this.spinner.hide();
    //       })
    //     )
    //     .subscribe({
    //       next: (info) => {
    //         this.mcgIntegrationInfo = info;

    //         // Render the content directly instead of using an iframe
    //         this.renderMCGContent(info.Url);
    //       },
    //       error: (e) => {
    //         console.error('Error fetching MCG Integration Info:', e);
    //       },
    //     });
    // });
  }

  // Render the MCG content directly
  // private renderMCGContent(info): void {
  //   // Example: If the API returns HTML content, bind it to a variable
  //   this.mcgContent = info; // Assuming the API returns HTML content

  // }

  receiveMessage(event: MessageEvent): void {
    // Ensure the message is from the expected origin
    if (event.origin !== this.document.location.origin) {
      console.warn('Received message from untrusted origin:', event.origin);
      return;
    }

    // Handle different types of messages
    switch (event.data) {
      case 'MCG workflow complete':
        console.log('MCG workflow completed successfully.');
        this.exitClicked.emit({
          episodeId: this.mcgIntegrationInfo.EpisodeId,
        });
        break;

      case 'MCG workflow error':
        console.error('An error occurred in the MCG workflow.');
        break;

      default:
        console.log('Received unknown message:', event.data);
        break;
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
