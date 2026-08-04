import { ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BloodBankEvent } from 'src/cm-model/public-api';

/**
 * Abstract / Actions tab (D-1 — legacy's separate Abstract fields folded next to Actions on one tab).
 * Two secured comment fields: Episode Abstract (`_Abstract`) and Actions (`Action`).
 */
@Component({
  standalone: false,
  selector: 'cm-app-blood-bank-abstract-actions-tab',
  templateUrl: './abstract-actions-tab.component.html',
  styleUrls: ['./abstract-actions-tab.component.scss'],
})
export class AbstractActionsTabComponent extends MidasTabComponent<BloodBankEvent> {
  /** Secured flag for the Episode Abstract comment (BLOODBANK.ABSTRACT). */
  @Input() secureAbstract = false;
  /** Secured flag for the Actions comment (BLOODBANK.ACTION). */
  @Input() secureAction = false;
  /** ESCM override — reveals a secured comment for a holder. */
  @Input() secureOverride = false;

  constructor(modalService: BsModalService, public cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
}
