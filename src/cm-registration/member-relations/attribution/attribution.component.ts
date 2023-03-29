import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MemberRelations } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-member-relations-attribution',
  templateUrl: './attribution.component.html',
  styleUrls: ['./attribution.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberRelationsAttributionComponent extends MidasTabPushComponent<MemberRelations> {
  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}
