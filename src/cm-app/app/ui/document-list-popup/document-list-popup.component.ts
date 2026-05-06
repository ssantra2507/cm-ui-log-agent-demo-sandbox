import { CommonModule } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  ViewChild,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnInit,
  Output,
  EventEmitter,
} from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table, TableModule } from 'primeng/table';
import { ViewEncapsulation } from '@angular/core';

interface DocumentRow {
  id: number;
  [key: string]: string | number;
}

export interface modalData {
  popupTitle: string;
  actionBtnText: string;
  documents: DocumentRow[];
  docAddedList: number[];
  action: string;
}

@Component({
  selector: 'cm-app-document-list-popup',
  templateUrl: './document-list-popup.component.html',
  styleUrl: './document-list-popup.component.scss',
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentListPopupComponent implements OnInit {
  @ViewChild('documentsTable') documentsTable: Table;

  @Input() modalData: modalData = {
    popupTitle: '',
    actionBtnText: '',
    documents: [],
    docAddedList: [],
    action: '',
  };

  public selectedDocuments: DocumentRow[] = [];
  public selectedRows: number[] = []; // store IDs only
  private selectedDocumentsSet = new Set<DocumentRow>();
  private selectedRowsSet = new Set<number>();
  public pageSize = 10;
  public currentPage = 0;
  public cols = [];

  @Output() submitClicked = new EventEmitter<number[]>();

  constructor(public modalRef: BsModalRef, private cd: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.generateColumnsFromData(this.modalData.documents);
  }

  private generateColumnsFromData(arr) {
    this.cols = [];
    if (!arr || arr.length === 0) return;

    const keySet = new Set<string>();
    arr.forEach((item) => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach((k) => {
          if (k !== 'id') {
            // exclude id from UI columns
            keySet.add(k);
          }
        });
      }
    });

    this.cols = Array.from(keySet).map((k) => ({ field: k, header: k }));
  }

  get pagedDocuments(): DocumentRow[] {
    const start = this.currentPage * this.pageSize;
    return this.modalData.documents.slice(start, start + this.pageSize);
  }
  formatHeader(header: string): string {
    return header.replace(/_/g, ' ');
  }
  isAllSelected(): boolean {
    return this.pagedDocuments.length > 0 && this.pagedDocuments.every((doc) => this.selectedDocumentsSet.has(doc));
  }

  isIndeterminate(): boolean {
    const selectedCount = this.pagedDocuments.filter((doc) => this.selectedDocumentsSet.has(doc)).length;
    return selectedCount > 0 && selectedCount < this.pagedDocuments.length;
  }

  toggleSelectAll(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;

    if (isChecked) {
      this.pagedDocuments.forEach((doc) => {
        if (!this.selectedDocumentsSet.has(doc)) {
          this.selectedDocumentsSet.add(doc);
          //eslint-disable-next-line @typescript-eslint/dot-notation
          this.selectedRowsSet.add(doc['id']);
        }
      });
    } else {
      this.pagedDocuments.forEach((doc) => {
        this.selectedDocumentsSet.delete(doc);
        //eslint-disable-next-line @typescript-eslint/dot-notation
        this.selectedRowsSet.delete(doc['id']);
      });
    }

    // Sync arrays with sets
    this.selectedDocuments = Array.from(this.selectedDocumentsSet);
    this.selectedRows = Array.from(this.selectedRowsSet);

    // Trigger change detection
    this.cd.markForCheck();
  }

  toggleSelection(document: DocumentRow): void {
    if (this.selectedDocumentsSet.has(document)) {
      this.selectedDocumentsSet.delete(document);
      this.selectedRowsSet.delete(document.id);
    } else {
      this.selectedDocumentsSet.add(document);
      this.selectedRowsSet.add(document.id);
    }

    // Sync arrays with sets
    this.selectedDocuments = Array.from(this.selectedDocumentsSet);
    this.selectedRows = Array.from(this.selectedRowsSet);

    // Trigger change detection
    this.cd.markForCheck();
  }

  isDocumentSelected(document: DocumentRow): boolean {
    return this.selectedDocumentsSet.has(document);
  }

  onPageChange(event: { detail?: { page?: number } }): void {
    this.currentPage = (event.detail?.page ?? 1) - 1;
  }

  close() {
    this.modalRef.hide();
  }

  addToDocumentList() {
    this.submitClicked.emit(this.selectedRows); // emits IDs
    this.modalRef.hide();
  }
}
