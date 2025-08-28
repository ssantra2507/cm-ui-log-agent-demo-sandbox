import { HttpClient } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, ViewEncapsulation } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { SubSink } from 'subsink';
import { saveAs } from 'file-saver';
import { isIOSDevice } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-pdf-viewer',
  standalone: true,
  imports: [NgxExtendedPdfViewerModule, NgxSpinnerModule],
  templateUrl: './pdf-viewer.component.html',
  styleUrl: './pdf-viewer.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
})
export class PdfViewerComponent implements OnInit {
  pdfSrc;
  fileId;
  loading: boolean;
  public subSink = new SubSink();
  public numOfDocuments;
  public page;
  public pdfBlob;
  public isTabDevice;

  constructor(
    private http: HttpClient,
    private spinner: NgxSpinnerService,
    private sanitizer: DomSanitizer,
    private documentService: DocumentViewerService,
    private route: ActivatedRoute
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loading = true;
    this.route.queryParamMap.subscribe((params) => {
      this.fileId = params.get('id');

      if (this.fileId) {
        // Call your PDF load function here
        this.subSink.sink = this.documentService.getFileByOID(this.fileId).subscribe((blob) => {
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
    this.page = event.detail.page;
  }

  downloadPdf() {
    // Detect iOS
    if (this.isTabDevice) {
      const file = new File([this.pdfBlob], 'document.pdf', { type: 'application/pdf' });
      navigator
        .share({
          files: [file],
          title: 'Download PDF',
          text: 'Save this PDF to Files or open in another app',
        })
        .catch((err) => console.error('Share failed', err));
    } else {
      // Normal browsers → force download
      const a = document.createElement('a');
      const objectUrl = URL?.createObjectURL(this.pdfBlob);
      a.href = objectUrl;
      a.download = `document.pdf`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    }
  }
}
