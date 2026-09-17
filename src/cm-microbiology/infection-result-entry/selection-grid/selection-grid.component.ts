import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { MicrobiologyResults } from 'projects/cm-midas-api';

@Component({
  standalone: true,
  selector: 'cm-micro-selection-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './selection-grid.component.html',
  styleUrls: ['./selection-grid.component.scss'],
})
export class SelectionGridComponent {
  results = input<MicrobiologyResults[]>([]);
  isInquiryMode = input(false);
  isLoading = input(false);

  resultSelected = output<MicrobiologyResults>();
  addNew = output<void>();
  closeGrid = output<void>();

  selectedRow = signal<MicrobiologyResults | null>(null);

  onRowSelect(result: MicrobiologyResults): void {
    this.selectedRow.set(result);
  }

  onRowDblClick(result: MicrobiologyResults): void {
    this.resultSelected.emit(result);
  }

  selectResult(): void {
    const selected = this.selectedRow();
    if (selected) {
      this.resultSelected.emit(selected);
    }
  }

  addNewResult(): void {
    this.addNew.emit();
  }

  closeForm(): void {
    this.closeGrid.emit();
  }

  getOrganismDisplay(result: MicrobiologyResults): string {
    if (!result?.Organisms?.length) return '';
    const first = result.Organisms[0]?.Organism?.Name || '';
    return result.Organisms.length > 1 ? `+${first}` : first;
  }
}
