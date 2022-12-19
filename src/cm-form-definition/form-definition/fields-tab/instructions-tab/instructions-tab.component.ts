import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-instructions-tab',
  templateUrl: './instructions-tab.component.html',
  styleUrls: ['./instructions-tab.component.scss'],
})
export class InstructionsTabComponent extends MidasTabPushComponent<FocusCriteriaDefnCriteria> implements OnInit {
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}
}
