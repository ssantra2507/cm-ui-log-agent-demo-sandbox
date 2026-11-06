import { Component, Input, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';
import { surgeryGridStateManagement } from 'src/cm-model/quality-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { StaffTabTestIds } from './staff-tab.testids';

/**
 * Surgery Staff tab (legacy tpStaff) — hosts the shared staff grid TWICE:
 *   - Other Surgical Team Members (legacy "Assistant Surgeons") over `SurgTeam`, Name = Providers
 *   - Hospital Staff (legacy "Hospital Support") over `HospSupport`, Name = Employees
 * The section renames are design-directed (D-8). No non-grid fields on this tab.
 */
@Component({
  standalone: false,
  selector: 'cm-surgery-staff-tab',
  templateUrl: './staff-tab.component.html',
  styleUrls: ['./staff-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class StaffTabComponent extends MidasTabComponent<Surgery> {
  readonly testIds: Readonly<Record<string, string>> = StaffTabTestIds;


  /** expanded-row state for both staff grids — passed down from surgery component. */
  @Input() customTableSelection: surgeryGridStateManagement;

  constructor(
    protected override modalService: BsModalService,
    private cmCaseManagementService: CmCaseManagementService
  ) {
    super(modalService);
  }

  public onGridExpandedRowChanged(event: { ID; Status; gridname: string }): void {
    this.cmCaseManagementService.updateGridSelection(event, event.gridname);
  }
}
