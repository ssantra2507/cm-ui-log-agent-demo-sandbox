import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

import { BLOCKED_FIELD_TOOLTIP, BLOCKED_FIELD_VALUE } from '../move-encounter.constants';
import { MoveEncounterTestIds } from '../move-encounter.testids';

/** The panel's "Encounter" summary — three plain lines, read from the selected table row. */
export interface MoveEncounterSourceSummary {
  date: string;
  typeAndFacility: string;
  diagnosis: string;
  /**
   * True when the user's privacy profile hides the diagnosis. Then `diagnosis` is `''` and the line
   * renders as the lock glyph alone.
   *
   * A separate flag rather than letting the template test `diagnosis === '<Blocked>'` itself: this
   * component is presentational and the sentinel is the *parent's* payload concern, and the emptied
   * `diagnosis` alone cannot be told apart from "this encounter has no diagnosis" — which is a line the
   * panel deliberately omits entirely.
   */
  diagnosisBlocked: boolean;
}

/**
 * The Move Encounter tab's confirm panel, mounted the same way `<cm-app-crosstab-sidebar>` is mounted
 * inside `indicator-landing.component.html`'s `.indicator-sidebar-area` — a standalone child component
 * inside the parent's `.move-encounter-sidebar-area` wrapper, not markup inlined into the parent's own
 * template. The wrapper (width/visibility transition) stays owned by the parent, exactly as
 * `.indicator-sidebar-area`/`.crosstab-sidebar-container` split that responsibility.
 *
 * Purely presentational: every value is an `@Input()`, every action an `@Output()`. State (source
 * patient, selected encounter, destination patient, lock) stays owned by `MoveEncounterTabComponent`,
 * which is also what talks to `EncMoveDataService`/`PatientService` — this component never injects
 * either.
 */
@Component({
  selector: 'cm-move-encounter-sidebar',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './move-encounter-sidebar.component.html',
  styleUrls: ['./move-encounter-sidebar.component.scss'],
  imports: [CommonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MoveEncounterSidebarComponent {
  readonly testIds = MoveEncounterTestIds;

  /** Tooltip for the blocked-diagnosis line, matching the encounters grid and the patient-lookup modal. */
  readonly blockedTooltip = BLOCKED_FIELD_TOOLTIP;

  @Input() panelTitle = '';
  @Input() lockBanner = '';
  @Input() warningMessageHeader = '';
  @Input() warningMessage = '';
  @Input() sourceSummary: MoveEncounterSourceSummary | null = null;
  @Input() destinationPatientOID = 0;
  @Input() destinationPatientLabel = '';
  @Input() destinationPatientDOB = '';
  @Input() destinationPatientMRN = '';
  /** The destination card's MRN/ID field *label*, paired with {@link destinationPatientMRN}. */
  @Input() destinationPatientMrnLabel = 'MRN / ID';
  @Input() isPanelInquiry = false;

  /**
   * True when the server substituted the `'<Blocked>'` sentinel for `destinationPatientMRN` under the
   * user's privacy profile (CF-025) — the same check the encounters grid's own cells use via `isBlocked`,
   * duplicated here (not injected) because this component is purely presentational.
   */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /**
   * Emitted when the header's close icon is clicked — this is the panel's own dismiss, never a page
   * close, so it never asks a confirmation (closing the panel abandons an in-progress pick, it does not
   * lose a saved change). Cancel stays on the shell's page-level `cm-form-footer` (which *does* run the
   * dirty-check flow) — this component owns the Move action only, never the page exit.
   */
  @Output() closed = new EventEmitter<void>();
  @Output() selectDestination = new EventEmitter<void>();
  @Output() clearDestination = new EventEmitter<void>();

  /**
   * Emitted by the panel's own Move Encounter button. The parent decides whether the move can actually
   * run — this component never gates the click on its own reading of the inputs, so the parent's
   * per-check error messaging is what the user sees when a prerequisite is missing.
   */
  @Output() move = new EventEmitter<void>();
}
