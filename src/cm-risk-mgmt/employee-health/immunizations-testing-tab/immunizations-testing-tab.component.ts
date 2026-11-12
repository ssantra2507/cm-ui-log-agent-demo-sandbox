import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { EmployeeHealthEvent } from 'src/cm-model/employee-health';
import { buildEmployeeHealthRow } from '../employee-health-row-builders';
import { EhExpandableGridComponent } from '../expandable-grid/eh-expandable-grid.component';
import { ImmunizationsTestingTabTestIds } from './immunizations-testing-tab.testids';

/** Immunizations & Testing tab (renamed in place from Risks/Tests, per the Figma tab-consolidation
 *  refactor): Immunizations (moved in from the Medical tab, verbatim) + Std Diagnostic Tests (unchanged
 *  component, tab renamed around it — its grid reduced from 6 to 4 columns, see the row-builder).
 *  The Risks grid moved the opposite direction, into Medical's new "Health risk" section. */
@Component({
  selector: 'cm-eh-immunizations-testing-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './immunizations-testing-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./immunizations-testing-tab.component.scss'],
})
export class ImmunizationsTestingTabComponent extends MidasTabPushComponent<EmployeeHealthEvent> {
  readonly testIds: Readonly<Record<string, string>> = ImmunizationsTestingTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  /** Secure flag for the Std Diagnostic Tests comment field (`EMPLOYEEHEALTH_STDDXTESTS.COMMENTS`). */
  @Input() secureComments: boolean;
  /** Secure flag for the Immunizations comment field (`EMPLOYEEHEALTH_IMMUNIZATIONS.COMMENTS`) — a
   *  distinct Secure Comment Maintenance entry from the one above, since the grid moved in from Medical
   *  bringing its own secure-comment identity with it (per `secure-comments-pattern.md`). */
  @Input() secureImmunizationComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to both expandable grids, which
   *  own the auto-re-expand-on-arrival behavior themselves. */
  @Input() tabIsSelected = false;

  /** Per-section expand state for the 2 outer chevron-collapsible cards (Figma shows both expanded by
   *  default, each independently collapsible) — mirrors medical-tab's sectionExpanded/toggleSection,
   *  the outer section-name/title layer this tab was missing per Figma (node 2781:22596: collapsed
   *  shell's "Immunization" / expanded shell's confirmed "Medical Immunization" header). */
  public sectionExpanded: Record<'medicalImmunization' | 'diagnosticTesting', boolean> = {
    medicalImmunization: true,
    diagnosticTesting: true,
  };

  public toggleSection(section: keyof ImmunizationsTestingTabComponent['sectionExpanded']): void {
    this.sectionExpanded[section] = !this.sectionExpanded[section];
  }

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  /** Row builder for the Immunizations expandable grid (moved in from medical-tab). */
  public immunizationRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('Immunizations', this.fb, this.customValidators);

  /** Row builder for the Std Diagnostic Tests expandable grid. */
  public stdDxTestRowBuilder = (): UntypedFormGroup =>
    buildEmployeeHealthRow('StdDxTests', this.fb, this.customValidators);
}
