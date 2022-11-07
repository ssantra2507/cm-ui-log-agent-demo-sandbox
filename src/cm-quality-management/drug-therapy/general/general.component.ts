import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DrugTherapy } from 'projects/cm-midas-api';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-drug-therapy-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrugTherapyGeneralComponent extends MidasTabPushComponent<DrugTherapy> {
  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, cdRef);
  }
}
