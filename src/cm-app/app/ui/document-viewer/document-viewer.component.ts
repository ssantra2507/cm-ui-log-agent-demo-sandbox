import {
  ChangeDetectorRef,
  Component,
  OnInit,
  HostListener,
  EventEmitter,
  Output,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { SubSink } from 'subsink';
import { ActivatedRoute } from '@angular/router';
import { GetDocumentRequest } from 'projects/cm-midas-api/model/getDocumentRequest';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  ReportType,
  extReporTrackDocument,
} from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { NotificationMessage } from 'src/cm-model/notification-message.model';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';

@Component({
  selector: 'cm-app-document-viewer',
  templateUrl: './document-viewer.component.html',
  styleUrl: './document-viewer.component.scss',
  standalone: true,
  imports: [CommonModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DocumentViewerComponent implements OnInit {
  title = 'Document Viewer';
  documentName: string = '';
  isNewDocument: boolean = false;
  showDownloadOptions = false;
  showDocumentListOptions = false;
  selectedOptionKey: number | null = null;
  listRenderKey = 0;
  @Input() isInquiry;
  isSingle;
  @Output() getEpisode = new EventEmitter<{ key: number; icon: string; text: string }>();
  files: string[];

  frameSource;

  fileIndex: number = 0;
  iframeUrlDoc: string;

  // Pagination fields
  paging = {
    BatchNumber: 1,
    TotalBatches: 35,
  };
  private popupRef: BsModalRef;
  loading: boolean;
  public subSink = new SubSink();
  numOfDocuments;
  filePath: string;
  decodedString: string;
  public documentDetails: ReporTrackDocument;
  jobID: string;

  constructor(
    private cd: ChangeDetectorRef,
    public sanitizer: DomSanitizer,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private reportService: ReporTrackService,
    private spinner: NgxSpinnerService,
    private route: ActivatedRoute,
    private documentViewerService: DocumentViewerService,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService,
    protected modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private signalRService: SignalRNotificationService
  ) {}

  ngOnInit(): void {
    this.subSink.sink = this.signalRService.notifications$.subscribe((notificationMessage: NotificationMessage) => {
      if (notificationMessage.status === 'Completed') {
        this.signalRService.leaveGroup(notificationMessage.jobId);
      }
    });
    document.body.classList.add('no-fixed-header-padding');
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loading = true;
    this.route.queryParamMap.subscribe((params) => {
      this.documentName = params.get('name');
      this.jobID = params.get('id');
      this.isSingle = params.get('isSingle');
    });

    const userId = this.authenticationService.getUser().OID;

    this.subSink.sink = this.reportService
      .apiReporTrackReportrackdocumentJobIdGet(userId.toString(), this.jobID)
      .subscribe((response) => {
        if (response.length > 0) {
          this.files = response;
          this.numOfDocuments = response?.length;
          this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[0]}`;
          this.filePath = this.files[0];
          if (this.iframeUrlDoc !== null || this.iframeUrlDoc !== undefined) {
            this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
          }
          this.loading = false;
          this.spinner.hide();
        }
      });

    window.addEventListener('blur', () => {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
      this.cd.detectChanges();
    });
  }

  stopEventPropagation(event: Event): void {
    event.stopPropagation();
  }

  onPageChange(event) {
    const page = event.detail.page - 1;

    this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[page]}`;
    this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
    this.filePath = this.files[page];
  }
  loadDocumentName(): void {
    this.documentName = 'Denial letter';
  }

  isComplianceEnabled = false;
  hasSecurityEnabled(): boolean {
    return true;
  }
  hasDeletePermission(): boolean {
    return true;
  }
  hasCopyPermission(): boolean {
    return false;
  }

  viewDetails() {}

  // Download Options
  downloadOptions = [
    { key: 0, icon: 'si-file-down', text: 'Download current document' },
    { key: 1, icon: 'si-file-check', text: 'Download selected documents' },
    { key: 2, icon: 'si-file-stack', text: 'Download all documents' },
  ];
  // Add Document to Document List Options
  documentListOptions = [
    { key: 0, icon: 'si-file', text: 'Add current document to the document list' },
    { key: 1, icon: 'si-file-plus-2', text: 'Add selected documents to the document list' },
    { key: 2, icon: 'si-file-stack', text: 'Add all documents to the document list' },
  ];

  toggleDownloadDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.showDownloadOptions = !this.showDownloadOptions;
    if (this.showDownloadOptions) {
      this.showDocumentListOptions = false;
    }
    this.cd.detectChanges();
  }
  toggleDocumentListDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.showDocumentListOptions = !this.showDocumentListOptions;
    if (this.showDocumentListOptions) {
      this.showDownloadOptions = false;
    }
    this.cd.detectChanges();
  }

  onDownloadOptionSelected(event) {
    if (event.detail === 0) {
      this.downloadCurrentDocx();
    }
  }

  downloadCurrentDocx() {
    this.documentViewerService.downloadDocumentViewer(this.filePath).subscribe((blob) => {
      const a = document.createElement('a');
      const objectUrl = URL.createObjectURL(blob);
      a.href = objectUrl;
      a.download = `${this.documentName}.docx`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    });
  }

  openDocumentListPopup(title: string, buttonText: string) {
    this.popupRef = this.modalService.show(DocumentListPopupComponent, {
      class: 'document-list-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          popupTitle: title,
          actionBtnText: buttonText,
        },
      },
    });
  }

  getDocumentDetails(): void {
    // This method is used to fetch document details data.
    const documentRequest: GetDocumentRequest = {
      Name: this.documentName,
      InquiryMode: this.isInquiry,
      IncludeReport: true,
      ReportDisplayed: false,
    };
    this.subSink.sink = this.documentReport.getDocument(documentRequest).subscribe((document) => {
      if (document) {
        this.documentDetails = document; // Store the document details
        this.loadDocDetail(this.documentDetails, this.isSingle);
      } else {
        this.toastService.ErrorToast('No details found!');
      }
    });
  }

  public loadDocDetail(documentDetails: extReporTrackDocument, doctype: boolean): void {
    documentDetails.ReportType = this.getReportTypeName(documentDetails.Report.ReportStyle);
    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'Single Document List',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: doctype,
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  getReportTypeName(reportType: ReportType): string {
    switch (reportType) {
      case ReportType.Tabular:
        return 'Tabular';
      case ReportType.Worksheet:
        return 'Work Sheet';
      case ReportType.WordDocument:
        return 'Word Document';
      case ReportType.WordEnvelope:
        return 'Word Envelope';
      case ReportType.WordLabels:
        return 'Word Label';
      case ReportType.WordListing:
        return 'Word Listing (Directory)';
      default:
        return 'Unknown';
    }
  }
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const clickedElement = target.closest('.download-group, .dropdown-menu, sympl-tertiary-button');
    if (!clickedElement) {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
      this.cd.detectChanges();
    }
  }
}
