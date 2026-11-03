import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { DefinitionListConfig, MRS_LIST_CONFIG_BASE } from '../focus-study-definition-list/definition-list-config';
import { FocusStudyDefinitionListComponent } from '../focus-study-definition-list/focus-study-definition-list.component';

/**
 * Medical Records Definition listing (engg-task 11.12): the routed host for `/formdefinition/mrs/MRS`.
 *
 * Holds no listing logic — the same split as `RdeDefinitionListComponent`. It embeds the Focus Study
 * Definition listing with the `MRS` config; the embedded listing owns the pill (`MRS|`), the paged fetch
 * (origin `MedicalRecordsQM`), the row actions and the lock-wrapped mutations, so this host does not
 * extend `OpenComponent`.
 *
 * The one permission source for the listing: `canMrs`, computed once from `MRS`. Every row opens, is
 * written and is audited under `MRS` — never the FD fallback (`codeForRow`).
 */
@Component({
  selector: 'cm-app-medrec-definition-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FocusStudyDefinitionListComponent],
  template: `<cm-app-focus-study-definition-list [config]="config" />`,
})
export class MedRecDefinitionListComponent implements OnInit {
  private readonly authService = inject(AuthenticationService);
  private readonly patientService = inject(PatientService);

  /** Same check the Focus listing's `canDefine` makes for `FD`, here for `MRS`. */
  public readonly canMrs: boolean = this.authService.hasFunctionOrWorklistFunctionSecurity(
    MidasFunctions.MRS,
    true,
    false,
    false,
    true
  );

  public readonly config: DefinitionListConfig = {
    ...MRS_LIST_CONFIG_BASE,
    canCreate: () => this.canMrs,
    rowCode: () => (this.canMrs ? MidasFunctions.MRS : undefined),
  };

  public ngOnInit(): void {
    // CF-030: a patient-less listing must not carry the previous form's patient context.
    this.patientService.clearPatient();
  }
}
