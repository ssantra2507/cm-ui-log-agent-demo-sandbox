import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RDE_SECTION_DESCRIPTION_MAX_LENGTH, RdeParametersData } from '../rde-parameters.constants';
import { ParametersTabTestIds } from './parameters-tab.testids';

/**
 * Remote Data Entry Parameters — Parameters tab.
 *
 * The RDE sections (Risk, Patient Relations, Employee Health), each a checkbox plus its section
 * description. The Facility lookup style option is retired (PO 2026-10-15): the parent always persists
 * Dictionary lookup. The parent owns the form, the checkbox → description enable/disable and the save;
 * this child only renders a slice of it.
 *
 * Change detection is the default (not OnPush), as on Critical Care's tab children: the OnPush parent
 * patches the form asynchronously after load and calls markForCheck(), which only reaches a child that is
 * checked along with its parent — an OnPush child with an unchanged `theForm` input would stay stale.
 */
@Component({
  standalone: true,
  selector: 'cm-rde-parameters-parameters-tab',
  templateUrl: './parameters-tab.component.html',
  styleUrls: ['./parameters-tab.component.scss'],
  // CF-003: AlloyFormsModule supplies the ControlValueAccessor sympl-check-box needs for formControlName.
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ParametersTabComponent extends MidasTabComponent<RdeParametersData> {
  readonly testIds: Readonly<Record<string, string>> = ParametersTabTestIds;


  protected readonly descriptionMaxLength = RDE_SECTION_DESCRIPTION_MAX_LENGTH;

  constructor() {
    super(inject(BsModalService));
  }
}
