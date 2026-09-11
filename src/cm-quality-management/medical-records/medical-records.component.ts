import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  AsyncValidatorFn,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap, take, tap } from 'rxjs/operators';

import {
  AccessLogAction,
  BaseField,
  BaseFieldTypes,
  DictFilter,
  DictTerm,
  Focus,
  FocusFocusField,
  MidasFunctions,
} from 'projects/cm-midas-api';

import { constantRDE } from 'src/cm-core/classes/constant';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { FormFooterComponent } from 'src/cm-core/layout/form-footer/form-footer.component';

import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MedicalRecordsStorageEntity, MedicalRecordsTabs } from 'src/cm-model/medical-records';

import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { MedicalRecordsService } from 'src/cm-services/qm/medical-records.service';

import { CriteriaGridComponent } from './criteria-grid/criteria-grid.component';
import { buildValuesForRow, responseKind, selectedTerms } from './criteria-field';
import { MedicalRecordsTestIds } from './medical-records.testids';

/**
 * Medical Records (MRE / MRI) — legacy `Quality/MedRecQA.vb` (extends `FieldProcessingBaseForm`).
 *
 * Single screen, no tabs, and NO User Fields tab: `ServerClasses.Focus` carries no `ExtScreenID` /
 * `Extended` member, so there is no extended screen to coordinate (user-fields-pattern.md N/A).
 *
 * FeatureLevel.Episode with a `formOID` in the key — the record is identified by the pair
 * (focus DEFINITION OID = the "Structure", focus RECORD OID = EpisodeOID), exactly like the three
 * Focus-family entries in `care-management-functions.ts`, whose 5-part `GetPillKey` /
 * 6-element `GetRouteParams` shape this form reuses. Lock globref is `MIDFOC`.
 *
 * **Why the `record/*` (FocusSet) endpoints and not the modern UserForm path** that
 * `focus-entry.component.ts` uses: legacy `FormDataSave` persists through
 * `MidasObj.Server.FocusSet(mFoc, True, False, 0)` — the `True` is the MRQA discriminator, and it
 * exists on no other setter. A MedicalRecords save routed through `UserFormDataSet` would be filed as the
 * wrong focus type: a *successful* save the legacy WinForms client cannot see (CF-027).
 *
 * The dynamic criteria panel is rendered by `CriteriaGridComponent` rather than by
 * `cm-tab-user-fields`, because that renderer is Formly-driven off a `UserFormForm.RootField` tree
 * while `Focus` exposes a FLAT `Fields()` array of `Focus_FocusField`. The per-row read/write contract
 * lives in `criteria-field.ts` so the renderer and the save encoder cannot drift apart.
 *
 * Subscriptions still use the inherited `subSink` rather than `takeUntilDestroyed()`: `ModuleComponent`
 * owns the `subSink` and tears it down in its own `ngOnDestroy`, and the approved Microbiology module
 * follows the same convention. Every other Angular 21 pattern (standalone, signals, `inject()`,
 * `viewChild()`, control flow, OnPush) is used.
 */
