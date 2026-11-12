import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TextGridTestIds } from './text-grid.testids';

/** Column configuration for a Claims Management grid. */
export interface ClaimsGridColumn {
  /** Form control name on each row. */
  prop: string;
  /** Column header. */
  name: string;
  /** Editor type. */
  type: 'text' | 'date' | 'dictionary';
  /** Dictionary id when type === 'dictionary'. */
  dictionary?: string;
}

/** Generic editable grid for Claims Management collections (expenses, reserves, interviews, referrals,
 * co-defendants, trials, depositions). Renders one reactive row per FormGroup with text / date / dictionary
 * editors and add/remove controls. Uses a Bootstrap table to bind cleanly to reactive form rows.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-text-grid',
  templateUrl: './text-grid.component.html',
  styleUrls: ['./grids.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsTextGridComponent {
  readonly testIds: Readonly<Record<string, string>> = TextGridTestIds;

  /** Grid title displayed above the table. */
  @Input() title: string;
  /** Name of the form array (used for trackBy / labelling). */
  @Input() arrayName: string;
  /** The form array of rows. */
  @Input() rows: UntypedFormArray;
  /** Column configuration. */
  @Input() columns: ClaimsGridColumn[] = [];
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
