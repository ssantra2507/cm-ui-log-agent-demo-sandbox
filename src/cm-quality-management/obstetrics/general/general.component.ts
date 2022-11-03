import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Obstetrics, QMService } from 'projects/cm-midas-api';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

@Component({
  selector: 'cm-obstetrics-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObstetricsGeneralComponent extends MidasTabPushComponent<Obstetrics> {
  /** New Born Information  grid template. */
  @Input() newBornInfoTemplate;

  constructor(
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
    private qmApiService: QMService,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, cdRef);
    this.initialNumOfRows.set('Children', 3);
  }
}
