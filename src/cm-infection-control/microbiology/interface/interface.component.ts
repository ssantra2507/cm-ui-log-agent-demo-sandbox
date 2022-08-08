import { Component, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-microbiology-interface',
  templateUrl: './interface.component.html',
  styleUrls: ['./interface.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MicrobiologyInterfaceComponent extends MidasTabPushComponent<MicrobiologyResults> {
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}
