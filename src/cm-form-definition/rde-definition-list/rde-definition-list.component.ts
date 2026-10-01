import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { FocusCriteriaDefn, FocusDefnCriteriaOrigin, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { DefinitionListConfig, FD_LIST_CONFIG } from '../focus-study-definition-list/definition-list-config';
import { FocusStudyDefinitionListComponent } from '../focus-study-definition-list/focus-study-definition-list.component';

/**
 * Each RDE origin to the per-type function code its editor opens under. An explicit map with no
 * fall-through: an origin that is not here opens nothing (unlike `getFunctionCodeFromFocusType`,
 * whose missing `break`s drop a failed check into the next type).
 */
export const RDE_ORIGIN_TO_CODE: Partial<Record<FocusDefnCriteriaOrigin, MidasFunctions>> = {
  [FocusDefnCriteriaOrigin.RiskManagement]: MidasFunctions.RDEDR,
  [FocusDefnCriteriaOrigin.PatientRelations]: MidasFunctions.RDEDP,
  [FocusDefnCriteriaOrigin.RiskRdeEmphealth]: MidasFunctions.RDEEHE,
};

/** The `Type` column label for each RDE origin (D-13). */
export const RDE_TYPE_LABEL: Partial<Record<FocusDefnCriteriaOrigin, string>> = {
  [FocusDefnCriteriaOrigin.RiskManagement]: 'Risk',
  [FocusDefnCriteriaOrigin.PatientRelations]: 'Patient Relations',
  [FocusDefnCriteriaOrigin.RiskRdeEmphealth]: 'Employee Health',
};

/** The per-type entry codes the combined listing is built from. */
export const RDE_ENTRY_CODES: readonly MidasFunctions[] = [
  MidasFunctions.RDEDR,
  MidasFunctions.RDEDP,
  MidasFunctions.RDEEHE,
];

/**
 * Remote Data Entry Definition listing (Task 11.11, 3.2): the routed host for `/formdefinition/rde/RDED`.
 *
 * Holds no listing logic. It embeds the Focus Study Definition listing with the RDE config; the
 * embedded listing owns the pill, the fetch, the row actions and the lock contract, so this host does
 * not extend `OpenComponent`.
 *
 * The one permission source for the listing: `grantedRdeCodes` is computed once, from the three
 * per-type codes, never from the grouped `RDED` (which only exists to make the menu entry visible).
 */
@Component({
  selector: 'cm-app-rde-definition-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FocusStudyDefinitionListComponent],
  template: `<cm-app-focus-study-definition-list [config]="config" />`,
})
export class RdeDefinitionListComponent implements OnInit {
  private readonly authService = inject(AuthenticationService);
  private readonly patientService = inject(PatientService);

  /** Per-type grants only. */
  public readonly grantedRdeCodes: MidasFunctions[] = RDE_ENTRY_CODES.filter((code) =>
    this.authService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false)
  );

  /** The row's own code if the user holds it, else `undefined` (the listing then opens nothing). */
  public readonly rowCode = (row: FocusCriteriaDefn): MidasFunctions | undefined => {
    const code = row?.Origin ? RDE_ORIGIN_TO_CODE[row.Origin] : undefined;
    return code && this.grantedRdeCodes.includes(code) ? code : undefined;
  };

  public readonly config: DefinitionListConfig = {
    ...FD_LIST_CONFIG,
    origin: FocusDefnCriteriaOrigin.RemoteDataEntry,
    pageTitle: 'Remote Data Entry definition',
    pillName: 'Remote Data Entry definition',
    componentKey: 'RDED|',
    createLabel: 'Create RDE',
    // → entry/RDED/0/0/<negative slot>/0; the editor opens the RDE details modal and swaps to the
    // chosen type's code (Task 3.3).
    createCode: MidasFunctions.RDED,
    slotCodes: [MidasFunctions.RDED, ...RDE_ENTRY_CODES],
    itemNoun: 'Remote Data Entry definition',
    loadError: 'Remote Data Entry definitions could not be loaded.',
    loadErrorToast: 'Remote Data Entry definitions could not be loaded.',
    helpTopic: '',
    showImport: false,
    showExport: false,
    showViewCriteria: false,
    canCreate: () => this.grantedRdeCodes.length > 0,
    rowCode: this.rowCode,
    rowVisible: (row) => this.rowCode(row) !== undefined,
    typeLabel: (row) => (row?.Origin ? RDE_TYPE_LABEL[row.Origin] ?? '' : ''),
  };

  public ngOnInit(): void {
    // CF-030: a patient-less listing must not carry the previous form's patient context.
    this.patientService.clearPatient();
  }
}
