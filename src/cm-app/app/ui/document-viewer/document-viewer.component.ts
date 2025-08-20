import {
  ChangeDetectorRef,
  Component,
  OnInit,
  HostListener,
  EventEmitter,
  Output,
  CUSTOM_ELEMENTS_SCHEMA,
  AfterViewInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { timer } from 'rxjs';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';

@Component({
  selector: 'cm-app-document-viewer',
  templateUrl: './document-viewer.component.html',
  styleUrl: './document-viewer.component.scss',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DocumentViewerComponent implements OnInit, AfterViewInit {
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

  constructor(
    private cd: ChangeDetectorRef,
    private sanitizer: DomSanitizer,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private signalRNotificationService:SignalRNotificationService
  ) {}

  ngOnInit(): void {
    document.body.classList.add('no-fixed-header-padding');
    this.loadDocumentName();
    // hardcoded for time being.. will update once integrtae with api changes.
    this.signalRNotificationService.startConnection('https://D97mdhidbcm08.midasnet.local/MidasWeb/D97MDHIDBCM08.MIDASNET.LOCAL/FDEV/WebAPI/notification');
    this.signalRNotificationService.notifications$.subscribe((notification)=>{
      console.log(notification);
    })
    this.files = [
      'QzpcUHJvZ3JhbURhdGFcTWlkYXNcQ2FyZU1hbmFnZW1lbnRcRDk3TURISURCQ00wOFxGREVWXEZpbGVSZXBvXDY1NWZhMjAwLThmN2EtNDYyNi1iNDFmLWY3ZWQ1ZDIwODUzMFwwMDEuZG9jeA==',
      'QzpcUHJvZ3JhbURhdGFcTWlkYXNcQ2FyZU1hbmFnZW1lbnRcRDk3TURISURCQ00wOFxGREVWXEZpbGVSZXBvXDY1NWZhMjAwLThmN2EtNDYyNi1iNDFmLWY3ZWQ1ZDIwODUzMFwwMDIuZG9jeA==',
    ];
    this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[0]}`;
    if (this.iframeUrlDoc !== null) {
      this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
    }
    window.addEventListener('blur', () => {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
      this.cd.detectChanges();
    });
  }

  ngAfterViewInit() {
    timer(500).subscribe(() => {
      const inputElement = document.querySelector('.sympl-number-field');
      inputElement.removeAttribute('id');
    });
  }

  stopEventPropagation(event: Event): void {
    event.stopPropagation();
  }

  onPageChange(event) {
    const page = event.detail.page - 1;

    this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[page]}`;
    this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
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
    const selectedDownloadDropdown = this.downloadOptions?.find((f) => {
      return f?.key === event?.detail;
    });
    if (selectedDownloadDropdown?.key === 1) {
      this.openDocumentListPopup('Select documents to download', 'Download selected documents');
    }

    this.getEpisode?.emit(selectedDownloadDropdown);
    this.showDownloadOptions = false;
    this.listRenderKey++;
    this.cd.detectChanges();
  }

  onDocumentOptionSelected(event) {
    const selectedDocumentDropdown = this.documentListOptions?.find((f) => {
      return f?.key === event?.detail;
    });
    if (selectedDocumentDropdown?.key === 1) {
      this.openDocumentListPopup('Add documents to the document list', 'Add selected documents');
    }

    this.getEpisode?.emit(selectedDocumentDropdown);
    this.showDocumentListOptions = false;
    this.listRenderKey++;
    this.cd.detectChanges();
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
