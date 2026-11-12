import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  effect,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom, forkJoin, Subscription } from 'rxjs';
import { filter, switchMap } from 'rxjs/operators';

import { AccessLogAction, MidasFunctions, Surgery, UserFormForm } from 'projects/cm-midas-api';

import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import {
  GetSurgeryTabReference,
  SurgeryStorageEntity,
  SurgeryTabHeaders,
  SurgeryTabs,
  surgeryGridStateManagement,
} from 'src/cm-model/quality-management';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';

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
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SurgeryService } from 'src/cm-services/qm/surgery.service';

import { getTabHeading } from 'src/cm-core/classes/tab-heading';
import { SurgeryRowBuilders } from './surgery-row-builders';
import { SurgeryTestIds } from './surgery.testids';

/**
 * Surgery (SE / SI) parent container — QM per-episode surgical-case entry (legacy Quality/Surgery.vb).
 *
 * One surgical case per encounter/episode. FeatureLevel.Episode (SurgeryGet takes both encounter and
 * episode OIDs, the episode OID IS the surgery record OID), so — unlike the encounter-level Obstetrics
 * sibling — the route, pill key and lock all carry the episode OID and this form is modelled on the
 * Episode-level Drug Therapy, NOT on Obstetrics (see engg-task 7.5 §FeatureLevel).
 *
 * Four target tabs: General (case identity + two procedure grids), Times (three timing triples with
 * persisted computed Elapsed values), Staff (two people grids) and the runtime User Fields tab.
 *
 * D-4 (corrected 2026-08-13): the Encounter Procedures `ProcedureAttribution` boolean is owned by
 * Infection Control and is round-tripped untouched — this screen renders no Attribution column and
 * never writes it. See surgery-row-builders.ts.
 */
