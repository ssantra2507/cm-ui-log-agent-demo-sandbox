import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BloodBank } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-blood-bank-abstract-actions',
  templateUrl: './abstract-actions.component.html',
  styleUrls: ['./abstract-actions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloodBankAbstractActionsComponent extends MidasTabPushComponent<BloodBank> {
  /** Flag that indicates whether Episode Abstract Comments are secure */
  @Input() secureEpisodeComments: boolean;
  /** Flag that indicates whether Episode Action Notes are secure */
  @Input() secureAction: boolean;
  /** Flag that indicates whether secure comments may be modified */
  @Input() secureOverride: boolean;
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }
}
