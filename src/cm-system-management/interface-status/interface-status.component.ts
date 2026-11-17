import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  ViewEncapsulation,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  InterfaceNamespace,
  InterfaceSearchCriteria,
  InterfaceSearchResult,
  InterfaceStatusService,
  InterfaceTransactionDetail,
} from 'src/cm-services/system-management/interface-status.service';

import { InterfaceStatusTestIds } from './interface-status.testids';
import {
  DEFAULT_CONDITIONAL,
  HL7_SEGMENTS,
  INTERFACE_STATUS_LEGEND,
  INTERFACE_TREE_HINTS,
  InterfaceStatusEntity,
  InterfaceStatusOption,
  InterfaceStatusStorageEntity,
  InterfaceTreeRow,
  REFRESH_INTERVALS,
  SEARCH_CONDITIONALS,
  STATUS_FILTER_OPTIONS,
  flattenInterfaceTree,
} from './models/interface-status.model';
import {
  TransactionDetailPanelComponent,
  TransactionNumberSearch,
} from './transaction-detail-panel/transaction-detail-panel.component';

/** The form control names, in one place so the template and the class cannot drift. */
const CONTROLS = {
  searchNode: 'SearchNode',
  search1: 'Search1',
  search2: 'Search2',
  conditional: 'Conditional',
  hl7Segment: 'HL7Segment',
  startDate: 'StartDate',
  endDate: 'EndDate',
  // NOTE: ProblemsOnly and RejectedOnly removed — filtering happens via status chips AFTER search,
  // not as search criteria. Legacy had checkboxes; prototype uses filter chips on results screen.
} as const;

/** Legacy `Search()`'s empty-result message (`InterfaceStatus.vb:1519`), verbatim. */
const NO_TRANSACTIONS_MESSAGE = 'No transactions meeting these criteria have been found';

/**
 * System Management → Interface Status.
 *
 * Legacy `SystemManager/InterfaceStatus.vb` (caption "Midas Interface") plus
 * `SystemManager/TransactionView.vb` (caption "Interface Transaction"), which was a separate MDI window
 * and is here a right-docked panel.
 *
 * ## Why this is a `ModuleComponent` with an inquiry-only footer
 *
 * `ModuleComponent` for the pill lifecycle, the audit log and `cleanupPage` — all of which this screen
 * needs. It writes nothing: every one of the five endpoints is a read, so there is no Save, and
 * `cm-form-footer` is bound `[mode]="'inquiry'"`, which renders the single **Close** button that legacy's
 * `btnClose` is. The task file states this screen "does NOT use the standard footer"; the footer strip is
 * mandatory per `common-layout-pattern.md` and legacy does have a Close button, so the footer ships in
 * inquiry mode — recorded as a divergence from the task file, not from legacy.
 *
 * Being patient-less it does its own init rather than calling the patient-centric `beforeOnInit()`,
 * mirroring `PatientDataManagementComponent` and `SystemSecurityComponent`.
 *
 * ## No record lock, deliberately
 *
 * Interface Status is a read-only monitor over live queue state. Legacy takes no lock; there is no record
 * to lock. `FeatureLevel.System` also pins `Navigation`'s `lockCheckID` to the constant 1
 * (`navigation.ts:108-110`), so a `lockRequest` / `cleanupPage(lockId)` pair here would be actively wrong
 * rather than merely absent. `cleanupPage` is therefore inherited unchanged.
 *
 * ## The area picker is an addition
 *
 * Legacy can only be opened from Processor Status Monitor, which has already resolved `msAreaCode` and
 * passes it in. Reached from the mega menu, this screen has nothing resolved, so it offers the same
 * picker Processor Status Monitor offers and defaults to the session's own namespace. Recorded as a
 * `field added` divergence.
 */
