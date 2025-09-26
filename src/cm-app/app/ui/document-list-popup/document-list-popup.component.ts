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
export interface DocumentItem {
  id: number;
  name: string;
  address: string;
}
export interface modalData {
  popupTitle: string;
  actionBtnText: string;
  documents: [];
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
  };
  private selectedRows = [];
  selectedDocuments: DocumentItem[] = [];
  pageSize = 10;
  currentPage = 0;
  columns = [];
  @Output() submitClicked = new EventEmitter<number[]>();
  constructor(public modalRef: BsModalRef, private cd: ChangeDetectorRef) {}
  ngOnInit(): void {
    this.generateColumnsFromData(this.modalData.documents);
  }

  private generateColumnsFromData(arr) {
    this.columns = [];
    if (!arr || arr.length === 0) return;

    // Collect union of keys across all objects (in case different objects have different fields)
    const keySet = new Set<string>();
    arr.forEach((item) => {
      if (item && typeof item === 'object') {
        Object.keys(item).forEach((k) => keySet.add(k));
      }
    });

    this.columns = Array.from(keySet).map((k) => ({ field: k, header: k }));
  }

  get pagedDocuments(): DocumentItem[] {
    const start = this.currentPage * this.pageSize;
    return this.modalData.documents.slice(start, start + this.pageSize);
  }

  toggleSelection(document, rowIndex): void {
    const index = this.selectedDocuments.indexOf(document);
    const rIndex = this.selectedRows.indexOf(rowIndex);
    if (index === -1 || rIndex === -1) {
      this.selectedDocuments.push(document);
      this.selectedRows.push(rowIndex);
    } else {
      this.selectedDocuments.splice(index, 1);
      this.selectedRows.splice(index, 1);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public onRowSelect(event): void {
    this.selectedDocuments = this.documentsTable.selection;
  }
  isSelected(document: DocumentItem): boolean {
    return this.selectedDocuments.some((d) => d.id === document.id);
  }

  public onRowUnselect(): void {
    this.selectedDocuments = this.documentsTable.selection;
  }

  public deselectAll(): void {
    this.selectedRows = [];
    this.documentsTable.selection = null;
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
