import { Component, ChangeDetectorRef, ViewChild } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';

@Component({
  selector: 'cm-app-document-list-popup',
  templateUrl: './document-list-popup.component.html',
  styleUrl: './document-list-popup.component.scss',
})
export class DocumentListPopupComponent {
  @ViewChild('documentsTable') documentsTable: Table;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private selectedRows: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  selectedDocuments: any[] = [];
  popupTitle = 'Select documents to send to Document list';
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get pagedDocuments(): any[] {
    const start = this.currentPage * this.pageSize;
    return this.documents.slice(start, start + this.pageSize);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toggleSelection(document: any): void {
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isSelected(document: any): boolean {
    return this.selectedDocuments.some((d) => d === document.id);
  }

  public onRowUnselect(): void {
    this.selectedDocuments = this.documentsTable.selection;
  }

  public deselectAll(): void {
    this.selectedRows = [];
    this.documentsTable.selection = null;
  }

  public save(): void {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
  onPageChange(event: any): void {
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