@Component({
  selector: 'cm-interface-status',
  standalone: true,
  // Unencapsulated for the same reason System Security and Patient Data Management are: the
  // `cm-form-footer` band's `position: absolute` has to be overridden from this component's stylesheet.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './interface-status.component.html',
  styleUrls: ['./interface-status.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NgxSpinnerModule,
    // TooltipModule for the CF-022 truncation tooltips; AlloyFormsModule for
    // `BooleanValueAccessorDirective`, without which `sympl-check-box` silently ignores
    // `formControlName` (CUSTOM_ELEMENTS_SCHEMA would let that ship as an inert checkbox).
    TooltipModule,
    AlloyFormsModule,
    CmCoreModule,
    FormHeaderComponent,
    TransactionDetailPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InterfaceStatusComponent
  extends ModuleComponent<InterfaceStatusEntity, InterfaceStatusStorageEntity>
  implements OnInit
{
  readonly testIds = InterfaceStatusTestIds;
  readonly controls = CONTROLS;

  /**
   * Interface Status is read-only (no saves), so it is never dirty.
   * Initialized to false and kept false throughout the component lifecycle.
   */
  override isDirty = false;

  /**
   * Page title.
   *
   * Prototype uses "Midas Interface" (legacy's own caption, `InterfaceStatus.vb:959`). The task file
   * and menu entry use "Interface Status", but matching the prototype design wins here.
   */
  readonly title = 'Midas Interface';

  /** Unmapped, like every other System Management screen — `cm-form-header` then emits `helpRequested`. */
  readonly helpDocumentKey = '';

  readonly hl7Segments = HL7_SEGMENTS;
  readonly conditionals = SEARCH_CONDITIONALS;
  readonly refreshIntervals = REFRESH_INTERVALS;
  readonly legend = INTERFACE_STATUS_LEGEND;
  readonly treeHints = INTERFACE_TREE_HINTS;
  readonly statusFilterOptions = STATUS_FILTER_OPTIONS;

  private readonly interfaceStatusService = inject(InterfaceStatusService);

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** True after initial load completes, so refresh interval changes can show toast. */
  private isInitialized = false;

  /** True during programmatic refresh interval changes (pill restore, etc.) to suppress toast. */
  private isProgrammaticRefreshChange = false;

  /** Every area the user may point the screen at. */
  readonly namespaces = signal<InterfaceNamespace[]>([]);

  /** The area being monitored — legacy's `msAreaCode`. */
  readonly areaCode = signal<string>('');

  /** Options for the area picker. */
  readonly areaOptions = computed<InterfaceStatusOption[]>(() =>
    this.namespaces().map((ns) => ({ key: ns.Code, text: ns.Name || ns.Code }))
  );

  /** The area's caption, for the "Current Status for area: X" heading legacy builds at `:1071`. */
  readonly areaLabel = computed<string>(() => {
    const code = this.areaCode();
    return this.namespaces().find((ns) => ns.Code === code)?.Name || code;
  });

  /** Live Link / Processor strings (legacy `txtLink` / `txtProcessor`). */
  readonly linkStatus = signal<string>('');
  readonly processorStatus = signal<string>('');

  /** The last tree the server returned, filtered or not. */
  readonly searchResult = signal<InterfaceSearchResult | null>(null);

  /** The fully expanded tree, exactly as legacy renders it after `ExpandAll()`. */
  readonly treeRows = computed<InterfaceTreeRow[]>(() => flattenInterfaceTree(this.searchResult()?.Interfaces));

  /**
   * Tree rows after applying status filter chips AND expansion state (prototype pattern).
   * PROTOTYPE: Interface rows are section headers (always visible, not collapsible).
   * Day rows are collapsible. Transaction rows show under expanded days.
   * Also filters to show only the searched interface when one is selected.
   *
   * BASIC TREE MODE: Show interface headers + day rows (no transactions, no icons) until user searches.
   */
  readonly filteredTreeRows = computed<InterfaceTreeRow[]>(() => {
    const filters = this.activeStatusFilters();
    const expanded = this.expandedRows();
    const searchedNode = (this.theForm?.get(CONTROLS.searchNode)?.value ?? '') as string;
    const inSearchMode = this.searchMode();
    let allRows = this.treeRows();

    // Basic tree mode: show interface headers + day rows (no transaction rows)
    // Respect interface-level expansion: only show day rows for expanded interfaces
    if (!inSearchMode) {
      const basicTreeResult: InterfaceTreeRow[] = [];
      let currentInterfaceExpanded = false;

      for (const row of allRows) {
        if (row.kind === 'interface') {
          currentInterfaceExpanded = expanded.has(row.key);
          basicTreeResult.push(row);
        } else if (row.kind === 'day' && currentInterfaceExpanded) {
          basicTreeResult.push(row);
        }
      }

      return basicTreeResult;
    }

    // Filter to only show the searched interface (prototype pattern)
    if (searchedNode) {
      allRows = allRows.filter(row => row.node === searchedNode);
    }

    // Apply status filtering if active
    if (filters.size > 0) {
      allRows = allRows.filter(row => {
        // Keep all interface/day rows (kind !== 'txn')
        if (row.kind !== 'txn') return true;
        // Filter transaction rows by iconColor matching active filters
        // Treat "blank" as unprocessed (empty string)
        const color = row.iconColor === 'blank' ? '' : (row.iconColor || '');
        // "unprocessed" matches empty iconColor or "blank"
        if (filters.has('unprocessed') && color === '') return true;
        return filters.has(color);
      });

      // A day's `hasChildren` was computed against its unfiltered Txns — once a status filter
      // removes every txn under a day, that day must lose its caret too, or it expands to nothing.
      const dayChildCount = new Map<string, number>();
      let currentDayKey = '';
      for (const row of allRows) {
        if (row.kind === 'day') {
          currentDayKey = row.key;
        } else if (row.kind === 'txn') {
          dayChildCount.set(currentDayKey, (dayChildCount.get(currentDayKey) ?? 0) + 1);
        }
      }
      allRows = allRows.map(row =>
        row.kind === 'day' ? { ...row, hasChildren: (dayChildCount.get(row.key) ?? 0) > 0 } : row
      );
    }

    // Apply expansion filtering (hide children of collapsed DAY rows)
    // Interface rows are always visible (just section headers, not collapsible)
    const result: InterfaceTreeRow[] = [];
    let dayExpanded = false;

    for (const row of allRows) {
      if (row.kind === 'interface') {
        // Interface header: always visible, not collapsible
        result.push(row);
      } else if (row.kind === 'day') {
        // Day row: collapsible
        dayExpanded = expanded.has(row.key);
        result.push(row);
      } else if (row.kind === 'txn') {
        // Transaction row: only visible if parent day is expanded
        if (dayExpanded) {
          result.push(row);
        }
      }
    }

    return result;
  });

  /**
   * The Interface picker's options.
   *
   * Populated **from the tree payload**, not from a call of its own: legacy clears and refills
   * `cboInterface` inside `DisplayTree` (`InterfaceStatus.vb:1202-1207`), so the list of interfaces is
   * whatever the current tree contains.
   *
   * Prototype change: no "(All)" option — the first interface is always pre-selected.
   */
  readonly interfaceOptions = computed<InterfaceStatusOption[]>(() =>
    (this.searchResult()?.Interfaces ?? []).map((intfc) => ({ key: intfc.Node, text: intfc.Node }))
  );

  /**
   * Legacy's `mbSearchMode`. Two jobs, both load-bearing:
   * the refresh tick reloads the tree only while this is false (`TimerTick`, `:1176`), so a tick never
   * clobbers a search result being read; and Reset is the only thing that clears it.
   */
  readonly searchMode = signal(false);

  /**
   * Whether the search form is collapsed to its summary view.
   * Prototype: collapsed AFTER search, shows "Edit Search" button. Different from searchExpanded (legacy).
   */
  readonly searchCollapsed = signal(false);

  /** Auto-refresh interval in seconds; `0` = off. Defaults to 10 seconds, matching legacy. */
  readonly refreshSeconds = signal<number>(10);

  /** Whether auto-refresh is currently running. */
  readonly isAutoRefreshing = signal(false);

  /**
   * Prototype: removed searchExpanded (legacy toggle). Now using searchCollapsed which defaults false
   * (expanded on landing) and becomes true after a successful search.
   */

  /**
   * Active status filters for the chip-based filtering (prototype pattern).
   * Empty set = show all (All chip active). Subset = filter to those statuses.
   * Filters are applied client-side via filteredTreeRows computed signal.
   */
  readonly activeStatusFilters = signal<Set<string>>(new Set());

  /**
   * Transaction view mode: 'raw' (continuous text) or 'segmented' (line breaks between HL7 segments).
   * Prototype defaults to 'segmented'.
   */
  readonly transactionViewMode = signal<'raw' | 'segmented'>('segmented');

  /**
   * Set of expanded tree row keys (for interface/day rows).
   * Prototype shows collapsible interface/day groups with chevron icons.
   * Empty set = all collapsed (though we default to expanded after search).
   */
  readonly expandedRows = signal<Set<string>>(new Set());

  /**
   * The currently selected interface node from the search form.
   * Tracked as a signal so that `selectedInterfaceIsHL7` can be a reactive computed.
   */
  private readonly selectedInterfaceNode = signal<string>('');

  /**
   * Prototype: no Legend button/card on landing page. Legend information is moved to Help or removed.
   * Removed legendVisible signal and associated toggle methods.
   */

  /** True while any of the tree/status/search calls is in flight. */
  readonly busy = signal(false);

  /** Set when the last search returned nothing — legacy shows a message box and reloads the basic tree. */
  readonly emptyResultMessage = signal<string>('');

  /** Set when the server truncated the result. Legacy words the limit as 100 in message text only. */
  readonly limitMessage = signal<string>('');

  /** The transaction whose detail panel is open, or `''` when none is. */
  readonly selectedTxnCode = signal<string>('');
  readonly selectedTxnRow = signal<InterfaceTreeRow | null>(null);
  readonly transactionDetail = signal<InterfaceTransactionDetail | null>(null);
  readonly transactionLoading = signal(false);

  /** Drives `.with-sidebar` / `.visible` — the docked-panel mechanism. */
  readonly detailVisible = computed(() => this.selectedTxnCode() !== '');

  /** The user's access to this screen's function code. */
  readonly hasAccess = signal(true);

  /**
   * Whether the Message Queue button is enabled.
   *
   * Legacy gates the button on the separate `ERR` function code
   * (`btnMsgQ.Enabled = HasFunctionSecurity("ERR")`, `InterfaceStatus.vb:1051`). This signal is set
   * based on the user's ERR function security level in ngOnInit.
   */
  readonly canOpenMessageQueue = signal(false);

  /** The refresh timer handle. `window.setInterval`, so the type is a number, not a NodeJS.Timeout. */
  private refreshTimer: number | null = null;

  /** Bound once so the same reference can be removed again. */
  private readonly visibilityListener = () => this.onVisibilityChange();

  /**
   * Flag to track when we're restoring search results from a pill return.
   * When true, `loadNamespaces()` will re-run the search instead of loading the basic tree.
   */
  private isRestoringSearchResults = false;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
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
    toastService: ToastNotificationService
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
      CMFunctionsTree.InterfaceStatus,
      helpService,
      toastService
    );
    this.formName = this.title;
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * The nine search criteria.
   *
   * Neither date is `required`: legacy leaves both blank until Search is clicked and only then refuses
   * without an End Date, so a fresh form that has never been searched must not already be showing an
   * error. The guard lives in `runSearch()` and carries legacy's own wording.
   *
   * The two date validators and `noInvalidCacheCharacters()` on the free-text fields are `Codebase
   * standard` additions, not legacy rules — legacy's own date checks are the future/order pair below,
   * and it applies no character filter to the search strings even though they reach Cache.
   */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group(
      {
        [CONTROLS.searchNode]: new UntypedFormControl(''),
        [CONTROLS.search1]: new UntypedFormControl('', [this.customValidators.noInvalidCacheCharacters()]),
        [CONTROLS.search2]: new UntypedFormControl('', [this.customValidators.noInvalidCacheCharacters()]),
        [CONTROLS.conditional]: new UntypedFormControl(DEFAULT_CONDITIONAL),
        [CONTROLS.hl7Segment]: new UntypedFormControl(''),
        [CONTROLS.startDate]: new UntypedFormControl(this.getTodayFormatted(), [
          this.customValidators.dateSyntaxValidator('Start Date'),
          // Legacy rule (datStart_Validating); AB#1770673 corrected the surfaced wording to the
          // repo-wide "Cannot be in the Future" convention — see errorText().
          this.customValidators.noFutureDateValidator(),
        ]),
        [CONTROLS.endDate]: new UntypedFormControl(this.getTodayFormatted(), [
          // AB#1773590 follow-up: legacy's own `Search()` guard (`InterfaceStatus.vb:1496-1499`) pops a
          // message box ("An End Date is needed for the search to proceed") when this is blank. Moved to
          // the codebase-standard `Required` convention instead (matching Certification's
          // `certifications-tab.component.html` required-field pattern) — `Validators.required` is what
          // lets the existing `errorText(controls.endDate)` branch in the template (already rendered for
          // every other error on this control) show it, and lets the `this.theForm.invalid` gate in
          // `runSearch()` catch it without a separate per-field guard/toast.
          Validators.required,
          this.customValidators.dateSyntaxValidator('End Date'),
          // Legacy rule (datEnd_Validating); AB#1770673 corrected the surfaced wording to the
          // repo-wide "Cannot be in the Future" convention — see errorText().
          this.customValidators.noFutureDateValidator(),
        ]),
        // NOTE: problemsOnly and rejectedOnly removed — see CONTROLS comment above
      },
      {
        // Legacy checks the pair from both sides ("Start Date may not be after End Date" /
        // "End Date may not be before Start Date"); one group validator covers both, and re-runs when
        // either date changes.
        validators: this.customValidators.startNotAfterEndValidator(
          CONTROLS.startDate,
          CONTROLS.endDate,
          'Start Date may not be after End Date'
        ),
      }
    );
  }

  /**
   * No field-to-tab map: this screen has no tabs, and nothing on it is saved, so
   * `processInvalidSave` / `getFirstInvalidField` have nothing to resolve. Still implemented (abstract on
   * the base) and still a real empty map rather than `null`, so the base can index it without a guard.
   */
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  protected cleanUpForm(): void {
    // Nothing to normalise: the criteria are read straight off the group into the search payload.
  }

  /**
   * Returns today's date formatted as MM/dd/yyyy for default Start/End Date values.
   * Prototype requirement: both dates default to today, not blank.
   */
  private getTodayFormatted(): string {
    const today = new Date();
    const month = (today.getMonth() + 1).toString().padStart(2, '0');
    const day = today.getDate().toString().padStart(2, '0');
    const year = today.getFullYear();
    return `${month}/${day}/${year}`;
  }

  /**
   * Never reached from the UI: there is no Save on this screen and `cm-form-footer` is in inquiry mode,
   * which renders only Close. Implemented because it is abstract on `ModuleComponent`, and left as a
   * no-op rather than throwing, because the base's `cancelForm` can still route here if `theForm` were
   * ever dirty — and on a read-only monitor "save" can only mean "do nothing".
   */
  public saveForm(): void {
    // Intentionally empty — read-only screen.
  }

  /** Footer Close. Same path as every other module's Cancel. */
  onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    // Without this, Angular reuses this instance when a Favorite/mega-menu link re-navigates here with
    // a different FunctionCode while the route path itself has not changed — the URL updates but
    // ngOnInit never re-runs. Mirrors patient-data-management / system-security / files-and-interfaces.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.MPS;

    // CF-030: a system-level screen with no <app-patheader> must drop any patient the previous pill left
    // in the service, or the header keeps showing a patient banner this screen has no context for.
    this.patientService.clearPatient();

    // theData must exist before anything can prompt: the base's cancelForm only opens the
    // Unsaved-Changes modal when `theForm && theData` are both truthy.
    this.theData = this.theData ?? { OID: 0, areaCode: '' };

    // Interface Status is read-only: mark form pristine immediately and keep it that way
    this.isDirty = false;

    // `>= 0` because sub-level 0 is full access, not "no access" — the same per-function rule System
    // Security, Files & Interfaces and Patient Data Management use.
    this.hasAccess.set(this.authenticationService.getSubLevelSecurityLevelForFunction(this.functionCode) >= 0);
    this.canOpenMessageQueue.set(
      this.authenticationService.getSubLevelSecurityLevelForFunction(MidasFunctions.ERR) >= 0
    );

    this.theForm = this.getReactiveForm();

    // Interface Status is read-only: keep form pristine and isDirty false at all times
    this.theForm.markAsPristine();
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      // Reset pristine immediately after any change - this is a read-only monitoring screen
      this.theForm.markAsPristine();
      this.isDirty = false;
      // Update pill status to ensure dirty indicator stays off
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    });

    this.initializePageTracking();

    if (this.hasAccess()) {
      this.loadNamespaces();
    }

    // Legacy starts/stops the timer on MDI window activate/deactivate. A browser tab has no such event;
    // `visibilitychange` is the closest true analogue, and it matters for the same reason legacy's does —
    // a monitor left in a background tab should not keep polling the interface engine indefinitely.
    document.addEventListener('visibilitychange', this.visibilityListener);

    // Mark as initialized after one tick, so any programmatic dropdown value changes during setup
    // don't trigger the toast. Only user-initiated changes after this point will show the toast.
    setTimeout(() => {
      this.isInitialized = true;
    }, 0);
  }

  /**
   * Non-patient pill / audit init — mirrors `PatientDataManagementComponent.initializePageTracking`,
   * skipping `beforeOnInit`'s `getPatDemo` for OIDs this screen does not have.
   *
   * No `listenForSiblingTabSwitch`: this screen has no tabs and no siblings sharing its shell, so there
   * is no tab for a sibling function code to switch to.
   */
  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0);
    const routeArr = this.moduleFunction.GetRouteParams(this.moduleFunction.DefaultRoute, this.functionCode, 0, 0, 0);

    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: '',
      Route: routeArr.join('/'),
      componentKey,
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = false; // Interface Status is read-only, never dirty
        this.assignDataFromStorage(stored);
        this.setFormStatus();
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false); // Never dirty
      }
    } else {
      // Access audit on first open only (the Create/Modify/Access matrix): a pill restore is not a new
      // access.
      this.logAccessOnce();
    }

    this.updateMyFooter({ componentKey, description: '' });

    // CF-005: the pill "X" must run the same path as the footer's Close, and the subscription has to be
    // outside the `fromStorage` branch — the footer only emits for the selected pill, and a freshly
    // opened pill must be able to close itself too.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /**
   * One Access entry, on first open.
   *
   * Not routed through `subSink`: an audit entry that has been earned must not be cancelled by a
   * teardown that happens to arrive first (the same reasoning `SystemSecurityComponent.logTabAccessLog`
   * and `PatientDataManagementComponent.logAccessOnce` document).
   */
  private logAccessOnce(): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accesslogService.setAccessLogAction(AccessLogAction.Access, 0, GetDefaultAccessLog());

    // A system-wide monitor with no record of its own: no patient, encounter, employee or record OID.
    // `GenericID` carries the function code so the screen is identifiable in the trail.
    accessLog.FunctionCode = this.functionCode;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accesslogService.addAuditLog(accessLog).subscribe({
      next: (response) => {
        if (!this.AccessLogID) {
          this.AccessLogID = response;
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  override ngOnDestroy(): void {
    this.stopRefreshTimer();
    document.removeEventListener('visibilitychange', this.visibilityListener);
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  /**
   * Loads the area list and selects the session's own namespace, then loads that area.
   *
   * A restored pill keeps the area it was on, so the default only applies to a fresh open.
   */
  private loadNamespaces(): void {
    this.busy.set(true);
    this.subSink.sink = this.interfaceStatusService.getNamespaces().subscribe({
      next: (result) => {
        this.busy.set(false);
        this.namespaces.set(result?.Namespaces ?? []);

        const restored = this.areaCode();
        const available = this.namespaces();
        const preferred =
          available.find((ns) => ns.Code === restored)?.Code ??
          available.find((ns) => ns.Code === result?.SessionNamespace)?.Code ??
          available[0]?.Code ??
          '';

        if (!preferred) {
          this.toastService.ErrorToast('Unable to load', 'No interface areas are available for this server.');
          return;
        }

        // If we're restoring search results from a pill return, skip selectArea() which would
        // reset searchMode to false. Instead, manually set the area and re-run the search.
        if (this.isRestoringSearchResults) {
          this.isRestoringSearchResults = false;
          this.areaCode.set(preferred);
          this.theData = { ...(this.theData ?? { OID: 0, areaCode: '' }), areaCode: preferred };
          this.refreshStatus();
          this.runSearch(); // Re-run search with restored criteria to populate results
          this.restartRefreshTimer();
        } else {
          // Normal initialization or user was editing search form - load basic tree
          // If searchMode is already true (user was in "Edit Search"), preserve it so the
          // refresh timer won't overwrite their work. selectArea() would reset it to false.
          const preserveSearchMode = this.searchMode();
          this.selectArea(preferred, { force: true });
          if (preserveSearchMode) {
            this.searchMode.set(true);
          }
        }
      },
      error: () => {
        this.busy.set(false);
        this.isRestoringSearchResults = false;
        this.toastService.ErrorToast('Unable to load', 'The interface areas could not be loaded.');
      },
    });
  }

  /**
   * Points the screen at a different area.
   *
   * Legacy has no equivalent because it cannot change area without being reopened — which is exactly why
   * everything area-scoped is reset here: the tree, the criteria echo, both messages, and the open
   * transaction. A detail panel left open would be showing a transaction from the previous area.
   */
  selectArea(code: string, options?: { force?: boolean }): void {
    const next = (code ?? '').trim();
    if (!next || (!options?.force && next === this.areaCode())) {
      return;
    }

    this.areaCode.set(next);
    this.theData = { ...(this.theData ?? { OID: 0, areaCode: '' }), areaCode: next };

    this.closeDetail();
    this.searchMode.set(false);
    this.clearResultMessages();
    this.searchResult.set(null);

    this.refreshStatus();
    this.loadBasicTree();
    this.restartRefreshTimer();
  }

  /** Legacy `Status()` (`InterfaceStatus.vb:1166`). Polled on every tick, search mode or not. */
  private refreshStatus(): void {
    const area = this.areaCode();
    if (!area) {
      return;
    }

    this.subSink.sink = this.interfaceStatusService.getStatus(area).subscribe({
      next: (status) => {
        this.linkStatus.set(status?.Link ?? '');
        this.processorStatus.set(status?.Processor ?? '');
      },
      error: () => {
        // Announced, never silently blanked: an empty Link/Processor pair reads as "the interface engine
        // is idle", which is the single most misleading thing this screen could imply.
        this.toastService.ErrorToast('Unable to refresh', 'The interface status could not be read.');
      },
    });
  }

  /** Legacy `LoadBasicTree()` (`InterfaceStatus.vb:1149`) — the unfiltered tree. */
  private loadBasicTree(): void {
    const area = this.areaCode();
    if (!area) {
      return;
    }

    // Busy state removed - buttons stay enabled during refresh to avoid distracting flash
    this.subSink.sink = this.interfaceStatusService.getTree(area).subscribe({
      next: (result) => {
        this.applyTree(result);
      },
      error: () => {
        this.toastService.ErrorToast('Unable to load', 'The interface tree could not be loaded.');
      },
    });
  }

  /**
   * Applies a tree payload, doing the two things legacy's `DisplayTree` does besides drawing nodes.
   *
   * 1. It refills the Interface picker from the payload (`:1202-1207`).
   * 2. When Start Date is empty, it defaults it to the **earliest** day of the selected interface
   *    (`:1240-1247`) — so the field shows how far back the displayed data actually goes rather than
   *    staying blank and implying "no limit".
   * 3. Prototype: expand all interface/day rows by default (matching legacy's ExpandAll()).
   */
  private applyTree(result: InterfaceSearchResult | null): void {
    this.searchResult.set(result ?? null);

    // Keep the Interface selection only if the new payload still contains it.
    const node = (this.theForm?.get(CONTROLS.searchNode)?.value ?? '') as string;
    const interfaces = result?.Interfaces ?? [];

    if (node && !interfaces.some((intfc) => intfc.Node === node)) {
      // Selected interface no longer exists - select the first one instead
      const firstNode = interfaces[0]?.Node ?? '';
      this.theForm?.get(CONTROLS.searchNode)?.setValue(firstNode);
      this.selectedInterfaceNode.set(firstNode);
    } else if (!node && interfaces.length > 0) {
      // No interface selected - select the first one (e.g., after Reset)
      const firstNode = interfaces[0].Node;
      this.theForm?.get(CONTROLS.searchNode)?.setValue(firstNode);
      this.selectedInterfaceNode.set(firstNode);
    }

    this.defaultStartDateFromTree();

    // Prototype: expand all interface/day rows by default (matching legacy's ExpandAll())
    this.expandAllRows();
  }

  /**
   * Expand all interface and day rows in the tree (prototype pattern with collapsible groups).
   * Matches legacy's tvwInterface.ExpandAll() behavior.
   */
  private expandAllRows(): void {
    const allRows = this.treeRows();
    const toExpand = new Set<string>();
    for (const row of allRows) {
      if (row.kind === 'interface' || row.kind === 'day') {
        toExpand.add(row.key);
      }
    }
    this.expandedRows.set(toExpand);
  }

  /**
   * Legacy's start-date default: the earliest day of the selected interface, applied only while the
   * field is empty. Written with `setValue` onto the control the search payload reads — a `computed()`
   * for display would leave the value out of the criteria the server is sent.
   */
  private defaultStartDateFromTree(): void {
    const startControl = this.theForm?.get(CONTROLS.startDate);
    if (!startControl || startControl.value) {
      return;
    }

    const selected = (this.theForm?.get(CONTROLS.searchNode)?.value ?? '') as string;
    const interfaces = this.searchResult()?.Interfaces ?? [];
    const intfc = selected ? interfaces.find((candidate) => candidate.Node === selected) : interfaces[0];
    const earliest = intfc?.Days?.[intfc.Days.length - 1]?.Date;

    if (earliest) {
      startControl.setValue(earliest);
    }
  }

  // ---------------------------------------------------------------------------
  // Refresh timer
  // ---------------------------------------------------------------------------

  /**
   * Legacy `TimerTick()` (`InterfaceStatus.vb:1176`): the status pair is re-read unconditionally, the
   * tree only while no search is active — so a tick can never replace a search result the user is
   * reading with the unfiltered tree.
   */
  private onRefreshTick(): void {
    this.refreshStatus();
    if (!this.searchMode()) {
      this.loadBasicTree();
    }
  }

  /** The Refresh button. Legacy `btnRefresh_Click` runs the tick body directly. */
  onRefreshClick(): void {
    this.onRefreshTick();
  }

  onRefreshIntervalChange(value: string): void {
    // Legacy `ResetRefreshInterval`: `Math.Max(CInt(Val(cboRefresh.Text)), 0)`, then `* 1000`.
    const seconds = Math.max(Number(value) || 0, 0);
    const previousSeconds = this.refreshSeconds();
    this.refreshSeconds.set(seconds);
    this.restartRefreshTimer();

    // Toast feedback matching Monitor Processor Status pattern (only after initial load, only for user-initiated changes, and only when value actually changed)
    if (this.isInitialized && !this.isProgrammaticRefreshChange && seconds !== previousSeconds) {
      const message = seconds === 0
        ? 'Auto-refresh disabled.'
        : `Auto-refresh interval set to ${seconds}s.`;
      this.toastService.genericToast(message, '', 'success');
    }
  }

  private restartRefreshTimer(): void {
    this.stopRefreshTimer();

    const seconds = this.refreshSeconds();
    if (seconds <= 0 || document.hidden || !this.hasAccess() || !this.areaCode()) {
      return;
    }

    this.refreshTimer = window.setInterval(() => this.onRefreshTick(), seconds * 1000);
  }

  private stopRefreshTimer(): void {
    if (this.refreshTimer !== null) {
      window.clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /** Legacy's Activated/Deactivate timer handling, in its browser form. */
  private onVisibilityChange(): void {
    if (document.hidden) {
      this.stopRefreshTimer();
    } else {
      this.restartRefreshTimer();
    }
  }

  // ---------------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------------

  /** Legacy `Search()` (`InterfaceStatus.vb:1487`), step for step. */
  runSearch(): void {
    this.clearResultMessages();

    const area = this.areaCode();
    if (!area) {
      this.toastService.ErrorToast('Unable to search', 'Choose an interface area first.');
      return;
    }

    if (this.theForm.invalid) {
      // Save-gating equivalent for a read-only screen: the criteria are what would be sent, so an
      // invalid criterion is surfaced rather than silently sent.
      this.theForm.markAllAsTouched();
      this.updateFormValidity(this.theForm);
      this.toastService.genericToast('Cannot Search', 'One or more problems found', 'error');
      return;
    }

    const criteria = this.buildCriteria(area);

    // Prototype: enter search mode and collapse form immediately (before fetching results)
    // so the UI doesn't shift when results load
    this.searchMode.set(true);
    this.searchCollapsed.set(true);

    this.busy.set(true);
    this.subSink.sink = this.interfaceStatusService.search(criteria).subscribe({
      next: (result) => {
        this.busy.set(false);

        if ((result?.NumberOfTxnsFound ?? 0) === 0) {
          // Legacy reloads the BASIC tree first and only then reports the empty result, leaving the user
          // looking at everything rather than at nothing (`InterfaceStatus.vb:1517-1523`). `searchMode`
          // stays true, so the refresh tick still will not overwrite what they are looking at.
          this.loadBasicTree();
          this.emptyResultMessage.set(NO_TRANSACTIONS_MESSAGE);
          return;
        }

        if (result?.MaxLimitReached) {
          // Legacy's message, with the same 100 in it — the limit is server-side and is never on the
          // wire, so the number is message text here exactly as it is there.
          this.limitMessage.set(
            `Limit of 100 transactions has been reached but ${result.NumberOfTxnsFound} transactions have been found. Refine your search.`
          );
        }

        this.closeDetail();
        this.applySearchEcho(result);
        this.applyTree(result);
      },
      error: () => {
        this.busy.set(false);
        this.toastService.ErrorToast('Unable to search', 'The interface search could not be run.');
      },
    });
  }

  /** Reads the criteria off the group, plus the area. (Seven fields now — ProblemsOnly/RejectedOnly removed.) */
  private buildCriteria(area: string): InterfaceSearchCriteria {
    const value = this.theForm.getRawValue() ?? {};
    return {
      Namespace: area,
      SearchNode: (value[CONTROLS.searchNode] ?? '') as string,
      Search1: (value[CONTROLS.search1] ?? '') as string,
      Search2: (value[CONTROLS.search2] ?? '') as string,
      Conditional: (value[CONTROLS.conditional] ?? DEFAULT_CONDITIONAL) as string,
      HL7Segment: (value[CONTROLS.hl7Segment] ?? '') as string,
      StartDate: (value[CONTROLS.startDate] ?? '') as string,
      EndDate: (value[CONTROLS.endDate] ?? '') as string,
      // Prototype: filtering happens via status chips AFTER search, not as search criteria
      ProblemsOnly: false,
      RejectedOnly: false,
    };
  }

  /**
   * Re-binds the criteria from the **server's** echo.
   *
   * Legacy does exactly this after `InterfaceSearchGo` (`InterfaceStatus.vb:1123-1132`) — the returned
   * object, not the sent one, is the authority on what was actually searched.
   */
  private applySearchEcho(result: InterfaceSearchResult | null): void {
    if (!result) {
      return;
    }
    this.theForm.patchValue(
      {
        [CONTROLS.searchNode]: result.SearchNode ?? '',
        [CONTROLS.search1]: result.Search1 ?? '',
        [CONTROLS.search2]: result.Search2 ?? '',
        [CONTROLS.conditional]: result.Conditional || DEFAULT_CONDITIONAL,
        [CONTROLS.hl7Segment]: result.HL7Segment ?? '',
        [CONTROLS.startDate]: result.StartDate ?? '',
        [CONTROLS.endDate]: result.EndDate ?? '',
        // NOTE: problemsOnly and rejectedOnly no longer part of form
      },
      { emitEvent: false }
    );
    // Update the signal so selectedInterfaceIsHL7 recomputes when form is uncollapsed
    this.selectedInterfaceNode.set(result.SearchNode ?? '');
  }

  /**
   * Legacy `ClearSearchParameters` (`btnClear`, `InterfaceStatus.vb:1414-1436`): clears the criteria and
   * nothing else. The tree on screen is left alone — clearing the boxes is not a new search.
   */
  clearSearch(): void {
    const today = this.getTodayFormatted();
    this.theForm.reset(
      {
        [CONTROLS.searchNode]: '',
        [CONTROLS.search1]: '',
        [CONTROLS.search2]: '',
        [CONTROLS.conditional]: DEFAULT_CONDITIONAL,
        [CONTROLS.hl7Segment]: '',
        [CONTROLS.startDate]: today,
        [CONTROLS.endDate]: today,
        // NOTE: problemsOnly and rejectedOnly removed — see CONTROLS comment
      },
      { emitEvent: false }
    );
    this.selectedInterfaceNode.set('');
    // Legacy sets `mbSearchMode = True` here, deliberately: clearing the boxes must not let the next
    // refresh tick swap the displayed result out from under the user.
    this.searchMode.set(true);
    // Prototype: clear filter chips and expand search form
    this.activeStatusFilters.set(new Set());
    this.searchCollapsed.set(false);
  }

  /**
   * Legacy `btnReset_Click` (`InterfaceStatus.vb:1539-1551`): leave search mode and reload the basic
   * tree. This is the only thing that clears `mbSearchMode`, i.e. the only way auto-refresh of the tree
   * resumes.
   *
   * Prototype pattern: also resets form controls to initial state (as if page was reloaded).
   */
  resetSearch(): void {
    // Reset form controls to initial values
    const today = this.getTodayFormatted();
    this.theForm.reset(
      {
        [CONTROLS.searchNode]: '',
        [CONTROLS.search1]: '',
        [CONTROLS.search2]: '',
        [CONTROLS.conditional]: DEFAULT_CONDITIONAL,
        [CONTROLS.hl7Segment]: '',
        [CONTROLS.startDate]: today,
        [CONTROLS.endDate]: today,
      },
      { emitEvent: false }
    );
    this.selectedInterfaceNode.set('');

    // Leave search mode and restore initial view
    this.searchMode.set(false);
    this.activeStatusFilters.set(new Set());
    this.searchCollapsed.set(false);
    this.clearResultMessages();
    this.closeDetail();
    this.loadBasicTree();
  }

  /**
   * Legacy `cboInterface_SelectedIndexChanged` (`InterfaceStatus.vb:1551-1566`): leaves search mode and
   * re-reads whether the HL7 segment picker applies.
   */
  onInterfaceChange(value: string): void {
    const control = this.theForm.get(CONTROLS.searchNode);
    if (control?.value === value) {
      return;
    }
    control?.setValue(value ?? '');
    control?.markAsTouched();

    // Update the signal so selectedInterfaceIsHL7 recomputes
    this.selectedInterfaceNode.set(value ?? '');

    this.searchMode.set(false);

    // Legacy leaves a stale segment selected when the newly chosen interface is not HL7, but it also
    // hides the control — so the value would be sent for an interface that has no segments. Cleared
    // here instead, which is what hiding it is trying to express.
    if (!this.selectedInterfaceIsHL7()) {
      this.theForm.get(CONTROLS.hl7Segment)?.setValue('');
    }

    this.defaultStartDateFromTree();
  }

  /**
   * The HL7 segment picker is offered only for an HL7 interface, matching legacy's visibility gate
   * (`InterfaceStatus.vb:1555-1560`). With no interface chosen there is no single answer, so it stays
   * hidden — the same as legacy, whose `cboHL7` starts `Visible = False` (`:575`).
   *
   * Computed signal so it reacts to changes in both the selected interface and the search results.
   */
  readonly selectedInterfaceIsHL7 = computed<boolean>(() => {
    const node = this.selectedInterfaceNode();
    if (!node) {
      return false;
    }
    return (this.searchResult()?.Interfaces ?? []).some((intfc) => intfc.Node === node && intfc.IsHL7);
  });

  private clearResultMessages(): void {
    this.emptyResultMessage.set('');
    this.limitMessage.set('');
  }

  // ---------------------------------------------------------------------------
  // Control bindings (cm-staticdropdown is event-based, not a ControlValueAccessor)
  // ---------------------------------------------------------------------------

  /**
   * Writes a `cm-staticdropdown` selection onto its control.
   *
   * `cm-staticdropdown` emits `dropdownValueChanged` with the value on `event.detail` and takes its
   * displayed value from `[value]` — it is not a CVA, so `formControlName` does nothing on it. Mirrors
   * `processlookup.component.ts`'s `processLookupSearchBy`.
   *
   * Note: no markAsDirty() call — Interface Status is read-only and never dirty.
   */
  onDropdownChange(event: { detail?: string } | null, controlName: string): void {
    const control = this.theForm?.get(controlName);
    if (!control || control.value === event?.detail) {
      return;
    }
    control.setValue(event?.detail ?? '');
    control.markAsTouched();
  }

  /** Reads a control's value for a `[value]` binding. */
  controlValue(controlName: string): string {
    return (this.theForm?.get(controlName)?.value ?? '') as string;
  }

  /** The error text for a control, or `''`. Surfaces the same messages every other module surfaces. */
  errorText(controlName: string): string {
    const control = this.theForm?.get(controlName);
    if (!control || !control.touched || !control.errors) {
      return '';
    }
    if (control.errors.required) {
      // AB#1773590 follow-up: the generic required message every other module surfaces
      // (`Utilities.validationError`, `cm-core/classes/utilities.ts:366`), matching Certification's
      // `certifications-tab.component.html` required-field pattern.
      return 'Required';
    }
    if (control.errors.invalidCacheCharacters) {
      return CMValidators.noInvalidCacheCharactersErrMsg(control.errors.invalidCacheCharacters as string);
    }
    if (control.errors.dateSyntax || control.errors.yearTooHigh) {
      return 'Enter a valid date.';
    }
    if (control.errors.futureDate) {
      // AB#1770673: matches the repo-wide futureDate wording (`Utilities.validationError`,
      // `cm-core/classes/utilities.ts:301`), not legacy's own "Start/End Date may not be in the future".
      return 'Cannot be in the Future';
    }
    return '';
  }

  /** The invalid/valid field class the `cm-*` controls take, same helper System Security uses. */
  fieldClass(controlName: string): string {
    return this.errorText(controlName) ? 'form-icon-field-invalid' : 'form-icon-field';
  }

  /** The group-level date-order error, or `''`. */
  get dateRangeError(): string {
    const error = this.theForm?.errors?.dateRangeInvalid as string | undefined;
    return error ?? '';
  }

  // ---------------------------------------------------------------------------
  // Tree interaction
  // ---------------------------------------------------------------------------

  /**
   * Toggle expand/collapse state for an interface or day row (prototype pattern).
   * Prototype shows chevron icons on interface/day rows to expand/collapse their children.
   */
  toggleRowExpansion(row: InterfaceTreeRow): void {
    if (row.kind === 'txn' || !row.hasChildren) {
      return; // Transaction rows, and rows with no children, are not expandable
    }
    const expanded = this.expandedRows();
    const newSet = new Set(expanded);
    if (newSet.has(row.key)) {
      newSet.delete(row.key);
    } else {
      newSet.add(row.key);
    }
    this.expandedRows.set(newSet);
  }

  /**
   * Check if a row is expanded.
   */
  isRowExpanded(row: InterfaceTreeRow): boolean {
    return this.expandedRows().has(row.key);
  }

  /**
   * Extract the main label from day row text (before the stats).
   * Format: "Interface [NODE] — [DATE]    X processed, Y rejected..."
   * Returns: "Interface [NODE] — [DATE]"
   */
  dayRowLabel(row: InterfaceTreeRow): string {
    if (row.kind !== 'day') return '';
    const text = row.text || '';
    // Split on 4+ spaces which separates the label from stats
    const parts = text.split(/\s{4,}/);
    return parts[0] || text;
  }

  /**
   * Extract the stats from day row text.
   * Format: "[DATE]: X processed, Y rejected..." or "[DATE]    X processed, Y rejected..."
   * Returns: "X processed, Y rejected..."
   * Works in both basic tree mode and search mode.
   */
  dayRowStats(row: InterfaceTreeRow): string {
    if (row.kind !== 'day') return '';
    let text = row.text || '';

    // Strip "Interface [NODE] — " prefix if present (appears in search mode and server data)
    const match = text.match(/—\s*(.+)/);
    if (match) {
      text = match[1];
    }

    // Split on colon+spaces OR 2+ spaces which separates the date from stats
    const parts = text.split(/:\s*|\s{2,}/, 2);
    return parts.length > 1 ? parts[1] : '';
  }

  /**
   * Legacy `tvwInterface_DoubleClick` (`InterfaceStatus.vb:1588`) opened the TransactionView window.
   *
   * A single click here, not a double: the target is a docked panel rather than a new window, and every
   * other grid/list in the codebase opens its detail on one click. The legacy hint text under the tree
   * still says "Double-Click", so it is reworded rather than shipped misleading — a `label` divergence.
   */
  openTransaction(row: InterfaceTreeRow): void {
    if (row.kind !== 'txn' || !row.txnCode) {
      return;
    }

    const area = this.areaCode();
    if (!area) {
      return;
    }

    this.selectedTxnCode.set(row.txnCode);
    this.selectedTxnRow.set(row);
    this.transactionDetail.set(null);
    this.transactionLoading.set(true);

    this.subSink.sink = this.interfaceStatusService.getTransaction(row.txnCode, area).subscribe({
      next: (detail) => {
        this.transactionLoading.set(false);
        this.transactionDetail.set(detail ?? null);
      },
      error: () => {
        this.transactionLoading.set(false);
        this.closeDetail();
        this.toastService.ErrorToast('Unable to load', 'The transaction could not be loaded.');
      },
    });
  }

  /**
   * Extract date from the day row that contains this transaction.
   * Day row format: "Interface [NODE] — [DATE]    [stats]"
   */
  txnDate(row: InterfaceTreeRow): string {
    if (row.kind !== 'txn') return '';

    // Find the parent day row by searching backwards through filtered rows
    const allRows = this.filteredTreeRows();
    const txnIndex = allRows.findIndex(r => r.key === row.key);
    if (txnIndex === -1) return '';

    // Search backwards for the day row
    for (let i = txnIndex - 1; i >= 0; i--) {
      if (allRows[i].kind === 'day') {
        // Extract date from "Interface NODE — DATE    stats" format
        const text = (allRows[i].text || '').trim();
        const match = text.match(/—\s*(\d{1,2}\/\d{1,2}\/\d{4})/);
        return match ? match[1] : '';
      }
    }

    return '';
  }

  closeDetail(): void {
    this.selectedTxnCode.set('');
    this.selectedTxnRow.set(null);
    this.transactionDetail.set(null);
    this.transactionLoading.set(false);
  }

  /** True for the row whose detail panel is open. */
  isRowSelected(row: InterfaceTreeRow): boolean {
    return row.kind === 'txn' && !!row.txnCode && row.txnCode === this.selectedTxnCode();
  }

  /**
   * Format interface header text based on mode.
   * Basic tree mode: just the node name (e.g., "HIS [NHIS]")
   * Search mode: "INTERFACE HIS [NHIS]" (as stored in row.text)
   */
  interfaceHeaderText(row: InterfaceTreeRow): string {
    if (row.kind !== 'interface') return row.text || '';

    // In basic tree mode, strip the "INTERFACE " prefix
    if (!this.searchMode()) {
      return (row.text || '').replace(/^INTERFACE\s+/, '');
    }

    // In search mode, show full text
    return row.text || '';
  }

  /**
   * Format day row text based on mode.
   * Basic tree mode: just date and stats (e.g., "9/16/2026: 9 processed, 0 rejected")
   * Search mode: full text with interface name (e.g., "Interface HIS — 9/16/2026    9 processed, 0 rejected")
   */
  dayRowText(row: InterfaceTreeRow): string {
    if (row.kind !== 'day') return row.text || '';

    const text = row.text || '';

    // In basic tree mode, strip "Interface [NODE] — " prefix
    if (!this.searchMode()) {
      // Text format: "Interface NODE — DATE    stats"
      // Extract everything after the " — "
      const match = text.match(/—\s*(.+)/);
      if (match) {
        // Just return the date and stats with original spacing (no colon)
        return match[1];
      }
      return text;
    }

    // In search mode, show full text as-is
    return text;
  }

  /**
   * Extract just the date portion from a day row.
   * Works in both basic tree mode and search mode.
   */
  dayRowDate(row: InterfaceTreeRow): string {
    if (row.kind !== 'day') return '';
    let text = row.text || '';

    // Strip "Interface [NODE] — " prefix if present (appears in search mode and server data)
    const match = text.match(/—\s*(.+)/);
    if (match) {
      text = match[1];
    }

    // Split on colon+spaces OR multiple spaces (the separator between date and stats)
    const parts = text.split(/:\s*|\s{2,}/);
    return parts[0] || '';
  }

  /**
   * Extract transaction number from DisplayText (prototype format).
   * Legacy DisplayText is padded with spaces. Format varies but number is typically first.
   * Example: "    1      MSH|13:12"  or "66000      MMC|IQ^A01|66000|20231129"
   */
  txnNumber(row: InterfaceTreeRow): string {
    if (row.kind !== 'txn') return '';
    const text = (row.text || '').trim();
    // Extract first number sequence
    const match = text.match(/^(\d+)/);
    return match ? match[1] : '';
  }

  /**
   * Extract raw transaction data from DisplayText (middle section).
   * This is everything between the number and the timestamp.
   * Prototype: strip out the date portion since time is shown separately on the right.
   */
  txnData(row: InterfaceTreeRow): string {
    if (row.kind !== 'txn') return '';
    const text = (row.text || '').trim();

    // Remove the number from start
    let data = text.replace(/^\d+\s*/, '');

    // Remove any leading colon or other punctuation left after removing number
    data = data.replace(/^[:;\-\s]+/, '');

    // Remove date/time from end (MM/DD/YYYY HH:MM AM/PM or just HH:MM)
    data = data.replace(/\s+\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\s*(?:[AP]M)?\s*$/i, '');
    data = data.replace(/\s+\d{1,2}:\d{2}\s*$/, '');

    return data.trim();
  }

  /**
   * Extract timestamp from DisplayText (end section).
   * Format: "MM/DD/YYYY HH:MM AM" or similar time formats
   * The timestamp can appear anywhere in the text, not just at the end.
   */
  txnTime(row: InterfaceTreeRow): string {
    if (row.kind !== 'txn') return '';
    const text = (row.text || '').trim();

    // First try: Match full date/time pattern (MM/DD/YYYY HH:MM AM/PM)
    const fullMatch = text.match(/(\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\s*(?:[AP]M)?)/i);
    if (fullMatch) return fullMatch[1].trim();

    // Second try: Match date without time (MM/DD/YYYY)
    const dateMatch = text.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
    if (dateMatch) return dateMatch[1];

    // Third try: Just time (HH:MM AM/PM or HH:MM)
    const timeMatch = text.match(/(\d{1,2}:\d{2}\s*(?:[AP]M)?)/i);
    return timeMatch ? timeMatch[1].trim() : '';
  }

  /**
   * The panel's Universal ID / Acct. Number link — legacy `TransactionView.SearchOnNumber`
   * (`TransactionView.vb:749-830`), which loads a brand-new criteria set and re-runs the search on the
   * *host* form, then closes the detail window.
   *
   * Every criterion legacy sets is set here, including the ones it clears: an inherited Start Date or
   * Rejected-only flag would silently narrow a search the user asked to widen.
   */
  onNumberSearch(request: TransactionNumberSearch): void {
    const today = new Date();
    const endDate = `${today.getMonth() + 1}/${today.getDate()}/${today.getFullYear()}`;

    this.theForm.patchValue(
      {
        [CONTROLS.search1]: request.value,
        [CONTROLS.search2]: '',
        [CONTROLS.conditional]: DEFAULT_CONDITIONAL,
        // NOTE: problemsOnly and rejectedOnly removed per prototype design
        [CONTROLS.hl7Segment]: '',
        [CONTROLS.startDate]: '',
        [CONTROLS.endDate]: endDate,
        [CONTROLS.searchNode]: request.node ?? '',
      },
      { emitEvent: false }
    );

    // Legacy closes the transaction window before re-searching.
    this.closeDetail();
    // Prototype: expand search form when initiating new search from detail panel
    this.searchCollapsed.set(false);
    this.runSearch();
  }

  // ---------------------------------------------------------------------------
  // Chrome
  // ---------------------------------------------------------------------------

  /**
   * Prototype: removed toggleSearch/showLegend/hideLegend methods.
   * Search collapse/expand is now controlled directly via searchCollapsed signal.
   * No Legend button in prototype design.
   */

  /**
   * Prototype: toggle a status filter chip on/off.
   * Clicking an active chip removes it; clicking an inactive chip adds it.
   * Auto-filters the tree via filteredTreeRows computed signal (client-side).
   */
  toggleStatusFilter(statusColor: string): void {
    const current = this.activeStatusFilters();
    const next = new Set(current);
    if (current.has(statusColor)) {
      next.delete(statusColor);
    } else {
      next.add(statusColor);
    }
    this.activeStatusFilters.set(next);
  }

  /**
   * Prototype: clear all status filters (activate "All" chip).
   * Shows all transactions regardless of status.
   */
  clearFilters(): void {
    this.activeStatusFilters.set(new Set());
  }

  /**
   * Legacy `btnMsgQ_Click` traverses to the Message Queue Examination form (`MsgQueueExam`), reusing an
   * already-open instance when there is one.
   *
   * Navigates to Message Queue (System Management -> System Management Utilities -> Message Queue,
   * function code ERR, engg-task 18.38). The router will reuse an existing pill when one is open.
   */
  openMessageQueue(): void {
    // Navigate to Message Queue using its route: /message-queue/ERR
    // CMFunctionsTree.MessageQueue defines the function with MidasFunctions.ERR
    this.router.navigate(['/message-queue', MidasFunctions.ERR]);
  }

  /** The heading legacy builds at `:1071` — "Current Status for area: <area>". */
  readonly statusHeading = computed<string>(() => {
    const area = this.areaLabel();
    return area ? `Current Status for area: ${area}` : 'Current Status';
  });

  /**
   * The Bootstrap/Alloy class for one transaction's status dot.
   *
   * Legacy's four colours (green, yellow, red, blue) map to filled dots. Anything else — including
   * an empty string or "blank" (which both represent unprocessed transactions) — shows a hollow/outline
   * dot (border with no fill).
   */
  dotClass(row: InterfaceTreeRow): string {
    switch (row.iconColor) {
      case 'green':
      case 'yellow':
      case 'red':
      case 'blue':
        return `status-dot status-dot--${row.iconColor}`;
      default:
        // "blank", empty string, or any other value = unprocessed (hollow dot)
        return 'status-dot status-dot--unprocessed';
    }
  }

  /** The legend caption for a row's colour, used as the dot's tooltip (CF-022). */
  dotTitle(row: InterfaceTreeRow): string {
    return this.legend.find((entry) => entry.color === row.iconColor)?.text ?? 'Not (yet) processed';
  }

  /** Opens the help document, falling back to the help index when unmapped. */
  onHelpRequested(): void {
    this.helpService?.loadHelpDocument(this.helpDocumentKey);
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  /**
   * What survives a pill restore.
   *
   * Deliberately **not** the tree or the open transaction: both are live queue state, and a restored
   * monitor redrawing a ten-minute-old snapshot would be read as current. The criteria and the area are
   * restored, and the data is then re-fetched.
   */
  protected getDataToStore(): InterfaceStatusStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: this.theData ?? { OID: 0, areaCode: this.areaCode() },
      // Always save current form values (not just when in search mode) so user's in-progress
      // search criteria are preserved when navigating between pills
      criteria: this.buildCriteria(this.areaCode()),
      searchMode: this.searchMode(),
      refreshSeconds: this.refreshSeconds(),
      searchExpanded: !this.searchCollapsed(), // Inverted: searchExpanded = !searchCollapsed
      activeStatusFilters: Array.from(this.activeStatusFilters()), // Convert Set to Array for JSON serialization
      accessLogID: this.AccessLogID,
      isDirty: false, // Interface Status is read-only, never dirty
    };
  }

  /**
   * Restores the pill.
   *
   * Session storage is client-writable, so everything out of it is untrusted: the refresh interval is
   * accepted only if it is one of the offered values, and the area is re-validated against the server's
   * own list in `loadNamespaces` before it is used.
   */
  protected assignDataFromStorage(stored: InterfaceStatusStorageEntity): void {
    if (!stored) {
      return;
    }

    this.theData = stored.theData ?? this.theData;
    this.areaCode.set(stored.theData?.areaCode ?? '');
    this.searchMode.set(stored.searchMode === true);
    this.searchCollapsed.set(stored.searchExpanded === false); // Inverted: searchCollapsed = !searchExpanded

    const seconds = Number(stored.refreshSeconds);
    this.isProgrammaticRefreshChange = true;
    this.refreshSeconds.set(
      this.refreshIntervals.some((option) => Number(option.key) === seconds) ? seconds : 10
    );
    // Reset flag after a tick to allow the binding to complete
    setTimeout(() => {
      this.isProgrammaticRefreshChange = false;
    }, 0);

    if (stored.criteria) {
      this.theForm.patchValue(
        {
          [CONTROLS.searchNode]: stored.criteria.SearchNode ?? '',
          [CONTROLS.search1]: stored.criteria.Search1 ?? '',
          [CONTROLS.search2]: stored.criteria.Search2 ?? '',
          [CONTROLS.conditional]: stored.criteria.Conditional || DEFAULT_CONDITIONAL,
          [CONTROLS.hl7Segment]: stored.criteria.HL7Segment ?? '',
          [CONTROLS.startDate]: stored.criteria.StartDate ?? '',
          [CONTROLS.endDate]: stored.criteria.EndDate ?? '',
          // NOTE: problemsOnly and rejectedOnly removed per prototype design
        },
        { emitEvent: false }
      );
      // Update the signal so selectedInterfaceIsHL7 reflects the restored interface
      this.selectedInterfaceNode.set(stored.criteria.SearchNode ?? '');
    }

    // Restore active status filters (prototype pattern)
    if (stored.activeStatusFilters && Array.isArray(stored.activeStatusFilters)) {
      this.activeStatusFilters.set(new Set(stored.activeStatusFilters));
    }

    // Only restore search results if BOTH conditions are met:
    // 1. searchMode is true (user had performed a search)
    // 2. searchCollapsed is true (user was viewing results, not editing the search form)
    // If searchCollapsed is false, the user clicked "Edit Search" and was modifying criteria,
    // so we should show them the search form, not re-execute and show results.
    const wasViewingResults = stored.searchMode && (stored.searchExpanded === false); // Inverted: searchCollapsed = !searchExpanded
    if (wasViewingResults && stored.criteria) {
      this.isRestoringSearchResults = true;
    }
  }
}
