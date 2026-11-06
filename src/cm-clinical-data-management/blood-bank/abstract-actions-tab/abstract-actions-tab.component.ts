import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, inject, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BloodBankEvent } from 'src/cm-model/public-api';
import { AbstractActionsTabTestIds } from './abstract-actions-tab.testids';

/**
 * Abstract / Actions tab (D-1 — legacy's separate Abstract fields folded next to Actions on one tab).
 * Two secured comment fields: Episode Abstract (`_Abstract`) and Actions (`Action`).
 */
@Component({
  standalone: true,
  selector: 'cm-app-blood-bank-abstract-actions-tab',
  templateUrl: './abstract-actions-tab.component.html',
  styleUrls: ['./abstract-actions-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AbstractActionsTabComponent extends MidasTabComponent<BloodBankEvent> {
  readonly testIds: Readonly<Record<string, string>> = AbstractActionsTabTestIds;


  /** Secured flag for the Episode Abstract comment (BLOODBANK.ABSTRACT). */
  @Input() secureAbstract = false;
  /** Secured flag for the Actions comment (BLOODBANK.ACTION). */
  @Input() secureAction = false;
  /** ESCM override — reveals a secured comment for a holder. */
  @Input() secureOverride = false;

  /** Not part of the base class's super() signature — injected via inject(), not the constructor. */
  public cdRef = inject(ChangeDetectorRef);

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
}
