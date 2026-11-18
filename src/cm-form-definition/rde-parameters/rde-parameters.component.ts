import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { AccessLog, AccessLogAction, MidasFunctions, RDEParameters } from 'projects/cm-midas-api';
import { timer } from 'rxjs';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent } from 'src/cm-core/layout/form-footer/form-footer.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { FieldHelpTabComponent } from './field-help-tab/field-help-tab.component';
import { ParametersTabComponent } from './parameters-tab/parameters-tab.component';
import {
  getRdeParametersTabReference,
  RDE_FACILITY_IS_DICTIONARY,
  RDE_HELP_TEXT_MAX_LENGTH,
  RDE_PARAMETERS_TAB_NAMES,
  RDE_SECTION_DESCRIPTION_MAX_LENGTH,
  RDE_SECTION_DESCRIPTION_PAIRS,
  RdeParametersData,
  RdeParametersForm,
  RdeParametersStorageEntity,
  RdeParametersTabs,
} from './rde-parameters.constants';
import { RdeParametersTestIds } from './rde-parameters.testids';

/**
 * Remote Data Entry Parameters (RDEP) — parent container. Replaces the retired
 * RDE parameter lookup modal (`cm-core/modal/rde-parameter-lookup`, divergence D-1).
 *
 * A System-level, single-record settings page: `RDEParametersGet(0)` is the only read, there is no OID,
 * no new-vs-existing distinction, no delete and no inquiry code. The guest RDE application reads the same
 * record anonymously (`GET form/options/0`), so every field here changes what RDE users see.
 *
 * Shell and save contract mirror Critical Care (`cm-form-header` / `cm-form-footer`); tabs are Alloy
 * `sympl-tabs` with the `si-alert-triangle` validity icon (Avoidable/Denied Days).
 *
 * Record lock: none. `RDE_Parameters` carries no `LockID` (legacy `ServerClasses.vb` `RDE_Parameters`, and
 * `FormDataLoad` never calls `HandleLockInfo`), and the System-level pre-navigation `lockCheck('RDEP', 1)`
 * always answers "Not Locked". Every exit path (Cancel / Save & close / pill "X" / route deactivation)
 * goes through the base `cleanupPage(this.theData.LockID)`, which is `undefined` here — i.e. a bare
 * `cleanupPage()`. That is correct for THIS form only: do not "fix" it to pass a lock id (CF-008), there
 * is none to pass. Two concurrent editors (another session or the legacy client) are last-write-wins, as in
 * legacy (PO Q-4, option A).
 */
