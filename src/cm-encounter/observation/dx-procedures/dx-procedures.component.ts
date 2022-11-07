import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observation } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-observation-dx-procedures',
  templateUrl: './dx-procedures.component.html',
  styleUrls: ['./dx-procedures.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObservationDxProceduresComponent extends MidasTabPushComponent<Observation> {
  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, cdRef);
  }
}