@Component({
  standalone: false,
  selector: 'cm-app-surgery',
  templateUrl: './surgery.component.html',
  styleUrls: ['./surgery.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurgeryComponent
  extends ModuleComponent<Surgery, SurgeryStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = SurgeryTestIds;


  /** the single reactive form for the surgical case (parent owns the FormGroup incl. four FormArrays). */
  public surgeryForm: UntypedFormGroup;
  /** the loaded surgery record (also assigned to base `theData`). */
  public surgery: Surgery;
  /** OID of the saved surgery case (== episode OID). 0/undefined ⇒ a new, not-yet-saved case. */
  public surgeryOID = 0;

  /** row builders for the four grids, shared with the tab children. */
  public rowBuilders: SurgeryRowBuilders;

  /** `SurgBuildProcedureDictLU` result (legacy `bHasProcs`). false ⇒ Encounter Procedures grid read-only
   *  AND its + Add Procedure disabled. Deliberately SEPARATE from isInquiryMode (CF-014). */
  public hasProcs = false;

  /** Expanded-row state for the four grids — persisted in the pill store (mirrors discharge-planning
   *  `customTableSelection`). Reset to sentinel on construction; restored in initializePageTracking.
   *  The grids re-expand from their own async ngOnChanges — which forces a local detectChanges() so the
   *  p-table renders even under this OnPush parent (otherwise the restore branch bails on undefined value). */
  public customTableSelection: surgeryGridStateManagement = {
    Procedures: { ID: -1, Status: false },
    EncounterProcedures: { ID: -1, Status: false },
    SurgTeam: { ID: -1, Status: false },
    HospSupport: { ID: -1, Status: false },
  };

  /** User Fields coordination (user-fields-pattern.md). */
  public loadedUserFields = false;
  public renderedUF = false;
  public storedRenderedUf = false;
  public disableUserFieldsForm = false;
  public hasMandatory: boolean;
  public hasMandatoryUserFields: boolean;
  public isInvalidUF = false;

  /** Generate-documents wiring (CF-009 / CF-004). */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  /** Reference to the ngx-bootstrap tabset for tab retention */
  @ViewChild('formTabs') formTabs: TabsetComponent;
  /** Flag to prevent overwriting selectedTab during programmatic tab activation */
  private isRestoringTab = false;
  public moduleInfo: ModuleInfo;
  public documentGenerateSelected: string = null;
  /** SaveOnly flag carried in the tuple. NOTE: SurgerySet has no SaveOnly parameter server-side, so the
   *  server never releases the ^MIDSURG lock — cleanupPage(lockId) on every exit is the ONLY release
   *  mechanism (CF-027 / engg-task 7.5 item 6a). Sent regardless, per InfectionController precedent. */
  public saveOnly: number;

  /** storage key for pill/session storage. */
  public storageKey: string;

  /** CPT copyright notice shown in the footer (mirrors the QM siblings). */
  public override cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  /** save-click flag for the async validation pass. */
  private saveAndCloseRequested = false;
  /** set after a successful save so the next grid-collapse event from gridSelection$ clears isNew. */
  private pendingClearIsNew = false;

  /** snapshot of the document sidebar open/closed state taken in ngOnDestroy, before the service
   *  call zeroes out sidebarEnabled via the registerForSidebarDocument subscription. */
  private lastDocumentStatus = false;

  /** Reacts to coreService.countOfDocument (set true by DocumentListComponent whenever a document is
   * added/generated/deleted) and refreshes the "Documents" badge count via commonEffect()/countOfList(). */
  private countEffect: EffectRef;

  /** In-flight countOfList() request; cancelled/replaced on each call — see countOfList(). */
  private countOfListSub?: Subscription;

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
    protected override uiControlComponentService: UIControlComponentService,
    public commonPropertiesService: CommonPropertiesService,
    private surgeryService: SurgeryService,
    private cmCaseManagementService: CmCaseManagementService,
    public utils: Utilities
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
    this.moduleFunction = this.careManagementFunctions?.getFunctionFromFunctionCode(MidasFunctions.SE);
    this.rowBuilders = new SurgeryRowBuilders(this.fb, this.customValidators);
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  /**
   * Refreshes the "Document list (n)" toolbar count.
   *
   * MUST be overridden here even though the base already implements it (modulecomponent.ts:432): this
   * component is `ChangeDetectionStrategy.OnPush`, and the base assigns `documentLength` inside a
   * subscribe callback with no `markForCheck()`. Adding/deleting a document in the sidebar therefore
   * refetched the count correctly but left the toolbar label painted with the OLD number until some
   * unrelated interaction happened to dirty the view. Mirrors obstetrics.component.ts:244-250 (CF-010).
   */
  public override countOfList(): void {
    // Cancel any in-flight count request before dispatching a new one — the effect and the
    // 'doc-updated' storage listener can both call this in quick succession, and without this an
    // older, slower response could land after a newer one and repaint a stale count.
    this.countOfListSub?.unsubscribe();
    this.countOfListSub = this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
      this.cd.detectChanges();
    });
  }

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.surgeryForm = this.getDefaultSurgeryForm();
    this.theForm = this.surgeryForm;
    this.uiControlComponentService.GenericUF.next(true);

    // Route params from the snapshot (this app does NOT use withComponentInputBinding — §1).
    // FeatureLevel.Episode ⇒ episodeOID is a route param and is the surgery record OID.
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.isInquiryMode = this.functionCode === MidasFunctions.SI;
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);

    // Generate-documents picker context (CF-009).
    this.moduleInfo = {
      functionCode: this.functionCode,
      EncounterOID: String(this.encounterOID),
      EpisodeOID: String(this.episodeOID),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: String(this.patientOID),
    };

    // Document-list sidebar + toolbar count (CF-010). Documents hang off the encounter/episode context,
    // NOT a surgery OID, so registerForSidebarDocument({ formOID: null }) — matching the sibling.
    if (!this.surgeryForm.get('documentList')) {
      this.surgeryForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `${this.functionCode}_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    if (this.patientOID !== undefined) {
      this.valueData = {
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: this.patientOID,
        FunctionCode: this.functionCode,
        EncounterOID: this.encounterOID,
        FocusOID: null,
      };
      this.countOfList();
      this.registerForSidebarDocument({ formOID: null });
    }

    // Release the lock when THIS form's pill "X" is clicked (CF-005) and on bulk close-all.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe(
      (event: { id?: number; closeDirtyForm?: boolean }) => {
        if (event?.id === this.footerItemIndex) {
          this.cancelForm(this.surgeryForm, this.theData, this.accessLog, event.closeDirtyForm);
        }
      }
    );
    this.subSink.sink = this.cmCaseManagementService.gridSelection$.subscribe((data) => {
      if (data.gridname && data.event !== undefined) {
        this.customTableSelection = {
          ...this.customTableSelection,
          [data.gridname as keyof surgeryGridStateManagement]: data.event as expandRowDetail,
        };
        if (this.pendingClearIsNew) {
          this.clearIsNewOnAllRows();
          this.pendingClearIsNew = false;
        }
        this.cd.markForCheck();
      }
    });

    this.subSink.sink = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });

    // `cm-app-grid` add-row bridge: pTableParam.id === form-array name === row-builder method name.
    this.addNewEntry();

    this.initializePageTracking();
  }

  private sidebarResetTimer: ReturnType<typeof setTimeout> | null = null;
  private tabRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  /** ModuleComponent.ngDoCheck's User Fields sweep flags the footer pill dirty off `dirty` alone,
   * which the dynamically-built User Fields form already is once it finishes loading (merely
   * viewing it as an Inquiry user is enough) — no actual edit required, so Sign Out shows an
   * incorrect "Unsaved Changes" toaster. Inquiry users have all fields disabled and can't edit
   * anything, so the sweep never needs to run for them; skip it entirely and defer to the base
   * dirty-tracking otherwise. */
  override ngDoCheck(): void {
    if (this.isInquiryMode) {
      return;
    }
    super.ngDoCheck();
  }

  ngAfterViewInit(): void {
    // Set flag to prevent onTabSelect from overwriting selectedTab during restoration
    this.isRestoringTab = true;

    super.ngAfterViewInit(this.surgeryForm, this.surgery);
    if (this.sidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      this.sidebarResetTimer = setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument({ formOID: null });
      }, 400);
    }

    // Restore the previously selected tab after the view is fully initialized
    this.tabRestoreTimer = setTimeout(() => {
      if (this.selectedTab) {
        this.setActiveTab();
      }
      // Re-enable tab selection capture after restoration is complete
      this.isRestoringTab = false;
    }, 200);
  }

  /** Capture the selected tab when user clicks on a tab */
  public onTabSelect(event: { heading?: string }): void {
    if (getTabHeading(event) && !this.isRestoringTab) {
      this.selectedTab = getTabHeading(event);
      this.activeTabHeading = getTabHeading(event);
    }
  }

  /** Override setActiveTab to work with ngx-bootstrap tabs instead of Alloy tabs */
  protected override setActiveTab(): void {
    if (this.selectedTab && this.formTabs?.tabs) {
      // First, deactivate all tabs
      this.formTabs.tabs.forEach(tab => {
        tab.active = false;
      });

      const tabToActivate = this.formTabs.tabs.find(tab => getTabHeading(tab) === this.selectedTab);
      if (tabToActivate) {
        tabToActivate.active = true;
        this.activeTabHeading = getTabHeading(tabToActivate);
        this.cd.detectChanges();
      }
    }
  }

  ngOnDestroy(): void {
    if (this.tabRestoreTimer !== null) {
      clearTimeout(this.tabRestoreTimer);
      this.tabRestoreTimer = null;
    }
    if (this.sidebarResetTimer !== null) {
      clearTimeout(this.sidebarResetTimer);
      this.sidebarResetTimer = null;
    }
    this.lastDocumentStatus = this.sidebarEnabled;
    // Capture the currently selected tab for tab retention (ngx-bootstrap tabs)
    if (this.formTabs?.tabs) {
      const activeTab = this.formTabs.tabs.find(tab => tab.active);
      if (activeTab) {
        this.selectedTab = getTabHeading(activeTab);
      }
    }
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.countEffect?.destroy();
    this.countOfListSub?.unsubscribe();
    super.ngOnDestroy();
  }

  /** Footer-pill registration + restore, using the 4-arg Episode pill key/route (Drug Therapy shape). */
  protected override initializePageTracking(): void {
    const moduleFunction = CMFunctionsTree.Surgery;
    const componentKey = moduleFunction.GetPillKey(
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID
    );
    const route = moduleFunction.DefaultRoute + componentKey.split('|').join('/');
    const pillParams = {
      Name: this.careManagementFunctions?.getFavoriteListDataForItem(this.functionCode)?.DisplayName ?? 'Surgery',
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
        this.encounterOID = storedData.encounterOID ?? this.encounterOID;
        this.patientOID = storedData.patientOID ?? this.patientOID;
        this.episodeOID = storedData.episodeOID ?? this.episodeOID;
        this.surgery = storedData.theData;
        this.theData = this.surgery;
        this.surgeryOID = this.surgery?.OID ?? 0;
        this.hasProcs = storedData.hasProcs ?? false;
        this.AccessLogID = storedData.accessLogID;
        this.submittedInvalid = storedData.submittedInvalid;
        this.isDirty = storedData.isDirty;
        this.invalidTabAndFields = storedData.invalidTabAndFields ?? this.invalidTabAndFields;
        this.selectedTab = storedData.selectedTab;
        this.extScreenData = storedData.extScreenData;
        this.storedRenderedUf = storedData.renderedUf;
        this.loadedUserFields = storedData.loadedUserFields ?? false;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
        if (storedData.patient) {
          this.patient = storedData.patient;
          this.patientService.setPatient(this.patient);
        }
        const desc = this.patient?.Info?.Name ? this.patient.Info.Name.replace(',', ', ') : '';
        if (storedData.expandedRows) {
          this.customTableSelection = { ...storedData.expandedRows };
          this.cd.markForCheck();
        }
        if (storedData.documentSidebarState) {
          this.sidebarEnabled = true;
        }
        this.updateMyFooter({ componentKey, description: desc });
        this.assignFields(true);
        this.spinner.hide();
      }
      return;
    }

    // Fresh launch — footer patient info, then the lookup build + record load.
    this.updateMyFooter({ componentKey });
    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }
    this.loadSurgery();
  }

  override toggleDocumentSidebar(): void {
    this.uiControlComponentService.GenericUF.next(null);
    super.toggleDocumentSidebar();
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

  /** loads the session procedure lookup (legacy bHasProcs — BEFORE the grid binds) and the case, together. */
  public loadSurgery(): void {
    this.subSink.sink = forkJoin({
      hasProcs: this.surgeryService.buildProcedureLookup(this.encounterOID, this.episodeOID),
      tuple: this.surgeryService.getSurgery(this.encounterOID, this.episodeOID, this.functionCode),
    }).subscribe(
      ({ hasProcs, tuple }) => {
        this.hasProcs = !!hasProcs;
        this.surgery = tuple?.Data ?? ({} as Surgery);
        this.theData = this.surgery;
        this.surgeryOID = this.surgery?.OID ?? 0;
        if (tuple?.ExtScreenData?.RootField) {
          this.extScreenData = { ...tuple.ExtScreenData } as UserFormForm;
          this.loadedUserFields = true;
        }
        this.cd.detectChanges();
        this.assignFields(false);
        this.spinner.hide();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** onAssignedField — grow every child FormArray to the saved count BEFORE patchValue (CF-016), patch
   *  the record, recompute hidden datetimes + elapsed values, then gate inquiry/read-only. */
  protected override onAssignedField(fromStorage?: boolean): void {
    // Contention announced, not silently degraded (§3): setInquiryMode flips read-only from LockID === 0
    // alone; announce LockMessage when a loaded (OID > 0) record came back locked.
    const forcedReadOnly = this.functionCode !== MidasFunctions.SI && this.surgeryOID !== 0 && this.theData?.LockID === 0;

    this.buildArray('Procedures', this.surgery?.Procedures, fromStorage);
    this.buildArray('EncounterProcedures', this.surgery?.EncounterProcedures, fromStorage);
    this.buildArray('SurgTeam', this.surgery?.SurgTeam, fromStorage);
    this.buildArray('HospSupport', this.surgery?.HospSupport, fromStorage);

    this.surgeryForm.patchValue(this.surgery ?? {});
    if (this.surgery) {
      this.surgery.EncounterOID = this.encounterOID || this.surgery.EncounterOID;
      this.surgery.PatientOID = this.patientOID || this.surgery.PatientOID;
    }
    this.surgeryForm.patchValue({
      EncounterOID: this.surgery?.EncounterOID,
      PatientOID: this.surgery?.PatientOID,
    });

    // Elapsed values on load (legacy RecalcAllHiddenDateTime fires on load), then NNIS.
    // NOTE (gap): legacy also materializes six hidden date/time AppVars (PatientDateTimeIn, …) so a User
    // Fields expression can reference full surgery timestamps. The web UF engine keeps an appVarData map
    // but has no established parent-injection path for computed, non-form-control values, and whether any
    // deployed Surgery UF screen references those timestamps is a config question not resolvable in code.
    // The three PERSISTED Elapsed values ARE recomputed here (they are real controls); the six hidden
    // AppVars are NOT — flagged for the UF owner (engg-task 7.5 §Times / open item on UF AppVars).
    this.recalcAllElapsed();
    void this.recalcAllNnisRows();

    if (forcedReadOnly && !fromStorage) {
      this.openMessage(
        'Surgery',
        (this.theData?.LockMessage || 'This surgery record is in use by another user.') +
          '\nThe record has been opened as read-only.',
        MessageIcon.info
      );
      this.isInquiryMode = true;
    }

    if (this.isInquiryMode) {
      this.updateMyFooter({ name: 'Surgery - Read-Only' });
      this.surgeryForm.disable({ emitEvent: false });
      this.disableUserFieldsForm = true;
      if (this.theData?.LockID) {
        this.lockingService.removeLock(this.theData.LockID);
      }
    }

    this.setFormStatus();
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.surgery);
    }
  }

  /** buildArray pushes one row group per loaded record so patchValue has somewhere to land (CF-016).
   *  Resets to zero rows first so a pill restore / reload does not stack duplicate rows.
   *  Empty rows (key field OID === 0) are dropped on a fresh API load but preserved on pill restore. */
  private buildArray(name: string, data: unknown[], fromStorage?: boolean): void {
    const keyField: Record<string, string> = {
      Procedures: 'Procedure',
      EncounterProcedures: 'Procedure',
      SurgTeam: 'Physician',
      HospSupport: 'Employee',
    };
    const arr = this.surgeryForm.get(name) as UntypedFormArray;
    while (arr.length > 0) {
      arr.removeAt(0);
    }
    const key = keyField[name];
    const rows = fromStorage || !key
      ? (data ?? [])
      : (data ?? []).filter((row: unknown) => (row as Record<string, { OID: number }>)?.[key]?.OID !== 0);
    for (let i = 0; i < rows.length; i++) {
      arr.push(this.rowBuilders[name](rows[i], i));
    }
  }

  /** the single reactive form. Two mandatory root fields (Date, Surgeon); everything else optional —
   *  that is the complete legacy mandatory set (plus the Name column on both staff grids, in the row
   *  builders). D-6: dateSyntaxValidator on Date + noInvalidCacheCharacters on Diagnosis (codebase std). */
  private getDefaultSurgeryForm(): UntypedFormGroup {
    const cv = this.customValidators;
    return this.fb.group({
      OID: [0],
      LockID: [0],
      LockMessage: [''],
      ExtScreenID: [''],
      Extended: [null],
      EncounterOID: [0],
      PatientOID: [0],
      InternalEncID: [''],
      LastUpdate: [''],
      UpdateBy: [null],
      SurgeryStatus: [null],
      // General — mandatory: Date (SetMandatory), Surgeon (SetMandatory).
      DateOfSurgery: ['', [Validators.required, cv.dateSyntaxValidator('Date')]],
      Status: [null],
      Surgeon: [null, [Validators.required, cv.dictionaryRequiredValidator()]],
      Specialty: [null],
      Diagnosis: ['', [Validators.maxLength(600), cv.noInvalidCacheCharacters()]],
      ORRoom: [null],
      SurgClass: [null],
      Anesthesiologist: [null],
      AnesType: [null],
      AnesRisk: [null],
      // Times — six time fields + three read-only, PERSISTED elapsed values (setValue, not computed-only).
      PatientTimeIn: ['',[this.customValidators?.validateTime()]],
      PatientTimeOut: ['',[this.customValidators?.validateTime()]],
      PatientTimeTotal: [''],
      AnesStartTime: ['',[this.customValidators?.validateTime()]],
      AnesEndTime: ['',[this.customValidators?.validateTime()]],
      AnesTime: [''],
      SurgStartTime: ['',[this.customValidators?.validateTime()]],
      SurgEndTime: ['',[this.customValidators?.validateTime()]],
      SurgTime: [''],
      // Four nested child arrays (CF-016), grown in onAssignedField.
      Procedures: this.fb.array([]),
      EncounterProcedures: this.fb.array([]),
      SurgTeam: this.fb.array([]),
      HospSupport: this.fb.array([]),
    });
  }

  // --- form-array accessors -----------------------------------------------------------------------
  public get proceduresArray(): UntypedFormArray {
    return this.surgeryForm.get('Procedures') as UntypedFormArray;
  }
  public get encounterProceduresArray(): UntypedFormArray {
    return this.surgeryForm.get('EncounterProcedures') as UntypedFormArray;
  }
  public get surgTeamArray(): UntypedFormArray {
    return this.surgeryForm.get('SurgTeam') as UntypedFormArray;
  }
  public get hospSupportArray(): UntypedFormArray {
    return this.surgeryForm.get('HospSupport') as UntypedFormArray;
  }

  /** encounterProcsReadOnly — legacy `bHasProcs` gate, SEPARATE from inquiry mode (CF-014).
   *  false lookup ⇒ grid read-only AND Add disabled, while the rest of the form stays editable. */
  public get encounterProcsReadOnly(): boolean {
    return this.isInquiryMode || !this.hasProcs;
  }

  // --- add-row bridge -----------------------------------------------------------------------------
  /** `cm-app-grid` add-row bridge (mirrors infection-ctrl.addNewEntry). */
  private addNewEntry(): void {
    this.subSink.sink = this.cmCaseManagementService.getNewRow().subscribe((value: { length; pTableId }) => {
      const name = value?.pTableId;
      if (!this.rowBuilders[name] || !this.surgeryForm.get(name)) {
        return;
      }
      const arr = this.surgeryForm.get(name) as UntypedFormArray;
      arr.push(this.rowBuilders[name]({ isNew: true }, value?.length));
      this.surgeryForm.markAsDirty();
    });
  }

  // --- computed fields (persisted) ----------------------------------------------------------------
  /** recomputes the three read-only Elapsed values and writes them onto the PERSISTED controls (CF-018).
   *  Cross-midnight handled by Utilities.elapsedTime (+1 day when start is after end). */
  public recalcAllElapsed(): void {
    this.setElapsed('PatientTimeIn', 'PatientTimeOut', 'PatientTimeTotal');
    this.setElapsed('AnesStartTime', 'AnesEndTime', 'AnesTime');
    this.setElapsed('SurgStartTime', 'SurgEndTime', 'SurgTime');
  }

  private setElapsed(startCtrl: string, stopCtrl: string, elapsedCtrl: string): void {
    const elapsed = this.utils.elapsedTime(
      this.surgeryForm.get(startCtrl)?.value,
      this.surgeryForm.get(stopCtrl)?.value,
      true
    );
    this.surgeryForm.get(elapsedCtrl)?.setValue(elapsed ?? '', { emitEvent: false });
  }

  /** recalcAllNnisRows re-scores every row of BOTH procedure grids (legacy FormDataValidate).
   *  SINGLE call site so a future dirty-check gate (D-14, if product rejects the no-op Modify) is one
   *  guard here (engg-task 7.5 item 13). Legacy skips the calc entirely when the Surgery Elapsed is
   *  empty OR Anesthesia Risk OID is 0 OR Surgery Class OID is 0; rows whose Procedure OID is 0 are
   *  skipped individually. IsICD9 false for Procedures, true for EncounterProcedures. */
  public recalcAllNnisRows(): Promise<void> {
    const elapsed = this.surgeryForm.get('SurgTime')?.value as string;
    const anesRisk = this.surgeryForm.get('AnesRisk')?.value?.OID ?? 0;
    const surgClass = this.surgeryForm.get('SurgClass')?.value?.OID ?? 0;
    const status = this.surgeryForm.get('Status')?.value?.OID ?? 0;
    const enoughInfo = !!elapsed && !!anesRisk && !!surgClass;

    const pending = [
      ...this.scoreGrid('Procedures', 'NnisRiskFactor', false, enoughInfo, elapsed, anesRisk, surgClass, status),
      ...this.scoreGrid('EncounterProcedures', 'NhsnScore', true, enoughInfo, elapsed, anesRisk, surgClass, status),
    ];
    // Interactive callers (onTimeChanged / onNnisInputChanged / onProcedureChanged) ignore the promise —
    // the row controls settle a tick later, which is fine for display. The SAVE path awaits it so the
    // freshly-scored values land on the controls BEFORE getRawValue() builds the payload (CF-018 — a
    // fire-and-forget score would serialize as '' / a stale value).
    return Promise.all(pending).then(() => undefined);
  }

  private scoreGrid(
    gridName: string,
    scoreControl: string,
    isICD9: boolean,
    enoughInfo: boolean,
    elapsed: string,
    anesRisk: number,
    surgClass: number,
    status: number
  ): Promise<void>[] {
    const arr = this.surgeryForm.get(gridName) as UntypedFormArray;
    const pending: Promise<void>[] = [];
    for (let i = 0; i < (arr?.length ?? 0); i++) {
      const row = arr.at(i) as UntypedFormGroup;
      const procedureOID = row.get('Procedure')?.value?.OID ?? 0;
      if (!procedureOID) {
        continue; // legacy skips rows whose Procedure OID is 0
      }
      if (!enoughInfo) {
        row.get(scoreControl)?.setValue('', { emitEvent: false });
        continue;
      }
      pending.push(
        firstValueFrom(this.surgeryService.getNnis(elapsed, procedureOID, anesRisk, surgClass, status, isICD9)).then(
          (score) => row.get(scoreControl)?.setValue(score ?? '', { emitEvent: false })
        )
      );
    }
    return pending;
  }

  // --- child-emitted recalculations ---------------------------------------------------------------
  /** a time field changed — recompute elapsed then re-score NNIS (SurgTime is the first NNIS argument).
   *  The interactive path ignores the promise — the row scores settle a tick later (fine for display);
   *  the save path awaits recalcAllNnisRows() so serialization sees the final values. */
  public onTimeChanged(): void {
    this.recalcAllElapsed();
    void this.recalcAllNnisRows();
  }

  /** an NNIS input (Surgery Class, Anesthesia Risk, Patient Status) changed — re-score. */
  public onNnisInputChanged(): void {
    void this.recalcAllNnisRows();
  }

  /** a procedure row changed — block duplicates (Encounter Procedures only) then re-score that grid. */
  public onProcedureChanged(event: { grid: string; index: number }): void {
    if (event.grid === 'EncounterProcedures') {
      this.enforceNoDuplicateProcedure(event.grid, event.index);
    }
    void this.recalcAllNnisRows();
  }

  /** enforceNoDuplicateProcedure rejects a duplicate procedure (block and tell) — Encounter grid only,
   *  matching legacy grdEncounterProcedures_BeforeColUpdate. grdProcedures permits duplicates in legacy. */
  private enforceNoDuplicateProcedure(gridName: string, index: number): void {
    const arr = this.surgeryForm.get(gridName) as UntypedFormArray;
    const row = arr.at(index) as UntypedFormGroup;
    const oid = row.get('Procedure')?.value?.OID ?? 0;
    if (!oid) {
      return;
    }
    for (let i = 0; i < arr.length; i++) {
      if (i !== index && ((arr.at(i) as UntypedFormGroup).get('Procedure')?.value?.OID ?? 0) === oid) {
        row.get('Procedure')?.setValue({ OID: 0, Code: '', Name: '' });
        this.openMessage('Surgery', 'Duplicate procedures are not allowed.', MessageIcon.warning);
        return;
      }
    }
  }

  /** surgeon changed — prefill Specialty when it is empty AND the site parameter is on (legacy
   *  dicSurgeon_Validated). Never overwrites a specialty the user already chose. */
  public onSurgeonChanged(): void {
    const surgeonOID = this.surgeryForm.get('Surgeon')?.value?.OID ?? 0;
    const specialty = this.surgeryForm.get('Specialty')?.value;
    if (!surgeonOID || (specialty && specialty.OID)) {
      return;
    }
    this.subSink.sink = this.coreService
      .getSiteParameter('SURG-DEFAULT SPECIALTY FROM PHYS')
      .pipe(
        filter((param) => (param ?? '').toString().toUpperCase() === 'Y'),
        switchMap(() => this.surgeryService.getSpecialtyForSurgeon(surgeonOID))
      )
      .subscribe((term) => {
        if (term?.OID) {
          this.surgeryForm.get('Specialty')?.setValue(term);
          this.surgeryForm.get('Specialty')?.markAsDirty();
        }
      });
  }

  // --- documents / help / user fields -------------------------------------------------------------
  public documentListToast(): void {
    if (this.documentLength === 0) {
      this.toastService.genericToast(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    } else {
      this.toggleDocumentSidebar();
    }
  }

  /** Generate-documents picker → sets the selection so finishSave routes to the doc flow (CF-009). */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm(false);
  }

  // Help is resolved by the shared cm-form-header via its helpDocumentKey ('QualityManagement_Surgery'),
  // so no component-level loadHelpDocument() is needed.

  /** loadUFOnSelect — recompute the Elapsed values before the UF tab renders (legacy
   *  UserFieldsTabpageSelecting recomputes them here) then lazily render (never @defer). The six hidden
   *  datetime AppVars legacy also refreshes here are not materialized in the web UF engine — see the
   *  gap note in onAssignedField. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public loadUFOnSelect(e?: any): void {
    this.recalcAllElapsed();
    if (e && !this.renderedUF) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  // --- save (Cancel → Save → Save & close) --------------------------------------------------------
  /** public save entry point. Fires-and-forgets the async validation pass (UF validates async). */
  public override saveForm(saveAndClose = false): void {
    this.saveAndCloseRequested = saveAndClose;
    void this.performSaveValidation(saveAndClose);
  }

  private async performSaveValidation(saveAndClose: boolean): Promise<void> {
    this.saveClicked = true;
    this.invalidTabAndFields?.clear();
    this.rulesService?.setValidationDisplayStatus(true);
    this.rulesService?.setclikedsaveformStatus(this.saveClicked);

    this.normalizeTimeFields();

    // Hidden datetimes + elapsed current, then re-score NNIS for every row (legacy runs this in the
    // pre-save validate pass, BEFORE the payload is built — CF-018). AWAIT the scores so they are on the
    // controls before getRawValue() serializes the payload; a fire-and-forget score would persist ''.
    this.recalcAllElapsed();
    await this.recalcAllNnisRows();

    updateFormValidity(this.surgeryForm);
    this.surgeryForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    this.child?.theForm?.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    // UF mandatory save-gate: force the UF tab open when a mandatory user field was never rendered.
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService?.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (
      this.surgeryForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields?.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(SurgeryTabs, true);
      return;
    }
    this.isInvalidUF = false;

    let userFieldsValid = true;
    if (!this.disableUserFieldsForm && this.child) {
      const userFieldRulesPassed = await this.child.processOnSaveRules();
      if (!this.child.theForm?.valid || !userFieldRulesPassed) {
        userFieldsValid = false;
        this.documentGenerateSelected = null;
      }
    }

    if (!this.surgeryForm.valid || !userFieldsValid) {
      this.processInvalidSave(SurgeryTabs, false);
      this.processInvalidSave(SurgeryTabs, true, this.surgeryForm, true);
      return;
    }
    this.submittedInvalid = false;

    // D-7: out-of-sequence times are a WARNING (Yes/No), not a hard validator — abort only on No.
    // Only check when the user actually changed a time field this session.
    const timeFieldsDirty = ['PatientTimeIn', 'PatientTimeOut', 'AnesStartTime', 'AnesEndTime', 'SurgStartTime', 'SurgEndTime']
      .some(name => this.surgeryForm.get(name)?.dirty);
    const timeViolations = timeFieldsDirty ? this.getTimeViolations() : [];
    if (timeViolations.length) {
      const proceed = await this.confirmSaveAsEntered(timeViolations);
      if (!proceed) {
        return;
      }
    }

    this.finishSave(saveAndClose);
  }

  private normalizeTimeFields(): void {
    const timeControls = ['PatientTimeIn', 'PatientTimeOut', 'AnesStartTime', 'AnesEndTime', 'SurgStartTime', 'SurgEndTime'];
    for (const name of timeControls) {
      const ctrl = this.surgeryForm.get(name);
      if (!ctrl || !ctrl.value) {
        continue;
      }
      const raw = (ctrl.value as string).replace(/ /g, '').toUpperCase();
      if (!raw) {
        continue;
      }
      // Already normalized (contains colon and AM/PM)
      if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test((ctrl.value as string).trim())) {
        continue;
      }

      let hours: string;
      let minutes: string;
      let ampm = '';

      let val = raw;
      if (val.includes('P')) {
        ampm = 'PM';
        val = val.substring(0, val.indexOf('P'));
      } else if (val.includes('A')) {
        ampm = 'AM';
        val = val.substring(0, val.indexOf('A'));
      }

      if (val.includes(':')) {
        hours = val.split(':')[0];
        minutes = val.split(':')[1] || '0';
      } else if (val.length < 3) {
        hours = val;
        minutes = '0';
      } else if (val.length === 3) {
        hours = val.substring(0, 1);
        minutes = val.substring(1, 3);
      } else {
        hours = val.substring(0, 2);
        minutes = val.substring(2, 4);
      }

      const hournum = Number(hours);
      const minnum = Number(minutes);
      if (isNaN(hournum) || isNaN(minnum) || hournum < 0 || hournum > 23 || minnum < 0 || minnum > 59) {
        continue;
      }

      if (!ampm) {
        if (hournum > 12 && hournum < 24) {
          ampm = 'PM';
        } else if (hournum === 12) {
          ampm = 'PM';
        } else {
          ampm = 'AM';
        }
      }

      let displayHour = hournum;
      if (hournum > 12) {
        displayHour = hournum - 12;
      } else if (hournum === 0) {
        displayHour = 12;
      }

      const normalized = `${displayHour}:${minnum.toString().padStart(2, '0')} ${ampm}`;
      ctrl.setValue(normalized, { emitEvent: false });
    }
  }

  private getTimeViolations(): string[] {
    const mins = (t: unknown): number | null => {
      if (!t || typeof t !== 'string') {
        return null;
      }
      let thevalue = t.replace(/ /g, '').toUpperCase();
      if (!thevalue) {
        return null;
      }

      let hours: string;
      let minutes: string;
      let ampm = '';

      if (thevalue.includes('P')) {
        ampm = 'PM';
        thevalue = thevalue.substring(0, thevalue.indexOf('P'));
      } else if (thevalue.includes('A')) {
        ampm = 'AM';
        thevalue = thevalue.substring(0, thevalue.indexOf('A'));
      }

      if (thevalue.includes(':')) {
        hours = thevalue.split(':')[0];
        minutes = thevalue.split(':')[1] || '0';
      } else if (thevalue.length < 3) {
        hours = thevalue;
        minutes = '0';
      } else if (thevalue.length === 3) {
        hours = thevalue.substring(0, 1);
        minutes = thevalue.substring(1, 3);
      } else if (thevalue.length >= 4) {
        hours = thevalue.substring(0, 2);
        minutes = thevalue.substring(2, 4);
      } else {
        return null;
      }

      const hournum = Number(hours);
      const minnum = Number(minutes);
      if (isNaN(hournum) || isNaN(minnum) || minnum < 0 || minnum > 59) {
        return null;
      }

      if (!ampm) {
        if (hournum > 12 && hournum < 24) {
          return (hournum - 12 + 12) * 60 + minnum; // PM hours in 24h
        } else if (hournum === 12) {
          return 12 * 60 + minnum; // 12 = noon (PM)
        } else if (hournum >= 0 && hournum <= 12) {
          return hournum * 60 + minnum; // AM
        }
        return null;
      }

      let h = hournum;
      if (ampm === 'PM' && h < 12) {
        h += 12;
      }
      if (ampm === 'AM' && h === 12) {
        h = 0;
      }
      return h * 60 + minnum;
    };
    const DAY = 1440;
    const patIn = mins(this.surgeryForm.get('PatientTimeIn')?.value);
    const patOutRaw = mins(this.surgeryForm.get('PatientTimeOut')?.value);
    const anesStart = mins(this.surgeryForm.get('AnesStartTime')?.value);
    const anesStopRaw = mins(this.surgeryForm.get('AnesEndTime')?.value);
    const surgStart = mins(this.surgeryForm.get('SurgStartTime')?.value);
    const surgStopRaw = mins(this.surgeryForm.get('SurgEndTime')?.value);

    // Within-pair cross-midnight adjustment: if stop < start, the stop crossed midnight (+1 day)
    const patOut = patOutRaw !== null && patIn !== null && patOutRaw < patIn ? patOutRaw + DAY : patOutRaw;
    const anesStop = anesStopRaw !== null && anesStart !== null && anesStopRaw < anesStart ? anesStopRaw + DAY : anesStopRaw;
    const surgStop = surgStopRaw !== null && surgStart !== null && surgStopRaw < surgStart ? surgStopRaw + DAY : surgStopRaw;

    const after = (a: number | null, b: number | null) => a !== null && b !== null && a > b;
    const before = (a: number | null, b: number | null) => a !== null && b !== null && a < b;

    const violations: string[] = [];

    // Patient vs Anesthesia
    if (after(patIn, anesStart)) {
      violations.push('The Patient In Time is AFTER Anesthesia Start Time.');
    }
    if (before(patOut, anesStop)) {
      violations.push('The Patient Out Time is BEFORE Anesthesia Stop Time.');
    }
    if (after(anesStart, patOut)) {
      violations.push('The Anesthesia Start Time is AFTER Patient Out Time.');
    }
    if (before(anesStop, patIn)) {
      violations.push('The Anesthesia Stop Time is BEFORE Patient In Time.');
    }

    // Patient vs Surgery
    if (after(patIn, surgStart)) {
      violations.push('The Patient In Time is AFTER Surgery Start Time.');
    }
    if (before(patOut, surgStop)) {
      violations.push('The Patient Out Time is BEFORE Surgery Stop Time.');
    }
    if (after(surgStart, patOut)) {
      violations.push('The Surgery Start Time is AFTER Patient Out Time.');
    }
    if (before(surgStop, patIn)) {
      violations.push('The Surgery Stop Time is BEFORE Patient In Time.');
    }

    // Anesthesia vs Surgery
    if (after(anesStart, surgStart)) {
      violations.push('The Anesthesia Start Time is AFTER Surgery Start Time.');
    }
    if (before(anesStop, surgStop)) {
      violations.push('The Anesthesia Stop Time is BEFORE Surgery Stop Time.');
    }
    if (after(surgStart, anesStop)) {
      violations.push('The Surgery Start Time is AFTER Anesthesia Stop Time.');
    }
    if (before(surgStop, anesStart)) {
      violations.push('The Surgery Stop Time is BEFORE Anesthesia Start Time.');
    }

    // Duration comparisons
    const duration = (start: number | null, stop: number | null): number | null => {
      if (start === null || stop === null) {
        return null;
      }
      return stop - start;
    };
    const patDuration = duration(patIn, patOut);
    const anesDuration = duration(anesStart, anesStop);
    const surgDuration = duration(surgStart, surgStop);

    if (surgDuration !== null && anesDuration !== null && surgDuration > anesDuration) {
      violations.push('The Surgery Duration exceeds the Anesthesia Duration.');
    }
    if (surgDuration !== null && patDuration !== null && surgDuration > patDuration) {
      violations.push('The Surgery Duration exceeds the Patient Room Duration.');
    }
    if (anesDuration !== null && patDuration !== null && anesDuration > patDuration) {
      violations.push('The Anesthesia Duration exceeds the Patient Room Duration.');
    }

    return violations;
  }

  private confirmSaveAsEntered(violations: string[]): Promise<boolean> {
    const message = 'As entered, the case times are out of sequence:<br><br>' +
      violations.join('<br>') +
      '<br><br>Would you like to save these as entered?';

    return new Promise<boolean>((resolve) => {
      const sub = this.openMessage(
        'Surgery',
        message,
        MessageIcon.warning,
        [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      ).subscribe(() => {
        sub.unsubscribe();
        resolve(this.messageRef?.content?.value === 'Yes');
      });
    });
  }

  private finishSave(saveAndClose: boolean): void {
    // Flush document-list comments/attachments to the API before the entity save, exactly as every
    // sibling form does (workers-compensation.component.ts:892-893). Without this the comment only ever
    // lives in the FormArray/sessionStorage and is discarded when documentList is stripped below.
    // sharedProcessSessionStorageData covers pages not currently rendered (read from storage);
    // sharedDocumentListSave covers the live FormArray, filtered to dirty comments / touched Files.
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();

    // SaveOnly sent in the tuple even though SurgerySet cannot forward it (CF-027) — 1 = stay, 0 = close.
    this.saveOnly = !saveAndClose || this.documentGenerateSelected ? 1 : 0;

    // getRawValue() includes the read-only Elapsed controls (so they persist — D-11) and the sidebar-only
    // documentList control; strip the latter so the DTO round-trips clean.
    const raw = this.surgeryForm.getRawValue() as Surgery & { documentList?: unknown };
    delete raw.documentList;
    this.surgery = raw;
    this.theData = this.surgery;
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
    }

    // Post the audit row BEFORE the request: accessLogAdd registers its POST on subSink
    // (modulecomponent.ts:1195), which ngOnDestroy tears down (:857), and the Save & close branch below
    // navigates away inside the response handler — so a row posted there is cancelled in flight.
    this.logUpdates();

    this.subSink.sink = this.surgeryService
      .saveSurgery(this.surgery, this.extScreenData as UserFormForm, this.saveOnly)
      .subscribe(
        (oid: number) => {
          if (oid < 0) {
            // legacy verbatim (two spaces after the period)
            this.toastService.ErrorToast('There was a problem with the save.  Data was not saved.');
            this.documentGenerateSelected = null;
            return;
          }
          this.surgeryOID = oid;
          this.surgery.OID = oid;
          // Legacy re-assigns the returned OID onto the context episode — adopt it so a second Save does
          // not create a second case.
          this.episodeOID = oid;
          this.theData = this.surgery;
          this.moduleInfo = { ...this.moduleInfo, EpisodeOID: String(this.episodeOID) };
          // The Create/Modify row was posted from logUpdates() above; flag it so closeAccessLog
          // (modulecomponent.ts:1213) does not stack a Cancel row on top of a successful save.
          this.AccessLogSaved = true;
          if (this.documentGenerateSelected === null) {
            this.toastService.successToast();
          }
          this.surgeryForm.markAsPristine();
          this.child?.theForm?.markAsPristine();
          this.pendingClearIsNew = true;
          this.collapseAllGridRows();
          this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
          if (saveAndClose && this.documentGenerateSelected === null) {
            this.cleanupPage(this.theData?.LockID);
            this.router.navigate([this.getReturnRoute()]);
          }
          if (this.documentGenerateSelected !== null) {
            if (this.documentGenerateSelected === 'singleDocument') {
              this.generateDocumentsComponent?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.generateDocumentsComponent?.loadGroupDocument();
            }
            this.documentGenerateSelected = null;
          }
        },
        () => {
          this.toastService.ErrorToast();
          this.documentGenerateSelected = null;
        }
      );
  }

  public logUpdates(): void {
    const isNew = (this.surgeryOID ?? 0) === 0;
    this.accessLogAdd(
      isNew ? AccessLogAction.Create : AccessLogAction.Modify,
      this.accessLog,
      this.functionCode,
      this.surgery,
      undefined,
      !isNew    // postAsNewEntry: false for Create (close the Access row), true for Modify (append)
    );
  }

  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.surgeryForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const idx = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === SurgeryTabHeaders.UserFields);
      if (idx >= 0) {
        this.formTabs.tabs[idx].active = true;
        this.invalidTabAndFields.set(SurgeryTabs[SurgeryTabs.UserFields], new Set(['UserFields']));
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  private clearIsNewOnAllRows(): void {
    for (const arrayName of ['Procedures', 'EncounterProcedures', 'SurgTeam', 'HospSupport']) {
      const arr = this.surgeryForm.get(arrayName) as UntypedFormArray;
      arr?.controls.forEach(ctrl => ctrl.get('isNew')?.setValue(false, { emitEvent: false }));
    }
  }

  private collapseAllGridRows(): void {
    this.customTableSelection = {
      Procedures: { ID: this.customTableSelection?.Procedures?.ID ?? 0, Status: false },
      EncounterProcedures: { ID: this.customTableSelection?.EncounterProcedures?.ID ?? 0, Status: false },
      SurgTeam: { ID: this.customTableSelection?.SurgTeam?.ID ?? 0, Status: false },
      HospSupport: { ID: this.customTableSelection?.HospSupport?.ID ?? 0, Status: false },
    };
    this.cd.markForCheck();
  }

  // --- ModuleComponent abstract members -----------------------------------------------------------
  protected cleanUpForm(): void {
    this.surgeryForm?.reset();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetSurgeryTabReference();
  }

  protected getDataToStore(): SurgeryStorageEntity {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.surgeryForm?.dirty });
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      updatedEpisodeOID: this.surgeryOID,
      patient: this.patient,
      theData: this.surgeryForm?.getRawValue() as Surgery,
      extScreenData: this.extScreenData,
      hasProcs: this.hasProcs,
      expandedRows: this.customTableSelection,
      isInquiryMode: this.isInquiryMode,
      isDirty: this.surgeryForm?.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      documentSidebarState: this.lastDocumentStatus,
      documentLength: this.documentLength,
      invalidTabAndFields: this.invalidTabAndFields,
      loadedUserFields: this.loadedUserFields,
      renderedUf: this.renderedUF,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      selectedTab: this.selectedTab,
    } as SurgeryStorageEntity;
  }

  protected override assignDataFromStorage(storedData: SurgeryStorageEntity): void {
    super.assignDataFromStorage(storedData);
    if (!storedData) {
      return;
    }
    this.surgery = storedData.theData;
    this.theData = this.surgery;
    this.surgeryOID = this.surgery?.OID ?? 0;
    this.isInquiryMode = storedData.isInquiryMode;
    this.hasProcs = storedData.hasProcs ?? false;
    if (storedData.expandedRows) {
      this.customTableSelection = { ...storedData.expandedRows };
      this.cd.markForCheck();
    }
    this.extScreenData = storedData.extScreenData;
    this.storedRenderedUf = storedData.renderedUf ?? false;
    if (this.extScreenData?.RootField) {
      this.loadedUserFields = true;
    }
    // Restore the previously selected tab for tab retention
    this.selectedTab = storedData.selectedTab;
  }
}
