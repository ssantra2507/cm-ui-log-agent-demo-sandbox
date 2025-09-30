import { CommonModule } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  ViewChild,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnInit,
  Output,
  EventEmitter,
} from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table, TableModule } from 'primeng/table';

export interface modalData {
  popupTitle: string;
  actionBtnText: string;
  documents;
  docAddedList;
  action;
}
@Component({
  selector: 'cm-app-document-list-popup',
  templateUrl: './document-list-popup.component.html',
  styleUrl: './document-list-popup.component.scss',
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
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
  private selectedRows = [];
  public selectedDocuments = [];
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

    // Collect union of keys across all objects (in case different objects have different fields)
    const keySet = new Set<string>();
    arr.forEach((item) => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach((k) => keySet.add(k));
      }
    });

    this.cols = Array.from(keySet).map((k) => ({ field: k, header: k }));
  }

  get pagedDocuments() {
    const start = this.currentPage * this.pageSize;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.modalData.documents.slice(start, start + this.pageSize);
  }
  isAllSelected(): boolean {
    if (!this.pagedDocuments || this.pagedDocuments.length === 0) {
      return false;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.pagedDocuments.every((doc) => this.selectedDocuments?.includes(doc));
  }

  formatHeader(header: string): string {
    return header.replace(/_/g, ' ');
  }

  isIndeterminate(): boolean {
    if (!this.pagedDocuments || this.pagedDocuments.length === 0) {
      return false;
    }
    const selectedCount = this.pagedDocuments.filter((doc) => this.selectedDocuments?.includes(doc)).length;
    return selectedCount > 0 && selectedCount < this.pagedDocuments.length;
  }
  toggleSelectAll(event: Event): void {
    const target = event.target as HTMLInputElement;
    const isChecked = target.checked;
    if (isChecked) {
      // Select all documents on current page
      this.pagedDocuments.forEach((doc) => {
        if (!this.selectedDocuments?.includes(doc)) {
          this.selectedDocuments.push(doc);
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          this.selectedRows = this.pagedDocuments.map((_, index) => index + 1 + this.currentPage * this.pageSize);
        }
      });
    } else {
      // Deselect all documents on current page
      this.pagedDocuments.forEach((doc) => {
        const index = this.selectedDocuments.indexOf(doc);
        if (index > -1) {
          this.selectedDocuments.splice(index, 1);
          this.selectedRows = [];
        }
      });
    }
  }

  toggleSelection(document, rowIndex: number): void {
    const docIndex = this.selectedDocuments.indexOf(document);
    const rowIndexPos = this.selectedRows.indexOf(rowIndex);
    if (docIndex === -1) {
      this.selectedDocuments.push(document);
      this.selectedRows.push(rowIndex);
    } else {
      this.selectedDocuments.splice(docIndex, 1);
      if (rowIndexPos > -1) {
        this.selectedRows.splice(rowIndexPos, 1);
      }
    }
  }

  public save(): void {}

  onPageChange(event: { detail?: { page?: number } }): void {
    const page = event.detail?.page ?? 1;
    this.currentPage = page - 1;
  }

  close() {
    this.modalRef.hide();
  }
  addToDocumentList() {
    this.submitClicked.emit(this.selectedRows);
    this.modalRef.hide();
  }
}
