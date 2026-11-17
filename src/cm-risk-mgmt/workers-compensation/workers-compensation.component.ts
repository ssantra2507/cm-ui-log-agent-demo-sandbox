/* eslint-disable @typescript-eslint/no-explicit-any */
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  EffectRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, of, Subject, timer } from 'rxjs';
import { filter, switchMap, take, takeUntil, tap } from 'rxjs/operators';
import { AccessLog, AccessLogAction, MidasFunctions, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { updateFormValidity } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { SubLevelSecurity } from 'src/cm-model/core';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import {
  MessageAction,
  MessageButtonType,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  WorkersCompensationEvent,
  WorkersCompensationStorageEntity,
  WorkersCompensationTabHeaders,
  WorkersCompensationTabs,
  GetWorkersCompensationTabReference,
} from 'src/cm-model/workers-compensation';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { ClaimsMgmtService } from 'src/cm-services/claims-mgmt/claims-mgmt.service';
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
  LockingService,
  OpenitemsService,
  PatientService,
  WorkersCompensationService,
} from 'src/cm-services/public-api';
import { RiskMgmtHeaderComponent } from '../header/header.component';
import { InjuryIllnessTabComponent } from './injury-illness-tab/injury-illness-tab.component';
import { TreatmentTabComponent } from './treatment-tab/treatment-tab.component';
import { ExpensesTabComponent } from './expenses-tab/expenses-tab.component';
import { ClaimReservesTabComponent } from './claim-reserves-tab/claim-reserves-tab.component';
import {
  buildDocumentListRow,
  buildExpenseAmountRow,
  buildExpenseRow,
  buildOffWorkRow,
  buildRestrictionRow,
} from './workers-compensation-row-builders';
import { WorkersCompensationTestIds } from './workers-compensation.testids';

/** Workers Compensation component — 5-tab standalone workers' compensation form.
 *  Follows the modern standalone + ModuleComponent pattern (mirrors Employee Health). The read-only
 *  employee header and each functional tab are decomposed into child components; this parent still
 *  owns the single reactive form, load/save/delete/storage, and User Fields coordination.
 *
 *  WorkersComp is employee-keyed: the employee is chosen inside the form via the header's Employee
 *  Name selector, which drives the record load and auto-populates the read-only header (the launch
 *  flow opens empty from the menu; EmployeeOID is 0 until picked — same shape as Employee Health).
 */
