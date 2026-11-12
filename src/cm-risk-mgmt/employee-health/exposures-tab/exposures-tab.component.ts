import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import {
  buildEmployeeHealthRow,
  duplicateEmployeeHealthRow,
} from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { ExposuresTabTestIds } from './exposures-tab.testids';

/** Exposures tab: Communicable Exposures (expandable grid) and Environmental Exposures (plain grid). */
@Component({
  selector: 'cm-eh-exposures-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './exposures-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./exposures-tab.component.scss'],
})
export class ExposuresTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = ExposuresTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to the Communicable Exposures
   *  grid, which owns the auto-re-expand-on-arrival behavior itself. */
  @Input() tabIsSelected = false;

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

  /** Row builder for the Communicable Exposures expandable grid. */
  public communicableExposureRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('CommunicableExposures', this.fb, this.customValidators);

  // ---------------------------------------------------------------------------
  // Environmental Exposures — Files column (plain grid; net-new per the Figma
  // tab-consolidation refactor — the row's Files FormArray already exists and is already hydrated
  // by the parent, only the grid's Files affordance was missing).
  // ---------------------------------------------------------------------------

  private envExposureAttachModalRef: BsModalRef;

  /** Row-scoped file count for the Environmental Exposures "Files" column, mirrors
   *  `EhExpandableGridComponent.countRowFiles`. */
  public countEnvExposureFiles(index: number): number {
    const row = this.getArray('EnvironmentalExposures')?.at(index) as UntypedFormGroup;
    return row ? this.CountFiles(row) : 0;
  }

  /** Opens the attach-files modal for a specific Environmental Exposure row (each row owns its own
   *  Files FormArray), mirrors `EhExpandableGridComponent.attachRowFiles`. */
  public attachEnvExposureFiles(index: number): void {
    const row = this.getArray('EnvironmentalExposures')?.at(index) as UntypedFormGroup;
    if (row) {
      this.AttachFile(row, this.envExposureAttachModalRef, this.isInquiry, 'Environmental Exposure');
    }
  }
}
