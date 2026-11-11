import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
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
import { MedicalTabTestIds } from './medical-tab.testids';

/** Medical tab: Medication & Allergy (plain grids), Medical History (History's PastHistory/Visits grids,
 *  moved in), and Health risk (Risks grid, moved in from the renamed Immunizations & Testing tab) — the
 *  3 sections wrapped in an independently-collapsible chevron header per the Figma tab-consolidation
 *  refactor. Immunizations moved OUT to the renamed tab (see immunizations-testing-tab). */
@Component({
  selector: 'cm-eh-medical-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './medical-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./medical-tab.component.scss'],
})
export class MedicalTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = MedicalTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Unused now that Immunizations (the one grid that cared
   *  about re-expand-on-arrival) has moved out, but kept so the parent's binding stays uniform across
   *  every tab child. */
  @Input() tabIsSelected = false;

  /** Row-action menu shown by `sympl-quick-menu` on every row (see `common-components.md`). */
  public rowMenuItems = employeeHealthRowMenuItems;

  /** Per-section expand state for the 3 chevron-collapsible cards (Figma shows all 3 expanded by
   *  default, each independently collapsible). */
  public sectionExpanded: Record<'medicationAllergy' | 'medicalHistory' | 'healthRisk', boolean> = {
    medicationAllergy: true,
    medicalHistory: true,
    healthRisk: true,
  };

  public toggleSection(section: keyof MedicalTabComponent['sectionExpanded']): void {
    this.sectionExpanded[section] = !this.sectionExpanded[section];
  }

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
