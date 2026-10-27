import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SmarTrackActiveModalTestIds } from './smartrack-active-modal.testids';

/** Copy per action, from the UX prototype's Activate / Deactivate rule dialogs. */
const COPY = {
  activate: {
    title: 'Activate rule',
    button: 'Activate',
    message:
      'This rule will be included in the next scheduled processing run. ' +
      'Qualifying items will be added to the worklist automatically.',
  },
  deactivate: {
    title: 'Deactivate rule',
    button: 'Deactivate',
    message:
      'This rule will be excluded from scheduled background processing until reactivated. ' +
      'It will not be deleted and can still be manually processed.',
  },
} as const;

/**
 * Confirms a SmarTrack definition's header Activate/Deactivate tool (Indicator Definition, Worklist / Rule
 * Definition). The caller reads `confirmed` on `onHidden`; Cancel and the close icon leave it false so the
 * Active state is unchanged.
 */
@Component({
  selector: 'cm-smartrack-active-modal',
  standalone: true,
  templateUrl: './smartrack-active-modal.component.html',
  styleUrl: './smartrack-active-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SmarTrackActiveModalComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = SmarTrackActiveModalTestIds;

  /** Set via `initialState`: true when the rule is about to be activated. */
  activate = true;

  confirmed = false;

  private readonly bsModalRef = inject(BsModalRef);

  protected get copy(): (typeof COPY)[keyof typeof COPY] {
    return this.activate ? COPY.activate : COPY.deactivate;
  }

  protected onConfirm(): void {
    this.confirmed = true;
    this.bsModalRef.hide();
  }

  protected close(): void {
    this.bsModalRef.hide();
  }
}