@Component({
  standalone: true,
  selector: 'cm-app-rde-parameters',
  templateUrl: './rde-parameters.component.html',
  styleUrls: ['./rde-parameters.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    ParametersTabComponent,
    FieldHelpTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RdeParametersComponent
  extends ModuleComponent<RdeParametersData, RdeParametersStorageEntity>
  implements OnInit, AfterViewInit
{
  readonly testIds: Readonly<Record<string, string>> = RdeParametersTestIds;


  private readonly destroyRef = inject(DestroyRef);
  private readonly formDefinitionService = inject(FormDefinitionService);

  /** Template access to the tab keys / visible names. */
  protected readonly RdeParametersTabs = RdeParametersTabs;
  protected readonly tabNames = RDE_PARAMETERS_TAB_NAMES;
  protected readonly tabKeys = {
    parameters: RdeParametersTabs[RdeParametersTabs.Parameters],
    fieldHelp: RdeParametersTabs[RdeParametersTabs.FieldHelp],
  } as const;

  /** Help topic. The retired modal called `loadHelpDocument('')` (dead target); this key follows the
   * `<Function>_<LegacyFormName>` convention (`ClaimsManagement_ClaimsMgmt`, `RiskManagement_WorkersComp`).
   * Unverified against the help topic map — `HelpService` falls back to the help index when the topic is
   * not found, so a wrong key degrades to the index, never to an error. */
  protected readonly helpDocumentKey = 'RemoteDataEntryParameters_RDEParameters';

  /** Typed view of the base class's `theForm` (which `ModuleComponent` declares untyped). */
  public readonly rdeForm = this.theForm as unknown as FormGroup<RdeParametersForm>;

  constructor() {
    super(
      inject(AuthenticationService),
      inject(PatientService),
      inject(FormBuilder),
      inject(Router),
      inject(ActivatedRoute),
      inject(ToastrService),
      inject(BsModalService),
      inject(OpenitemsService),
      inject(CMValidators),
      inject(LockingService),
      inject(ChangeDetectorRef),
      inject(CoreService),
      inject(AccessLogService),
      inject(FieldRulesService),
      inject(LoaderService),
      inject(RulesService),
      inject(NgxSpinnerService),
      CMFunctionsTree.RdeParameters,
      inject(HelpService),
      inject(ToastNotificationService)
    );
    this.formName = 'RDEParameters';
  }

  public ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.RDEP;
    // CF-030: a System-level page has no <app-patheader>; drop any patient carried over from a prior form.
    this.patientService.clearPatient();
    this.theData = {};

    this.wireSectionDescriptions();

    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0);
    const route = this.moduleFunction
      .GetRouteParams(this.moduleFunction.DefaultRoute, this.functionCode, 0)
      .join('/');
    const fromStorage = this.getOrInitializePill({
      Name: this.careManagementFunctions?.getFavoriteListDataForItem(this.functionCode)?.DisplayName,
      Description: '',
      Route: route,
      componentKey,
    });
    this.updateMyFooter({ componentKey });

    // CF-005: the open-item pill "X" only emits; without this subscription it does nothing.
    this.openItemsService.pillCloseEvent
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: closePillEventData) => {
        if (event?.id === this.footerItemIndex) {
          this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
        }
      });

    const storedData = fromStorage ? this.getStoredData() : null;
    if (storedData?.formValue) {
      this.restoreFromStorage(storedData);
    } else {
      this.loadTheData();
    }
  }

  public override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    // sympl-tabs renders its header buttons asynchronously (web component), so the restore runs on the
    // next macrotask. A pill left with validation errors reopens on the first invalid tab; otherwise on the
    // tab the user was on (base setActiveTab, keyed by the stored `selectedTab`).
    timer(0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.submittedInvalid && this.invalidTabAndFields?.size > 0) {
          const firstInvalid = [RdeParametersTabs.Parameters, RdeParametersTabs.FieldHelp].find((tab) =>
            this.invalidTabAndFields.has(RdeParametersTabs[tab])
          );
          if (firstInvalid !== undefined) {
            this.selectTab(firstInvalid);
          }
        } else if (this.selectedTab) {
          this.setActiveTab();
        }
        this.cd.markForCheck();
      });
  }

  /** sympl-tabs emits `{ detail: { index, name } }`; the base handler reads an ngx-bootstrap `heading`. */
  public override onTabSelect(event: CustomEvent<{ index: number; name: string }>): void {
    super.onTabSelect(event);
    this.activeTabHeading = event?.detail?.name;
  }

  /** Load the singleton record (FormOID 0, as legacy `RDEParametersGet(0)`). */
  protected override loadTheData(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.formDefinitionService
      .getFormOptions(0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (parameters: RDEParameters) => {
          this.theData = this.normalizeLoadedParameters(parameters ?? {});
          this.onAssignedField(false);
          this.spinner?.hide();
          this.cd.markForCheck();
        },
        error: (err) => {
          this.spinner?.hide();
          this.handleError(err, 'Unable to load the Remote Data Entry Parameters.');
          this.cd.markForCheck();
        },
      });
  }

  /** Patch, Access-log on a fresh load (base), then re-apply the checkbox → description gating, which the
   * base `setInquiryMode` → `theForm.enable()` would otherwise undo. */
  protected override onAssignedField(fromStorage?: boolean): void {
    super.onAssignedField(fromStorage);
    this.syncSectionDescriptions();
  }

  /** Save (`saveAndClose = false`) and Save & close (`true`) share one method (common-layout-pattern §5). */
  public saveForm(saveAndClose: boolean = false): void {
    // The base cancelForm's "Save Changes" answer calls saveForm() with no argument while closeEvent is
    // still 'Cancel' — the user asked to leave, so that save closes too. Read it before beforeSave() resets
    // closeEvent to 'Save' (which it must: accessLogAdd turns any action into Cancel while it is 'Cancel').
    const closeAfterSave = saveAndClose || this.closeEvent === 'Cancel';
    this.beforeSave();
    this.cd.markForCheck();

    if (this.theForm.invalid) {
      this.processInvalidSave(RdeParametersTabs);
      return;
    }
    // No extra check when every section is unchecked (PO Q-3 / D-8, option A — same as legacy).
    this.submittedInvalid = false;

    const payload = this.buildPayload();
    this.theData = payload;
    // CF-034: post the audit row BEFORE the save call so Save & close's navigate cannot cancel it.
    const action = this.logAccessOnSave(payload);

    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.formDefinitionService
      .setRdeParameter(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.spinner?.hide();
          if (!response) {
            this.afterAccessLogSaveFailed();
            this.saveClicked = false;
            this.toastService.genericToast('Unable to save the Remote Data Entry Parameters.', '', 'error');
            this.cd.markForCheck();
            return;
          }
          this.afterAccessLoggedSave(action);
          if (!closeAfterSave) {
            this.theForm.markAsPristine();
            this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
            this.saveClicked = false;
          }
          // CF-004: all four arguments — the 4th must be `null` (not omitted) or the success toast is
          // swallowed. noAccessLog = true: the Modify row was already posted above. blockRedirection =
          // !closeAfterSave: the close branch runs cleanupPage(this.theData.LockID) — undefined here, see
          // the class comment — and navigates back.
          this.afterSuccessfulSave(true, !closeAfterSave, null, null);
          this.cd.markForCheck();
        },
        error: (err) => {
          this.spinner?.hide();
          this.afterAccessLogSaveFailed();
          this.saveClicked = false;
          this.handleError(err, 'Unable to save the Remote Data Entry Parameters.');
          this.cd.markForCheck();
        },
      });
  }

  /** Footer Cancel — base dirty-check (Unsaved Changes) → leavePage → cleanupPage (no lock, see class note). */
  public onFooterCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /**
   * The singleton always exists, so every save is a Modify of an existing record (audit matrix "Existing →
   * Save → Access, Modify"). The base picks Create whenever the DTO's OID is 0, and this DTO has no OID, so
   * it would log Create on every save — the retired modal's defect.
   */
  protected override logAccessOnSave(theData: RdeParametersData): AccessLogAction {
    const action = AccessLogAction.Modify;
    this.accessLogAdd(action, this.accessLog, this.functionCode, theData);
    return action;
  }

  /**
   * Audit identity for a System-level singleton: `GenericID '0'` (as the retired modal posted), no patient,
   * no encounter. The base derives those from `EventNo` / `PatientOID` / `EncounterOID || OID`, none of which
   * exist on `RDE_Parameters`, so the identity is supplied explicitly instead of posting `undefined`s.
   */
  /** AB#1778958: the RDE Parameters singleton always exists - opening it always writes its Access row (the identity
   * posted below always carries OID 0, which the base class would otherwise read as a new record). */
  protected override isNewAccessLogRecord(): boolean {
    return false;
  }

  public override accessLogAdd(
    action: AccessLogAction,
    accessLog: AccessLog,
    functionCode: MidasFunctions,
    _theData?: RdeParametersData,
    newRegName?: string,
    postAsNewEntry = false
  ): void {
    super.accessLogAdd(
      action,
      accessLog,
      functionCode,
      { OID: 0, EventNo: '0', PatientOID: 0, EncounterOID: 0 },
      newRegName,
      postAsNewEntry
    );
  }

  /** Reactive form — validators are legacy-verified: max 300 / 32 500 (designer `MaxLength`) and the
   * invalid-Cache-character check `HasInvalidCharacters` (RDEParameters.vb `FormDataSave`). Nothing is
   * mandatory (`SetMandatory(…, False)` on every control). The modal's `maxLength(250)` and
   * `noWhitespaceValidator()` are deliberately dropped: neither is a legacy rule. */
  protected override getReactiveForm(): UntypedFormGroup {
    const descriptionValidators = [
      Validators.maxLength(RDE_SECTION_DESCRIPTION_MAX_LENGTH),
      this.customValidators.noInvalidCacheCharacters(),
    ];
    const helpTextValidators = [
      Validators.maxLength(RDE_HELP_TEXT_MAX_LENGTH),
      this.customValidators.noInvalidCacheCharacters(),
    ];
    return new FormGroup<RdeParametersForm>({
      FacilityIsDictionary: new FormControl<boolean>(RDE_FACILITY_IS_DICTIONARY, { nonNullable: true }),
      RDERiskScreen: new FormControl<boolean>(false, { nonNullable: true }),
      RDERiskDescription: new FormControl<string>('', { nonNullable: true, validators: descriptionValidators }),
      RDEPatrelScreen: new FormControl<boolean>(false, { nonNullable: true }),
      RDEPatrelDescription: new FormControl<string>('', { nonNullable: true, validators: descriptionValidators }),
      RDEEmployeeScreen: new FormControl<boolean>(false, { nonNullable: true }),
      RDEEmployeeDescription: new FormControl<string>('', {
        nonNullable: true,
        validators: descriptionValidators,
      }),
      FacilityHelpText: new FormControl<string>('', { nonNullable: true, validators: helpTextValidators }),
      EventDateHelpText: new FormControl<string>('', { nonNullable: true, validators: helpTextValidators }),
      OccurredOnHelpText: new FormControl<string>('', { nonNullable: true, validators: helpTextValidators }),
      RDEGeneralInstructions: new FormControl<string>('', { nonNullable: true, validators: helpTextValidators }),
    }) as unknown as UntypedFormGroup;
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return getRdeParametersTabReference();
  }

  /** No arrays, no derived members to strip — the payload is built in buildPayload(). */
  protected cleanUpForm(): void {}

  protected getDataToStore(): RdeParametersStorageEntity {
    return {
      formValue: this.rdeForm.getRawValue(),
      selectedTab: this.selectedTab,
    };
  }

  protected override assignDataFromStorage(storedData: RdeParametersStorageEntity): void {
    this.theData = { ...(storedData?.formValue ?? {}) };
    this.rdeForm.patchValue(this.theData);
    this.syncSectionDescriptions();
  }

  /** Pill restore — the base fields beforeOnInit would restore, then this form's own state. */
  private restoreFromStorage(storedData: RdeParametersStorageEntity): void {
    this.AccessLogID = storedData.accessLogID;
    this.submittedInvalid = storedData.submittedInvalid;
    this.isDirty = storedData.isDirty;
    this.invalidTabAndFields = storedData.invalidTabAndFields ?? new Map<string, Set<string>>();
    this.selectedTab = storedData.selectedTab;
    this.assignDataFromStorage(storedData);
    if (this.isDirty) {
      this.theForm.markAsDirty();
    }
    this.cd.markForCheck();
  }

  /**
   * The save payload. `getRawValue()`, not `.value`: a description is disabled while its section is
   * unchecked but legacy still persists it (`RDEParameters.vb` sets every member unconditionally) — `.value`
   * would drop it and blank the stored text (CF-018). `FacilityIsDictionary` is always sent as Dictionary
   * lookup (the option is retired, PO 2026-10-15). `RDEEmployeeDescription` is the Employee Health
   * description added by the backend story (D-4).
   */
  private buildPayload(): RdeParametersData {
    const raw = this.rdeForm.getRawValue();
    return { ...raw, FacilityIsDictionary: RDE_FACILITY_IS_DICTIONARY };
  }

  /** Facility lookup style is fixed to Dictionary lookup (PO 2026-10-15), whatever was stored before. */
  private normalizeLoadedParameters(parameters: RDEParameters): RdeParametersData {
    return {
      ...parameters,
      FacilityIsDictionary: RDE_FACILITY_IS_DICTIONARY,
      RDERiskScreen: parameters.RDERiskScreen === true,
      RDEPatrelScreen: parameters.RDEPatrelScreen === true,
      RDEEmployeeScreen: parameters.RDEEmployeeScreen === true,
      RDERiskDescription: parameters.RDERiskDescription ?? '',
      RDEPatrelDescription: parameters.RDEPatrelDescription ?? '',
      RDEEmployeeDescription: parameters.RDEEmployeeDescription ?? '',
      FacilityHelpText: parameters.FacilityHelpText ?? '',
      EventDateHelpText: parameters.EventDateHelpText ?? '',
      OccurredOnHelpText: parameters.OccurredOnHelpText ?? '',
      RDEGeneralInstructions: parameters.RDEGeneralInstructions ?? '',
    };
  }

  /** Checkbox → description: disable (never clear) while unchecked, matching legacy read-only. */
  private wireSectionDescriptions(): void {
    RDE_SECTION_DESCRIPTION_PAIRS.forEach(({ screen, description }) => {
      this.rdeForm.controls[screen].valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((checked) => this.setDescriptionState(description, checked));
    });
  }

  /** Re-apply every pair's enabled state from the current checkbox values. */
  private syncSectionDescriptions(): void {
    RDE_SECTION_DESCRIPTION_PAIRS.forEach(({ screen, description }) =>
      this.setDescriptionState(description, this.rdeForm.controls[screen].value)
    );
  }

  private setDescriptionState(
    description: (typeof RDE_SECTION_DESCRIPTION_PAIRS)[number]['description'],
    enabled: boolean
  ): void {
    const control = this.rdeForm.controls[description];
    if (enabled && control.disabled) {
      control.enable({ emitEvent: false });
    } else if (!enabled && control.enabled) {
      control.disable({ emitEvent: false });
    }
    this.cd.markForCheck();
  }
}
