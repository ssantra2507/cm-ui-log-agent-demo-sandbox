/* File not used or referenced anywhere Can be removed, residual from consolidation
Marked for deletion */
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ClaimsManagementEvent } from 'src/cm-model/claims-mgmt';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommentsTabTestIds } from './comments-tab.testids';

/** Comments tab for the Claims Management form — Abstract (securable), Legal Status and Comments
 * free-text areas.
 */
@Component({
  standalone: false,
  selector: 'cm-claims-comments',
  templateUrl: './comments-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./comments-tab.component.scss'],
})
export class ClaimsCommentsTabComponent extends MidasTabComponent<ClaimsManagementEvent> {
  readonly testIds: Readonly<Record<string, string>> = CommentsTabTestIds;

  /** Whether the Abstract comment is secure. */
  @Input() secureAbstract = false;
  /** Whether the Legal Status comment is secure (its own Secure Comment Maintenance entry). */
  @Input() secureLegalStatus = false;
  /** Whether the general Comments field is secure (its own Secure Comment Maintenance entry). */
  @Input() secureClaimComments = false;
  /** Whether the current user holds the ESCM secure-comment override permission. */
  @Input() secureOverride = false;

  constructor(protected modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }
}