@Component({
  selector: 'cm-risk-mgmt-workers-compensation',
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    NgxSpinnerModule,
    RiskMgmtHeaderComponent,
    InjuryIllnessTabComponent,
    TreatmentTabComponent,
    ExpensesTabComponent,
    ClaimReservesTabComponent,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // Required: Alloy <sympl-tabs> are web components and need ViewEncapsulation.None
  encapsulation: ViewEncapsulation.None,
  templateUrl: './workers-compensation.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./workers-compensation.component.scss'],
})
export class WorkersCompensationComponent
  extends ModuleComponent<WorkersCompensationEvent, WorkersCompensationStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = WorkersCompensationTestIds;

  /** Workers Compensation data model loaded from the API */
  workersCompEvent: WorkersCompensationEvent;
  /** Workers Compensation reactive form */
  workersCompForm: UntypedFormGroup = this.getDefaultWorkersCompForm();

  /** Route/context state */
  employeeOID = 0;
  workersCompOID = 0;
  /** Employee display name (drives the header and the delete-episode call) */
  employeeName = '';

  /** Selected tab index (1-based, matches Alloy tabs event.detail.index + 1) */
  public selectedTabIndex: number = 1;

  /** SaveOnly flag (0 = save & close, 1 = save & keep open) */
  saveOnly = 0;

  /** Whether the current user has claim access for the selected episode (Add/Edit/Review Claim).
   *  Mirrors WorkersComp.vb:2867-2895 HasEpisodeAccessToClaims, which defaults to True — a record with
   *  no claim yet is always available to anyone holding WCXCLM — so this starts true and is narrowed
   *  in resolveEpisodeAccessToClaims() once the record (and its Claims OID) is known.
   *  A signal because the EntryView arm resolves asynchronously off an API call. */
  readonly hasEpisodeAccessToClaims = signal(true);

  /** The claim OID linked to this WC record (legacy miClaimOID, from objWorkersComp.Claims.OID).
   *  0 = no claim yet. Drives both the button label and which claim createEditClaim() opens. */
  readonly claimOID = signal(0);

  /** Secure-comment flags — one per comment field, keyed on its own Secure Comment Maintenance entry.
   * Legacy derives the entry name by reflection as `<ServerClasses class>.<field>` (MGrid/LoadFunctions.vb
   * SecureCommentsNew), so Description/Treatment/Comments are configured independently. `secureComments`
   * (inherited from ModuleComponent) covers WORKERSCOMPENSATION.COMMENTS on the Claim/Reserves tab. */
  secureDescription = false;
  secureTreatment = false;

  /** Whether the auto-generated incident number is in progress (mirrors mbAutoGeneratedIncNo). */
  private autoGeneratedIncNo = false;

  /** Last-persisted snapshot of the three comment fields (Description / Treatment / Comments), taken
   *  on load and refreshed after every successful save. `cm-comment` commits its edit into the parent
   *  control on blur — `CommentComponent.updateValues()` assigns `this.value`, whose setter calls
   *  `onChangeFn` — so by the time the unsaved-changes prompt appears the edited text is already on
   *  `workersCompForm` and on `workersCompEvent`. Nothing in the base `cancelForm()` Discard branch
   *  puts it back, so the edit survived into the reopened pill. Keeping the loaded values here gives
   *  Discard something to restore. */
  private commentBaseline: { Description: string; Treatment: string; Comments: string } = null;

  private destroyRef = inject(DestroyRef);

  /** AB#1722283 (race hardening): the pill-restore Claims-refresh GET (initializePageTracking) can still
   *  be in flight when Cancel fires. `takeUntilDestroyed` alone doesn't close that race — `ngOnDestroy`
   *  only runs after `router.navigate()`, which is *after* `leavePage()` has already released the lock
   *  synchronously via `cleanupPage()` — so this Subject lets `leavePage()` cancel the refresh itself,
   *  right before that release, guaranteeing its `next` handler never runs afterward to re-cache a lock
   *  nothing will subsequently close. */
  private cancelClaimsRefresh$ = new Subject<void>();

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
  readonly TabHeaders = WorkersCompensationTabHeaders;

  /** Generate-Documents child (top-bar "Documents"); mirrors Claims Management. */
  @ViewChild(RiskMgmtHeaderComponent) generateDocumentsComponent!: RiskMgmtHeaderComponent;

  /** Context passed to cm-app-generate-documents. WorkersComp is employee-keyed (non-patient), so the
   *  document context is scoped by the WC edit function + the selected employee rather than by
   *  patient/encounter/episode (WorkersComp.vb btnLetter / mnuDocumentList). */
  public moduleInfo: ModuleInfo;
  /** Query used by the base document-count / document-list sidebar (employee-keyed). */
  public valueData: ReporTrackDocumentListQuery;
  /** Document to generate, captured from the generate-documents child before save. */
  public documentGenerateSelected: string = null;
  /** Document-list side panel child, resolved once the sidebar renders it. Needed so per-row comment
   *  validation on the panel can be checked before a save (mirrors risk-event). */
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** Document-list side panel state. Deliberately separate from the inherited `sidebarEnabled`, which
   *  the Comments panel owns — sharing one flag left this form's link dead on the second click
   *  (AB#1711053 issue 1). */
  public isDocumentSidebarEnabled = false;
  private lastDocumentStatus = false;
  /** Guards the one-time registerForSidebarDocument() call in afterUserFieldsLoaded so it only fires
   *  once even when afterUserFieldsLoaded is re-entered (e.g. from a stored pill restore). */
  private documentSidebarRegistered = false;
  /** sessionStorage key the document-list grid persists its paging state under (AB#1711053). Refreshed
   *  each time the panel is registered rather than cached at init: the case OID changes when a new case
   *  is first saved, and the grid recomputes its own key from the ids emitted below
   *  (document-list.component.ts:269) — a stale value would leave the pill cleanup clearing the wrong
   *  slot. Inherited from ModuleComponent as a plain field, so it can't be a getter. */
  public storageKey: string;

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
    private wcService: WorkersCompensationService,
    private claimsService: ClaimsMgmtService,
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
      CMFunctionsTree.WorkersComp,
      helpService,
      toastService,
      null,
      uiControlComponentService
    );
    this.formName = 'WorkersComp';
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  /** getTabReferences required by ModuleComponent for invalid-tab navigation. */
  protected getTabReferences(): { ByField; ByTab? } {
    return GetWorkersCompensationTabReference();
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    // r2: the employee is chosen in the EmployeeLookup modal (from the Risk menu), which navigates
    // here with the resolved EmployeeOID AND the selected case/episode OID in the route (mirrors
    // legacy WorkersComp.vb ShowEpisodes → WorkersCompFormDataLoad(emplOID, episodeOID)). The record
    // is loaded below from those params; WorkersCompOID 0 means "new case" for this employee.
    this.employeeOID = Number(this.route.snapshot.paramMap.get('EmployeeOID')) || 0;
    this.workersCompOID = Number(this.route.snapshot.paramMap.get('WorkersCompOID')) || 0;
    // The EmployeeLookup modal passes the picked employee name in the route (mirrors ClaimsMgmt's
    // :NonPatientName). Seed employeeName so the header strip populates even for a brand-new case
    // whose loaded record carries no Employee DictTerm ('0' is the Navigation empty-name sentinel).
    const nonPatientName = this.route.snapshot.paramMap.get('NonPatientName');
    this.employeeName = nonPatientName && nonPatientName !== '0' ? nonPatientName : '';
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.uiControlComponentService.GenericUF.next(true);
    this.workersCompForm = this.getDefaultWorkersCompForm();

    this.buildDocumentContext();

    this.initializePageTracking();

    this.getSecureComments();

    // Only load immediately when relaunched from a stored pill that already resolved an employee.
    if (!this.workersCompEvent && this.employeeOID) {
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.getWorkersCompFromDB();
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit(this.workersCompForm, this.workersCompEvent);
    // Alloy tabs (sympl-tabs) automatically restore the previously active tab via base class setActiveTab()
  }

  /** Override to handle User Fields deferred rendering when that tab is selected */
  onTabSelect(event: any): void {
    super.onTabSelect(event);
    // Track selected tab index (1-based, matching Alloy tabs pattern from Avoidable/Denied)
    this.selectedTabIndex = (event?.detail?.index ?? 0) + 1;
    // When User Fields tab is selected, trigger deferred rendering (was inline on ngx-bootstrap <tab> event)
    if (event?.detail?.name === WorkersCompensationTabHeaders.UserFields) {
      this.loadUFOnSelect(event);
    }
  }

  /** Finds the first invalid tab when restoring from storage with validation errors.
   *  Returns selectedTabIndex (1-based) of the first tab with errors, or -1 if none. */
  private getFirstInvalidTabIndex(): number {
    // Tab order: InjuryIllness (0→1), Treatment (1→2), Expenses (2→3), ClaimReserves (3→4), UserFields (4→5)
    for (const tab of [
      WorkersCompensationTabs.InjuryIllness,
      WorkersCompensationTabs.Treatment,
      WorkersCompensationTabs.Expenses,
      WorkersCompensationTabs.ClaimReserves,
      WorkersCompensationTabs.UserFields,
    ]) {
      if (this.invalidTabAndFields.has(WorkersCompensationTabs[tab])) {
        return tab + 1;
      }
    }
    return -1;
  }

  ngOnDestroy(): void {
this.lastDocumentStatus = this.isDocumentSidebarEnabled;
    // Clear the employee context so the shared patient header doesn't carry it into the next form.
    this.patientService.clearEmployee();
    // Reset the document panel, or the next form opened inherits this one's open state (AB#1711053).
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDocumentSidebarEnabled = false;
    this.countEffect?.destroy();
    this.cancelClaimsRefresh$.complete();
    super.ngOnDestroy();
  }

  /** Pushes the loaded employee's read-only detail into the shared patient header (r2). The app-wide
   *  `app-patheader` renders the collapsible Employee bar from this context (see PatientService.setEmployee).
   *  Employee selection no longer happens in-form — it now happens in the EmployeeLookup modal. The
   *  header detail values live on the reactive form (only Employee + EmployeeNo are on the API model),
   *  so read them from the form (populated by the record-load patchValue). */
  private pushEmployeeToHeader(): void {
    const name = this.workersCompEvent?.Employee?.Name || this.employeeName;
    if (!name) {
      this.patientService.clearEmployee();
      return;
    }
    const raw = this.workersCompForm?.getRawValue() ?? {};
    const dictName = (value: unknown): string =>
      value && typeof value === 'object' ? (value as { Name?: string }).Name ?? '' : '';
    this.patientService.setEmployee({
      Name: name,
      SexDobAge: raw.Birthdate ?? '',
      JobTitle: dictName(raw.JobTitle),
      // Form value first, matching legacy (WorkersComp.vb:2724): display normally comes from the
      // Employee master via loadEmployeeDemographics's patch onto the form. The episode's own
      // EmployeeNo snapshot (^MIDWCM piece 2) is otherwise write-only (populated at save time, see
      // loadEmployeeDemographics/buildWorkersComp) — kept here only as a fallback for the brief
      // window before that patch lands. `||`, not `??`: the snapshot comes back as '' (not null)
      // whenever it was never captured, so `??` would treat it as a value and win over a still-blank
      // form control.
      EmployeeNo: raw.EmployeeNo || this.workersCompEvent?.EmployeeNo || '',
      // Unchanged rule: Employee No. shows unless the site param EMPLOYEE NUMBER DISPLAY? is off. The
      // r1 form always displayed it; the site-param gate stays a follow-up (see task R2-2 status).
      ShowEmployeeNo: true,
      Department: dictName(raw.Department),
      ActiveEmployment: raw.StatusActive ?? '',
      CostCenter: dictName(raw.CostCenter),
      TerminationDate: raw.DateOfTermination ?? '',
      Status: raw.Status ?? '',
    });
  }

  /** loadEmployeeDemographics fetches the employee demographic strip and patches the read-only header
   *  fields into the form, then refreshes the shared header. The WC record load does not carry these
   *  fields (only Employee + EmployeeNo), so they come from the dedicated Employee endpoint. Skipped
   *  for a brand-new case with no resolved employee (EmployeeOID 0). */
  private loadEmployeeDemographics(): void {
    if (!this.employeeOID) {
      return;
    }
    this.wcService
      .getEmployee(this.employeeOID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((employee) => {
        if (!employee) {
          return;
        }
        const employeeNo = employee.EmployeeNo ?? this.workersCompForm.get('EmployeeNo')?.value ?? '';
        // afterUserFieldsLoaded's patchValue(this.workersCompEvent) (line ~473) can fire AFTER this call
        // resolves — the user-fields rules pipeline it waits on (assignFields -> forkJoin of
        // setupAppVarsWithPromise calls) is typically slower than this plain GET. That patch blindly
        // overwrites the form from workersCompEvent, so without updating the event here too, it would
        // stomp this resolved EmployeeNo back to the episode's own (possibly blank) snapshot.
        this.workersCompEvent.EmployeeNo = employeeNo;
        this.workersCompForm.patchValue({
          EmployeeNo: employeeNo,
          Birthdate: employee.Birthdate ?? '',
          JobTitle: employee.JobTitle ?? this.emptyDictEntry,
          Department: employee.Department ?? this.emptyDictEntry,
          CostCenter: employee.CostCenter ?? this.emptyDictEntry,
          Status: employee.Status?.Name ?? '',
          StatusActive: employee.StatusActive ?? '',
          DateOfTermination: employee.DateOfTermination ?? '',
        });
        // The form may be patched before or after afterUserFieldsLoaded's initial pushEmployeeToHeader,
        // so refresh the header once the demographics land.
        this.pushEmployeeToHeader();
      });
  }

  /** getWorkersCompFromDB loads the WC record for the selected employee + case. workersCompOID is the
   *  case (episode) OID resolved by the EmployeeLookup modal's Select-Case step (0 = a new case). */
  getWorkersCompFromDB(): void {
    this.subSink.sink = this.wcService
      .getWorkersCompensation(this.employeeOID, this.workersCompOID, this.functionCode)
      .subscribe(
        (response) => {
          this.workersCompEvent = response.Data ?? {};
          this.theData = this.workersCompEvent;
          this.workersCompOID = this.workersCompEvent.OID ?? this.workersCompOID;
          // AB#1722283: the footer-driven close path (openitems.service.ts closePill()) releases the
          // lock from the pill's own cached lockID, independent of whether this component is still
          // mounted (e.g. after navigating Home). That cache is populated only via setItemLockId — mirror
          // concurrent-review-entry.component.ts:480, or a lock survives every exit path taken from Home.
          if (this.workersCompEvent.LockID) {
            this.openItemsService.setItemLockId(this.footerItemIndex, this.workersCompEvent.LockID);
          }
          // Preserve the selected employee: a brand-new record comes back without the Employee DictTerm,
          // so fall back to the one the user just picked.
          if (!this.workersCompEvent.Employee?.OID && this.employeeOID) {
            this.workersCompEvent.Employee = { OID: this.employeeOID, Name: this.employeeName, Code: '' };
          }
          this.employeeName = this.workersCompEvent.Employee?.Name || this.employeeName;
          // The WC record only carries Employee (name/OID) + EmployeeNo; the rest of the read-only
          // header strip (DOB, Job Title, Department, Cost Center, Status, Active, Term Date) comes
          // from the dedicated Employee endpoint (legacy WorkersComp.vb EmployeeGet / GETEMP^M2A33B).
          this.loadEmployeeDemographics();
          const ext = response.ExtScreenData;
          if (ext?.RootField) {
            this.extScreenData = { ...ext };
            this.loadedUserFields = true;
          }
          this.workersCompEvent.ExtScreen = response.ExtScreenData;
          this.extScreenData = response.ExtScreenData;
          this.updateMyFooter({ description: this.employeeName });
          this.assignFields();
          this.spinner?.hide();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** onAssignedField sets up inquiry mode after the data loads. */
  protected onAssignedField(): void {
    this.setInquiryMode(this.workersCompEvent, 'WKCPI', 'WKCPE', this.workersCompForm, 'Workers Compensation - Read-Only');
    this.applyInquiryReadOnly();
  }

  /** afterUserFieldsLoaded hydrates the grids + patches the form once data and user fields are loaded. */
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.hydrateWorkersComp();
    this.workersCompForm.patchValue(this.workersCompEvent);
    // setInquiryMode's theForm.disable() is a POINT-IN-TIME operation — the grid rows pushed by
    // hydrateWorkersComp() above are created enabled, so read-only mode has to be re-applied here
    // (AB#1707171).
    this.applyInquiryReadOnly();
    // The employee header values are now populated on the form — surface them in the shared header bar.
    this.pushEmployeeToHeader();
    this.uiControlComponentService.formPatchCompleted.set(true);
    this.setFormStatus();
    // Register the document-list side panel after data is loaded — data is guaranteed here,
    // unlike ngAfterViewInit (AB#1711945).
    if (!this.documentSidebarRegistered) {
      this.registerForSidebarDocument();
      this.documentSidebarRegistered = true;
    }
    this.resolveEpisodeAccessToClaims();
    // Capture the comment baseline only on a fresh record load. A pill restore intentionally replays
    // the user's in-progress edits, so snapshotting them here would make Discard a no-op; the
    // baseline captured before the pill was switched away from is the one Discard must restore, and
    // it is carried through session storage on the stored event.
    if (!fromStorage || !this.commentBaseline) {
      this.captureCommentBaseline();
    }
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.workersCompEvent);
    }
  }

  // ---------------------------------------------------------------------------
  // Discard support for the three cm-comment fields
  // ---------------------------------------------------------------------------

  /** Snapshots the currently-persisted comment text as the value Discard reverts to. */
  private captureCommentBaseline(): void {
    this.commentBaseline = {
      Description: this.workersCompEvent?.Description ?? '',
      Treatment: this.workersCompEvent?.Treatment ?? '',
      Comments: this.workersCompEvent?.Comments ?? '',
    };
  }

  /** Puts the last-persisted comment text back on the form and the event.
   *  Both have to be written: the form is what `getDataToStore()`/`buildWorkersComp()` reads, and the
   *  event is what the Cancel access-log entry and any late session write carry. */
  private restoreCommentBaseline(): void {
    if (!this.commentBaseline) {
      return;
    }
    (['Description', 'Treatment', 'Comments'] as const).forEach((field) => {
      const text = this.commentBaseline[field] ?? '';
      this.workersCompForm?.get(field)?.setValue(text, { emitEvent: false });
      if (this.workersCompEvent) {
        this.workersCompEvent[field] = text;
      }
    });
    this.workersCompForm?.markAsPristine();
  }

  /** Drops the `Old_*` secure-comment session entries this record's cm-comment instances created.
   *  `CommentComponent.createArray()` (comment.component.ts:689) prefers the stored `IsEditMode` /
   *  `CommentText` over the value it was handed, so leaving these behind replays the discarded edit on
   *  the next open even after the form value itself is reverted. The key is built from the route params
   *  `PatientOID`/`EncounterOID`/`EpisodeOID` (comment.component.ts:358-361), none of which the Workers
   *  Comp route supplies (`workers-compensation/:FunctionCode/:EmployeeOID/:WorkersCompOID/:NonPatientName`),
   *  so all three fields collapse onto `Old_Comment_<functionCode>____<index>` — matching on the
   *  function code is therefore both necessary and sufficient here. */
  private purgeCommentEditSession(): void {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith('Old_') && key.includes(`_${this.functionCode}_`)) {
        sessionStorage.removeItem(key);
      }
    }
  }

  /** Every close path that does *not* save routes through the base `leavePage()` — the modal's
   *  "Discard Changes" branch (modulecomponent.ts:953), the clean-form branch (:965) and the
   *  force-close pill event. "Save Changes" goes to `saveForm()` instead, and "Cancel" returns without
   *  leaving, so this is the one place that means "abandon the edits". Revert the comment fields here,
   *  before the base tears the pill down, so the discarded text reaches neither the access log nor
   *  session storage. */
  override leavePage(theData: WorkersCompensationEvent, accessLog: AccessLog): void {
    // AB#1722283 (race hardening): cancel the pill-restore Claims-refresh GET *before* super.leavePage()
    // releases the lock (cleanupPage(theData.LockID), modulecomponent.ts:976). If that refresh is still
    // in flight when Cancel/close-pill fires, its response would otherwise land after the release and
    // re-cache a freshly-acquired real lock that no further close path exists to free.
    this.cancelClaimsRefresh$.next();
    this.restoreCommentBaseline();
    this.purgeCommentEditSession();
    super.leavePage(theData, accessLog);
  }

  /** resolveEpisodeAccessToClaims reproduces WorkersComp.vb:2867-2895 HasEpisodeAccessToClaims for the
   *  loaded record, so the Add/Edit/Review Claim button gates exactly as legacy does:
   *
   *  ```vb
   *  If miClaimOID = 0 Then Return True                       ' no claim yet — anyone with WCXCLM may add one
   *  If SubLevelSecurityGet(CME) = Full Then Return True
   *  Return (EntryOnly OrElse (EntryView AndAlso bUserSame))   ' bUserSame = ClaimsMgmtSameAsLastUpdated(...)
   *  ```
   *
   *  `miClaimOID` is the record's linked claim (`Claims`, not `ClaimStatus` — see createEditClaim).
   *  Note the sub-level numbering: legacy's `SubLevelSecurity` enum (Globals/UserInfo.vb:312-318) is
   *  **Full = 0, EntryView = 1, EntryOnly = 2**, and `AuthFunctionsObj[code]` carries that same raw
   *  `SecurityLevel` value (authentication.service.ts:347-351 ← UserInfo.vb:151). The docstring on
   *  `getSubLevelSecurityLevelForFunction` describes the *episode-display* meaning of those numbers,
   *  which is a different rule — the enum above is what governs claim access. */
  private resolveEpisodeAccessToClaims(): void {
    this.claimOID.set(this.workersCompEvent?.Claims?.OID ?? 0);
    // workersCompOID (used by moduleInfo.EpisodeOID) may have just been refreshed from the loaded
    // record too (getWorkersCompFromDB) — rebuild moduleInfo so it reflects the current value rather
    // than the ngOnInit-time route default (AB#1705234).
    this.buildDocumentContext();
    if (!this.claimOID()) {
      this.hasEpisodeAccessToClaims.set(true);
      return;
    }
    // AB#1705766 (reopen): legacy reads MidasObj.CurrentFunction.Code (WorkersComp.vb:2878) — the WC
    // form's own launch function, not a hardcoded Claims code. A user's sub-level on WKCPE/WKCPI and
    // on CME are independently seeded, so hardcoding 'CME' here asked the wrong question.
    const subLevel = this.authenticationService.getSubLevelSecurityLevelForFunction(this.functionCode);
    if (subLevel === SubLevelSecurity.Full || subLevel === SubLevelSecurity.EntryOnly) {
      this.hasEpisodeAccessToClaims.set(true);
      return;
    }
    if (subLevel !== SubLevelSecurity.EntryView) {
      this.hasEpisodeAccessToClaims.set(false);
      return;
    }
    // EntryView: allowed only while this user is still the claim's last updater.
    this.hasEpisodeAccessToClaims.set(false);
    this.subSink.sink = this.claimsService.isSameAsLastUpdated(this.claimOID()).subscribe({
      next: (sameUser) => this.hasEpisodeAccessToClaims.set(!!sameUser),
      // A failed check must not open access up — legacy would have returned False for a non-matching user.
      error: () => this.hasEpisodeAccessToClaims.set(false),
    });
  }

  /** Re-applies the read-only state for inquiry mode. Safe to call repeatedly — needed after any step
   *  that pushes new controls onto the form, since FormGroup.disable() only affects the control tree as
   *  it stood at the time of the call. The Employee selector stays enabled so the user can still
   *  pick/switch which employee's record they are viewing. */
  private applyInquiryReadOnly(): void {
    if (!this.isInquiryMode) {
      return;
    }
    this.workersCompForm.disable({ emitEvent: false });
    this.workersCompForm.get('Employee')?.enable({ emitEvent: false });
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
      { name: 'WORKERSCOMPENSATION.DESCRIPTION', apply: (s) => (this.secureDescription = s) },
      { name: 'WORKERSCOMPENSATION.TREATMENT', apply: (s) => (this.secureTreatment = s) },
      { name: 'WORKERSCOMPENSATION.COMMENTS', apply: (s) => (this.secureComments = s) },
    ];

    fields.forEach((field) => {
      this.subSink.sink = this.coreService?.getSecureComment(field.name).subscribe({
        next: (response) => field.apply(response?.Secured ?? false),
        error: (err) => console.log(err),
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Form array accessor + hydrate (parent owns the form, so hydrate stays here)
  // ---------------------------------------------------------------------------

  public getArray(name: string): UntypedFormArray {
    return this.workersCompForm.get(name) as UntypedFormArray;
  }

  private hydrateWorkersComp(): void {
    const ev = this.workersCompEvent;
    ev.Expenses = ev.Expenses ?? [];
    ev.OffWork = ev.OffWork ?? [];
    ev.Restriction = ev.Restriction ?? [];
    ev.Files = ev.Files ?? [];

    // Off-Work / Restricted grids (flat rows).
    ev.OffWork.forEach(() => this.getArray('OffWork').push(buildOffWorkRow(this.fb, this.customValidators)));
    ev.Restriction.forEach(() => this.getArray('Restriction').push(buildRestrictionRow(this.fb, this.customValidators)));

    // Expenses master-detail: each expense carries an Amount[] child array.
    ev.Expenses.forEach((expense) => {
      const expenseGroup = buildExpenseRow(this.fb);
      const amounts = expenseGroup.get('Amount') as UntypedFormArray;
      (expense.Amount ?? []).forEach((amt) => {
        const amtGroup = buildExpenseAmountRow(this.fb, this.customValidators);
        this.pushFilePlaceholders(amtGroup.get('Files') as UntypedFormArray, amt?.Files?.length ?? 0);
        amounts.push(amtGroup);
      });
      this.getArray('Expenses').push(expenseGroup);
    });

    // Episode-level attachments (Files button on the Expenses tab).
    this.pushFilePlaceholders(this.getArray('Files'), ev.Files.length);

    this.hydrateDocumentListRows();
  }

  /** Seeds one document-list row per row carried on the restored event so the patchValue() in
   *  afterUserFieldsLoaded can put the stored values back.
   *
   *  `documentList` is a control on workersCompForm, so buildWorkersComp()'s getRawValue() spread puts
   *  the panel's rows onto workersCompEvent, and getDataToStore() persists them with the pill. Without
   *  a matching slot per row here, patchValue() ignores every stored array item (it patches only
   *  existing controls) and a typed-but-unsaved DocumentComment is silently dropped on relaunch — the
   *  same placeholder-push reason OffWork/Restriction/Files need above.
   *
   *  Rows the Documents panel itself already built are left alone: DocumentListComponent clears and
   *  repopulates this array from the API on open (document-list.component.ts:649), then replays
   *  sessionStorage over it, so seeding on top of a populated array would double the row count. */
  private hydrateDocumentListRows(): void {
    const storedRows = (this.workersCompEvent as unknown as { documentList?: unknown[] })?.documentList ?? [];
    const docArray = this.getArray('documentList');
    if (!docArray || docArray.length || !storedRows.length) {
      return;
    }
    storedRows.forEach((row) => {
      const rowGroup = buildDocumentListRow(this.fb, this.customValidators);
      this.pushFilePlaceholders(
        rowGroup.get('Files') as UntypedFormArray,
        ((row as { Files?: unknown[] })?.Files ?? []).length
      );
      docArray.push(rowGroup);
    });
  }

  /** Push blank { File } placeholders so patchValue() can hydrate saved attachments (risk-event pattern). */
  private pushFilePlaceholders(filesArray: UntypedFormArray, count: number): void {
    for (let i = 0; i < count; i++) {
      filesArray.push(this.fb.control({ File: this.emptyDictEntry }));
    }
  }

  // ---------------------------------------------------------------------------
  // Incident (file) number: auto-generate on date entry + uniqueness check.
  // These need the WC service + OID state, so the injury tab bubbles its blur
  // events up to the parent (which owns the service).
  // ---------------------------------------------------------------------------

  /** onInjuryDateChanged auto-populates the incident number when No. is empty (WorkersComp.vb:3287). */
  onInjuryDateChanged(): void {
    const dateValue = this.workersCompForm.get('DateOfInjuryIllness')?.value;
    const noControl = this.workersCompForm.get('FileNo');
    if (dateValue && !noControl?.value) {
      this.subSink.sink = this.wcService.getIncidentNumber(dateValue).subscribe((incNo) => {
        if (incNo) {
          noControl?.setValue(incNo);
          noControl?.markAsDirty();
          this.autoGeneratedIncNo = true;
        }
      });
    }
  }

  /** The OID the uniqueness check must exclude, i.e. "this record", read from the form rather than from
   *  the `workersCompOID` field. finishSave() writes the newly-assigned OID onto the OID control, but
   *  `workersCompOID` keeps the value the route supplied (0 for a new case) for the lifetime of the
   *  component. Passing that stale 0 makes WorkersCompIsIncNumUnique treat an already-saved record as a
   *  new one, so the record collides with *itself* and re-entering its own number reports a duplicate.
   *  Same source of truth Claims Management uses for Claim No. (claims-mgmt.component.ts:818). */
  private get currentIncidentOID(): number {
    return Number(this.workersCompForm.get('OID')?.value) || this.workersCompOID;
  }

  /** onFileNoChanged uppercases + uniqueness-checks the incident number (WorkersComp.vb:3359/3368).
   *  Legacy gates its txtNo_Validating check on "an employee is loaded" (WorkersComp.vb:3369), not on
   *  "the number was auto-assigned" - so editing an auto-generated number is still checked here. The
   *  save pipeline re-runs the check, since updateFormValidity() discards manually-set errors. */
  onFileNoChanged(): void {
    const noControl = this.workersCompForm.get('FileNo');
    const value: string = (noControl?.value ?? '').toString().toUpperCase();
    if (noControl && value !== noControl.value) {
      noControl.setValue(value, { emitEvent: false });
    }
    if (!value) {
      return;
    }
    this.subSink.sink = this.wcService
      .isIncidentNumberUnique(this.currentIncidentOID, value)
      .subscribe((isUnique) => {
        // Guard against a stale response: subSink accumulates subscriptions rather than cancelling the
        // previous one, so a slow check for a number the user has since edited could otherwise land last
        // and flag the current (valid) number as a duplicate.
        const current: string = (noControl?.value ?? '').toString().toUpperCase();
        if (!isUnique && current === value) {
          this.setIncidentNumberDuplicate();
        }
      });
  }

  /** Flags the incident number as already assigned. `duplicate` is the key Utilities.hasError checks for
   *  (the same one Claims Management uses for Claim No.), and the paired `message` makes
   *  Utilities.validationError render legacy's wording - "Number already assigned" (WorkersComp.vb:3370) -
   *  instead of its hard-coded "Duplicate entry found", since `message` is checked first (utilities.ts:326). */
  private setIncidentNumberDuplicate(): void {
    this.workersCompForm.get('FileNo')?.setErrors({ duplicate: true, message: 'Number already assigned' });
  }

  // ---------------------------------------------------------------------------
  // Save / delete
  // ---------------------------------------------------------------------------

  async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (this.workersCompForm.valid && (this.hasMandatory || this.hasMandatoryUserFields) && !this.renderedUF) {
      if (this.hasVisibleMandatoryUserFields()) {
        this.isInvalidUF = true;
        this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(WorkersCompensationTabs);
        return;
      }
    }
    this.isInvalidUF = false;

    // OSHA save validation: with OSHA Report set, only one Injury OR one Illness may be entered
    // (PrivacyCaseValidate, WorkersComp.vb:2523).
    if (!this.isOshaValid()) {
      this.toastService.genericToast(
        'Cannot Save Form',
        'With OSHA Report checked, enter only an Injury Type OR an Illness, not both.',
        'error'
      );
      return;
    }

    this.saveOnly = saveAndClose ? 0 : 1;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.invalidTabAndFields.clear();

    this.buildWorkersComp(true);
    updateFormValidity(this.workersCompForm);

    // A document-list row whose comment is invalid must block the save, same as every sibling form
    // (risk-event.component.ts:987) — the panel is editable here now that it is wired (AB#1711053).
    const hasDocumentCommentError =
      this.documentListComponent?.validateDocumentComments()?.hasError ?? false;

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
      userFieldsValid = false;
    }

    // The incident-number uniqueness check must run *inside* the save pipeline (after updateFormValidity,
    // which re-runs every validator and would wipe a blur-time setErrors) so a duplicate actually blocks
    // the save - the same shape Claims Management uses for Claim No.
    this.subSink.sink = this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        switchMap(() => {
          if (this.workersCompForm.valid && userFieldsValid && !hasDocumentCommentError) {
            this.submittedInvalid = false;
            // .toUpperCase() mirrors onFileNoChanged's normalisation: an auto-assigned number reaches the
            // form via setValue(incNo) with no case handling, so the raw value can differ from what the
            // blur-time check sends and a case-sensitive comparison would miss the collision.
            const fileNo: string = (this.workersCompForm.get('FileNo')?.value ?? '').toString().toUpperCase();
            // No number entered - nothing to check; tap() below performs the save.
            return fileNo ? this.wcService.isIncidentNumberUnique(this.currentIncidentOID, fileNo) : of(true);
          }
          this.processInvalidSave(WorkersCompensationTabs);
          this.focusInvalidField = true;
          return EMPTY;
        }),
        tap((isUnique: boolean) => {
          if (isUnique) {
            this.finishSave(saveAndClose);
          } else {
            this.setIncidentNumberDuplicate();
            this.processInvalidSave(WorkersCompensationTabs);
            this.focusInvalidField = true;
          }
        })
      )
      .subscribe();
    this.subSink.sink = timer(3500)
      .pipe(take(1))
      .subscribe(() => (this.saveClicked = false));
  }

  /** isOshaValid enforces the OSHA single-injury/illness save rule. */
  private isOshaValid(): boolean {
    const oshaReport = this.workersCompForm.get('OSHAReport')?.value;
    if (!oshaReport) {
      return true;
    }
    const hasInjury = !!this.workersCompForm.get('InjuryType')?.value?.OID;
    const hasIllness = !!this.workersCompForm.get('Illness')?.value?.OID;
    return !(hasInjury && hasIllness);
  }

  private finishSave(saveAndClose: boolean): void {
    // Flush document-list comments/attachments to the API before the entity save, exactly as every
    // sibling form does (risk-event.component.ts:1087-1088, encounter.component.ts:1045-1046). Without
    // this the comment only ever lives in sessionStorage, and cancelForm's onClosePillRemoveDocDetails
    // purges that key on close — so even "Save Changes" lost the comment.
    // sharedProcessSessionStorageData covers pages not currently rendered (read from storage);
    // sharedDocumentListSave covers the live FormArray, filtered to dirty comments / touched Files.
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    this.cleanUpSecureCommentBeforeSave();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.workersCompEvent.ExtScreen = this.extScreenData;
      this.coreService.cleanupSecureCommentsFrom(this.workersCompEvent.ExtScreen);
    }
    // Post the audit-log entry BEFORE the save request goes out, so it has a head start over the
    // Save & Close navigation below (which destroys this component and cancels any still-in-flight
    // subSink subscription, including a post-save audit POST) - AB#1733989, mirrors AB#1731676/PR #7101,
    // hoisted into ModuleComponent.logAccessOnSave so it's shared rather than duplicated per form. Also
    // fixes the document-generate branch below, which previously `return`ed before ever posting an entry.
    const loggedAction = this.logAccessOnSave(this.workersCompEvent);
    this.subSink.sink = this.wcService
      .saveWorkersCompensation(this.workersCompEvent, this.workersCompEvent.ExtScreen, this.saveOnly)
      .subscribe(
        (response) => {
          if (response && response >= 0) {
            this.workersCompForm.get('OID')?.setValue(response);
            // AB#1705766 (reopen): a plain Save (not Save & Close) leaves this pill open, and
            // createEditClaim()'s !this.workersCompOID guard reads this field, not the OID control.
            this.workersCompOID = response;
            // A brand-new record's moduleInfo.EpisodeOID was built at ngOnInit with workersCompOID
            // still 0 — rebuild now that the save has assigned the real OID, before the deferred
            // document-generation dispatch below reads it (AB#1705234).
            this.buildDocumentContext();
            // Mark the save logged BEFORE the document-generate branch below, which returns early:
            // leaving this until after it let closeAccessLog() post a spurious Cancel entry on destroy,
            // and left formState unpromoted. Must precede every early return on a success path.
            this.afterAccessLoggedSave(loggedAction);
            if (this.documentGenerateSelected !== null) {
              if (this.documentGenerateSelected === 'singleDocument') {
                this.generateDocumentsComponent.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.generateDocumentsComponent.loadGroupDocument();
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
              this.cleanupPage(this.workersCompEvent.LockID);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.workersCompForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
              // The saved text is the new baseline — a Discard after this must revert to what was just
              // persisted, not to what the record held when the pill was first opened. The event has
              // already been through cleanUpSecureCommentBeforeSave(), so this snapshot is mask-free,
              // which is exactly what a reload of the record would return.
              this.captureCommentBaseline();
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

  /** Strips the leading secure-comment mask marker (`$C(4)` / ``) that IRIS prepends to a
   *  secured comment on load, before the event is sent back on save. Without this the marker
   *  round-trips to `WorkersCompSet`, which cannot persist the control character — the ServerMethod
   *  errors and the WebAPI raises "Cache ServerMethod errored" (CacheClient.vb:322). Mirrors the
   *  Risk Event save-side cleanup (`risk-event.component.ts:1142`). WC's three comment fields all
   *  live on the root entity; the User Fields ExtScreen is cleaned separately via
   *  `cleanupSecureCommentsFrom`. */
  private cleanUpSecureCommentBeforeSave(): void {
    const ev = this.workersCompEvent;
    ev.Comments = this.prepCommentForSave(ev.Comments);
    ev.Description = this.prepCommentForSave(ev.Description);
    ev.Treatment = this.prepCommentForSave(ev.Treatment);
  }

  /** buildWorkersComp merges the form values into the event.
   *  @param cleanup - AB#1720607: Whether to remove empty rows. True for save (removes unsaved empty rows)*/
  private buildWorkersComp(cleanup: boolean = false): void {
    if (!this.isInquiryMode) {
      const values = this.workersCompForm.getRawValue();
      this.workersCompEvent = { ...this.workersCompEvent, ...values };
      if (cleanup) {
        this.cleanUpForm();
      }
    }
  }

  protected cleanUpForm(): void {
    const ev = this.workersCompEvent as any;
    ['OffWork', 'Restriction', 'Expenses'].forEach((name) => this.clearEmpty(ev[name], true));
  }

  /** Delete button visibility: WCDEL + existing record + not inquiry (WorkersComp.vb:2770). */
  get showDeleteButton(): boolean {
    return (
      this.workersCompOID !== 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('WCDEL', true, false, true, false)
    );
  }

  /** Add/Edit/Review Claim button visibility (WorkersComp.vb:2784-2809). WCXCLM is required either way;
   *  after that legacy splits on read-only:
   *
   *  ```vb
   *  If bClaimsVisible And Not Me.IsReadOnly Then      ' entry: the episode-access rule applies
   *      btnClaim.Visible = HasEpisodeAccessToClaims()
   *  ElseIf bClaimsVisible Then                        ' read-only: only an existing claim can be reviewed
   *      btnClaim.Visible = (miClaimOID > 0)
   *  ```
   *
   *  So in inquiry the button appears only when a claim exists (labelled "Review Claim") and is *not*
   *  hidden outright — the previous `[hidden]="isInquiryMode"` on the template contradicted the AC.
   *
   *  A getter rather than a `computed()`: this also reads `isInquiryMode` (a plain field on
   *  ModuleComponent) and calls into AuthenticationService, neither of which is signal-tracked, so a
   *  computed would cache a stale value. Same for claimButtonText/claimButtonIcon below. */
  get showClaimButton(): boolean {
    if (!this.authenticationService.hasFunctionOrWorklistFunctionSecurity('WCXCLM', true, false, true, false)) {
      return false;
    }
    return this.isInquiryMode ? this.claimOID() > 0 : this.hasEpisodeAccessToClaims();
  }

  /** Three-way claim button label, mirroring legacy's btnClaim.Text (WorkersComp.vb:2786-2807) with the
   *  wording from the Figma design ("Add Claim" rather than legacy's "Create Claim"). */
  get claimButtonText(): string {
    if (this.isInquiryMode) {
      return 'Review Claim';
    }
    return this.claimOID() > 0 ? 'Edit Claim' : 'Add Claim';
  }

  /** Icon matching the claim button's state: a plus for the add case, a document for edit/review. */
  get claimButtonIcon(): string {
    return !this.isInquiryMode && this.claimOID() === 0 ? 'si-plus' : 'si-file-text';
  }

  deleteEntry(): void {
    this.subSink.sink = this.openMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this workers compensation record?',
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
            if (this.workersCompEvent.LockID) {
              this.lockingService.removeLock(this.workersCompEvent.LockID);
            }
            return this.wcService.deleteEpisode(
              this.workersCompOID,
              this.workersCompForm.get('FileNo')?.value ?? '',
              this.employeeName,
              this.functionCode
            );
          }
          return of(null);
        })
      )
      .subscribe(
        (result: string) => {
          if (result === '') {
            this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.workersCompEvent);
            this.toastService.genericToast('Workers compensation record deleted', '', 'success');
            this.cleanupPage();
            this.router.navigate([this.getReturnRoute()]);
          }
        },
        () => this.toastService.ErrorToast()
      );
  }

  /** createEditClaim MDI-traverses to the Claims Management form (WorkersComp.vb:3241 TraverseToForm).
   *  The legacy form passes the WC episode context to CME and returns the linked claim OID via
   *  WKCPEtoCME. The Angular equivalent is a router navigation to the Claims component; it degrades
   *  gracefully when Claims Management is not deployed. */
  createEditClaim(): void {
    // Save the current WC record first so the claim link has a persisted episode to attach to
    // (legacy btnCreateClaim_Click, WorkersComp.vb:3209-3247, saves when miWorkersCompOID = 0).
    // An unsaved record (OID 0) is blocked as well as a dirty one: it may be pristine yet still have
    // nothing to link to, in which case the query param below would be omitted and the claim orphaned.
    if (!this.isInquiryMode && (this.workersCompForm.dirty || !this.workersCompOID)) {
      this.toastService.genericToast('Save Required', 'Please save the record before creating a claim.', 'warning');
      return;
    }
    // Legacy traverses to CME when the form is editable and the user holds WCXCLM, otherwise CMI
    // (WorkersComp.vb:3236-3241).
    const claimFunction: MidasFunctions = this.isInquiryMode ? 'CMI' : 'CME';
    this.router.navigate(
      [
        '/risk-mgmt/claims',
        claimFunction,
        0, // EncounterOID (non-patient)
        0, // PatientOID (non-patient)
        this.claimOID(), // EpisodeOID = the linked claim (0 = new); legacy uses Claims.OID, not ClaimStatus
        this.employeeName,
      ],
      // Legacy's WKCPEtoCME traverse hands the WC episode to Claims so that, once the claim is saved,
      // ClaimsMgmtWorkersCompSet links the two (ClaimsMgmt.vb:4198-4207). Passed as a query param so the
      // existing claims route shape is unchanged; Claims Management calls linkWorkersComp on save.
      this.workersCompOID ? { queryParams: { workersCompOID: this.workersCompOID } } : {}
    );
  }

  // ---------------------------------------------------------------------------
  // User Fields coordination (see user-fields-pattern.md)
  // ---------------------------------------------------------------------------

  loadUFOnSelect(e?: any): void {
    if (e && !this.renderedUF) {
      this.buildWorkersComp();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  private navigateToUserFieldsTab(): void {
    if (this.cmAlloyTabs) {
      // User Fields is tab index 5 (Injury/Illness=1, Treatment=2, Expenses=3, Claim/Reserves=4, User Fields=5)
      const userFieldsIndex = 4; // 0-indexed, so tab 5 is index 4
      this.selectTab(userFieldsIndex);
      this.invalidTabAndFields.set(WorkersCompensationTabs.UserFields.toString(), new Set(['UserFields']));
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
        this.workersCompForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  private hasVisibleMandatoryUserFields(): boolean {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      return MandatoryFieldChecker.hasVisibleMandatoryFields(currentUserFieldData, this.workersCompForm);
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
    // Keep the pill key + route in lockstep with WorkersComp.GetPillKey/GetRouteParams
    // (functionCode | employeeOID | caseOID) so two cases for the same employee are distinct pills.
    const componentKey = this.functionCode + '|' + this.employeeOID + '|' + this.workersCompOID;
    // Keep the pill route in lockstep with the 4-segment route (includes :NonPatientName so relaunch
    // matches). Fall back to the Navigation empty-name sentinel '0' when no name was carried.
    const route =
      '/risk-mgmt/workers-compensation/' +
      this.functionCode +
      '/' +
      this.employeeOID +
      '/' +
      this.workersCompOID +
      '/' +
      (this.employeeName || '0');
    const pillParams = { Name: 'Workers Compensation - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.employeeOID = storedData.employeeOID;
        this.workersCompOID = storedData.workersCompOID;
        this.workersCompEvent = storedData.workersComp;
        this.theData = storedData.workersComp;
        this.employeeName = storedData.employeeName;
        this.secureOverride = storedData.secureOverride;
        this.secureComments = storedData.secureComments;
        this.secureDescription = storedData.secureDescription ?? false;
        this.secureTreatment = storedData.secureTreatment ?? false;
        this.extScreenData = storedData.extScreenData;
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.storedRenderedUf = storedData.userfieldsClicked;
        this.invalidTabAndFields = storedData.invalidTabAndFields ?? new Map();
        this.submittedInvalid = storedData.submittedInvalid;
        this.selectedTab = storedData.selectedTab;
        this.selectedTabIndex = storedData.selectedTabIndex ?? 1;

        // If there are validation errors from a previous save attempt, navigate to the first invalid tab
        // instead of restoring the previously selected tab. This ensures errors are addressed first.
        if (this.submittedInvalid && this.invalidTabAndFields.size > 0) {
          const firstInvalidTab = this.getFirstInvalidTabIndex();
          if (firstInvalidTab !== -1) {
            this.selectedTabIndex = firstInvalidTab;
          }
        }

        this.isDirty = storedData.isDirty;
        this.commentBaseline = storedData.commentBaseline ?? null;
        this.isDocumentSidebarEnabled = storedData.documentSidebarState ?? false;
        this.updateMyFooter({ description: this.employeeName });
        this.subSink.sink = timer(0)
          .pipe(take(1))
          .subscribe(() => this.assignFields(fromStorage));
        // AB#1705766 (reopen): the cached snapshot can predate a claim link made while this pill sat
        // open behind the Claims traversal (linkWorkersCompEpisode is server-side only — it never
        // touches this pill's session storage). Refresh just the Claims OID so the claim button
        // reflects the server's current link instead of a stale "no claim" cache; leave the rest of
        // the restored state (dirty flag, User Fields, secure-comment flags) untouched.
        if (this.workersCompOID) {
          this.wcService
            .getWorkersCompensation(this.employeeOID, this.workersCompOID, this.functionCode)
            .pipe(takeUntil(this.cancelClaimsRefresh$), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (response) => {
                if (this.workersCompEvent) {
                  this.workersCompEvent.Claims = response?.Data?.Claims ?? this.workersCompEvent.Claims;
                  // AB#1722283 (reopen): this GET is issued against an already-persisted WNO, so
                  // `mmWorkersComp.MAC`'s existing-record branch acquires a brand-new, real MIDWCM
                  // lock server-side — the restored `workersCompEvent.LockID` is still the dead
                  // placeholder id cached before the plain Save (a new record's initial load only ever
                  // gets a fake `LockEmpty` id, and Save's response carries no LockID to refresh it
                  // with). Without capturing the fresh id here, every exit path — Cancel's
                  // `leavePage()` -> `cleanupPage(theData.LockID)` and the footer's cached
                  // `setItemLockId` value alike — releases the stale dead id instead of the lock this
                  // call just placed, so the real lock survives every close and the record shows
                  // "Record is Locked" on reopen.
                  if (response?.Data?.LockID) {
                    this.workersCompEvent.LockID = response.Data.LockID;
                    this.openItemsService.setItemLockId(this.footerItemIndex, response.Data.LockID);
                  }
                }
                this.resolveEpisodeAccessToClaims();
              },
              // Best-effort refresh — a failure just falls back to resolving against the stale cached
              // Claims (the pre-fix behaviour), not an error surfaced to the user.
              error: () => this.resolveEpisodeAccessToClaims(),
            });
        }
      }
    }
    this.updateMyFooter({ componentKey });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.workersCompForm, this.workersCompEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore(): WorkersCompensationStorageEntity {
    this.buildWorkersComp();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      employeeOID: this.employeeOID,
      workersCompOID: this.workersCompOID,
      workersComp: this.workersCompEvent,
      employeeName: this.employeeName,
      secureOverride: this.secureOverride,
      secureComments: this.secureComments,
      secureDescription: this.secureDescription,
      secureTreatment: this.secureTreatment,
      extScreenData: this.extScreenData,
      invalidTabAndFields: this.invalidTabAndFields,
      submittedInvalid: this.submittedInvalid,
      selectedTab: this.selectedTab,
      userfieldsClicked: this.renderedUF,
      isDirty: this.workersCompForm.dirty,
      commentBaseline: this.commentBaseline,
      selectedTabIndex: this.selectedTabIndex,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  /** Restore tab index from storage (pill restoration keeps the user on the previously selected tab). */
  protected assignDataFromStorage(storedData: WorkersCompensationStorageEntity): void {
    super.assignDataFromStorage(storedData);
    if (storedData?.selectedTabIndex) {
      this.selectedTabIndex = storedData.selectedTabIndex;
    }
  }

  // ---------------------------------------------------------------------------
  // Help
  // ---------------------------------------------------------------------------

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('RiskManagement_WorkersComp');
  }

  // ---------------------------------------------------------------------------
  // Documents ("Documents" button) + Files ("Attachments" button)
  //   WorkersComp is employee-keyed (non-patient), so the document context is scoped by the WC edit
  //   function and the selected employee rather than by patient/encounter/episode. Both the
  //   generate-documents child and the base document-list sidebar read from moduleInfo/valueData
  //   (WorkersComp.vb btnLetter / mnuDocumentList; btnFileLink for attachments).
  // ---------------------------------------------------------------------------

  /** Builds the employee-keyed document context used by cm-app-generate-documents and the document-list
   *  sidebar, then refreshes the document count. Called on init and whenever the employee changes. */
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
      // The employee OID is the PatientOID; EpisodeOID is THIS WorkersCompensation record's own OID —
      // mirroring legacy WorkersComp.vb:2391 `Fields(2) = Me.FormPatientInfo.EpisodeOID`, set from
      // objWorkersComp.OID (never from the employee, and not the separately-linked Claims Management
      // claimOID — confirmed against a live ReporTrackReportStart trace: the working filter value was
      // WorkersCompensation.LFN, matching workersCompOID, not Claims.OID). workersCompOID is kept
      // current on save (finishSave()) and reload, so re-invoking buildDocumentContext() there keeps
      // this in sync (AB#1705234).
      EncounterOID: '0',
      EpisodeOID: String(this.workersCompOID),
      PageSize: 5,
      PatientOID: String(this.employeeOID),
    };
    // WKCPE/EMHE are keyed by the EMPLOYEE OID carried in PatientOID, and **must not** send a
    // NonPatientName — they are not the non-patient (NonPatientName/NonPatientID) shape the other Risk
    // forms use. Legacy excludes both codes from the IsNonPatient branch by name and takes the
    // else-branch `objQuery.PatientOID = frm.Employee.OID`, setting no NonPatientName at all
    // (ModuleBaseForm.vb:1828-1864 HasCMDocumentListItems, and identically MainMDIForm.vb:7884-7908,
    // which is the real document-list launch).
    //
    // Confirmed empirically against the API (AB#1711053): the stored `ReporTrack_DocumentListItem` rows
    // carry `NonPatientName: ""`, so a non-empty NonPatientName matches nothing and zeroes the count —
    // while PatientOID *is* honoured (employee 200 -> 7, employee 21 -> 0). Sending `PatientOID: 0`
    // leaves the query unfiltered and it reports a global total against an empty grid, which is the
    // reported "count 3 / count 7, no rows" symptom.
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.employeeOID,
      FunctionCode: documentListFunction,
      EncounterOID: 0,
      FocusOID: null,
    };
    // The document-list side panel binds to this control and the panel's own toggle gates on its
    // validity, so it must exist before the panel can open (AB#1711053). Only ADD it when absent —
    // never replace an existing array. This runs from ngOnInit *before* initializePageTracking, so a
    // relaunched pill's stored rows are hydrated later in hydrateWorkersComp(); re-assigning an empty
    // array here on a re-entry would discard rows the panel had already built.
    if (!this.workersCompForm.get('documentList')) {
      this.workersCompForm.addControl('documentList', this.fb.array([]));
    }
    this.countOfList();
  }

  /** Registers this form with the app-wide Document list side panel (AB#1711053).
   *
   * This was missing entirely: the count query ran, so the link showed "Document list (n)" and the
   * panel opened, but nothing ever pushed the panel its data — `setDocumentDetails` is only called
   * from here — so the sidebar's `@if (documentDetails)` guard never passed and the grid was never
   * created at all (hence a blank panel rather than an empty grid).
   *
   * WorkersComp is **employee-keyed, not non-patient-keyed**: the employee OID travels in `patientOID`
   * and **no `nonPatientName` is sent**, exactly as legacy does for WKCPE/EMHE
   * (`MainMDIForm.vb:7884-7908`, `ModuleBaseForm.vb:1828-1864` — both name the two codes explicitly to
   * *exclude* them from the NonPatientName/NonPatientID branch). Confirmed against the API: the stored
   * rows carry `NonPatientName: ""`, so sending a name zeroes the result, while `PatientOID` filters
   * correctly. Mirrors `buildDocumentContext`'s `valueData` field for field, so the count and the list
   * can never disagree. `formOID` must stay null — the shared grid maps it to FocusOID, a Focus study
   * key (see AB#1711880). */
  public registerForSidebarDocument(): void {
    const reopenPanel = this.isDocumentSidebarEnabled;
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.isDocumentSidebarEnabled = status;
          if (status) {
            const caseOID = this.currentIncidentOID;
            this.storageKey = `docList_${this.employeeOID}_0_${caseOID}`;
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.workersCompForm?.get('documentList'),
              patientOID: this.employeeOID,
              encounterOID: 0,
              formOID: null,
              episodeOID: caseOID,
              documentLength: this.documentLength,
              functionCode: this.valueData?.FunctionCode as MidasFunctions,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
    if (reopenPanel) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }
  }

  /** Opens/closes the Document list side panel from the top-bar link (AB#1711053 issue 1).
   *
   * Overrides the base toggle, which tracked the document panel in the shared `sidebarEnabled` field.
   * Closing the panel from its own X writes false straight to the service, so that shared flag stayed
   * true here and the base guard then skipped the reopen — the link appeared dead. Tracking a
   * dedicated flag that the registration above keeps in sync fixes it. Mirrors patient-relations. */
  toggleDocumentSidebar(): void {
    const docCtrl = this.workersCompForm?.get('documentList');
    if (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) {
      return;
    }
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.isDocumentSidebarEnabled);
  }

  /** validateForm receives the selected document from the generate-documents child, then saves. */
  validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm(false);
  }

  /** Attachment count shown on the "Attachments (n)" button (WorkersComp.vb btnFileLink). */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.workersCompForm ? f.CountFiles(this.workersCompForm) : 0;
  }

  /** Opens the episode-level attachments dialog (WorkersComp.vb btnFileLink; FileLinkFormText =
   *  "Worker's Compensation"). */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.workersCompForm, this.attachModalRef, this.isInquiryMode, 'Worker\'s Compensation', this.modalService);
  }

  /** getDefaultWorkersCompForm returns the reactive form covering all Workers Comp tabs. */
  public getDefaultWorkersCompForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [''],
      LockID: [''],
      ExtScreenID: [''],
      // Employee header block. In r2 the employee is chosen in the EmployeeLookup modal (not in-form)
      // and rendered via the shared patient header, so Employee is no longer a required in-form control.
      Employee: [this.emptyDictEntry],
      EmployeeNo: [''],
      Birthdate: [''],
      JobTitle: this.emptyDictEntry,
      Department: this.emptyDictEntry,
      CostCenter: this.emptyDictEntry,
      Status: [''],
      StatusActive: [''],
      DateOfTermination: [''],
      // Injury/Illness
      DateOfInjuryIllness: ['', [Validators.required, this.customValidators.dateSyntaxValidator()]],
      FileNo: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
      TimeOfInjuryIllness: ['', this.customValidators.validateTime()],
      InjuryType: this.emptyDictEntry,
      AnatomicSite: this.emptyDictEntry,
      LocationOfInjury: this.emptyDictEntry,
      Illness: this.emptyDictEntry,
      OSHAType: this.emptyDictEntry,
      OnDuty: [false],
      PrivacyCase: [false],
      ObjectSubstance: ['', this.customValidators.noInvalidCacheCharacters()],
      Description: ['', this.customValidators.noInvalidCacheCharacters()],
      // Treatment
      Treatment: ['', this.customValidators.noInvalidCacheCharacters()],
      LevelOfCare: this.emptyDictEntry,
      DateOfDeath: ['', this.customValidators.dateSyntaxValidator()],
      OffWork: this.fb.array([]),
      Restriction: this.fb.array([]),
      // Expenses (master-detail)
      Expenses: this.fb.array([]),
      TotalItems: [{ value: '', disabled: true }],
      Files: this.fb.array([]),
      // Claim/Reserves
      ClaimStatus: this.emptyDictEntry,
      OSHAReport: [false],
      InsuranceCompany: this.emptyDictEntry,
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      MedicalReserves: ['', this.customValidators.currency(15)],
      Compensation: ['', this.customValidators.currency(15)],
      TotalReserveAmount: [{ value: '', disabled: true }],
    });
  }
}
