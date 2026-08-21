import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictTerm } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
  employeeHealthRowMenuItems,
} from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { MedicalTabTestIds } from './medical-tab.testids';

/** Medical tab: Medications + Allergies (plain grids) and Immunizations (expandable grid). */
@Component({
  selector: 'cm-eh-medical-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './medical-tab.component.html',
  styleUrls: ['./medical-tab.component.scss'],
})
export class MedicalTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = MedicalTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to the Immunizations grid, which
   *  owns the auto-re-expand-on-arrival behavior itself. */
  @Input() tabIsSelected = false;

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

  /** Row builder for the Immunizations expandable grid. */
  public immunizationRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('Immunizations', this.fb, this.customValidators);

  /** Formulary dictionary Name is "Code Description {Synonym}" (e.g. "A K-TRACIN {Bacitracin}") —
   *  strip to the bracketed synonym when present, matching the composed name legacy saves/reloads
   *  (AB#1720759; same pattern as QM's surgicalProcedureChanged, general.component.ts). */
  public medicationChanged(control: UntypedFormGroup, fieldName: string): void {
    const value: DictTerm = control.get(fieldName)?.value;
    if (!value?.OID) {
      return;
    }
    const match = /\{([^}]+)\}/.exec(value.Name);
    if (match) {
      control.get(fieldName)?.setValue({ ...value, Name: match[1] });
    }
  }
}
