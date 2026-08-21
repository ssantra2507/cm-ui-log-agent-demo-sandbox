import { Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ClaimsManagementEvent } from 'src/cm-model/claims-mgmt';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

/** Closing tab for the Claims Management form — date closed, closure method and settled amount. */
@Component({
  standalone: false,
  selector: 'cm-claims-closing',
  templateUrl: './closing-tab.component.html',
  styleUrls: ['./closing-tab.component.scss'],
})
export class ClaimsClosingTabComponent extends MidasTabComponent<ClaimsManagementEvent> {
  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }
}
