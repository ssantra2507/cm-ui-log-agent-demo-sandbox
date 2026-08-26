import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
} from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { RisksTestsTabTestIds } from './risks-tests-tab.testids';

/** Risks/Tests tab: Risks (plain grid) and Std Diagnostic Tests (expandable grid). */
@Component({
  selector: 'cm-eh-risks-tests-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './risks-tests-tab.component.html',
  styleUrls: ['./risks-tests-tab.component.scss'],
})
export class RisksTestsTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = RisksTestsTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to the StdDxTests grid, which
   *  owns the auto-re-expand-on-arrival behavior itself. */
  @Input() tabIsSelected = false;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }

  /** Row-action menu dynamically built per array (Duplicate disabled when array is invalid). */
  public getRowMenuItems(arrayName: string) {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate', disabled: this.isInquiry || this.isGridInvalid(arrayName) },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete', disabled: this.isInquiry },
    ];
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

  /** Row builder for the StdDxTests expandable grid. */
  public stdDxTestRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('StdDxTests', this.fb, this.customValidators);
}
