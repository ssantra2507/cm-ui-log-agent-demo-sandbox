import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { CheckboxModule } from 'primeng/checkbox';
import { RecipientSelectionModalTestIds } from './recipient-selection-modal.testids';

export interface RecipientSelectionModalData {
  reportName: string;
  reportDate: Date;
  recipients: RecipientItem[];
  title?: string;
  description?: string;
  submitLabel?: string;
}

export interface RecipientItem {
  oid: string;
  recipientName: string;
  selected?: boolean;
}

@Component({
  selector: 'cm-recipient-selection-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, CheckboxModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './recipient-selection-modal.component.html',
  styleUrl: './recipient-selection-modal.component.scss',
})
export class RecipientSelectionModalComponent implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = RecipientSelectionModalTestIds;


  modalData!: RecipientSelectionModalData;
  selectAll = false;
  submitClicked: EventEmitter<string[]> = new EventEmitter<string[]>();
  pageSize = 5;
  currentPage = 0;
  sortDirection: 'asc' | 'desc' | null = null;

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.submitClicked.complete();
  }

  ngOnInit(): void {
    // Initialize all recipients as unselected
    if (this.modalData?.recipients) {
      this.modalData.recipients.forEach(r => r.selected = false);
    }
  }

  get pagedRecipients(): RecipientItem[] {
    if (!this.modalData?.recipients) return [];

    // Apply sorting if active
    let sortedRecipients = [...this.modalData.recipients];
    if (this.sortDirection) {
      sortedRecipients.sort((a, b) => {
        const nameA = a.recipientName.toLowerCase();
        const nameB = b.recipientName.toLowerCase();
        if (this.sortDirection === 'asc') {
          return nameA.localeCompare(nameB);
        } else {
          return nameB.localeCompare(nameA);
        }
      });
    }

    const start = this.currentPage * this.pageSize;
    return sortedRecipients.slice(start, start + this.pageSize);
  }

  toggleSelectAll(): void {
    // Toggle selection for ALL recipients across all pages
    if (this.modalData?.recipients) {
      this.modalData.recipients.forEach(r => r.selected = this.selectAll);
    }
  }

  updateSelection(): void {
    if (!this.modalData?.recipients || this.modalData.recipients.length === 0) {
      this.selectAll = false;
      return;
    }

    // Check if ALL recipients (across all pages) are selected
    const allSelected = this.modalData.recipients.every(r => r.selected);
    const noneSelected = this.modalData.recipients.every(r => !r.selected);
    this.selectAll = allSelected && !noneSelected;
  }

  onPageChange(event: { detail?: { page?: number } }): void {
    this.currentPage = (event.detail?.page ?? 1) - 1;
    // Update selectAll checkbox state for new page
    this.updateSelection();
  }

  hasSelection(): boolean {
    return this.modalData?.recipients?.some(r => r.selected) ?? false;
  }

  isSelected(oid: string): boolean {
    return this.modalData?.recipients?.find(r => r.oid === oid)?.selected || false;
  }

  submitSelection(): void {
    if (!this.hasSelection()) {
      return;
    }

    const selectedOids = this.modalData.recipients
      .filter(r => r.selected)
      .map(r => r.oid);

    this.submitClicked.emit(selectedOids);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }

  toggleSort(): void {
    if (this.sortDirection === null) {
      this.sortDirection = 'asc';
    } else if (this.sortDirection === 'asc') {
      this.sortDirection = 'desc';
    } else {
      this.sortDirection = null;
    }
  }

  getFormattedDate(): string {
    if (!this.modalData?.reportDate) return '';

    return new Date(this.modalData.reportDate).toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).replace(',', '');
  }
}
