import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CriticalCare } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-critical-care-consultants',
  templateUrl: './consultants.component.html',
  styleUrls: ['./consultants.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CriticalCareConsultantsComponent extends MidasTabPushComponent<CriticalCare> {
  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, cdRef);
  }
}
