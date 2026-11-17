import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observation } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ObservationDxProceduresTabTestIds } from './observation-dx-procedures-tab.testids';

/** Discharge DX / Procedures tab for the Observation form. Uses multi-select dictionary
 * controls (cm-dictionarymultr) for Discharge Diagnoses and Procedures. */
@Component({
  selector: 'app-observation-dx-procedures-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './observation-dx-procedures-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./observation-dx-procedures-tab.component.scss'],
})
export class ObservationDxProceduresTabComponent extends MidasTabComponent<Observation> {
  readonly testIds: Readonly<Record<string, string>> = ObservationDxProceduresTabTestIds;


  /** seed data for the multi-select dictionary controls (from parent's theData) */
  @Input() multiSelect: { DischargeDiagnosis: unknown[]; Procedures: unknown[] } = {
    DischargeDiagnosis: [],
    Procedures: [],
  };

  /** template item for the Discharge Diagnoses multi-select (key + display suffix name) */
  public dischargeDiagnosisTemplate = { DischargeDiagnosis: [''], DischargeDiagnosisName: '' };
  /** template item for the Procedures multi-select (key + display suffix name) */
  public proceduresTemplate = { Procedures: [''], ProceduresName: '' };
}
