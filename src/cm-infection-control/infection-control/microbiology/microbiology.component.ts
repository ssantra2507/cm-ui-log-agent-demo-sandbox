import { Component, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-infection-control-microbiology',
  templateUrl: './microbiology.component.html',
  styleUrls: ['./microbiology.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ICMicrobiologyComponent extends MidasTabPushComponent<InfectionControl> {
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}