@Component({
  standalone: true,
  selector: 'cm-app-medical-records',
  imports: [CommonModule, NgxSpinnerModule, CmCoreModule, FormHeaderComponent, FormFooterComponent, CriteriaGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './medical-records.component.html',
  styleUrls: ['./medical-records.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedicalRecordsComponent
  extends ModuleComponent<Focus, MedicalRecordsStorageEntity>
  implements OnInit, AfterViewInit
{
  // Injected with inject() rather than through the constructor: the 22-argument `super()` call fixes
  // the shape of the constructor parameter list, so anything the base class does not need goes here.
  public commonPropertiesService = inject(CommonPropertiesService);
  private medicalRecordsService = inject(MedicalRecordsService);

  /** the single reactive form (header fields + the Fields FormArray for the criteria panel). */
  public medicalRecordsForm: UntypedFormGroup;
  /** the loaded focus record (also assigned to base `theData`). */
  public medicalRecords: Focus;

  /** focus DEFINITION OID — the "Structure". Route `:FocusOID`, and the `formOID` slot of the pill key. */
  public readonly formOID = signal(0);
  /** focus RECORD OID. 0 until the first save, then adopted from `Focus_SetResult.EpisodeOID`. */
  public readonly recordOID = signal(0);

  /** the definition name, shown as the page title and as the Qualifying Criteria modal subtitle. */
  public readonly focusName = signal('');
  /** qualifying-criteria text. Legacy enables `btnQualifyCriteria` on exactly `<> String.Empty`. */
  public readonly qualifyingCriteria = signal('');

  /** true until a Structure is chosen on a brand-new record: legacy `LoadCase` leaves ONLY `dicFocus`
   *  editable (date / ID / service / location / comments read-only, `chkCompleted.Enabled = False`). */
  public readonly awaitingStructure = signal(false);

  /** the loaded criteria definitions, in server order, handed to the criteria grid. */
  public readonly criteriaFields = signal<Array<FocusFocusField>>([]);

  /** mirrors the base class's plain `isInquiryMode` so the OnPush template re-renders when the
   *  read-only decision changes after load (lock contention flips it mid-flight). */
  public readonly isInquiry = signal(false);

  /** true once the form exists and the first load has settled — gates the whole body so the spinner,
   *  not a half-built form, is what the user sees while loading. */
  public readonly moduleInitialized = signal(false);

  /** page title. Fixed: the chosen Structure names the card heading, not the page. */
  public readonly pageTitle = 'Medical Records';

  /** Delete is offered only on a SAVED record in entry mode: there is nothing to delete before the
   *  first save, and MRI is read-only by definition (AC 7.1). */
  public readonly canDelete = computed(() => this.recordOID() > 0 && this.formOID() > 0 && !this.isInquiry());

  /** legacy enables `btnQualifyCriteria` on exactly `mFoc.QualifyingCriteria <> String.Empty`. */
  public readonly hasQualifyingCriteria = computed(() => this.qualifyingCriteria().trim().length > 0);

  /** Focus ID as loaded, so the duplicate check is skipped when the user did not change it
   *  (legacy `txtFocusID_Validating` compares against `txtFocusID.Tag`). */
  public originalFocusID = '';

  /** dictionary ids, held as fields so the template never inlines a literal (CF-015).
   *  These must be DictionaryEnum KEY names (e.g. 'FocusCriteriaDefn'), NOT the cm-midas-api
   *  Dictionary value strings (e.g. 'FocusCriteriaDefn_27'): cm-dictionary resolves via
   *  DictionaryEnum[this.dictionary] which is a key lookup, not a reverse-value lookup. */
  public readonly structureDictionary = 'FocusCriteriaDefn';
  public readonly structureFilter: DictFilter = DictFilter.FocusLookup;
  public readonly serviceDictionary = 'Services';
  public readonly locationDictionary = 'Locations';
  public readonly defaultDictFilter: DictFilter = DictFilter.DefaultValue;

  /** Structure lookup filter — `MedRecQA.vb:519` sets
   *  `dicFocus.FilterParameter = "E^" & MidasObj.CurrentUser.OID.ToString & "^M"` in `FormDataLoad`
   *  (the `Nothing` in the designer at :192 is only the design-time default). Without it the lookup
   *  offers EVERY focus definition instead of the Encounter-level Med Rec ones this user may use
   *  (AC 2.1 / 2.2): `E` = Encounter level, the OID scopes to the user, `M` = Med Rec. */
  public readonly structureFilterParameter = `E^${this.commonPropertiesService?.getMidasUser()?.OID ?? 0}^M`;

  /** `MaxLength = 32500` on `wpComments` (MedRecQA.vb:355). */
  public readonly commentsMaxLength = 32500;
  /** `MaxLength = 25` on `txtFocusID` (MedRecQA.vb:393) — NOT 30, and NOT mandatory. */
  public readonly focusIDMaxLength = 25;

  public readonly testIds = MedicalRecordsTestIds;

  /** the shared "* indicates a required field" legend (same source the approved modules use). */
  public readonly asterisksMessage = constantRDE?.asterisksMessage;

  /** CPT copyright notice shown in the footer (mirrors the QM siblings). */
  public override cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  constructor(
    protected override authenticationService: AuthenticationService,
    public override patientService: PatientService,
    protected override fb: UntypedFormBuilder,
    protected override router: Router,
    protected override route: ActivatedRoute,
    protected override toastr: ToastrService,
    protected override modalService: BsModalService,
    protected override openItemsService: OpenitemsService,
    protected override customValidators: CMValidators,
    protected override lockingService: LockingService,
    protected override cd: ChangeDetectorRef,
    protected override coreService: CoreService,
    protected override accesslogService: AccessLogService,
    protected override fieldRulesService: FieldRulesService,
    protected override loaderService: LoaderService,
    protected override rulesService: RulesService,
    protected override spinner: NgxSpinnerService,
    protected override helpService: HelpService,
    protected override toastService: ToastNotificationService,
    protected override uiControlComponentService: UIControlComponentService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService,
      null,
      uiControlComponentService
    );
    this.moduleFunction = this.careManagementFunctions?.getFunctionFromFunctionCode(MidasFunctions.MRE);
  }

  // --- lifecycle ----------------------------------------------------------------------------------
  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.medicalRecordsForm = this.getDefaultForm();
    this.theForm = this.medicalRecordsForm;

    // Route params from the snapshot (this app does NOT use withComponentInputBinding).
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.formOID.set(Number(this.route.snapshot.paramMap.get('FocusOID')));
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.recordOID.set(this.episodeOID);
    this.isInquiryMode = this.functionCode === MidasFunctions.MRI;
    this.isInquiry.set(this.isInquiryMode);
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);

    this.storageKey = `${this.functionCode}_${this.patientOID}_${this.encounterOID}_${this.formOID()}_${this.episodeOID}`;

    // Release the lock when THIS form's pill "X" is clicked (CF-005) and on bulk close-all.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe(
      (event: { id?: number; closeDirtyForm?: boolean }) => {
        if (event?.id === this.footerItemIndex) {
          this.cancelForm(this.medicalRecordsForm, this.theData, this.accessLog, event.closeDirtyForm);
        }
      }
    );
    this.subSink.sink = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });

    this.getSecureComments();
    this.initializePageTracking();
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit(this.medicalRecordsForm, this.medicalRecords);
  }

  /** Footer-pill registration + restore, using the Focus-family 5-part pill key (formOID-bearing). */
  protected override initializePageTracking(): void {
    const moduleFunction = CMFunctionsTree.MedicalRecords;
    const componentKey = moduleFunction.GetPillKey(
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID()
    );
    const route = moduleFunction.DefaultRoute + componentKey.split('|').join('/');
    const pillParams = {
      Name: this.careManagementFunctions?.getFavoriteListDataForItem(this.functionCode)?.DisplayName ?? 'Medical Records',
      Description: '',
      Route: route,
      componentKey,
    };

    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.isInquiry.set(this.isInquiryMode);
        this.patientOID = storedData.patientOID ?? this.patientOID;
        this.encounterOID = storedData.encounterOID ?? this.encounterOID;
        this.formOID.set(storedData.formOID ?? this.formOID());
        this.episodeOID = storedData.episodeOID ?? this.episodeOID;
        this.recordOID.set(this.episodeOID);
        this.medicalRecords = storedData.theData;
        this.theData = this.medicalRecords;
        this.focusName.set(storedData.focusName ?? '');
        this.qualifyingCriteria.set(storedData.qualifyingCriteria ?? '');
        this.originalFocusID = storedData.originalFocusID ?? '';
        this.AccessLogID = storedData.accessLogID;
        this.submittedInvalid = storedData.submittedInvalid;
        this.isDirty = storedData.isDirty;
        this.secureComments = storedData.secureComments ?? this.secureComments;
        this.secureOverride = storedData.secureOverride ?? this.secureOverride;
        this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
        if (storedData.patient) {
          this.patient = storedData.patient;
          this.patientService.setPatient(this.patient);
        }
        const desc = this.patient?.Info?.Name ? this.patient.Info.Name.replace(',', ', ') : '';
        this.updateMyFooter({ componentKey, description: desc });
        this.assignFields(true);
        this.moduleInitialized.set(true);
        this.spinner.hide();
      }
      return;
    }

    this.updateMyFooter({ componentKey });
    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    // Three-way entry gate. The two OIDs are independent, and every combination is a real entry point
    // (AC 1.2 / 1.5):
    //   record OID > 0                  -> an existing assessment. Load it. The definition OID is
    //                                      whatever the record says it is, so a worklist link that
    //                                      carries only the record OID still resolves.
    //   record OID 0, definition OID >0 -> "new assessment of THIS structure", launched from the
    //                                      home-page focus hyperlink. Pull the definition's criteria
    //                                      and freeze the Structure lookup.
    //   both 0                          -> a blank new assessment: only the Structure lookup is live.
    if (this.recordOID() > 0) {
      this.loadMedicalRecords(this.formOID(), this.recordOID(), false);
      return;
    }
    if (this.formOID() > 0) {
      // Create is audited when the blank assessment OPENS, not only when it first saves (AC 9.1) —
      // opening the form is the event the legacy client logs.
      this.logCreateOnOpen();
      this.loadMedicalRecords(this.formOID(), 0, true);
      return;
    }
    this.awaitingStructure.set(true);
    this.medicalRecords = {} as Focus;
    this.theData = this.medicalRecords;
    this.applyStructureGate();
    this.logCreateOnOpen();
    this.moduleInitialized.set(true);
    this.spinner.hide();
    this.cd.markForCheck();
  }

  /** loads patient demographics and populates the patient header strip. */
  public getPatientFromDB(): void {
    this.subSink.sink = this.patientService.getPatDemo(this.patientOID, this.encounterOID).subscribe(
      (response) => {
        this.patient = response;
        if (this.patient?.Info) {
          this.patient.Info.EpisodeOID = this.episodeOID;
        }
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          desc = this.patient.Info.Name ? this.patient.Info.Name.replace(',', ', ') : '';
          encStartDate = this.patient.Info.EncStartDate ?? '';
          encType = this.patient.Info.EncType ?? '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** loadMedicalRecords — legacy `LoadMedRecQA(nFocOID, EpOID)`.
   * @param focusOID the focus DEFINITION OID (Structure)
   * @param episodeOID the focus RECORD OID (0 when pulling a new record's criteria)
   * @param seedDateFromEncounter true only on the `dicFocus_Validated` path, where legacy seeds the
   *        date box from the encounter start date
   */
  public loadMedicalRecords(focusOID: number, episodeOID: number, seedDateFromEncounter: boolean): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.medicalRecordsService
      .getMedicalRecords(this.patientOID, this.encounterOID, episodeOID, focusOID, this.functionCode)
      .subscribe(
        (record) => {
          this.medicalRecords = record ?? ({} as Focus);
          this.theData = this.medicalRecords;
          this.formOID.set(this.medicalRecords.FocusOID || focusOID);
          this.recordOID.set(this.medicalRecords.EpisodeOID || episodeOID);
          this.episodeOID = this.recordOID();
          this.focusName.set(this.medicalRecords.FocusName ?? this.focusName());
          this.qualifyingCriteria.set(this.medicalRecords.QualifyingCriteria ?? '');
          this.awaitingStructure.set(false);
          this.assignFields(false);
          if (seedDateFromEncounter && !this.medicalRecordsForm.get('DateOfFocus')?.value) {
            this.medicalRecordsForm.get('DateOfFocus')?.setValue(this.patient?.Info?.EncStartDate ?? '');
            this.medicalRecordsForm.get('DateOfFocus')?.markAsDirty();
          }
          this.moduleInitialized.set(true);
          this.spinner.hide();
          this.cd.detectChanges();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** onAssignedField — grow the Fields FormArray to the loaded criteria count BEFORE patching (CF-016),
   *  patch the header fields, then gate inquiry/read-only and announce lock contention. */
  protected override onAssignedField(fromStorage?: boolean): void {
    // Contention announced, not silently degraded: discriminated on LockMessage, which is the member
    // the server populates when the lock is held elsewhere. LockID 0 is NOT the signal — a brand-new
    // record legitimately has no lock, and the legacy WinForms client sharing the ^MIDFOC globref can
    // hold the lock while returning a LockID of its own (CF-024).
    const contended = !!this.theData?.LockMessage && this.functionCode !== MidasFunctions.MRI;

    this.buildFieldRows(this.medicalRecords?.Fields ?? []);
    this.criteriaFields.set(this.medicalRecords?.Fields ?? []);

    this.medicalRecordsForm.patchValue(
      {
        Structure: this.formOID()
          ? ({ Name: this.focusName(), OID: this.formOID() } as DictTerm)
          : this.emptyDictEntry,
        DateOfFocus: this.medicalRecords?.DateOfFocus ?? '',
        FocusIDNumber: this.medicalRecords?.FocusIDNumber ?? '',
        Service: this.medicalRecords?.Service ?? null,
        Location: this.medicalRecords?.Location ?? null,
        Comments: this.medicalRecords?.Comments ?? '',
        Completed: this.medicalRecords?.Completed ?? false,
      },
      { emitEvent: false }
    );
    this.originalFocusID = this.medicalRecords?.FocusIDNumber ?? '';

    if (contended && !fromStorage) {
      // The shared record-locked prompt, not a bare info box: it offers "Open as Read-Only" on an
      // existing record and leaves the page when the user declines (AC 5.2-5.4). It decides "is this
      // new?" from `formdata.OID`, which `Focus` does not carry — record identity is the EpisodeOID —
      // so the record OID is shimmed in.
      this.showRecordLockedOnLoadMessage({ ...this.medicalRecords, OID: this.recordOID() } as Focus);
      this.isInquiryMode = true;
      this.isInquiry.set(true);
    }

    if (this.isInquiryMode) {
      this.medicalRecordsForm.disable({ emitEvent: false });
      if (this.theData?.LockID) {
        this.lockingService.removeLock(this.theData.LockID);
      }
    } else {
      // Structure is chosen once and then frozen (legacy makes dicFocus read-only after the load).
      this.medicalRecordsForm.get('Structure')?.disable({ emitEvent: false });
    }

    this.setFormStatus();
    if (!fromStorage && this.recordOID() !== 0) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.medicalRecords);
    }
  }

  // --- form ---------------------------------------------------------------------------------------
  /** the single reactive form. Legacy's COMPLETE mandatory set is Structure (`dicFocus`) and Date
   *  (`datDate`) — every other control is `SetMandatory(…, False)`, including the Focus ID (which the
   *  engg-task incorrectly listed as required with maxLength 30; legacy is optional / MaxLength 25). */
  private getDefaultForm(): UntypedFormGroup {
    const cv = this.customValidators;
    return this.fb.group({
      // Seeded with the empty dict entry, not null: `dictionaryRequiredValidator` flags a DictTerm
      // whose OID is 0 and returns null for a falsy value, so a null seed would leave the ONE
      // mandatory lookup on the form silently optional until the user touched it (AC 6.1). Same seed
      // convention as the approved cm-microbiology organisms rows.
      Structure: [this.emptyDictEntry, [cv.dictionaryRequiredValidator()]],
      DateOfFocus: ['', [Validators.required, cv.dateSyntaxValidator('Date')]],
      FocusIDNumber: [
        '',
        {
          validators: [Validators.maxLength(this.focusIDMaxLength), cv.noInvalidCacheCharacters()],
          asyncValidators: [this.duplicateFocusIDValidator()],
          updateOn: 'blur',
        },
      ],
      Service: [null],
      Location: [null],
      Comments: ['', [cv.noInvalidCacheCharacters()]],
      Completed: [false],
      Fields: this.fb.array([]),
    });
  }

  public get fieldsArray(): UntypedFormArray {
    return this.medicalRecordsForm.get('Fields') as UntypedFormArray;
  }

  /** rowGroup — typed accessor so the template never needs a cast.
   * @param index the criteria row index
   */
  public rowGroup(index: number): UntypedFormGroup {
    return this.fieldsArray.at(index) as UntypedFormGroup;
  }

  /** buildFieldRows — one FormGroup per loaded criterion, in index order. The server contract is
   *  positional (`mFoc.Fields(i).Field = bf(i)`), so rows are NEVER reordered or filtered.
   * @param fields the loaded `Focus.Fields` array
   */
  private buildFieldRows(fields: Array<FocusFocusField>): void {
    const arr = this.fieldsArray;
    while (arr.length > 0) {
      arr.removeAt(0);
    }
    const cv = this.customValidators;
    for (const row of fields) {
      const kind = responseKind(row?.Field);
      const values = row?.Field?.Values ?? [];
      const label = row?.Field?.Label;
      // The criterion definition owns its own mandatory / read-only state (`BaseField.Mandatory`,
      // `BaseField.ReadOnly`) — the form-level required set is Structure + Date ONLY, so a required
      // criterion must be enforced per row rather than assumed.
      const isMandatory = !!row?.Field?.Mandatory && kind !== 'literal' && kind !== 'unsupported';
      const multiValidators: ValidatorFn[] = [];
      if (kind === 'multi') {
        multiValidators.push(this.noDuplicateTermsValidator());
        if (isMandatory) {
          multiValidators.push(Validators.required);
        }
      }

      // Format validators mirror FieldProcessingBaseForm's per-type FieldValidator / DateTextBox /
      // TimeTextbox checks (FieldProcessingBaseForm.vb:2535-2683, 3288-3420): legacy blocks on blur
      // with a revert-and-message-box; here the same rule blocks SAVE with an inline message, the
      // same way every other criterion validator in this row already displays.
      const responseValidators: ValidatorFn[] = [];
      if (isMandatory && kind !== 'lookup') {
        responseValidators.push(Validators.required);
      }
      if (kind === 'numeric') {
        responseValidators.push(
          row?.Field?.FieldType === BaseFieldTypes.NonNegitiveNumeric ? cv.nonNegativeNumeric() : cv.validNumber()
        );
      }
      if (kind === 'date' || kind === 'datetime') {
        responseValidators.push(cv.dateSyntaxValidator(label));
      }
      if (kind === 'time') {
        responseValidators.push(cv.validateTime());
      }
      if (kind === 'text') {
        responseValidators.push(cv.noInvalidCacheCharacters());
      }

      // Response2 only ever carries the time half of a CombinedDateTime. Legacy marks BOTH halves
      // mandatory when the criterion is (FieldProcessingBaseForm.vb:4056-4114) — Response alone was
      // enforcing it before.
      const response2Validators: ValidatorFn[] = [];
      if (kind === 'datetime') {
        response2Validators.push(cv.validateTime());
        if (isMandatory) {
          response2Validators.push(Validators.required);
        }
      }

      const group = this.fb.group({
        // Response holds the scalar/internal value; ResponseTerm holds a DictTerm for lookups;
        // Response2 holds the time half of a CombinedDateTime.
        Response: [
          kind === 'checkbox' ? (values[0]?.Name ?? '').toUpperCase() === 'Y' : (values[0]?.Name ?? ''),
          responseValidators,
        ],
        Response2: [values[1]?.Name ?? '', response2Validators],
        ResponseTerm: [
          values[0]?.OID ? ({ Name: values[0]?.Name, OID: values[0]?.OID } as DictTerm) : null,
          isMandatory && kind === 'lookup' ? [this.customValidators.dictionaryRequiredValidator()] : [],
        ],
        // ResponseTerms mirrors the multi-select control's chosen terms. The control itself registers
        // its FormArray on the ROOT form (see criteria-field#multiArrayName), so the row keeps its own
        // copy and the save encoder stays a pure row-group read.
        ResponseTerms: [kind === 'multi' ? selectedTerms(values) : [], multiValidators],
        Provider: [row?.Provider?.OID ? row.Provider : null],
      });
      if (row?.Field?.ReadOnly) {
        group.disable({ emitEvent: false });
      }
      arr.push(group);
    }
  }

  /** noDuplicateTermsValidator rejects the same dictionary term chosen twice in one multi criterion.
   *  Shares the `duplicates` error key with `CMValidators.noDuplicateValidator` so the shared message
   *  ("Duplicate entries found") is what the row shows; that validator reads the multi control's own row
   *  shape, while this one reads the flattened terms the row keeps. */
  private noDuplicateTermsValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const oids = ((control?.value as Array<DictTerm>) ?? []).map((term) => term?.OID).filter((oid) => !!oid);
      return new Set(oids).size === oids.length ? null : { duplicates: true };
    };
  }

  /** onCompletedToggled bridges the non-CVA `sympl-toggle` onto the Completed control.
   * @param event the sympl-toggle CustomEvent
   */
  public onCompletedToggled(event: CustomEvent<boolean | string>): void {
    const control = this.medicalRecordsForm.get('Completed');
    const detail = event?.detail;
    const value = typeof detail === 'string' ? detail === 'true' : !!detail;
    if (control?.value === value) {
      return;
    }
    control?.setValue(value);
    control?.markAsDirty();
  }

  /** openCriterionInstruction — legacy right-click "Display Criterion Instruction", which calls
   *  `DisplayFocusFieldHelp(mFoc.FocusName, fp.BaseField.Label, mFoc.Fields(idx).HelpText)`.
   * @param index the criteria row index
   */
  public openCriterionInstruction(index: number): void {
    const row = this.medicalRecords?.Fields?.[index];
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        title: this.focusName(),
        subTitle: row?.Field?.Label,
        detailText: row?.HelpText,
        showHelpButton: false,
      },
      'criterion-instruction'
    );
    const detailMessageRef = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (detailMessageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** onResponseBlur runs the criterion's server-side special validation.
   *  Legacy fires `FocusFieldValidate` on BLUR only (never at save time), and only when the criterion
   *  carries `FieldValidation` and the control is non-empty — D-8 resolved from
   *  `FieldProcessingBaseForm`'s validating handler, not from the save path.
   * @param index the criteria row index
   */
  public onResponseBlur(index: number): void {
    const row = this.medicalRecords?.Fields?.[index];
    if (!row?.FieldValidation || this.isInquiryMode) {
      return;
    }
    const group = this.rowGroup(index);
    const raw = group?.get('Response')?.value;
    const value = typeof raw === 'string' ? raw : '';
    if (!value) {
      return;
    }
    this.subSink.sink = this.medicalRecordsService
      .validateField(this.medicalRecords?.WorkID ?? 0, row.Field?.FieldID ?? 0, value)
      .subscribe((result) => {
        if (result?.Error) {
          this.openMessage(
            'Medical Records',
            result.ErrorMessage || 'The entered value is not valid for this criterion.',
            MessageIcon.warning
          );
          group?.get('Response')?.setValue(result?.Value ?? '');
        } else if (result?.Value !== undefined && result?.Value !== null && result.Value !== value) {
          // The server may normalise the value (legacy writes the returned value back to the control).
          group?.get('Response')?.setValue(result.Value);
        }
        this.cd.markForCheck();
      });
  }

  // --- structure choice / new-record gating -------------------------------------------------------
  /** applyStructureGate — legacy `LoadCase` new-record branch: only `dicFocus` is editable. */
  private applyStructureGate(): void {
    const gated = ['DateOfFocus', 'FocusIDNumber', 'Service', 'Location', 'Comments', 'Completed'];
    for (const name of gated) {
      this.medicalRecordsForm.get(name)?.disable({ emitEvent: false });
    }
    if (this.isInquiryMode) {
      this.medicalRecordsForm.get('Structure')?.disable({ emitEvent: false });
    } else {
      this.medicalRecordsForm.get('Structure')?.enable({ emitEvent: false });
    }
  }

  /** onStructureChosen — legacy `dicFocus_Validated`: ignore when nothing chosen or read-only, then
   *  load the chosen definition's criteria (record OID 0) and seed the date from the encounter start. */
  public onStructureChosen(): void {
    if (this.isInquiryMode || !this.awaitingStructure()) {
      return;
    }
    const term = this.medicalRecordsForm.get('Structure')?.value as DictTerm;
    if (!term?.OID) {
      return;
    }
    for (const name of ['DateOfFocus', 'FocusIDNumber', 'Service', 'Location', 'Comments', 'Completed']) {
      this.medicalRecordsForm.get(name)?.enable({ emitEvent: false });
    }
    this.formOID.set(term.OID);
    this.focusName.set(term.Name ?? '');
    this.loadMedicalRecords(term.OID, 0, true);
    this.medicalRecordsForm.markAsDirty();
  }

  /** onDateBlur — legacy `datDate_Validated` auto-assigns the Focus ID when the box is still empty. */
  public onDateBlur(): void {
    const dateControl = this.medicalRecordsForm.get('DateOfFocus');
    const idControl = this.medicalRecordsForm.get('FocusIDNumber');
    if (this.isInquiryMode || idControl?.disabled || !dateControl?.value || idControl?.value) {
      return;
    }
    this.subSink.sink = this.medicalRecordsService.autoAssignFocusID(dateControl.value as string).subscribe((assigned) => {
      if (assigned) {
        idControl?.setValue(assigned);
        this.originalFocusID = assigned;
        idControl?.markAsDirty();
        this.cd.markForCheck();
      }
    });
  }

  /** duplicateFocusIDValidator — legacy `txtFocusID_Validating`: uppercase, skip when unchanged from
   *  the loaded value, and reject with the legacy message when the server says the ID is taken.
   *
   *  The rejected value is LEFT IN THE BOX rather than blanked, and the error message tells the user
   *  what to do about it (AC 2.7): silently reverting would hide which ID collided, and clearing the
   *  box would throw away a value the user may want to edit by one character. */
  private duplicateFocusIDValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const raw = (control?.value as string) ?? '';
      const value = raw.toUpperCase();
      if (!value || value === (this.originalFocusID ?? '').toUpperCase()) {
        return of(null);
      }
      if (raw !== value) {
        control.setValue(value, { emitEvent: false });
      }
      return this.medicalRecordsService.checkForDuplicateFocusID(value, this.formOID(), this.recordOID()).pipe(
        take(1),
        map((isDuplicate) =>
          isDuplicate
            ? { duplicateFocusID: 'ID already assigned.' }
            : null
        ),
        catchError(() => of(null))
      );
    };
  }

  // --- comments -----------------------------------------------------------------------------------
  /** getSecureComments resolves the ESCM override right and the per-field secure flag.
   *  The legacy field id is DERIVED as `<ServerClasses class>.<field>` and is set explicitly at
   *  `MedRecQA.vb:357` — `wpComments.SecureCommentFieldName = "MedRecQAFocus.Comments"`. */
  private getSecureComments(): void {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService?.getSecureComment('MEDRECQAFOCUS.COMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
        this.cd.markForCheck();
      },
      error: (err) => console.log(err),
    });
  }

  // --- tools bar ----------------------------------------------------------------------------------
  /** openQualifyingCriteria — legacy `btnQualifyCriteria_Click` / `DisplayQualifyingCriteria`.
   *  Enabled on exactly `mFoc.QualifyingCriteria <> String.Empty`. */
  public openQualifyingCriteria(): void {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        title: 'Qualifying Criteria',
        subTitle: this.focusName(),
        detailText: this.qualifyingCriteria(),
        showHelpButton: false,
      },
      'qualifying-criteria'
    );
    const detailMessageRef = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (detailMessageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  // --- delete -------------------------------------------------------------------------------------
  /** deleteMedicalRecords — AC 7.1-7.4. Confirm first, then release the lock, delete, audit, and leave.
   *  Modelled on `focus-entry.deleteFocusEntry()`, which drives the same `FocusDelete` endpoint. */
  public deleteMedicalRecords(): void {
    if (!this.canDelete()) {
      return;
    }
    this.subSink.sink = this.showMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this Medical Records assessment?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(
        take(1),
        switchMap(() => this.deleteModalActions())
      )
      .subscribe(
        () => {},
        (err: HttpErrorResponse) => this.showDeleteError(err.statusText)
      );
  }

  /** deleteModalActions runs the delete only when the confirm modal came back with the Delete choice;
   *  anything else (Cancel, dismiss) leaves the record untouched. */
  private deleteModalActions(): Observable<boolean> {
    if (!this.saveWarningRef?.content?.formsaved) {
      this.closeEvent = null;
      return of(false);
    }
    if (this.saveWarningRef.content.value !== 'delete') {
      return of(false);
    }
    // The lock goes back before the delete: FocusSet/FocusDelete have no SaveOnly, so the client owns
    // every lock release, and a deleted record with a dangling ^MIDFOC lock is unopenable.
    this.lockingService.removeLock(this.theData?.LockID);
    return this.medicalRecordsService.deleteMedicalRecords(this.formOID(), this.recordOID()).pipe(
      tap((deleted) => {
        if (!deleted) {
          this.showDeleteError('Error deleting Medical Records assessment');
          return;
        }
        this.toastService.genericToast('Medical Records assessment deleted', '', 'success');
        this.cleanupPage();
        this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.theData);
        this.router.navigate([this.getReturnRoute()]);
      }),
      take(1)
    );
  }

  /** showDeleteError surfaces a failed delete instead of leaving the user on a page that looks saved.
   * @param deleteMessage the server-supplied reason
   */
  private showDeleteError(deleteMessage: string): void {
    this.showMessage(
      'Delete Failed',
      `Deleting this Medical Records assessment failed. Result: ${deleteMessage}.` +
        ' Please try again. If this continues, please contact your System Administrator.',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }]
    );
  }

  // --- save ---------------------------------------------------------------------------------------
  /** public save entry point (Cancel -> Save -> Save & close).
   * @param saveAndClose true for Save & close
   */
  public override saveForm(saveAndClose = false): void {
    this.saveClicked = true;
    this.invalidTabAndFields?.clear();
    this.rulesService?.setValidationDisplayStatus(true);
    this.rulesService?.setclikedsaveformStatus(this.saveClicked);

    updateFormValidity(this.medicalRecordsForm);
    this.medicalRecordsForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    if (!this.medicalRecordsForm.valid) {
      this.submittedInvalid = true;
      // A REAL tabs enum, and a single call. The base class indexes `tabsEnum[index]` to name the tab
      // in its "Cannot Save Form" toast and only raises that toast when it found at least one invalid
      // field — passing `null` threw before either could happen, so an invalid form failed silently
      // (AC 6.1). `checkForFormArrays` is what walks the criteria rows.
      this.processInvalidSave(MedicalRecordsTabs, true, this.medicalRecordsForm, true);
      this.cd.markForCheck();
      return;
    }
    this.submittedInvalid = false;
    this.finishSave(saveAndClose);
  }

  private finishSave(saveAndClose: boolean): void {
    const value = this.medicalRecordsForm.getRawValue() as Record<string, unknown>;

    // Build the Focus payload on the SAME members legacy FormDataSave writes, so the record the
    // WinForms client reads back is byte-identical in shape. Service/Location carry Name + OID only
    // (legacy never sets .Code on either — setting it would not round-trip).
    const service = value.Service as DictTerm;
    const location = value.Location as DictTerm;
    const payload: Focus = {
      ...this.medicalRecords,
      PatientOID: this.patientOID || this.medicalRecords?.PatientOID,
      EncounterOID: this.encounterOID || this.medicalRecords?.EncounterOID,
      EpisodeOID: this.recordOID(),
      FocusOID: this.formOID(),
      DateOfFocus: (value.DateOfFocus as string) ?? '',
      // Persisted AS TYPED. Legacy MedRecQA.vb:594 writes `txtFocusID.Text` verbatim and only
      // uppercases for the duplicate check (:930-935) — uppercasing here would silently rewrite the
      // value the WinForms client reads back.
      FocusIDNumber: (value.FocusIDNumber as string) ?? '',
      Service: { Name: service?.Name ?? '', OID: service?.OID ?? 0 },
      Location: { Name: location?.Name ?? '', OID: location?.OID ?? 0 },
      Comments: this.prepCommentForSave((value.Comments as string) ?? ''),
      Completed: !!value.Completed,
    };

    // Positional criteria write-back: Fields(i).Field = bf(i) and Fields(i).Provider = dic.
    payload.Fields = (this.medicalRecords?.Fields ?? []).map((row, i) => {
      const group = this.rowGroup(i);
      const provider = group?.get('Provider')?.value as DictTerm;
      const field: BaseField = { ...row?.Field };
      field.Values = buildValuesForRow(row?.Field, group);
      return {
        ...row,
        Field: field,
        Provider: { Name: provider?.Name ?? '', OID: provider?.OID ?? 0 },
      } as FocusFocusField;
    });

    this.medicalRecords = payload;
    this.theData = this.medicalRecords;
    const wasNew = this.recordOID() === 0;

    this.subSink.sink = this.medicalRecordsService.saveMedicalRecords(payload).subscribe(
      (result) => {
        // Server-side special validation can veto the save (legacy shows the message and returns focus).
        if (result?.StopSave) {
          this.openMessage(
            result.ValidationTitle || 'Medical Records',
            result.ValidationMessage || 'The record could not be saved.',
            MessageIcon.warning
          );
          return;
        }
        if (result?.ValidationMessage) {
          this.openMessage(result.ValidationTitle || 'Medical Records', result.ValidationMessage, MessageIcon.info);
        }
        // New-record OID adoption (legacy resets mFoc.EpisodeOID / mFoc.FocusOID from the result).
        if (wasNew && result?.EpisodeOID > 0) {
          this.recordOID.set(result.EpisodeOID);
          this.episodeOID = result.EpisodeOID;
          this.medicalRecords.EpisodeOID = result.EpisodeOID;
          if (result.FocusOID > 0) {
            this.formOID.set(result.FocusOID);
            this.medicalRecords.FocusOID = result.FocusOID;
          }
          this.rewriteURL();
        }
        this.theData = this.medicalRecords;
        this.AccessLogSaved = true;

        // Audited AFTER the server confirmed the write (AC 9.2): posting first records a Modify for a
        // save that may have been vetoed by StopSave or rejected outright.
        this.logUpdates(wasNew);

        this.toastService.successToast();
        this.medicalRecordsForm.markAsPristine();
        this.originalFocusID = this.medicalRecords.FocusIDNumber ?? '';
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);

        if (saveAndClose) {
          this.cleanupPage(this.theData?.LockID);
          this.router.navigate([this.getReturnRoute()]);
        }
        this.cd.markForCheck();
      },
      () => {
        this.toastService.ErrorToast();
      }
    );
  }

  /** rewriteURL rebuilds the pill key/route after a new record takes its server-assigned OID, so a
   *  later pill restore or refresh reaches the SAME record. The Focus-family key is formOID-bearing,
   *  so both the definition and the record OID have to be carried. */
  private rewriteURL(): void {
    const moduleFunction = CMFunctionsTree.MedicalRecords;
    const componentKey = moduleFunction.GetPillKey(
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID()
    );
    const route = moduleFunction.DefaultRoute + componentKey.split('|').join('/');
    this.updateMyFooter({ componentKey, route });
    this.router.navigate([route], { replaceUrl: true, skipLocationChange: false });
  }

  /** logCreateOnOpen posts the Create audit row when a NEW assessment is opened (AC 9.1). Legacy logs
   *  the creation attempt at open time, so an abandoned new form still leaves a trace of who opened
   *  it. `formState` is the once-only guard shared with `logUpdates`. */
  private logCreateOnOpen(): void {
    if (this.isInquiryMode || this.formState !== undefined) {
      return;
    }
    this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.medicalRecords);
    this.formState = 'New';
  }

  /** logUpdates posts the audit entry for a save: Create on the first save of a record that was never
   *  audited as created, Modify on every save after (AC 9.2).
   * @param wasNew true when the record had no OID before this save
   */
  public logUpdates(wasNew: boolean): AccessLogAction {
    if (wasNew && this.formState === undefined) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.medicalRecords);
      this.formState = 'Modify';
      return AccessLogAction.Create;
    }
    this.accessLog.Action = AccessLogAction.Modify;
    this.accessLog.OID = null;
    this.formState = 'Modify';
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe();
    return AccessLogAction.Modify;
  }

  // --- ModuleComponent abstract members -----------------------------------------------------------
  protected cleanUpForm(): void {
    this.medicalRecordsForm?.reset();
  }

  /** getTabReferences maps every control to the single (index 0) tab.
   *
   *  There are no tabs, but the base class's invalid-save walk is tab-shaped: `getFirstInvalidField`
   *  reads `this.tabReference.ByField[controlName]`, so a control absent from this map contributes
   *  NOTHING to `invalidTabAndFields` — and the "Cannot Save Form" toast is gated on that map being
   *  non-empty. The criteria row control names are listed for the same reason: the base class's
   *  FormArray branch recurses by control name, so `Response` / `Response2` / `ResponseTerm` /
   *  `Provider` have to resolve or an invalid criterion would block the save with no message. */
  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        Structure: MedicalRecordsTabs.MedicalRecords,
        DateOfFocus: MedicalRecordsTabs.MedicalRecords,
        FocusIDNumber: MedicalRecordsTabs.MedicalRecords,
        Service: MedicalRecordsTabs.MedicalRecords,
        Location: MedicalRecordsTabs.MedicalRecords,
        Comments: MedicalRecordsTabs.MedicalRecords,
        Completed: MedicalRecordsTabs.MedicalRecords,
        Fields: MedicalRecordsTabs.MedicalRecords,
        Response: MedicalRecordsTabs.MedicalRecords,
        Response2: MedicalRecordsTabs.MedicalRecords,
        ResponseTerm: MedicalRecordsTabs.MedicalRecords,
        Provider: MedicalRecordsTabs.MedicalRecords,
      },
    };
  }

  protected getDataToStore(): MedicalRecordsStorageEntity {
    this.updateMyFooter({ isDirty: this.medicalRecordsForm?.dirty });
    return {
      functionCode: this.functionCode,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
      formOID: this.formOID(),
      episodeOID: this.episodeOID,
      patient: this.patient,
      theData: this.medicalRecords,
      focusName: this.focusName(),
      qualifyingCriteria: this.qualifyingCriteria(),
      originalFocusID: this.originalFocusID,
      isInquiryMode: this.isInquiryMode,
      isDirty: this.medicalRecordsForm?.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
    } as MedicalRecordsStorageEntity;
  }

  protected override assignDataFromStorage(storedData: MedicalRecordsStorageEntity): void {
    super.assignDataFromStorage(storedData);
    if (!storedData) {
      return;
    }
    this.medicalRecords = storedData.theData;
    this.theData = this.medicalRecords;
    this.formOID.set(storedData.formOID ?? 0);
    this.recordOID.set(storedData.episodeOID ?? 0);
    this.focusName.set(storedData.focusName ?? '');
    this.qualifyingCriteria.set(storedData.qualifyingCriteria ?? '');
    this.criteriaFields.set(storedData.theData?.Fields ?? []);
    this.originalFocusID = storedData.originalFocusID ?? '';
    this.isInquiryMode = storedData.isInquiryMode;
    this.isInquiry.set(this.isInquiryMode);
    this.secureComments = storedData.secureComments ?? this.secureComments;
    this.secureOverride = storedData.secureOverride ?? this.secureOverride;
  }
}
