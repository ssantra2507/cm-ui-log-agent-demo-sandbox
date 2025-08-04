import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef, ViewChild, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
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
}
@Component({
  selector: 'cm-app-document-list-popup',
  templateUrl: './document-list-popup.component.html',
  styleUrl: './document-list-popup.component.scss',
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DocumentListPopupComponent {
  @ViewChild('documentsTable') documentsTable: Table;
  @Input() modalData: modalData = {
    popupTitle: '',
    actionBtnText: '',
  };
  private selectedRows: DocumentItem[] = [];
  selectedDocuments: DocumentItem[] = [];
  pageSize = 10;
  currentPage = 0;
  constructor(public modalRef: BsModalRef, private cd: ChangeDetectorRef) {}

  // hardcoded for time being.. will update once integrate with api changes.
  documents = [
    { id: 1, name: 'Marcus Young, MD', address: '1501 N. Campell Ave.' },
    { id: 2, name: 'Sarah Kim, DO', address: '2020 W. Oak St.' },
    { id: 3, name: 'Michael Chen, MD', address: '450 E. Maple Ave.' },
    { id: 4, name: 'Anima Patel, NP', address: '123 N. Elm st' },
    { id: 5, name: 'Liam Johnson, PT', address: '789 S. Pine St.' },
    { id: 6, name: 'Emily Rodriguez, PA', address: '450 E. Maple Ave.' },
    { id: 7, name: 'Marcus Young, MD', address: '1501 N. Campell Ave.' },
    { id: 8, name: 'Sarah Kim, DO', address: '2020 W. Oak St.' },
    { id: 9, name: 'Michael Chen, MD', address: '450 E. Maple Ave.' },
    { id: 10, name: 'Michael Chen, MD', address: '450 E. Maple Ave.' },
    { id: 11, name: 'Marcus Young, MD', address: '1501 N. Campell Ave.' },
    { id: 12, name: 'Sarah Kim, DO', address: '2020 W. Oak St.' },
    { id: 13, name: 'Michael Chen, MD', address: '450 E. Maple Ave.' },
    { id: 14, name: 'Anima Patel, NP', address: '123 N. Elm st' },
    { id: 15, name: 'Liam Johnson, PT', address: '789 S. Pine St.' },
    { id: 16, name: 'Emily Rodriguez, PA', address: '450 E. Maple Ave.' },
    { id: 17, name: 'Marcus Young, MD', address: '1501 N. Campell Ave.' },
    { id: 18, name: 'Sarah Kim, DO', address: '2020 W. Oak St.' },
  ];
  columns = [
    { field: 'id', header: 'No.' },
    { field: 'name', header: 'Name' },
    { field: 'address', header: 'Address' },
  ];

  get pagedDocuments(): DocumentItem[] {
    const start = this.currentPage * this.pageSize;
    return this.documents.slice(start, start + this.pageSize);
  }

  toggleSelection(document: DocumentItem): void {
    const index = this.selectedDocuments.indexOf(document);
    if (index === -1) {
      this.selectedDocuments.push(document);
    } else {
      this.selectedDocuments.splice(index, 1);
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
    this.modalRef.hide();
  }
}
