import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RDE_HELP_TEXT_MAX_LENGTH, RdeParametersData } from '../rde-parameters.constants';
import { FieldHelpTabTestIds } from './field-help-tab.testids';

/**
 * Remote Data Entry Parameters — Field help tab.
 *
 * Legacy edits three help texts through one `Field:` combo + one shared `Help Text:` box; the target shows
 * three side-by-side boxes instead (D-2) — same three members, no selector state to keep in sync. Then the
 * General instructions the RDE home page shows.
 *
 * Default change detection, for the same reason as the Parameters tab (see that component's note).
 */
@Component({
  standalone: true,
  selector: 'cm-rde-parameters-field-help-tab',
  templateUrl: './field-help-tab.component.html',
  styleUrls: ['./field-help-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class FieldHelpTabComponent extends MidasTabComponent<RdeParametersData> {
  readonly testIds: Readonly<Record<string, string>> = FieldHelpTabTestIds;


  protected readonly helpTextMaxLength = RDE_HELP_TEXT_MAX_LENGTH;

  /** The three prompt help texts, in legacy `cboField` order. "Affected individual" persists as
   * `OccurredOnHelpText` — the label and the member name differ in legacy too. */
  protected readonly helpFields: ReadonlyArray<{ control: string; label: string; id: string }> = [
    { control: 'FacilityHelpText', label: 'Facility', id: 'rdepFacilityHelpText' },
    { control: 'EventDateHelpText', label: 'Event date', id: 'rdepEventDateHelpText' },
    { control: 'OccurredOnHelpText', label: 'Affected individual', id: 'rdepAffectedIndividualHelpText' },
  ];

  constructor() {
    super(inject(BsModalService));
  }
}
