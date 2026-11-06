import { HttpClient } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { SubSink } from 'subsink';
import { ModalResponseButton, Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { fileSaver } from 'src/cm-core/classes/file-saver';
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
export class PdfViewerComponent implements OnInit {
  pdfSrc;
  fileId;
  loading: boolean;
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
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loading = true;
    this.route.queryParamMap.subscribe((params) => {
      this.fileId = params.get('id');
      this.fileName = params.get('name');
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
              this.loading = false;
              this.spinner.hide();
            }
          });
      }
    });
  }
  onPagesLoaded(event) {
    this.numOfDocuments = event.pagesCount;
  }

  onPageChange(event) {
    this.page = event.detail.page || 1;
  }

  downloadPdf() {
    fileSaver.saveAs(this.pdfBlob, `${this.fileName}.pdf`);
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
