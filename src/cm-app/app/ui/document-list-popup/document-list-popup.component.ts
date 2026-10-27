import { CommonModule } from '@angular/common';
import {
  Component,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  ViewChild,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnInit,
  Output,
  EventEmitter,
  inject,
} from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table, TableModule } from 'primeng/table';
import { ViewEncapsulation } from '@angular/core';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentColumnStyle, DocumentSelectColumn, sortDocumentRows } from './document-select-columns';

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
  /** Display-field columns (legacy WordDocumentChoose rules); absent ⇒ built from the row keys. */
  columns?: DocumentSelectColumn[];
  /** 'single' = "Select Document to Display" (WordDocumentChoose UseCase.DocumentToDisplay). */
  selectionMode?: 'single' | 'multiple';
  helpTopic?: string;
  /** Checkbox grid stays, but only one row may be checked at a time (e.g. a multi-episode Word export,
   *  which can only download one document at a time until merge-to-one-docx exists). Picking a new row
   *  un-checks whichever one was checked before, same as a radio group. */
  restrictToOneDocument?: boolean;
  /** Shown above the grid when `restrictToOneDocument` is set, explaining the limit. */
  restrictionMessage?: string;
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
  @ViewChild('singleTable', { read: ElementRef }) singleTable: ElementRef<HTMLElement>;

  @Input() modalData: modalData = {
    popupTitle: '',
    actionBtnText: '',
    documents: [],
    docAddedList: [],
    action: '',
  };

  public selectedDocuments: DocumentRow[] = [];
  public selectedRows: number[] = []; // store IDs only
  private selectedRowsSet = new Set<number>();
  public pageSize = 10;
  public currentPage = 0;
  public cols: DocumentSelectColumn[] = [];

  /** Rows in the applied sort order; unused until a header is clicked. */
  private sortedDocuments: DocumentRow[] = [];
  public sortField: string | null = null;
  public sortOrder: 1 | -1 = 1;

  /** Single mode: the current row (legacy grid always has one; row 1 on open, OK enabled — WordDocumentChoose.vb:420-421). */
  public chosenDocument: DocumentRow | null = null;

  @Output() submitClicked = new EventEmitter<number[]>();
  /** Single mode: the chosen document's number ("No." cell, WordDocumentChoose.FormDataSave). */
  @Output() documentChosen = new EventEmitter<number>();

  private readonly helpService = inject(HelpService);

  constructor(public modalRef: BsModalRef, private cd: ChangeDetectorRef) {}

  get isSingle(): boolean {
    return this.modalData.selectionMode === 'single';
  }

  ngOnInit(): void {
    if (this.modalData.columns) {
      this.cols = this.modalData.columns;
    } else {
      this.generateColumnsFromData(this.modalData.documents);
    }
    if (this.isSingle) {
      this.chosenDocument = this.orderedDocuments[0] ?? null;
    }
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

    this.cols = Array.from(keySet).map((k) => ({ field: k, header: this.formatHeader(k), width: null, style: 'text' }));
  }

  /** Rows in display order: the sorted copy once a header is clicked, else the documents as given. */
  get orderedDocuments(): DocumentRow[] {
    return this.sortField ? this.sortedDocuments : this.modalData.documents ?? [];
  }

  get pagedDocuments(): DocumentRow[] {
    const start = this.currentPage * this.pageSize;
    return this.orderedDocuments.slice(start, start + this.pageSize);
  }
  formatHeader(header: string): string {
    return header.replace(/_/g, ' ');
  }

  /** Header click sorts the whole list (MGrid sortable columns); a second click reverses it. */
  sortBy(field: string, style: DocumentColumnStyle = 'text'): void {
    this.sortOrder = this.sortField === field ? (this.sortOrder === 1 ? -1 : 1) : 1;
    this.sortField = field;
    this.sortedDocuments = sortDocumentRows(this.modalData.documents ?? [], field, style, this.sortOrder);
    this.currentPage = 0;
    this.cd.markForCheck();
  }

  sortIcon(field: string): string {
    if (this.sortField !== field) return 'si-arrow-up-down';
    return this.sortOrder === 1 ? 'si-arrow-up' : 'si-arrow-down';
  }

  columnWidth(col: DocumentSelectColumn): string | null {
    return col.width ? `${col.width}px` : null;
  }

  isAllSelected(): boolean {
    return this.pagedDocuments.length > 0 && this.pagedDocuments.every((doc) => this.selectedRowsSet.has(doc.id));
  }

  isIndeterminate(): boolean {
    const selectedCount = this.pagedDocuments.filter((doc) => this.selectedRowsSet.has(doc.id)).length;
    return selectedCount > 0 && selectedCount < this.pagedDocuments.length;
  }

  toggleSelectAll(event: Event): void {
    if (this.modalData.restrictToOneDocument) {
      return;
    }
    const isChecked = (event.target as HTMLInputElement).checked;

    if (isChecked) {
      this.pagedDocuments.forEach((doc) => {
        this.selectedRowsSet.add(doc.id);
      });
    } else {
      this.pagedDocuments.forEach((doc) => {
        this.selectedRowsSet.delete(doc.id);
      });
    }

    // Sync arrays and rebuild selectedDocuments from current documents
    this.selectedRows = Array.from(this.selectedRowsSet);
    this.selectedDocuments = this.modalData.documents.filter((doc) => this.selectedRowsSet.has(doc.id));

    // Trigger change detection
    this.cd.markForCheck();
  }

  toggleSelection(document: DocumentRow): void {
    if (this.selectedRowsSet.has(document.id)) {
      this.selectedRowsSet.delete(document.id);
    } else {
      // Radio-group behaviour: picking a new row un-checks whichever one was checked before.
      if (this.modalData.restrictToOneDocument) {
        this.selectedRowsSet.clear();
      }
      this.selectedRowsSet.add(document.id);
    }

    // Sync arrays and rebuild selectedDocuments from current documents
    this.selectedRows = Array.from(this.selectedRowsSet);
    this.selectedDocuments = this.modalData.documents.filter((doc) => this.selectedRowsSet.has(doc.id));

    // Trigger change detection
    this.cd.markForCheck();
  }

  isDocumentSelected(document: DocumentRow): boolean {
    return this.selectedRowsSet.has(document.id);
  }

  onPageChange(event: { detail?: { page?: number } }): void {
    this.currentPage = (event.detail?.page ?? 1) - 1;
  }

  // ── Single mode ("Select Document to Display") ──

  selectRow(document: DocumentRow): void {
    this.chosenDocument = document;
    this.cd.markForCheck();
  }

  isChosen(document: DocumentRow): boolean {
    return this.chosenDocument?.id === document.id;
  }

  /** Double-click selects the row and confirms (WordDocumentChoose.vb:542-550). */
  confirmRow(document: DocumentRow): void {
    this.chosenDocument = document;
    this.confirmChosen();
  }

  confirmChosen(): void {
    if (!this.chosenDocument) return;
    this.documentChosen.emit(this.chosenDocument.id);
    this.modalRef.hide();
  }

  /** Arrow keys move the current row, Enter confirms (grid keyboard behaviour). */
  onSingleKeydown(event: KeyboardEvent): void {
    const rows = this.orderedDocuments;
    if (!rows.length) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      this.confirmChosen();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = this.chosenDocument ? rows.findIndex((d) => d.id === this.chosenDocument.id) : -1;
    const next = Math.min(Math.max(index + step, 0), rows.length - 1);
    this.chosenDocument = rows[next];
    this.cd.markForCheck();
    setTimeout(() =>
      this.singleTable?.nativeElement
        ?.querySelector(`[data-document-no="${this.chosenDocument.id}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    );
  }

  loadHelp(): void {
    if (this.modalData.helpTopic) {
      this.helpService.loadHelpDocument(this.modalData.helpTopic);
    }
  }

  close() {
    this.modalRef.hide();
  }

  addToDocumentList() {
    this.submitClicked.emit(this.selectedRows); // emits IDs
    this.modalRef.hide();
  }
}
