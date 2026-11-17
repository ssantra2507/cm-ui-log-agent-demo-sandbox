/* eslint-disable @typescript-eslint/no-explicit-any */
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  EffectRef,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, of, timer } from 'rxjs';
import { filter, map, switchMap, take, tap } from 'rxjs/operators';
import { AccessLogAction, MidasFunctions, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { updateFormValidity } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import {
  EmployeeHealthEvent,
  EmployeeHealthStorageEntity,
  EmployeeHealthTabHeaders,
  EmployeeHealthTabs,
  GetEmployeeHealthTabReference,
} from 'src/cm-model/employee-health';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  EmployeeHealthService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { RiskMgmtHeaderComponent } from '../header/header.component';
import { buildEmployeeHealthRow } from './employee-health-row-builders';
import { MedicalTabComponent } from './medical-tab/medical-tab.component';
import { ImmunizationsTestingTabComponent } from './immunizations-testing-tab/immunizations-testing-tab.component';
import { InjuriesTabComponent } from './injuries-tab/injuries-tab.component';
import { ExposuresTabComponent } from './exposures-tab/exposures-tab.component';
import { FollowupTabComponent } from './followup-tab/followup-tab.component';
import { InterviewsTabComponent } from './interviews-tab/interviews-tab.component';
import { EmployeeHealthTestIds } from './employee-health.testids';

/** Employee Health component — 5-static-tab (+ dynamic UserFields) standalone employee-health form,
 * consolidated from the original 8-tab layout per the Figma tab-consolidation refactor: History merged
 * into Medical, Immunizations/Risks swapped between Medical and the renamed Immunizations & Testing tab,
 * Followup + Interviews combined under one tab bar entry (still 2 separate components).
 * Follows the modern standalone + ModuleComponent pattern (mirrors HCM Certification). The read-only
 * header and each tab's grids are decomposed into child components; the parent still owns the reactive
 * form, load/save/storage, User Fields coordination, and the app-wide Comments side panel.
 */
@Component({
  selector: 'cm-risk-mgmt-employee-health',
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    NgxSpinnerModule,
    RiskMgmtHeaderComponent,
    MedicalTabComponent,
    ImmunizationsTestingTabComponent,
    InjuriesTabComponent,
    ExposuresTabComponent,
    FollowupTabComponent,
    InterviewsTabComponent,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // Required: Alloy <sympl-tabs> are web components and need ViewEncapsulation.None for ::ng-deep styling.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './employee-health.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./employee-health.component.scss'],
})
export class EmployeeHealthComponent
  extends ModuleComponent<EmployeeHealthEvent, EmployeeHealthStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = EmployeeHealthTestIds;

  /** Employee Health data model loaded from the API */
  employeeHealthEvent: EmployeeHealthEvent;
  /** Employee Health reactive form */
  employeeHealthForm: UntypedFormGroup = this.getDefaultEmployeeHealthForm();

  /** Route/context state */
  employeeOID = 0;
  employeeHealthOID = 0;
  /** Employee display name (drives the header and the delete-episode call) */
  employeeName = '';

  /** SaveOnly flag (1 = save, 0 = save and close) */
  saveOnly = 0;

  /** Secure-comment flags — one per comment field, keyed on its own Secure Comment Maintenance entry.
   * Legacy derives the entry name by reflection as `<ServerClasses class>.<field>` (MGrid/LoadFunctions.vb
   * SecureCommentsNew), so every comment field is configured independently — a single form-wide flag would
   * mis-secure five of the six. `secureComments` (inherited from ModuleComponent) covers the episode-level
   * EmployeeHealthComments shown in the Comments side panel. */
  secureInjuryComments = false;
  secureImmunizationComments = false;
  secureStdDxTestComments = false;
  secureExposureComments = false;
  secureInterviewNotes = false;

  /** User Fields coordination (see user-fields-pattern.md) */
  loadedUserFields = false;
  renderedUF = false;
  storedRenderedUf: boolean;
  hasMandatory: boolean;
  hasMandatoryUserFields: boolean;
  isInvalidUF = false;

  /** Triggers focus navigation to the first invalid field after a failed save attempt. */
  public focusInvalidField: boolean = false;
  /** Expose the tab-headers enum for the template. */
  readonly TabHeaders = EmployeeHealthTabHeaders;
  /** Selected tab index (1-based, matches Alloy tabs event.detail.index + 1) */
  public selectedTabIndex: number = 1;

  /** Generate-Documents child (top-bar "Documents"); mirrors Workers' Compensation. */
  @ViewChild(RiskMgmtHeaderComponent) generateDocumentsComponent!: RiskMgmtHeaderComponent;

  /** Context passed to cm-app-generate-documents. Employee Health is employee-keyed (non-patient), so the
   *  document context is scoped by the EH edit function + the selected employee rather than by
   *  patient/encounter/episode (mirrors Workers' Compensation). */
  public moduleInfo: ModuleInfo;
  /** Query used by the base document-count / document-list sidebar (employee-keyed, mirrors WorkersComp). */
  public valueData: ReporTrackDocumentListQuery;
  /** Document to generate, captured from the generate-documents child before save. */
  public documentGenerateSelected: string = null;
  /** Document-list side panel child, resolved once the sidebar renders it. Needed so per-row comment
   *  validation on the panel can be checked before a save (mirrors Workers' Compensation). */
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** Document-list side panel state. Deliberately separate from the inherited `sidebarEnabled`, which
   *  the Comments panel owns — sharing one flag left the WC form's link dead on the second click
   *  (AB#1711053 issue 1); EH inherits the same shared-flag pitfall so it gets the same fix upfront. */
  public isDocumentSidebarEnabled = false;
  /** Snapshot of `isDocumentSidebarEnabled` taken at the start of `ngOnDestroy`, before that flag is
   *  reset to false. `getDataToStore()` (called from the base `ngOnDestroy`, which runs after this
   *  component's own `ngOnDestroy` body) persists this snapshot rather than the already-reset live flag,
   *  so a pill switch-away-and-back restores the panel open/closed exactly as it was left (AB#1736153;
   *  mirrors `risk-event.component.ts:529,1662`). */
  private lastDocumentStatus = false;
  /** Storage key for the document-list panel state (mirrors Workers' Comp AB#1711053). */
  public storageKey: string;
  /** Guards the one-time registerForSidebarDocument() call in afterUserFieldsLoaded so it only fires
   *  once even when afterUserFieldsLoaded is re-entered (e.g. from a stored pill restore). */
  private documentSidebarRegistered = false;
  /** Reacts to coreService.countOfDocument (set true by DocumentListComponent whenever a document is
   * added/generated) and refreshes the "Documents" badge count via commonEffect()/countOfList(). */
  countEffect: EffectRef;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    private ehService: EmployeeHealthService,
    public modalRef: BsModalRef,
    private elementRef: ElementRef,
    protected toastService: ToastNotificationService,
    uiControlComponentService: UIControlComponentService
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
      CMFunctionsTree.EmployeeHealth,
      helpService,
      toastService,
      null,
      uiControlComponentService
    );
    this.formName = 'EmplHealth';
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  /** getTabReferences required by ModuleComponent for invalid-tab navigation. */
  protected getTabReferences(): { ByField; ByTab? } {
    return GetEmployeeHealthTabReference();
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    // r2: the employee is chosen in the shared EmployeeLookup modal (from the Risk menu), which
    // navigates here with the resolved EmployeeOID in the route. The record is loaded below from
    // that param (EH has no Select-Case step — it is one record per employee).
    this.employeeOID = Number(this.route.snapshot.paramMap.get('EmployeeOID')) || 0;
    // The EmployeeLookup modal passes the picked employee name in the route (mirrors ClaimsMgmt's
    // :NonPatientName). Seed employeeName so the header strip populates before the record load
    // resolves ('0' is the Navigation empty-name sentinel).
    const nonPatientName = this.route.snapshot.paramMap.get('NonPatientName');
    this.employeeName = nonPatientName && nonPatientName !== '0' ? nonPatientName : '';
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.uiControlComponentService.GenericUF.next(true);
    this.employeeHealthForm = this.getDefaultEmployeeHealthForm();

    this.buildDocumentContext();

    this.initializePageTracking();

    this.getSecureComments();

    // Only load immediately when relaunched from a stored pill that already resolved an employee.
    if (!this.employeeHealthEvent && this.employeeOID) {
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.getEmployeeHealthFromDB();
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit(this.employeeHealthForm, this.employeeHealthEvent);
    this.registerForSidebarComments();
  }

  ngOnDestroy(): void {
    // Snapshot before resetting below — this is what getDataToStore() (called from super.ngOnDestroy())
    // persists, so a pill switch-away-and-back restores the panel's open/closed state (AB#1736153).
    this.lastDocumentStatus = this.isDocumentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    // Reset document sidebar state so the next form doesn't inherit a stale open state (AB#1711945).
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDocumentSidebarEnabled = false;
    // Clear the employee context so the shared patient header doesn't carry it into the next form.
    this.patientService.clearEmployee();
    this.countEffect.destroy();
    super.ngOnDestroy();
  }

  /** Override to handle Alloy sympl-tabs event format and User Fields deferred rendering. */
  override onTabSelect(event: any): void {
    super.onTabSelect(event);
    this.selectedTabIndex = (event?.detail?.index ?? 0) + 1;
    if (event?.detail?.name === EmployeeHealthTabHeaders.UserFields) {
      this.loadUFOnSelect(event);
    }
  }

  /** Returns the 1-based index of the first tab with validation errors, for pill-restore navigation. */
 private getFirstInvalidTabIndex(): number {
    const tabs = Object.keys(EmployeeHealthTabHeaders);
    const index = tabs.findIndex(tab =>
      this.invalidTabAndFields.has(tab)
    );

    return index >= 0 ? index + 1 : -1;
  }

  /** Pushes the loaded employee's read-only detail into the shared patient header (r2). The app-wide
   *  `app-patheader` renders the collapsible Employee bar from this context (see PatientService.setEmployee).
   *  Employee selection no longer happens in-form — it happens in the EmployeeLookup modal. The header
   *  detail values live on the reactive form (only Employee + EmployeeNo are on the API model), so read
   *  them from the form (populated by the record-load patchValue). */
  private pushEmployeeToHeader(): void {
    const name = this.employeeHealthEvent?.Employee?.Name || this.employeeName;
    if (!name) {
      this.patientService.clearEmployee();
      return;
    }
    const raw = this.employeeHealthForm?.getRawValue() ?? {};
    const dictName = (value: unknown): string =>
      value && typeof value === 'object' ? (value as { Name?: string }).Name ?? '' : '';
    this.patientService.setEmployee({
      Name: name,
      SexDobAge: raw.Birthdate ?? '',
      JobTitle: dictName(raw.JobTitle),
      // EmployeeNo lives only on the form for EH (the API model carries just the Employee DictTerm).
      EmployeeNo: raw.EmployeeNo ?? '',
      // Unchanged rule: Employee No. shows unless the site param EMPLOYEE NUMBER DISPLAY? is off. The
      // r1 header always displayed it; the site-param gate stays a follow-up (shared with 9.4-r2).
      ShowEmployeeNo: true,
      Department: dictName(raw.Department),
      ActiveEmployment: raw.StatusActive ?? '',
      CostCenter: dictName(raw.CostCenter),
      TerminationDate: raw.DateOfTermination ?? '',
      Status: raw.Status ?? '',
    });
  }

  /** Three-step init chain flattened with switchMap:
   *  route params → getEmployeeHealthOID → getEmployeeHealth. */
  getEmployeeHealthFromDB(): void {
    this.subSink.sink = this.ehService
      .getEmployeeHealthOID(this.employeeOID)
      .pipe(
        switchMap((healthOID: number) => {
          this.employeeHealthOID = healthOID ?? 0;
          return this.ehService.getEmployeeHealth(this.employeeOID, this.employeeHealthOID, this.functionCode);
        })
      )
      .subscribe(
        (response) => {
          this.employeeHealthEvent = response.Data ?? {};
          this.theData = this.employeeHealthEvent;
          this.employeeHealthOID = this.employeeHealthEvent.OID ?? this.employeeHealthOID;
          // Preserve the selected employee: a brand-new record (no EmplHealthOID yet) comes back
          // without the Employee DictTerm, so fall back to the one the user just picked.
          if (!this.employeeHealthEvent.Employee?.OID && this.employeeOID) {
            this.employeeHealthEvent.Employee = { OID: this.employeeOID, Name: this.employeeName, Code: '' };
          }
          this.employeeName = this.employeeHealthEvent.Employee?.Name || this.employeeName;
          this.loadEmployeeDemographics();
          const ext = response.ExtScreenData;
          if (ext?.RootField) {
            this.extScreenData = { ...ext };
            this.loadedUserFields = true;
          }
          this.employeeHealthEvent.ExtScreen = response.ExtScreenData;
          this.extScreenData = response.ExtScreenData;
          this.updateMyFooter({ description: this.employeeName });
          this.assignFields();
          this.spinner?.hide();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** loadEmployeeDemographics fetches the employee demographic strip and patches the read-only header. */
  private loadEmployeeDemographics(): void {
    if (!this.employeeOID) {
      return;
    }
    this.subSink.sink = this.ehService
      .getEmployee(this.employeeOID)
      .pipe(filter((employee) => !!employee))
      .subscribe((employee) => {
        this.employeeHealthForm.patchValue({
          EmployeeNo: employee.EmployeeNo ?? this.employeeHealthForm.get('EmployeeNo')?.value ?? '',
          Birthdate: employee.Birthdate ?? '',
          JobTitle: employee.JobTitle ?? this.emptyDictEntry,
          Department: employee.Department ?? this.emptyDictEntry,
          CostCenter: employee.CostCenter ?? this.emptyDictEntry,
          Status: employee.Status?.Name ?? '',
          StatusActive: employee.StatusActive ?? '',
          DateOfTermination: employee.DateOfTermination ?? '',
        });
        this.pushEmployeeToHeader();
      });
  }

  /** onAssignedField sets up inquiry mode after the data loads. */
  protected onAssignedField(): void {
    this.setInquiryMode(this.employeeHealthEvent, 'EMHI', 'EMHE', this.employeeHealthForm, 'Employee Health - Read-Only');
  }

  /** afterUserFieldsLoaded hydrates the grids + patches the form once data and user fields are loaded. */
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.hydrateEmployeeHealth();
    this.employeeHealthForm.patchValue(this.employeeHealthEvent);
    // setInquiryMode's theForm.disable() (called earlier from onAssignedField) is a POINT-IN-TIME
    // operation — it snapshots the control tree, so every grid row pushed by hydrateEmployeeHealth()
    // above would stay enabled and editable in read-only mode. Re-apply the disable now that the
    // FormArrays are populated (AB#1707171).
    if (this.isInquiryMode) {
      this.employeeHealthForm.disable({ emitEvent: false });
    }
    // The employee header values are now populated on the form — surface them in the shared header bar.
    this.pushEmployeeToHeader();
    this.uiControlComponentService.formPatchCompleted.set(true);
    this.setFormStatus();
    // Register the document-list side panel after data is loaded — data is guaranteed here, unlike
    // ngAfterViewInit (mirrors Workers' Comp AB#1711945).
    if (!this.documentSidebarRegistered) {
      this.registerForSidebarDocument();
      this.documentSidebarRegistered = true;
    }
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.employeeHealthEvent);
    }
  }

  /** Registers this form with the app-wide Document list side panel (mirrors Workers' Comp
   *  AB#1711053). Employee Health is **employee-keyed, not non-patient-keyed**: the employee OID
   *  travels in `patientOID` and no `nonPatientName` is sent, exactly as legacy does for EMHE/EMHI
   *  (`MainMDIForm.vb:7884-7908`, `ModuleBaseForm.vb:1823-1868`). Mirrors `buildDocumentContext`'s
   *  `valueData` shape so the count and the list can never disagree. `formOID` must stay null — the
   *  shared grid maps it to FocusOID, a Focus-study key (AB#1711880). */
  public registerForSidebarDocument(): void {
    this.buildDocumentContext();
    // Capture the pill-restored open flag before subscribing below — the subscribe's first (synchronous)
    // emission overwrites isDocumentSidebarEnabled with whatever the shared BehaviorSubject's current
    // value is (typically false, left behind by whatever form closed it last), clobbering the restore.
    const reopenPanel = this.isDocumentSidebarEnabled;
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.isDocumentSidebarEnabled = status;
          if (status) {
            const ehOID = this.employeeHealthEvent?.OID ?? this.employeeHealthOID ?? 0;
            this.storageKey = `docList_${this.employeeOID}_0_${ehOID}`;
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.employeeHealthForm?.get('documentList'),
              patientOID: this.employeeOID,
              encounterOID: 0,
              formOID: null,
              episodeOID: ehOID,
              documentLength: this.documentLength,
              functionCode: this.valueData?.FunctionCode as MidasFunctions,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
    // Reopen the panel now that buildDocumentContext() above has run against fully-loaded data
    // (AB#1736153 pill-restore case). Pushing this AFTER the subscribe is set up means our own tap
    // is what reacts to it, republishing setDocumentDetails with the correct post-load context —
    // instead of the global sidebar mounting DocumentListComponent against a stale/previous-form
    // context the moment the panel is flagged open.
    if (reopenPanel) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }
  }

  /** Toggles the document-list side panel. Overrides the base method to use this form's dedicated
   *  `isDocumentSidebarEnabled` flag instead of the shared `sidebarEnabled` (which the Comments panel
   *  owns). Sharing one flag caused the dead-second-click issue on Workers' Comp (AB#1711053 issue 1);
   *  Employee Health gets the fix upfront. Mirrors `workers-compensation.component.ts:1423-1431`. */
  override toggleDocumentSidebar(): void {
    this.isDocumentSidebarEnabled = !this.isDocumentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(this.isDocumentSidebarEnabled);
  }

  // ---------------------------------------------------------------------------
  // Secure comments
  // ---------------------------------------------------------------------------

  /** Resolve the secure flag for every comment field on the form, plus the ESCM override.
   * Each entry name matches what legacy derives by reflection (`<ServerClasses class>.<field>` —
   * MGrid/LoadFunctions.vb:1551 SecureCommentsNew) so Secure Comment Maintenance drives both apps
   * off the same key. CoreService caches per name for the session, mirroring legacy's
   * ServerFactory.CommentStatusGet cache. */
  getSecureComments(): void {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    const fields: { name: string; apply: (secured: boolean) => void }[] = [
      { name: 'EMPLOYEEHEALTH.EMPLOYEEHEALTHCOMMENTS', apply: (s) => (this.secureComments = s) },
      { name: 'EMPLOYEEHEALTH_INJURIES.COMMENTS', apply: (s) => (this.secureInjuryComments = s) },
      { name: 'EMPLOYEEHEALTH_IMMUNIZATIONS.COMMENTS', apply: (s) => (this.secureImmunizationComments = s) },
      { name: 'EMPLOYEEHEALTH_STDDXTESTS.COMMENTS', apply: (s) => (this.secureStdDxTestComments = s) },
      {
        name: 'EMPLOYEEHEALTH_COMMUNICABLEEXPOSURES.COMMENTS',
        apply: (s) => (this.secureExposureComments = s),
      },
      { name: 'EMPLOYEEHEALTH_INTERVIEWS.INTERVIEWNOTES', apply: (s) => (this.secureInterviewNotes = s) },
    ];

    fields.forEach((field) => {
      this.subSink.sink = this.coreService?.getSecureComment(field.name).subscribe({
        next: (response) => field.apply(response?.Secured ?? false),
        error: (err) => console.log(err),
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Comments side panel (mirror risk-event)
  // ---------------------------------------------------------------------------

  toggleCommentSidebar(): void {
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }

  private registerForSidebarComments(): void {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              id: 'sidebarComment',
              label: 'Comments',
              commentsData: this.employeeHealthForm?.get('EmployeeHealthComments')?.value,
              isSecure: this.secureComments,
              overrideSecure: this.secureOverride,
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.employeeHealthForm?.get('EmployeeHealthComments')?.patchValue(commentsData);
        this.employeeHealthForm?.get('EmployeeHealthComments')?.markAsDirty();
      });
  }

  // ---------------------------------------------------------------------------
  // Form array accessor
  // ---------------------------------------------------------------------------

  public getArray(name: string): UntypedFormArray {
    return this.employeeHealthForm.get(name) as UntypedFormArray;
  }

  // ---------------------------------------------------------------------------
  // Hydrate / build form arrays (parent owns the form, so hydrate stays here)
  // ---------------------------------------------------------------------------

  private hydrateEmployeeHealth(): void {
    const ev = this.employeeHealthEvent;
    ev.Medications = ev.Medications ?? [];
    ev.Allergies = ev.Allergies ?? [];
    ev.Immunizations = ev.Immunizations ?? [];
    ev.PastHistory = ev.PastHistory ?? [];
    ev.Visits = ev.Visits ?? [];
    ev.Risks = ev.Risks ?? [];
    ev.StdDxTests = ev.StdDxTests ?? [];
    ev.Injuries = ev.Injuries ?? [];
    ev.CommunicableExposures = ev.CommunicableExposures ?? [];
    ev.EnvironmentalExposures = ev.EnvironmentalExposures ?? [];
    ev.Followup = ev.Followup ?? [];
    ev.Interviews = ev.Interviews ?? [];
    ev.Files = ev.Files ?? [];

    this.pushRows('Medications', ev.Medications.length);
    this.pushRows('Allergies', ev.Allergies.length);
    this.pushRows('Immunizations', ev.Immunizations.length);
    this.pushRows('PastHistory', ev.PastHistory.length);
    this.pushRows('Visits', ev.Visits.length);
    this.pushRows('Risks', ev.Risks.length);
    this.pushRows('StdDxTests', ev.StdDxTests.length);
    this.pushRows('Injuries', ev.Injuries.length);
    this.pushRows('CommunicableExposures', ev.CommunicableExposures.length);
    this.pushRows('EnvironmentalExposures', ev.EnvironmentalExposures.length);
    this.pushRows('Followup', ev.Followup.length);
    this.pushRows('Interviews', ev.Interviews.length);

    // Files placeholders so patchValue() hydrates existing attachments (mirrors risk-event). The
    // root Files array is episode-level; each expandable-grid row carries its own Files array.
    this.pushFilePlaceholders(this.getArray('Files'), ev.Files.length);
    this.hydrateRowFiles('Immunizations', ev.Immunizations);
    this.hydrateRowFiles('StdDxTests', ev.StdDxTests);
    this.hydrateRowFiles('Injuries', ev.Injuries);
    this.hydrateRowFiles('CommunicableExposures', ev.CommunicableExposures);
    this.hydrateRowFiles('EnvironmentalExposures', ev.EnvironmentalExposures);
    this.hydrateRowFiles('Interviews', ev.Interviews);
  }

  private pushRows(arrayName: string, count: number): void {
    const fa = this.getArray(arrayName);
    for (let i = 0; i < count; i++) {
      fa.push(buildEmployeeHealthRow(arrayName, this.fb, this.customValidators));
    }
  }

  /** Push blank { File } placeholders so patchValue() can hydrate saved attachments (risk-event pattern). */
  private pushFilePlaceholders(filesArray: UntypedFormArray, count: number): void {
    for (let i = 0; i < count; i++) {
      filesArray.push(this.fb.control({ File: this.emptyDictEntry }));
    }
  }

  /** Add per-row Files placeholders for an expandable grid, matching each row's saved file count. */
  private hydrateRowFiles(arrayName: string, rows: Array<{ Files?: unknown[] }>): void {
    const fa = this.getArray(arrayName);
    (rows ?? []).forEach((row, i) => {
      const rowFiles = fa.at(i)?.get('Files') as UntypedFormArray;
      if (rowFiles) {
        this.pushFilePlaceholders(rowFiles, row?.Files?.length ?? 0);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Save / delete
  // ---------------------------------------------------------------------------

  /** Builds the employee-keyed document context used by cm-app-generate-documents. Employee Health is a
   *  non-patient form, so the documents are scoped by the EH edit function + the selected employee rather
   *  than by patient/encounter/episode (mirrors Workers' Compensation buildDocumentContext). Called on init;
   *  moduleInfo depends only on functionCode + employeeOID, both resolved in ngOnInit. */
  private buildDocumentContext(): void {
    // The document list always queries with the edit function code, even from the inquiry (read-only) view.
    let documentListFunction = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      documentListFunction = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    this.moduleInfo = {
      functionCode: documentListFunction,
      // Employee Health has no episode concept (legacy EmplHealth.vb:3367 sends only Employee.OID to
      // document generation) — the employee OID is the PatientOID, not the EpisodeOID (AB#1714972).
      EncounterOID: '0',
      EpisodeOID: '0',
      PageSize: 5,
      PatientOID: String(this.employeeOID),
    };
    // Build the document-list query shape (employee-keyed: PatientOID carries employee, no NonPatientName).
    // Mirrors registerForSidebarDocument so the count and the list can never disagree (AB#1736153).
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.employeeOID,
      FunctionCode: documentListFunction,
      EncounterOID: 0,
      FocusOID: null, // Must stay null — the shared grid maps it to FocusOID, a Focus-study key (AB#1711880).
    };
    // Add the documentList FormArray if it doesn't exist (it's required by the shared DocumentListComponent).
    if (!this.employeeHealthForm.contains('documentList')) {
      this.employeeHealthForm.addControl('documentList', this.fb.array([]));
    }
    // Fetch the document count for the header badge.
    this.countOfList();
  }

  /** validateForm receives the selected document from the generate-documents child, then saves. */
  validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm(false);
  }

  async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (this.employeeHealthForm.valid && (this.hasMandatory || this.hasMandatoryUserFields) && !this.renderedUF) {
      if (this.hasVisibleMandatoryUserFields()) {
        this.isInvalidUF = true;
        this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(EmployeeHealthTabs);
        return;
      }
    }
    this.isInvalidUF = false;
    this.saveOnly = saveAndClose ? 0 : 1;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.invalidTabAndFields.clear();

    this.buildEmployeeHealth();
    updateFormValidity(this.employeeHealthForm);
    // Check for DocumentComment validation errors using document-list component (mirrors Risk Event, Workers' Comp).
    const hasDocumentCommentError =
      this.documentListComponent?.validateDocumentComments()?.hasError ?? false;

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
      userFieldsValid = false;
    }

    this.subSink.sink = this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        switchMap(() => {
          if (this.employeeHealthForm.valid && userFieldsValid && !hasDocumentCommentError) {
            this.submittedInvalid = false;
            this.finishSave(saveAndClose);
            return of(true);
          }
          // Drop any pending document-generate request so it can't fire on a later valid save.
          this.documentGenerateSelected = null;
          this.processInvalidSave(EmployeeHealthTabs);
          this.focusInvalidField = true;
          return EMPTY;
        })
      )
      .subscribe();
    this.subSink.sink = timer(3500)
      .pipe(take(1))
      .subscribe(() => (this.saveClicked = false));
  }

  private finishSave(saveAndClose: boolean): void {
    this.cleanUpSecureCommentBeforeSave();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.employeeHealthEvent.ExtScreen = this.extScreenData;
      this.coreService.cleanupSecureCommentsFrom(this.employeeHealthEvent.ExtScreen);
    }
    // Post the audit-log entry BEFORE the save request goes out, so it has a head start over the
    // Save & Close navigation below (which destroys this component and cancels any still-in-flight
    // subSink subscription, including a post-save audit POST) - AB#1733989, mirrors AB#1731676/PR #7101,
    // hoisted into ModuleComponent.logAccessOnSave so it's shared rather than duplicated per form.
    const loggedAction = this.logAccessOnSave(this.employeeHealthEvent);
    this.subSink.sink = this.ehService
      .saveEmployeeHealth(this.employeeHealthEvent, this.employeeHealthEvent.ExtScreen, this.saveOnly)
      .subscribe(
        (response) => {
          if (response && response >= 0) {
            this.employeeHealthForm.get('OID')?.setValue(response);
            // Mark the save logged BEFORE the document-generate branch below, which returns early:
            // leaving this until after it let closeAccessLog() post a spurious Cancel entry on destroy,
            // and left formState unpromoted. Must precede every early return on a success path.
            this.afterAccessLoggedSave(loggedAction);
            // CF-009: when the save was triggered by the Generate-documents child, launch the document
            // modal instead of firing the "saved" toast, then clear the flag and return (mirrors
            // Workers' Compensation finishSave).
            if (this.documentGenerateSelected !== null) {
              // Guard the ViewChild: the generate-documents child may not be present/rendered
              // (e.g. inquiry mode), so never call into it unguarded.
              if (this.documentGenerateSelected === 'singleDocument') {
                this.generateDocumentsComponent?.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.generateDocumentsComponent?.loadGroupDocument();
              }
              // The Create entry above was posted with OID 0 (record didn't exist yet); now that the
              // save returned the real OID, follow up so the audit trail carries it instead of 0.
              if (loggedAction === AccessLogAction.Create) {
                this.postAccessLogUpdate(AccessLogAction.Modify, response);
              }
              this.documentGenerateSelected = null;
              return;
            }
            this.toastService.successToast();
            if (saveAndClose) {
              this.cleanupPage(this.employeeHealthEvent.LockID);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.employeeHealthForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
            }
          } else {
            this.afterAccessLogSaveFailed();
            this.toastService.ErrorToast();
          }
        },
        () => {
          this.afterAccessLogSaveFailed();
          this.toastService.ErrorToast();
        }
      );
  }

  /** Strips the leading secure-comment mask marker (`$C(4)` / ``) that IRIS prepends to a
   *  secured comment on load, before the event is sent back on save. Without this the marker
   *  round-trips to `EmplHealthSet`, which cannot persist the control character — the ServerMethod
   *  errors and the WebAPI raises "Cache ServerMethod errored" (CacheClient.vb:322). Mirrors the
   *  Risk Event save-side cleanup (`risk-event.component.ts:1142`). Covers every entity comment
   *  field; the User Fields ExtScreen is cleaned separately via `cleanupSecureCommentsFrom`. */
  private cleanUpSecureCommentBeforeSave(): void {
    const ev = this.employeeHealthEvent;
    ev.EmployeeHealthComments = this.prepCommentForSave(ev.EmployeeHealthComments);
    ev.Injuries?.forEach((row) => (row.Comments = this.prepCommentForSave(row.Comments)));
    ev.Immunizations?.forEach((row) => (row.Comments = this.prepCommentForSave(row.Comments)));
    ev.StdDxTests?.forEach((row) => (row.Comments = this.prepCommentForSave(row.Comments)));
    ev.CommunicableExposures?.forEach((row) => (row.Comments = this.prepCommentForSave(row.Comments)));
    ev.Interviews?.forEach((row) => (row.InterviewNotes = this.prepCommentForSave(row.InterviewNotes)));
  }

  /** buildEmployeeHealth merges the form values into the event prior to save. */
  private buildEmployeeHealth(): void {
    if (!this.isInquiryMode) {
      const values = this.employeeHealthForm.getRawValue();
      this.employeeHealthEvent = { ...this.employeeHealthEvent, ...values };
      this.cleanUpForm();
    }
  }

  protected cleanUpForm(): void {
    const ev = this.employeeHealthEvent as any;
    [
      'Medications',
      'Allergies',
      'Immunizations',
      'PastHistory',
      'Visits',
      'Risks',
      'StdDxTests',
      'Injuries',
      'CommunicableExposures',
      'EnvironmentalExposures',
      'Followup',
      'Interviews',
    ].forEach((name) => this.clearEmpty(ev[name], true));
  }

  /** Delete button visibility: NPDEL + existing record + not inquiry (EmplHealth.vb:3580,3882). */
  get showDeleteButton(): boolean {
    return (
      this.employeeHealthOID !== 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('NPDEL', true, false, true, false)
    );
  }

  deleteEntry(): void {
    this.subSink.sink = this.openMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this employee health record?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(
        take(1),
        switchMap(() => {
          if (this.messageRef.content.formsaved && this.messageRef.content.value === 'delete') {
            if (this.employeeHealthEvent.LockID) {
              this.lockingService.removeLock(this.employeeHealthEvent.LockID);
            }
            return this.ehService.deleteEpisode(this.employeeHealthOID, this.employeeName, this.functionCode);
          }
          return of(null);
        })
      )
      .subscribe(
        (result: string) => {
          if (result === '') {
            this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.employeeHealthEvent);
            this.toastService.genericToast('Employee health record deleted', '', 'success');
            this.cleanupPage();
            this.router.navigate([this.getReturnRoute()]);
          }
        },
        () => this.toastService.ErrorToast()
      );
  }

  // ---------------------------------------------------------------------------
  // User Fields coordination (see user-fields-pattern.md)
  // ---------------------------------------------------------------------------

  loadUFOnSelect(e?: any): void {
    if (e && !this.renderedUF) {
      this.buildEmployeeHealth();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  private navigateToUserFieldsTab(): void {
    if (this.cmAlloyTabs) {
      // User Fields is tab 6 (1-based), index 5 (0-based) — 5 static tabs + the dynamic UserFields tab,
      // per the Figma tab-consolidation refactor (was tab 8/index 7 in the pre-refactor 8-tab layout).
      this.selectTab(5);
      this.invalidTabAndFields.set(EmployeeHealthTabs.UserFields.toString(), new Set(['UserFields']));
      if (!this.renderedUF) {
        this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
        this.renderedUF = true;
      }
    }
  }

  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.employeeHealthForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  private hasVisibleMandatoryUserFields(): boolean {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      return MandatoryFieldChecker.hasVisibleMandatoryFields(currentUserFieldData, this.employeeHealthForm);
    }
    return false;
  }

  hasMandatoryField(fields: any[]): boolean {
    if (!fields || !Array.isArray(fields)) return false;
    return fields.some((field) => {
      if (field.Mandatory === true) {
        const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
        if (!fieldData) return true;
        const value = fieldData.DisplayValue || fieldData.LogicalValue;
        const isEmpty =
          !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);
        if (isEmpty) return true;
      }
      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields)) return true;
      return false;
    });
  }

  // ---------------------------------------------------------------------------
  // Pill / storage plumbing
  // ---------------------------------------------------------------------------

  protected initializePageTracking(): void {
    const componentKey = this.functionCode + '|' + this.employeeOID;
    // Keep the pill route in lockstep with the 3-segment route (includes :NonPatientName so relaunch
    // matches). Fall back to the Navigation empty-name sentinel '0' when no name was carried.
    const route =
      '/risk-mgmt/employee-health/' + this.functionCode + '/' + this.employeeOID + '/' + (this.employeeName || '0');
    const pillParams = { Name: 'Employee Health - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.employeeOID = storedData.employeeOID;
        this.employeeHealthOID = storedData.employeeHealthOID;
        this.employeeHealthEvent = storedData.employeeHealth;
        this.theData = storedData.employeeHealth;
        this.employeeName = storedData.employeeName;
        this.secureOverride = storedData.secureOverride;
        this.secureComments = storedData.secureComments;
        this.secureInjuryComments = storedData.secureInjuryComments ?? false;
        this.secureImmunizationComments = storedData.secureImmunizationComments ?? false;
        this.secureStdDxTestComments = storedData.secureStdDxTestComments ?? false;
        this.secureExposureComments = storedData.secureExposureComments ?? false;
        this.secureInterviewNotes = storedData.secureInterviewNotes ?? false;
        this.extScreenData = storedData.extScreenData;
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.storedRenderedUf = storedData.userfieldsClicked;
        this.invalidTabAndFields = storedData.invalidTabAndFields ?? new Map();
        this.isDirty = storedData.isDirty;
        this.submittedInvalid = storedData.submittedInvalid;
        // Injuries is the default-selected tab. Figma tab order is Medical, Immunizations & Testing,
        // Exposures, Injuries, Follow-up & Interviews, so Injuries sits at position 4 (1-based) in
        // the 5-tab consolidated layout.
        this.selectedTabIndex = storedData.selectedTabIndex ?? 4;
        if (this.submittedInvalid && this.invalidTabAndFields.size > 0) {
          const firstInvalidTab = this.getFirstInvalidTabIndex();
          if (firstInvalidTab !== -1) {
            this.selectedTabIndex = firstInvalidTab;
          }
        }
        // Remember the document-list side panel's open/closed state (AB#1736153). Deliberately NOT
        // re-opened here: the employee record/documentList FormArray aren't hydrated yet at this point
        // in ngOnInit, and registerForSidebarDocument() (called later, post-hydration, from
        // afterUserFieldsLoaded) is what actually reopens it — see the reopenPanel handling there.
        // Opening it here would mount the global sidebar's DocumentListComponent against whatever
        // context a previous form last left behind (its @Inputs only apply once, on mount).
        this.isDocumentSidebarEnabled = storedData.documentSidebarState ?? false;
        this.updateMyFooter({ description: this.employeeName });
        this.subSink.sink = timer(0)
          .pipe(take(1))
          .subscribe(() => this.assignFields(fromStorage));
      }
    }
    this.updateMyFooter({ componentKey });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.employeeHealthForm, this.employeeHealthEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore(): EmployeeHealthStorageEntity {
    this.buildEmployeeHealth();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      employeeOID: this.employeeOID,
      employeeHealthOID: this.employeeHealthOID,
      employeeHealth: this.employeeHealthEvent,
      employeeName: this.employeeName,
      secureOverride: this.secureOverride,
      secureComments: this.secureComments,
      secureInjuryComments: this.secureInjuryComments,
      secureImmunizationComments: this.secureImmunizationComments,
      secureStdDxTestComments: this.secureStdDxTestComments,
      secureExposureComments: this.secureExposureComments,
      secureInterviewNotes: this.secureInterviewNotes,
      extScreenData: this.extScreenData,
      invalidTabAndFields: this.invalidTabAndFields,
      userfieldsClicked: this.renderedUF,
      isDirty: this.employeeHealthForm.dirty,
      selectedTabIndex: this.selectedTabIndex,
      submittedInvalid: this.submittedInvalid,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  // ---------------------------------------------------------------------------
  // Attachments / help (episode-level header attachments)
  // ---------------------------------------------------------------------------

  /** CountFiles at episode level (header) or, when a row group is passed, that row's own Files. */
  public CountFiles(group?: UntypedFormGroup): number {
    const f = new Filefunctions();
    const target = group ?? this.employeeHealthForm;
    return target ? f.CountFiles(target) : 0;
  }

  /** AttachFiles opens the attach-files modal for the episode (header). */
  public AttachFiles(group?: UntypedFormGroup, title: string = 'Employee Health'): void {
    const f = new Filefunctions();
    f.AttachFile(group ?? this.employeeHealthForm, this.attachModalRef, this.isInquiryMode, title, this.modalService);
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('RiskManagement_EmplHealth');
  }

  /** getDefaultEmployeeHealthForm returns the reactive form covering all Employee Health tabs. */
  public getDefaultEmployeeHealthForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [''],
      LockID: [''],
      ExtScreenID: [''],
      EmployeeHealthComments: ['', this.customValidators.noInvalidCacheCharacters()],
      // Episode-level attachments. Required by Filefunctions.AttachFile/CountFiles — without this
      // FormArray the header "Attachments" button silently no-ops (see risk-event root Files).
      Files: this.fb.array([]),
      // Read-only employee header block (above the tabs). Only Employee is writable — it is the
      // selector that drives the record load; the rest auto-populate from the Employees record.
      Employee: this.emptyDictEntry,
      EmployeeNo: [''],
      Birthdate: [''],
      JobTitle: this.emptyDictEntry,
      Department: this.emptyDictEntry,
      CostCenter: this.emptyDictEntry,
      Status: [''],
      StatusActive: [''],
      DateOfTermination: [''],
      // Medical
      Medications: this.fb.array([]),
      Allergies: this.fb.array([]),
      Immunizations: this.fb.array([]),
      // History
      PastHistory: this.fb.array([]),
      Visits: this.fb.array([]),
      // Risks/Tests
      Risks: this.fb.array([]),
      StdDxTests: this.fb.array([]),
      // Injuries
      Injuries: this.fb.array([]),
      // Exposures
      CommunicableExposures: this.fb.array([]),
      EnvironmentalExposures: this.fb.array([]),
      // Follow-up
      Followup: this.fb.array([]),
      // Interviews
      Interviews: this.fb.array([]),
    });
  }
}
