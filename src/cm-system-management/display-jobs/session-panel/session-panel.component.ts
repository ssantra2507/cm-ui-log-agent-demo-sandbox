import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DisplayJobsUserRow } from '../display-jobs.model';
import { SessionPanelTestIds } from './session-panel.testids';

/**
 * Session detail panel (D-6, D-7, D-10, D-14).
 *
 * Opens beside the Users grid when a row is selected and holds everything legacy scattered across the
 * form's own button row: the session's read-only detail, `Message user` / `Message All Users`, `Open User
 * Definition` and `Terminate session`.
 *
 * It is a **plain styled panel**, not `sympl-overlay-panel`: that element is `target="<css selector>"`
 * driven — it anchors itself to a fixed click target — and every one of its four usages in this repo is
 * a menu hung off a button. A panel that has to open against *whichever row was clicked* and then narrow
 * the table beside it is not what that component does, and bending it into shape would be a worse
 * reuse than a local panel. There is no `sympl-side-panel` in the Alloy surface this repo consumes.
 *
 * Presentational only. Every action is an output — the modals, the POSTs and the toasts belong to the
 * tab that owns the selection, so this component cannot get out of step with the grid it describes.
 */
@Component({
  selector: 'cm-display-jobs-session-panel',
  templateUrl: './session-panel.component.html',
  styleUrls: ['./session-panel.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, AlloyFormsModule],
})
export class SessionPanelComponent {
  protected readonly testIds: Readonly<Record<string, string>> = SessionPanelTestIds;

  /** The selected row. The panel renders nothing when this is null. */
  @Input() session: DisplayJobsUserRow = null;

  /**
   * `true` when the User Definition function code is known AND the user holds it. Supplied by the
   * parent — see `USER_DEFINITION_FUNCTION_CODE_TODO` in `display-jobs.component.ts` for why this is
   * `false` today. CF-026: the gate is the **target** form's code, never `DJB`.
   */
  @Input() canOpenUserDefinition = false;

  /** Disables every action while a POST is in flight, so a session cannot be terminated twice. */
  @Input() isBusy = false;

  @Output() closePanel = new EventEmitter<void>();

  @Output() openUserDefinition = new EventEmitter<DisplayJobsUserRow>();

  @Output() messageUser = new EventEmitter<DisplayJobsUserRow>();

  @Output() messageAllUsers = new EventEmitter<void>();

  @Output() terminateSession = new EventEmitter<DisplayJobsUserRow>();
}
