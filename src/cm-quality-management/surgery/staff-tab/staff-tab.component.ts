import { Component, ViewEncapsulation } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';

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
  encapsulation: ViewEncapsulation.None,
})
export class StaffTabComponent extends MidasTabComponent<Surgery> {
  constructor(protected override modalService: BsModalService) {
    super(modalService);
  }
}
