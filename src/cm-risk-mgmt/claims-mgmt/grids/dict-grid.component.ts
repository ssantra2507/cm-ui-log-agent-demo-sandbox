import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictGridTestIds } from './dict-grid.testids';

/** Column configuration for a dictionary-only Claims Management grid. */
export interface ClaimsDictGridColumn {
  /** Form control name on each row. */
  prop: string;
  /** Column header. */
  name: string;
  /** Dictionary id behind the lookup. */
  dictionary: string;
}

/** Dictionary-only editable grid (plaintiff/hospital attorneys, allegations). Each cell is a cm-dictionary
 * lookup bound to a reactive row.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-dict-grid',
  templateUrl: './dict-grid.component.html',
  styleUrls: ['./grids.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsDictGridComponent {
  readonly testIds: Readonly<Record<string, string>> = DictGridTestIds;

  /** Grid title displayed above the table. */
  @Input() title: string;
  /** Name of the form array (used for labelling). */
  @Input() arrayName: string;
  /** The form array of rows. */
  @Input() rows: UntypedFormArray;
  /** Column configuration. */
  @Input() columns: ClaimsDictGridColumn[] = [];
  /** Whether the grid is read-only. */
  @Input() isInquiry: boolean;

  /** Emits when the user adds a row. */
  @Output() addRow = new EventEmitter<void>();
  /** Emits the row index when the user removes a row. */
  @Output() removeRow = new EventEmitter<number>();

  /** Casts a row control to a FormGroup for the template. */
  asGroup(control: unknown): UntypedFormGroup {
    return control as UntypedFormGroup;
  }
}
