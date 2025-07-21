import { ChangeDetectorRef, Component, OnInit, HostListener, EventEmitter, Output } from '@angular/core';

@Component({
  selector: 'cm-app-document-viewer',
  standalone: true,
  imports: [],
  templateUrl: './document-viewer.component.html',
  styleUrl: './document-viewer.component.scss',
})
export class DocumentViewerComponent implements OnInit {
  title = 'Document Viewer';
  documentName: string = '';
  isNewDocument: boolean = false;
  showDownloadOptions = false;
  showDocumentListOptions = false;
  selectedOptionKey: number | null = null;
  @Output() getEpisode = new EventEmitter<{ key: number; icon: string; text: string }>();

  // Pagination fields
  paging = {
    BatchNumber: 1,
    TotalBatches: 35,
  };

  constructor(private cd: ChangeDetectorRef) {}

  ngOnInit(): void {
    document.body.classList.add('no-fixed-header-padding');
    this.loadDocumentName();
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

  onPageChange(value: number): void {
    if (value >= 1 && value <= this.paging.TotalBatches) {
      this.paging.BatchNumber = value;
    }
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.paging.TotalBatches && page !== this.paging.BatchNumber) {
      this.paging.BatchNumber = page;
    }
  }

  goToNext(): void {
    if (this.paging.BatchNumber < this.paging.TotalBatches) {
      this.paging.BatchNumber++;
    }
  }

  goToPrevious(): void {
    if (this.paging.BatchNumber > 1) {
      this.paging.BatchNumber--;
    }
  }

  viewDetails() {
    alert('Details clicked');
  }

  // Download Options
  downloadOptions = [
    { key: 0, icon: 'si-file-down', text: 'Download current document' },
    { key: 1, icon: 'si-file-check', text: 'Download selected documents' },
    { key: 2, icon: 'si-file-stack', text: 'Download all documents' },
  ];
  // Add Document to Document List Options
  documentListOptions = [
    { key: 0, icon: 'si-file', text: 'Add current document to Documents list' },
    { key: 1, icon: 'si-file-plus-2', text: 'Add selected document to Documents list' },
    { key: 2, icon: 'si-file-stack', text: 'Add all documents to Document list' },
  ];

  toggleDownloadDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.showDownloadOptions = !this.showDownloadOptions;
    this.cd.detectChanges();
  }
  toggleDocumentListDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.showDocumentListOptions = !this.showDocumentListOptions;
    this.cd.detectChanges();
  }

  onDownloadOptionSelected(event) {
    const selectedDownloadDropdown = this.downloadOptions?.find((f) => {
      return f?.key === event?.detail;
    });

    this.getEpisode?.emit(selectedDownloadDropdown);
  }

  onDocumentOptionSelected(event) {
    const selectedDocumentDropdown = this.documentListOptions?.find((f) => {
      return f?.key === event?.detail;
    });

    this.getEpisode?.emit(selectedDocumentDropdown);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.download-group')) {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
    }
  }
}
