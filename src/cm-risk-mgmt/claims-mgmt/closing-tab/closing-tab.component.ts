/* File not used or referenced anywhere Can be removed, residual from consolidation
Marked for deletion */
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ClaimsManagementEvent } from 'src/cm-model/claims-mgmt';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ClosingTabTestIds } from './closing-tab.testids';

/** Closing tab for the Claims Management form — date closed, closure method and settled amount. */
@Component({
  standalone: false,
  selector: 'cm-claims-closing',
  templateUrl: './closing-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./closing-tab.component.scss'],
})
export class ClaimsClosingTabComponent extends MidasTabComponent<ClaimsManagementEvent> {
  readonly testIds: Readonly<Record<string, string>> = ClosingTabTestIds;

  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }
}
