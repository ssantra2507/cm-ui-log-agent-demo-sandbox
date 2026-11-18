import { HttpClient } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnDestroy, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { SubSink } from 'subsink';
import { ModalResponseButton, Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { saveAs } from 'file-saver';
import { catchError, of } from 'rxjs';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

@Component({
  selector: 'cm-app-pdf-viewer',
  standalone: true,
  imports: [NgxExtendedPdfViewerModule, NgxSpinnerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class PdfViewerComponent implements OnInit, OnDestroy {
  pdfSrc;
  fileId;
  private sessionID = '';

  private readonly storageListener = (event: StorageEvent): void => {
    if (event.key !== 'doc-viewer-session') return;
    const loggedOutSession = parseInt(localStorage.getItem('LOGOUT_SESSION'), 10);
    if (this.sessionID && loggedOutSession === parseInt(this.sessionID, 10)) {
      this.subSink.unsubscribe();
      this.spinner.hide();
      this.openMessage(
        '',
        'Your session has expired. Please close this tab.',
        MessageIcon.error,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
        true
      );
    }
  };
  /**
   * True until the first page is actually PAINTED, not merely downloaded — it is what keeps the spinner up.
   *
   * Downloading the blob and rendering it are two separate waits, and the slow one is the second: pdf.js
   * has to fetch and start its worker, parse the document and paint to canvas. Clearing this when the blob
   * arrived left a window with the spinner already hidden and nothing drawn yet — a blank white page that
   * reads as a hung screen (and only on the FIRST open, because the worker is cached afterwards).
   */
  loading: boolean;
  /**
   * True once there is a blob to render. Gates MOUNTING the viewer, which `loading` cannot do: the viewer
   * has to be in the DOM and working before it can report that it has painted, so holding it unmounted
   * until `loading` cleared would mean it never rendered and the spinner never dropped.
   */
  hasPdf = false;
  public subSink = new SubSink();
  public numOfDocuments = 1;
  public page = 1;
  public pdfBlob;
  public isTabDevice;
  fileName: string;
  messageRef: BsModalRef;

  constructor(
    private http: HttpClient,
    private spinner: NgxSpinnerService,
    private sanitizer: DomSanitizer,
    private documentService: DocumentViewerService,
    private scheduledReportService: ScheduledReportService,
    private route: ActivatedRoute,
    private modalService: BsModalService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    window.addEventListener('storage', this.storageListener);
    this.route.queryParamMap.subscribe((params) => {
      // Per emission, not once in ngOnInit: a params change starts a whole new load, which needs its own
      // spinner and must not inherit the previous document's "already painted" state.
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.loading = true;
      this.hasPdf = false;
      this.fileId = params.get('id');
      this.fileName = params.get('name');
      // Claim the one-time nonce: read the real sessionID then immediately delete the entry.
      const sessionTokenKey = params.get('sessionTokenKey') || '';
      this.sessionID = sessionTokenKey ? (localStorage.getItem(sessionTokenKey) ?? '') : '';
      if (sessionTokenKey) localStorage.removeItem(sessionTokenKey);
      const filePath = params.get('filePath');
      const schedOid = params.get('schedOid');
      const schedGroupOid = params.get('schedGroupOid');
      const groupIndex = params.get('index');

      // Load by server file path, OID, scheduled report OID, or group sub-report
      const blob$ = filePath
        ? this.documentService.downloadDocumentViewer(filePath)
        : this.fileId
        ? this.documentService.getFileByOID(this.fileId)
        : schedGroupOid && groupIndex != null
        ? this.scheduledReportService.openSchedReportGroupItem(schedGroupOid, parseInt(groupIndex, 10))
        : schedOid
        ? this.scheduledReportService.openSchedReport(schedOid)
        : null;

      if (blob$) {
        this.subSink.sink = blob$
          .pipe(
            catchError((err) => {
              console.error('Error loading PDF:', err);
              this.loading = false;
              this.spinner.hide();
              const message = 'Unable to fetch the report for preview from the database';
              this.openMessage(
                '',
                message,
                MessageIcon.error,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                true
              );
              return of(null);
            })
          )
          .subscribe((blob: Blob) => {
            if (blob) {
              const blobUrl = URL.createObjectURL(blob);
              this.pdfBlob = blob;
              this.pdfSrc = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
              // Mount the viewer so it can start rendering, but leave the spinner up: the document is in
              // hand, not yet on screen. `onPageRendered` is what finishes the load.
              this.hasPdf = true;
            }
          });
      } else {
        // No id, filePath or schedule OID to load from. Without this the spinner would sit over a blank
        // page indefinitely, which is the same hung-screen symptom by a different route.
        this.loading = false;
        this.spinner.hide();
        this.openMessage(
          '',
          'No report was supplied to preview.',
          MessageIcon.error,
          [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
          true
        );
      }
    });
  }
  ngOnDestroy(): void {
    window.removeEventListener('storage', this.storageListener);
    this.subSink.unsubscribe();
  }

  onPagesLoaded(event) {
    this.numOfDocuments = event.pagesCount;
    // A document that reports no pages will never raise `pageRendered`, so nothing would ever clear the
    // spinner — stop waiting on a paint that cannot come.
    if (!event.pagesCount) {
      this.finishRender();
    }
  }

  /**
   * The first painted page — the real end of the load, and the point the spinner may come down. Fires once
   * per page, so later pages are ignored.
   */
  onPageRendered(): void {
    this.finishRender();
  }

  /** pdf.js could not render what was downloaded; the blob arrived, so the HTTP `catchError` never ran. */
  onPdfLoadingFailed(error: unknown): void {
    console.error('Error rendering PDF:', error);
    this.finishRender();
    this.openMessage(
      '',
      'Unable to display the report preview.',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
      true
    );
  }

  private finishRender(): void {
    if (!this.loading) {
      return;
    }
    this.loading = false;
    this.spinner.hide();
  }

  onPageChange(event) {
    this.page = event.detail.page || 1;
  }

  downloadPdf() {
    saveAs(this.pdfBlob, `${this.fileName}.pdf`);
  }

  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    responsebuttons: ModalResponseButton[] = [],
    error: boolean
  ) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: responsebuttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.messageRef.onHide.subscribe(() => {
      if (error) {
        window.close();
      }
    });
  }
}
