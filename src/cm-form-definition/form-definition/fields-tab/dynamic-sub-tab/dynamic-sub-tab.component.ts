import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-app-dynamic-sub-tab',
  templateUrl: './dynamic-sub-tab.component.html',
  styleUrls: ['./dynamic-sub-tab.component.scss'],
})
export class DynamicSubTabComponent extends MidasTabPushComponent<FocusCriteriaDefnCriteria> implements OnInit {
  constructor(protected modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {}
}
