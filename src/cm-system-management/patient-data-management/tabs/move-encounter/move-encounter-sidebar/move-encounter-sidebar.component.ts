import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ViewEncapsulation } from '@angular/core';

import { MoveEncounterTestIds } from '../move-encounter.testids';

/** The panel's "Encounter" summary — three plain lines, read from the selected table row. */
export interface MoveEncounterSourceSummary {
  date: string;
  typeAndFacility: string;
  diagnosis: string;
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
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MoveEncounterSidebarComponent {
  readonly testIds = MoveEncounterTestIds;

  @Input() panelTitle = '';
  @Input() lockBanner = '';
  @Input() warningMessageHeader = '';
  @Input() warningMessage = '';
  @Input() sourceSummary: MoveEncounterSourceSummary | null = null;
  @Input() destinationPatientOID = 0;
  @Input() destinationPatientLabel = '';
  @Input() destinationPatientDOB = '';
  @Input() destinationPatientMRN = '';
  @Input() isPanelInquiry = false;
  @Input() canMove = false;

  @Output() closed = new EventEmitter<void>();
  @Output() selectDestination = new EventEmitter<void>();
  @Output() clearDestination = new EventEmitter<void>();
  @Output() move = new EventEmitter<void>();
}
