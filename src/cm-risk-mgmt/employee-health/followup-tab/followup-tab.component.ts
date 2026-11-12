import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
} from '../employee-health-row-builders';
import { FollowupTabTestIds } from './followup-tab.testids';

/** Follow-up tab: single plain grid. */
@Component({
  selector: 'cm-eh-followup-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './followup-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./followup-tab.component.scss'],
})
export class FollowupTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = FollowupTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;

  /** Expand state for the single outer chevron-collapsible card (Figma shows it expanded by default) —
   *  mirrors medical-tab's sectionExpanded/toggleSection, the outer section-name/title layer this tab
   *  was missing per Figma ("Follow-Up" wrapping the "General follow-ups" grid). */
  public sectionExpanded: Record<'followUp', boolean> = {
    followUp: true,
  };

  public toggleSection(section: keyof FollowupTabComponent['sectionExpanded']): void {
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
}
