import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Neonatal, QMService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { DropdownDataItem } from 'src/cm-model/core';

@Component({
  selector: 'cm-neonatal-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NeonatalGeneralComponent extends MidasTabPushComponent<Neonatal> {
  public feedingMethods: Array<DropdownDataItem> = [
    { value: 'Breast', key: 'Breast' },
    { value: 'Formula', key: 'Formula' },
  ];

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private qmApiService: QMService) {
    super(modalService, cdRef);
  }
}
