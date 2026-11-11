import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import { buildEmployeeHealthRow, personInterviewedRequired } from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { InterviewsTabTestIds } from './interviews-tab.testids';

/** Interviews tab: expandable grid with the conditional Person-Interviewed-required validator. */
@Component({
  selector: 'cm-eh-interviews-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './interviews-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./interviews-tab.component.scss'],
})
export class InterviewsTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = InterviewsTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to the Interviews grid, which owns
   *  the auto-re-expand-on-arrival behavior itself. */
  @Input() tabIsSelected = false;

  /** Expand state for the single outer chevron-collapsible card (Figma shows it expanded by default) —
   *  mirrors medical-tab's sectionExpanded/toggleSection, the outer section-name/title layer this tab
   *  was missing per Figma ("Interviews" wrapping the "Interview log" grid). */
  public sectionExpanded: Record<'interviews', boolean> = {
    interviews: true,
  };

  public toggleSection(section: keyof InterviewsTabComponent['sectionExpanded']): void {
    this.sectionExpanded[section] = !this.sectionExpanded[section];
  }

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }

  /** Row builder for the Interviews expandable grid. */
  public interviewRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('Interviews', this.fb, this.customValidators);

  private applyInterviewValidator(row: UntypedFormGroup): void {
    if (row && !row.validator) {
      row.setValidators(personInterviewedRequired());
      row.updateValueAndValidity({ emitEvent: false });
    }
  }

  /** Re-evaluate the row validator when Date / Time / Person changes. */
  public onInterviewChange(row: UntypedFormGroup): void {
    this.applyInterviewValidator(row);
    row?.updateValueAndValidity();
  }

  /** Apply the row validator when the row is expanded (mirrors legacy rowExpand behavior). */
  public onRowExpanded(index: number): void {
    const row = this.getArray('Interviews').at(index) as UntypedFormGroup;
    this.applyInterviewValidator(row);
  }
}
