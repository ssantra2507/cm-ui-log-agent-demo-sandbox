import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MicrobiologyResults } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-micro-selection-grid',
  templateUrl: './selection-grid.component.html',
  styleUrls: ['./selection-grid.component.scss'],
})
export class SelectionGridComponent {
  @Input() results: MicrobiologyResults[] = [];
  @Input() isInquiryMode = false;
  @Input() isLoading = false;

  @Output() resultSelected = new EventEmitter<MicrobiologyResults>();
  @Output() addNew = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  selectedRow: MicrobiologyResults = null;

  onRowSelect(result: MicrobiologyResults): void {
    this.selectedRow = result;
  }

  onRowDblClick(result: MicrobiologyResults): void {
    this.resultSelected.emit(result);
  }

  selectResult(): void {
    if (this.selectedRow) {
      this.resultSelected.emit(this.selectedRow);
    }
  }

  addNewResult(): void {
    this.addNew.emit();
  }

  closeForm(): void {
    this.close.emit();
  }

  getOrganismDisplay(result: MicrobiologyResults): string {
    if (!result?.Organisms?.length) return '';
    const first = result.Organisms[0]?.Organism?.Name || '';
    return result.Organisms.length > 1 ? `+${first}` : first;
  }
}
