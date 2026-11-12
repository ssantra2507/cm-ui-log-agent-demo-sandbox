import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

import { DictTerm } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { ChangeEncounterFacilityTestIds } from '../change-encounter-facility.testids';

/**
 * The docked side panel of the **Change Encounter Facility** tab — legacy
 * `SystemManager/EncFacilityChange.vb`'s whole form body (read-only Name and Current Facility, the
 * mandatory New Facility dictionary, and the Caution block), rendered as a panel because the encounter
 * picker that replaces legacy's ambient `MidasObj.CurrentPatient` needs the page body.
 *
 * ## Where it is mounted, and why not here
 *
 * Mounted at the **shell** level (`patient-data-management.component.html`), sibling to the tab's own
 * content, through the shell's `.patient-data-management-sidebar-area`/`.visible` pair — exactly as
 * `<cm-move-encounter-sidebar>` is. It is deliberately not `position: fixed` and carries no `z-index`
 * (CF-038): a docked panel that floats escapes the shell's layout and paints over the pill bar.
 *
 * ## Presentational only
 *
 * Every value arrives as an `@Input()` and every action leaves as an `@Output()`; the tab owns the
 * state, the record lock and the API calls. The one exception is the New Facility control, which binds
 * to the **tab's** `UntypedFormGroup` handed in through {@link theForm} — the reactive form stays with
 * the component that validates and saves it.
 *
 * ## Two contracts worth stating explicitly
 *
 * - **The action is never gated here.** {@link changeFacility} fires on every click, including when no
 *   facility has been picked, because the tab's own per-check messaging is what tells the user which
 *   prerequisite is missing (an inline error under the field, via {@link newFacilityError}). A
 *   `[disabled]` button would make the same state silent. This matches the sibling panel's
 *   `move.emit()` contract.
 * - **Cancel is not in this footer.** Page exit stays on the shell's page-level `cm-form-footer`, which
 *   runs the dirty-check flow; this panel's footer holds exactly one button, the Change Facility action
 *   it exists for. {@link closed} is the panel's own ✕ only.
 */
@Component({
  selector: 'cm-change-encounter-facility-sidebar',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './change-encounter-facility-sidebar.component.html',
  styleUrls: ['./change-encounter-facility-sidebar.component.scss'],
  imports: [CommonModule, CmCoreModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ChangeEncounterFacilitySidebarComponent {
  readonly testIds = ChangeEncounterFacilityTestIds;

  /** Panel heading. */
  @Input() panelTitle = '';
  /** Standing lock-contention banner text, `''` when uncontended. */
  @Input() lockBanner = '';
  /** Caution banner — bold lead-in plus body, rendered as one wrapped paragraph. */
  @Input() warningMessageHeader = '';
  @Input() warningMessage = '';
  /** Legacy's read-only `dicCurrentFacility` display text. */
  @Input() currentFacilityName = '';
  /** The tab's form group; owns the `NewFacility` control this panel renders. */
  @Input() theForm: UntypedFormGroup = new UntypedFormGroup({});
  /** Inline error under New Facility, `''` when the field is fine. */
  @Input() newFacilityError = '';
  /** Lock contention or the shell's inquiry flag — disables the panel's inputs. */
  @Input() isPanelInquiry = false;

  /** The panel's ✕. Page exit lives on the shell footer, not here. */
  @Output() closed = new EventEmitter<void>();
  /** A facility was picked in the dictionary control. */
  @Output() facilityChanged = new EventEmitter<DictTerm>();
  /** The dictionary control was cleared. */
  @Output() facilityCleared = new EventEmitter<void>();
  /**
   * The Change Facility click.
   *
   * Emitted unconditionally — see the class-level note: the tab, not this panel, decides whether the
   * attempt is viable and says why when it is not.
   */
  @Output() changeFacility = new EventEmitter<void>();
}
