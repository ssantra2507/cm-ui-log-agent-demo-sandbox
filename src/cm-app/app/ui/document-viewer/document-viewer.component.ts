import {
  ChangeDetectorRef,
  Component,
  OnInit,
  HostListener,
  EventEmitter,
  Output,
  CUSTOM_ELEMENTS_SCHEMA,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { SubSink } from 'subsink';
import { ActivatedRoute } from '@angular/router';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';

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

  constructor(
    private cd: ChangeDetectorRef,
    public sanitizer: DomSanitizer,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private reportService: ReporTrackService,
    private spinner: NgxSpinnerService,
    private route: ActivatedRoute,
    private documentViewerService: DocumentViewerService
  ) {}

  ngOnInit(): void {
    document.body.classList.add('no-fixed-header-padding');
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // hardcoded for time being.. will update once integrtae with api changes.
    //hardcoded userid and jobid as report generation webapis are not availble
    const jobId = '655fa200-8f7a-4626-b41f-f7ed5d208530';
    const userId = '3333';
    this.loading = true;
    this.route.queryParamMap.subscribe((params) => {
      this.documentName = params.get('name');
    });
    this.subSink.sink = this.reportService
      .apiReporTrackReportrackdocumentJobIdGet(userId, jobId)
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
    console.log(event.detail);
    if (event.detail === 0) {
      this.downloadCurrentDocx();
    } else if (event.detail === 2) {
      this.downloadAllDocs();
    }
  }

  downloadCurrentDocx() {
    console.log(this.filePath);
    this.documentViewerService.downloadDocumentViewer(this.filePath).subscribe((blob) => {
      const a = document.createElement('a');
      const objectUrl = URL.createObjectURL(blob);
      a.href = objectUrl;
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      a.download = `Document_${timestamp}.docx`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    });
  }

  downloadAllDocs() {
    this.files.forEach((path, index) => {
      this.documentViewerService.downloadDocumentViewer(path).subscribe((blob) => {
        const a = document.createElement('a');
        const objectUrl = URL.createObjectURL(blob);
        a.href = objectUrl;
        a.download = `Document_${index + 1}.docx`; // give unique names
        a.click();
        URL.revokeObjectURL(objectUrl);
      });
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
