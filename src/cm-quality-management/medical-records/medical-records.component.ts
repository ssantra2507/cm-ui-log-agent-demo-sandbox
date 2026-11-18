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
import { CommonModule, Location } from '@angular/common';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Observable, of } from 'rxjs';
import { catchError, filter, switchMap, take, tap } from 'rxjs/operators';

import {
  AccessLogAction,
  BaseField,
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
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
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
import {
  CriteriaFieldRegistry,
  CriteriaGridComponent,
  provideCriteriaGrid,
} from 'src/cm-core/controls/criteria-grid';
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
 * The dynamic criteria panel is the shared `cm-criteria-grid` (`cm-core/controls/criteria-grid`) rather
 * than `cm-tab-user-fields`: that renderer is Formly over a `UserFormForm.RootField` tree, while `Focus`
 * exposes a FLAT `Fields()` array of `Focus_FocusField`. The grid is Formly too, but per cell, so it can
 * keep the table layout the design owns. Each response family declares its editor, its validators AND
 * its save encoding on ONE `CriteriaFieldTypeDef`, and this component encodes through the same registry
 * instance the grid renders from — so the renderer and the save encoder cannot drift apart.
 *
 * Subscriptions still use the inherited `subSink` rather than `takeUntilDestroyed()`: `ModuleComponent`
 * owns the `subSink` and tears it down in its own `ngOnDestroy`, and the approved Microbiology module
 * follows the same convention. Every other Angular 21 pattern (standalone, signals, `inject()`,
 * `viewChild()`, control flow, OnPush) is used.
 */
@Component({
  standalone: true,
  selector: 'cm-app-medical-records',
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    CriteriaGridComponent,
    SelectFirstInvalidDirective,
  ],
  // On the host, not the grid: the grid renders through the registry while `save` encodes through it,
  // and one instance is what guarantees both resolve a criterion the same way.
  providers: [...provideCriteriaGrid()],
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
  private readonly location = inject(Location);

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

  /** the SAME registry instance the grid renders from — see the `providers` note above. */
  private readonly criteria = inject(CriteriaFieldRegistry);

  /** mirrors the base class's plain `isInquiryMode` so the OnPush template re-renders when the
   *  read-only decision changes after load (lock contention flips it mid-flight). */
  public readonly isInquiry = signal(false);

  /** true once the form exists and the first load has settled — gates the whole body so the spinner,
   *  not a half-built form, is what the user sees while loading. */
  public readonly moduleInitialized = signal(false);

  /** page title. Fixed: the chosen Structure names the card heading, not the page. */
  public readonly pageTitle = 'Medical Records';

  /** legacy enables `btnQualifyCriteria` on exactly `mFoc.QualifyingCriteria <> String.Empty`. */
  public readonly hasQualifyingCriteria = computed(() => this.qualifyingCriteria().trim().length > 0);

  /** Focus ID as loaded, so the duplicate check is skipped when the user did not change it
   *  (legacy `txtFocusID_Validating` compares against `txtFocusID.Tag`). */
  public originalFocusID = '';

  /** true when the server said the current Focus ID is taken. The duplicate check runs on blur and
   *  sets this; a sync validator reads it. Kept as a flag (same as QM `duplicateQMNo`) so it can be
   *  stored with the pill and the inline error comes back on restore without another server call. */
  public duplicateFocusID = false;

  /** true while saveForm re-validates the form: `updateFormValidity` re-emits valueChanges on every
   *  control, and the save runs its own duplicate check, so the blur listener must not ask too. */
  private revalidatingForSave = false;

  /** once-only guard for the page's Access row. The blank-new path logs it at open and the Structure
   *  pick that follows re-runs onAssignedField(), which must not post a second one. */
  private accessLogged = false;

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

  /** flips true on a failed save to trigger `SelectFirstInvalidDirective` (same convention as
   *  Certification), so the user lands on the first invalid field — static or criteria row —
   *  instead of having to scroll and hunt for it themselves. */
  public selectInvalidField = false;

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

    // `updateOn: 'blur'`, so this fires when the user leaves the ID box (legacy `txtFocusID_Validating`).
    // Restores and loads patch with emitEvent: false and never reach it.
    this.subSink.sink = this.medicalRecordsForm
      .get('FocusIDNumber')
      .valueChanges.pipe(
        filter(() => !this.revalidatingForSave),
        switchMap(() => this.checkDuplicateFocusID())
      )
      .subscribe();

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
        // Before assignFields: its patchValue runs the sync validator that reads this flag.
        this.duplicateFocusID = storedData.duplicateFocusID ?? false;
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
      this.loadMedicalRecords(this.formOID(), 0, true);
      return;
    }
    this.awaitingStructure.set(true);
    this.medicalRecords = {} as Focus;
    this.theData = this.medicalRecords;
    this.applyStructureGate();
    // A new form is audited as Access when it opens; Create is written by the first successful save.
    this.logAccessOnOpen();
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
          this.stampPatientIdentity();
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

  /** onAssignedField — hand the loaded criteria to the grid, patch the header fields, then gate
   *  inquiry/read-only and announce lock contention. */
  protected override onAssignedField(fromStorage?: boolean): void {
    // Contention announced, not silently degraded: discriminated on LockMessage, which is the member
    // the server populates when the lock is held elsewhere. LockID 0 is NOT the signal — a brand-new
    // record legitimately has no lock, and the legacy WinForms client sharing the ^MIDFOC globref can
    // hold the lock while returning a LockID of its own (CF-024).
    const contended = !!this.theData?.LockMessage && this.functionCode !== MidasFunctions.MRI;

    // The grid grows the Fields FormArray to this count and builds each row's controls and validators
    // (CF-016 — positional, never reordered or filtered).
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
    // On a pill restore the stored FocusIDNumber is the user's unsaved edit, not the loaded value —
    // adopting it would make checkDuplicateFocusID treat a rejected ID as "unchanged". The restore path
    // already restored the real baseline and the duplicate flag from storage.
    if (!fromStorage) {
      this.originalFocusID = this.medicalRecords?.FocusIDNumber ?? '';
      this.duplicateFocusID = false;
    }

    if (contended && !fromStorage) {
      // The shared record-locked prompt, not a bare info box: it offers "Open as Read-Only" on an
      // existing record and leaves the page when the user declines (AC 5.2-5.4). It decides "is this
      // new?" from `formdata.OID`, which `Focus` does not carry — record identity is the EpisodeOID —
      // so the record OID is shimmed in.
      //
      // Read-only state is applied INSIDE the callback so the form stays editable behind the modal
      // until the user explicitly chooses "Open as Read-Only". Clicking "Cancel" navigates away via
      // the base-class leavePage() path, so no cleanup is needed here.
      this.showRecordLockedOnLoadMessage({ ...this.medicalRecords, OID: this.recordOID() } as Focus, () => {
      this.isInquiryMode = true;
      this.isInquiry.set(true);
      this.medicalRecordsForm.disable({ emitEvent: false });
      if (this.theData?.LockID) {
        this.lockingService.removeLock(this.theData.LockID);
        }
      });
      }

    if (this.isInquiryMode) {
      // isInquiryMode was already true before load (e.g. MRI function code path set at ngOnInit).
      this.medicalRecordsForm.disable({ emitEvent: false });
      if (this.theData?.LockID) {
        this.lockingService.removeLock(this.theData.LockID);
      }
    } else if (!contended) {
      // Structure is chosen once and then frozen (legacy makes dicFocus read-only after the load).
      this.medicalRecordsForm.get('Structure')?.disable({ emitEvent: false });
    }

    this.setFormStatus();
    if (!fromStorage) {
      this.logAccessOnOpen();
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
          validators: [
            Validators.maxLength(this.focusIDMaxLength),
            cv.noInvalidCacheCharacters(),
            this.duplicateFocusIDValidator(),
          ],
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
        // Baseline first: setValue fires the duplicate check, which must skip the server's own ID.
        this.originalFocusID = assigned;
        idControl?.setValue(assigned);
        idControl?.markAsDirty();
        this.cd.markForCheck();
      }
    });
  }

  /** duplicateFocusIDValidator reads the `duplicateFocusID` flag (same pattern as QM `qmNoDuplicate`).
   *
   *  The rejected value is LEFT IN THE BOX rather than blanked, and the error message tells the user
   *  what to do about it (AC 2.7): silently reverting would hide which ID collided, and clearing the
   *  box would throw away a value the user may want to edit by one character. */
  private duplicateFocusIDValidator(): ValidatorFn {
    return (): ValidationErrors | null =>
      this.duplicateFocusID ? { duplicateFocusID: 'ID already assigned.' } : null;
  }

  /** checkDuplicateFocusID — legacy `txtFocusID_Validating`: uppercase, skip when empty or unchanged
   *  from the loaded value, otherwise ask the server and set `duplicateFocusID` from the answer.
   *  A failed check does not block the save.
   * @returns emits once with the duplicate verdict
   */
  private checkDuplicateFocusID(): Observable<boolean> {
    const control = this.medicalRecordsForm.get('FocusIDNumber');
    const raw = (control?.value as string) ?? '';
    const value = raw.toUpperCase();
    if (raw !== value) {
      control?.setValue(value, { emitEvent: false });
    }
    if (control?.disabled || !value || value === (this.originalFocusID ?? '').toUpperCase()) {
      this.setDuplicateFocusID(false);
      return of(false);
    }
    return this.medicalRecordsService.checkForDuplicateFocusID(value, this.formOID(), this.recordOID()).pipe(
      take(1),
      catchError(() => of(false)),
      tap((isDuplicate) => this.setDuplicateFocusID(!!isDuplicate))
    );
  }

  private setDuplicateFocusID(isDuplicate: boolean): void {
    this.duplicateFocusID = isDuplicate;
    this.medicalRecordsForm.get('FocusIDNumber')?.updateValueAndValidity({ emitEvent: false });
    this.cd.markForCheck();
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

  // --- save ---------------------------------------------------------------------------------------
  /** public save entry point (Cancel -> Save -> Save & close).
   * @param saveAndClose true for Save & close
   */
  public override saveForm(saveAndClose = false): void {
    this.saveClicked = true;
    this.invalidTabAndFields?.clear();
    this.rulesService?.setValidationDisplayStatus(true);
    this.rulesService?.setclikedsaveformStatus(this.saveClicked);

    this.revalidatingForSave = true;
    updateFormValidity(this.medicalRecordsForm);
    this.revalidatingForSave = false;
    this.medicalRecordsForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    // Re-check the Focus ID at save, as QM does for QM No.: the flag may be from before a pill switch,
    // or the ID may have been taken since the blur check. Emits synchronously when there is nothing to
    // ask the server (empty / unchanged ID).
    this.subSink.sink = this.checkDuplicateFocusID().subscribe(() => {
      if (!this.medicalRecordsForm.valid) {
        this.submittedInvalid = true;
        // A REAL tabs enum, and a single call. The base class indexes `tabsEnum[index]` to name the tab
        // in its "Cannot Save Form" toast and only raises that toast when it found at least one invalid
        // field — passing `null` threw before either could happen, so an invalid form failed silently
        // (AC 6.1). `checkForFormArrays` is what walks the criteria rows.
        this.processInvalidSave(MedicalRecordsTabs, true, this.medicalRecordsForm, true);
        this.selectInvalidField = true;
        this.cd.markForCheck();
        return;
      }
      this.submittedInvalid = false;
      this.finishSave(saveAndClose);
    });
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
      // Whatever the control currently holds. `duplicateFocusIDValidator` already uppercases it in
      // place on blur (matching legacy `txtFocusID_Validating`), so by save time it is uppercase
      // unless the user never blurred the field after typing.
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
      field.Values = this.criteria.encode(row?.Field, group);
      return {
        ...row,
        Field: field,
        Provider: { Name: provider?.Name ?? '', OID: provider?.OID ?? 0 },
      } as FocusFocusField;
    });

    this.medicalRecords = payload;
    this.theData = this.medicalRecords;
    const wasNew = this.recordOID() === 0;

    // SaveOnly mirrors SetHCMCert/SetMicroResult: 1 = Save, keep the lock; 0 = Save & close, release
    // it. Whether ^FocusSet actually honors this is unconfirmed (no legacy WinForms caller sends it),
    // so cleanupPage(lockId) below remains the real release path either way.
    this.subSink.sink = this.medicalRecordsService.saveMedicalRecords(payload, saveAndClose ? 0 : 1).subscribe(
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
   *  so both the definition and the record OID have to be carried.
   *
   *  Uses location.go() (not router.navigate) so the browser URL and the OpenItems entry are
   *  updated in-place WITHOUT triggering Angular routing. router.navigate would destroy and recreate
   *  the component (because shouldReuseRoute = () => false is set globally in ngOnInit), causing a
   *  second pill registration cycle and allowing a duplicate pill to open when the same record is
   *  later opened from the worklist or patient explorer. This is the same pattern used by
   *  support-services-entry, avoidable-denied, focus-entry, encounter, and other modules. */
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
    this.location.go(route);
  }

  /** stampPatientIdentity copies the route's patient/encounter onto the record when the API left them
   *  unset. accessLogAdd() reads PatientOID/EncounterOID off the data it is given, so without this the
   *  audit row posts with no patient and lands under "Reporting/Other Functions" (mirrors Microbiology). */
  private stampPatientIdentity(): void {
    if (!this.medicalRecords) {
      return;
    }
    if (this.patientOID && !this.medicalRecords.PatientOID) this.medicalRecords.PatientOID = this.patientOID;
    if (this.encounterOID && !this.medicalRecords.EncounterOID) this.medicalRecords.EncounterOID = this.encounterOID;
  }

  /** logAccessOnOpen posts the page's single Access row — for a new assessment as well as an existing
   *  one (a new form opened and closed without saving audits as Access only). Create/Modify are written
   *  by logUpdates() once a save succeeds. */
  private logAccessOnOpen(): void {
    if (this.accessLogged) {
      return;
    }
    this.accessLogged = true;
    this.formState = this.recordOID() > 0 ? 'Modify' : 'New';
    this.stampPatientIdentity();
    this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.medicalRecords);
  }

  /** logUpdates posts the audit entry for a successful save: Create on the save that gave the record its
   *  OID, Modify on every save after (AC 9.2). Mirrors Infection Control / Microbiology: the row is
   *  DataSaved and carries the saved record OID.
   * @param wasNew true when the record had no OID before this save
   */
  public logUpdates(wasNew: boolean): AccessLogAction {
    const action = wasNew ? AccessLogAction.Create : AccessLogAction.Modify;
    this.stampPatientIdentity();
    this.accessLog.Action = action;
    this.accessLog.DataSaved = true;
    // AB#1778958: its own entry row, open until the page closes (closed with the page's other rows) - never an exit
    // against the record OID
    this.accessLog.EntryLog = true;
    this.accessLog.OID = this.recordOID() || null;
    this.accessLog.PatientOID = this.medicalRecords?.PatientOID;
    this.accessLog.EncounterOID = this.medicalRecords?.EncounterOID;
    this.accessLog.FunctionCode = this.functionCode;
    this.accessLog.GenericID = this.medicalRecords?.FocusIDNumber;
    this.accessLog.FocusName = this.medicalRecords?.FocusName || this.focusName();
    this.formState = 'Modify';
    // Not on subSink: Save & close navigates away in the same tick, and the destroy-time unsubscribe
    // would cancel this POST in flight.
    this.postSaveAccessRow(this.accessLog).subscribe({
      // The data save succeeded; an audit failure must not make the save appear to fail.
      error: () => {},
    });
    return action;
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
        ResponseTerms: MedicalRecordsTabs.MedicalRecords,
        Provider: MedicalRecordsTabs.MedicalRecords,
      },
    };
  }

  protected getDataToStore(): MedicalRecordsStorageEntity {
    this.updateMyFooter({ isDirty: this.medicalRecordsForm?.dirty });

    // Merge the current form values into the stored Focus record so that edits made since the last
    // server load survive a pill switch. Without this, `this.medicalRecords` still holds the
    // original server payload and the user's unsaved changes are lost on restore.
    if (this.medicalRecords && this.medicalRecordsForm) {
      const value = this.medicalRecordsForm.getRawValue() as Record<string, unknown>;
      const service = value.Service as DictTerm;
      const location = value.Location as DictTerm;
      this.medicalRecords = {
        ...this.medicalRecords,
        DateOfFocus: (value.DateOfFocus as string) ?? this.medicalRecords.DateOfFocus,
        FocusIDNumber: (value.FocusIDNumber as string) ?? this.medicalRecords.FocusIDNumber,
        Service: { Name: service?.Name ?? '', OID: service?.OID ?? 0 },
        Location: { Name: location?.Name ?? '', OID: location?.OID ?? 0 },
        Comments: (value.Comments as string) ?? this.medicalRecords.Comments,
        Completed: !!value.Completed,
      };
      if (this.medicalRecords.Fields?.length) {
        this.medicalRecords.Fields = this.medicalRecords.Fields.map((row, i) => {
          const group = this.rowGroup(i);
          const provider = group?.get('Provider')?.value as DictTerm;
          const field: BaseField = { ...row?.Field };
          field.Values = this.criteria.encode(row?.Field, group);
          return { ...row, Field: field, Provider: { Name: provider?.Name ?? '', OID: provider?.OID ?? 0 } } as FocusFocusField;
        });
      }
      this.theData = this.medicalRecords;
    }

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
      duplicateFocusID: this.duplicateFocusID,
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
    this.duplicateFocusID = storedData.duplicateFocusID ?? false;
    this.isInquiryMode = storedData.isInquiryMode;
    this.isInquiry.set(this.isInquiryMode);
    this.secureComments = storedData.secureComments ?? this.secureComments;
    this.secureOverride = storedData.secureOverride ?? this.secureOverride;
  }
}
