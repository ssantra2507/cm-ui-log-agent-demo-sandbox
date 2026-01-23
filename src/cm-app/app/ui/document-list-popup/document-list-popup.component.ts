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
import { ViewEncapsulation } from '@angular/core';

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
  encapsulation: ViewEncapsulation.None,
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

  public selectedDocuments = [];
  public selectedRows: number[] = []; // store IDs only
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

  get pagedDocuments(): [] {
    const start = this.currentPage * this.pageSize;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.modalData.documents.slice(start, start + this.pageSize);
  }
  formatHeader(header: string): string {
    return header.replace(/_/g, ' ');
  }
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  isAllSelected(): boolean {
    return this.pagedDocuments.length > 0 && this.pagedDocuments.every((doc) => this.selectedDocuments.includes(doc));
  }

  isIndeterminate(): boolean {
    const selectedCount = this.pagedDocuments.filter((doc) => this.selectedDocuments.includes(doc)).length;
    return selectedCount > 0 && selectedCount < this.pagedDocuments.length;
  }

  toggleSelectAll(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;

    if (isChecked) {
      this.pagedDocuments.forEach((doc) => {
        if (!this.selectedDocuments.includes(doc)) {
          this.selectedDocuments.push(doc);
          //eslint-disable-next-line @typescript-eslint/dot-notation
          this.selectedRows.push(doc['id']);
        }
      });
    } else {
      this.pagedDocuments.forEach((doc) => {
        const idx = this.selectedDocuments.indexOf(doc);
        if (idx > -1) {
          this.selectedDocuments.splice(idx, 1);
        }
        //eslint-disable-next-line @typescript-eslint/dot-notation
        const idIdx = this.selectedRows.indexOf(doc['id']);
        if (idIdx > -1) this.selectedRows.splice(idIdx, 1);
      });
    }
  }

  toggleSelection(document): void {
    const docIndex = this.selectedDocuments.indexOf(document);

    if (docIndex === -1) {
      this.selectedDocuments.push(document);
      this.selectedRows.push(document.id);
    } else {
      this.selectedDocuments.splice(docIndex, 1);

      const idPos = this.selectedRows.indexOf(document.id);
      if (idPos > -1) {
        this.selectedRows.splice(idPos, 1);
      }
    }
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
