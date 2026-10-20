import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, signal } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';

import { SmarTrackActiveModalTestIds } from './smartrack-active-modal.testids';

/** The texts of one Activate / Deactivate dialog. */
export interface SmarTrackActiveCopy {
  title: string;
  button: string;
  message: string;
}

/** Per-screen overrides merged over the defaults (e.g. a rule kind's own wording). */
export interface SmarTrackActiveCopyOverride {
  activate?: Partial<SmarTrackActiveCopy>;
  deactivate?: Partial<SmarTrackActiveCopy>;
}

/** Default copy per action, from the UX prototype's Activate / Deactivate rule dialogs. */
export const SMARTRACK_ACTIVE_COPY: Readonly<Record<'activate' | 'deactivate', SmarTrackActiveCopy>> = {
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
};

/**
 * Confirms a SmarTrack definition's header Activate/Deactivate tool (Indicator Definition, Worklist / Rule
 * Definition). Opened through `BsModalService.show` with `initialState: { activate, copy? }`; the caller reads
 * `confirmed` on `onHidden`. Cancel and the close icon leave it false so the Active state is unchanged.
 */
@Component({
  selector: 'cm-smartrack-active-modal',
  standalone: true,
  templateUrl: './smartrack-active-modal.component.html',
  styleUrl: './smartrack-active-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SmarTrackActiveModalComponent implements OnInit {
  /** Test IDs for e2e testing */
  public readonly testIds = SmarTrackActiveModalTestIds;

  /** Set via `initialState`: true when the rule is about to be activated. */
  activate = true;

  /** Set via `initialState`: optional wording overrides. */
  copy?: SmarTrackActiveCopyOverride;

  confirmed = false;

  /** The texts shown — resolved once `initialState` has been applied. */
  protected readonly text = signal<SmarTrackActiveCopy>(SMARTRACK_ACTIVE_COPY.activate);

  private readonly bsModalRef = inject(BsModalRef);

  ngOnInit(): void {
    const key = this.activate ? 'activate' : 'deactivate';
    this.text.set({ ...SMARTRACK_ACTIVE_COPY[key], ...(this.copy?.[key] ?? {}) });
  }

  protected onConfirm(): void {
    this.confirmed = true;
    this.bsModalRef.hide();
  }

  protected close(): void {
    this.bsModalRef.hide();
  }
}
