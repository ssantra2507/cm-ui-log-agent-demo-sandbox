import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
  employeeHealthRowMenuItems,
} from '../employee-health-row-builders';
import { HistoryTabTestIds } from './history-tab.testids';

/** History tab: Past History + Visits (plain grids). */
@Component({
  selector: 'cm-eh-history-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './history-tab.component.html',
  styleUrls: ['./history-tab.component.scss'],
})
export class HistoryTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = HistoryTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;

  /** Row-action menu shown by `sympl-quick-menu` on every row (see `common-components.md`). */
  public rowMenuItems = employeeHealthRowMenuItems;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }

  public addRow(arrayName: string): void {
    const fa = this.getArray(arrayName);
    fa.push(buildEmployeeHealthRow(arrayName, this.fb, this.customValidators));
    fa.markAsDirty();
  }

  public removeRow(arrayName: string, index: number): void {
    const fa = this.getArray(arrayName);
    fa.removeAt(index);
    fa.markAsDirty();
  }

  /** Clones a row in place (the modern analog of legacy MGrid's Cut+Paste, per AB#1711218). */
  public duplicateRow(arrayName: string, index: number): void {
    const fa = this.getArray(arrayName);
    fa.insert(index + 1, duplicateEmployeeHealthRow(this.fb, fa.at(index) as UntypedFormGroup));
    fa.markAsDirty();
  }

  public onRowMenuSelected(menuItemKey: string, arrayName: string, index: number): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(arrayName, index);
        return;
      case 'Delete':
        this.removeRow(arrayName, index);
        return;
    }
  }
}
