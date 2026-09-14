import { CommonModule, Location } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  DoCheck,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';
import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { HelpService } from 'src/cm-help/service/help.service';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { DictionaryDataLoadComponent } from './dictionary-data-load/dictionary-data-load.component';
import { FileManagerComponent } from './file-manager/file-manager.component';
import { InterfaceMappingComponent } from './interface-mapping/interface-mapping.component';
import { OutboundInterfaceExportComponent } from './outbound-interface-export/outbound-interface-export.component';
import { PatientDataLoadComponent } from './patient-data-load/patient-data-load.component';

/** Session-storage shape for the Files and Interfaces pill. */
export interface FilesAndInterfacesStorageEntity extends PillEntity {
  Title: string;
  ActiveTab: string;
}

/**
 * Tab labels. Kept as constants because three places have to agree on the exact string: the
 * `sympl-tab` `name`, the `[selected]` comparison, and `tabToFunctionCode`.
 */
export const FILES_AND_INTERFACES_TABS = {
  dictionaryDataLoad: 'Dictionary Data Load',
  patientDataLoad: 'Patient Data Load',
  fileManager: 'File Manager',
  interfaceMapping: 'Interface Mapping',
  outboundInterfaceExport: 'Outbound Interface Export',
} as const;

/**
 * TODO(help-key): the MIDAS help document key for this screen is not known. `showHelp` is wired and
 * the Help control is rendered, but no key is passed — `loadHelpDocument('')` opens the help root
 * rather than a fabricated topic name that would silently resolve to the wrong document. Replace
 * this constant once the key is confirmed with the documentation owner. Same deliberate placeholder
 * as dictionary-maintenance.component.ts:582.
 */
const HELP_DOCUMENT_KEY_TODO = '';

/**
 * System Management -> System Management Utilities -> Files and Interfaces.
 *
 * The single Angular screen that consolidates five legacy WinForms utilities as tabs:
 *
 * | Tab | Legacy form                              | Function code | engg-task |
 * |-----|------------------------------------------|---------------|-----------|
 * | 1   | SystemManager/FileLoad.vb                | FLOAD         | 18.40     |
 * | 2   | SystemManager/PatDataBatchLoad.vb        | LOAD          | 18.30     |
 * | 3   | Utilities/FileManager.vb                 | FM            | 19.6      |
 * | 4   | SystemManager/InterfaceDictMapping.vb    | IFDM          | 18.33     |
 * | 5   | SystemManager/OutboundInterfaceExport.vb | OUTB          | 18.34     |
 *
 * All five tabs have content as of 18.34. The visibility OR across all five function codes lives in
 * `setTabAccess`; each tab appears only if its own code is granted.
 *
 * Extends OpenComponent, not ModuleComponent: this is a system-level utility with no patient,
 * encounter or episode context, and ModuleComponent.beforeOnInit would call getPatDemo for OIDs that
 * do not exist here. Same choice as hcm-maintenance and dictionary-maintenance.
 */
@Component({
  selector: 'cm-files-and-interfaces',
  templateUrl: './files-and-interfaces.component.html',
  styleUrls: ['./files-and-interfaces.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    AlloyFormsModule,
    DictionaryDataLoadComponent,
    PatientDataLoadComponent, // 18.30
    FileManagerComponent, // 19.6
    InterfaceMappingComponent, // 18.33
    OutboundInterfaceExportComponent, // 18.34
  ],
})
export class FilesAndInterfacesComponent
  extends OpenComponent<FilesAndInterfacesStorageEntity>
  implements OnInit, OnDestroy, DoCheck
{
  title: string = 'Files and Interfaces';

  functionCode: MidasFunctions;

  protected readonly tabs = FILES_AND_INTERFACES_TABS;

  protected tabAccess = {
    dictionaryDataLoad: false,
    patientDataLoad: false,
    fileManager: false,
    interfaceMapping: false,
    outboundInterfaceExport: false,
  };

  protected activeTab: string = '';

  /** Reference to Interface Mapping component for save actions. */
  @ViewChild(InterfaceMappingComponent) interfaceMappingComponent: InterfaceMappingComponent;

  /** `sympl-tabs` host handle, used to force-correct its `activeIndex` — see {@link forceTabResync}. */
  @ViewChild('ifiTabsRef') private tabsRef: ElementRef<HTMLElement>;

  /** Last dirty state pushed to the pill; OpenComponent has no auto dirty->pill propagation. */
  private interfaceMappingWasDirty = false;

  /** Drives the tab's alert-triangle icon while a submitted-invalid save is outstanding. */
  protected interfaceMappingInvalid = false;

  /**
   * Tab label -> function code. Drives both the URL rewrite on tab change and which pill the user
   * lands back on, so the code in the URL always matches the tab on screen.
   */
  private readonly tabToFunctionCode: Record<string, MidasFunctions> = {
    [FILES_AND_INTERFACES_TABS.dictionaryDataLoad]: MidasFunctions.FLOAD,
    [FILES_AND_INTERFACES_TABS.patientDataLoad]: MidasFunctions.LOAD,
    [FILES_AND_INTERFACES_TABS.fileManager]: MidasFunctions.FM,
    [FILES_AND_INTERFACES_TABS.interfaceMapping]: MidasFunctions.IFDM,
    [FILES_AND_INTERFACES_TABS.outboundInterfaceExport]: MidasFunctions.OUTB,
  };

  /**
   * Access logging - tracks which function codes (tabs) have been accessed this session.
   * Set synchronously when logging begins, so fast double-access can't log twice.
   */
  private readonly accessedTabs = new Set<MidasFunctions>();

  /**
   * Access logging - maps function code to its entry access log ID.
   * Used when updating the record on module close.
   */
  private readonly tabAccessLogIds = new Map<MidasFunctions, number>();

  /**
   * Access logging - tracks which tabs had data saved.
   * Used to set DataSaved=true on exit for those tabs.
   */
  private readonly tabsWithDataSaved = new Set<MidasFunctions>();

  /**
   * Tabs whose access log has already been posted immediately by {@link logInterfaceMappingSave} —
   * `logAllTabsExit` skips them on session close so the same `accessLogId` doesn't get a second,
   * redundant post.
   */
  private readonly tabsAlreadyExitLogged = new Set<MidasFunctions>();

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    private patientService: PatientService,
    private helpService: HelpService,
    private location: Location,
    private accessLogService: AccessLogService,
    private destroyRef: DestroyRef
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    // This screen extends OpenComponent, not ModuleComponent, so it doesn't get
    // ModuleComponent.beforeOnInit's routeReuseStrategy override for free. Without it, Angular reuses
    // this instance when a Favorite/mega-menu link re-navigates here with a different FunctionCode
    // (e.g. IFDM while already on FLOAD) — the URL updates but ngOnInit/setTabAccess never re-run, so
    // the tabset stays on whatever tab was already showing.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    // CF-030: a system-level function must drop any patient the previous pill left in the service,
    // or the header keeps showing a patient banner this form has no context for. First, before any
    // load, so an early return cannot skip it.
    this.patientService.clearPatient();

    this.setTabAccess();

    const moduleFunction = CMFunctionsTree.FilesAndInterfaces;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);
    const newRoute = routeParams.join('');

    // Navigation.renavigate() now detects an open sibling tab itself and emits on pillTabSwitch
    // instead of navigating here, so a plain getOrInitializePill is enough.
    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTab || this.title,
      Route: newRoute,
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title ?? this.title;

        // activeTab stays as setTabAccess() resolved it — restoring storedData.ActiveTab would undo a
        // deliberate Favorite/mega-menu click on a different tab of an already-open pill.
      }
    }

    // Covers both the live-switch case (this shell already mounted) and the not-mounted case, where
    // Navigation.renavigate() had to re-navigate here to this pill's OWN route and carry the
    // actually-requested sibling tab via nav state instead — otherwise a Favorite click for e.g.
    // Interface Mapping while File Manager's pill was open would land back on File Manager. Called
    // here, before the footer/access-log calls below, so a not-mounted-case correction lands before
    // they run against the still-uncorrected activeTab.
    this.listenForSiblingTabSwitch(this.tabToFunctionCode, (tab) => this.onTabSelect(tab), this.destroyRef);

    // Update the pill description to show the active tab name on the second line.
    this.updateMyFooter({ description: this.activeTab || this.title });

    // Log entry for the active tab (FLOAD, LOAD, or OUTB - the tabs with file processing)
    if (this.activeTab && this.tabToFunctionCode[this.activeTab]) {
      this.logTabEntry(this.tabToFunctionCode[this.activeTab]);
    }

    // CF-005: subscribe on both the found-pill and new-pill paths. Closing the pill from the footer
    // has to tear this page down; wiring it inside the `if (foundPill)` branch leaves a freshly
    // opened pill unable to close itself.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  /**
   * Per-tab access. This is the OR-based visibility rule for the whole screen: reaching the page
   * requires access to any ONE of the five codes (the menu entry survives on
   * `AlternateFunctionCodes`), and each tab then appears only if its own code is granted.
   *
   * Complete for all five codes as of tab 1 so the follow-on tasks do not have to revisit it. The
   * five-argument shape matches hcm-maintenance: (code, entry, worklist, delete, menu).
   */
  private setTabAccess(): void {
    this.tabAccess.dictionaryDataLoad = this.hasTabAccess('FLOAD' as MidasFunctions);
    this.tabAccess.patientDataLoad = this.hasTabAccess('LOAD' as MidasFunctions);
    this.tabAccess.fileManager = this.hasTabAccess('FM' as MidasFunctions);
    this.tabAccess.interfaceMapping = this.hasTabAccess('IFDM' as MidasFunctions);
    this.tabAccess.outboundInterfaceExport = this.hasTabAccess('OUTB' as MidasFunctions);

    // Prefer the tab the launching function code names — a Favorite or rule link on OUTB must not
    // dump the user on Dictionary Data Load. Fall back to the first accessible tab in legacy's menu
    // order when the code is missing or its tab is not granted.
    const requestedTab = Object.keys(this.tabToFunctionCode).find(
      (tab) => this.tabToFunctionCode[tab] === this.functionCode
    );

    if (requestedTab && this.isTabAccessible(requestedTab)) {
      this.activeTab = requestedTab;
      return;
    }

    this.activeTab = Object.keys(this.tabToFunctionCode).find((tab) => this.isTabAccessible(tab)) ?? '';
  }

  private hasTabAccess(functionCode: MidasFunctions): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(functionCode, true, false, false, false);
  }

  private isTabAccessible(tab: string): boolean {
    switch (tab) {
      case FILES_AND_INTERFACES_TABS.dictionaryDataLoad:
        return this.tabAccess.dictionaryDataLoad;
      case FILES_AND_INTERFACES_TABS.patientDataLoad:
        return this.tabAccess.patientDataLoad;
      case FILES_AND_INTERFACES_TABS.fileManager:
        return this.tabAccess.fileManager;
      case FILES_AND_INTERFACES_TABS.interfaceMapping:
        return this.tabAccess.interfaceMapping;
      case FILES_AND_INTERFACES_TABS.outboundInterfaceExport:
        return this.tabAccess.outboundInterfaceExport;
      default:
        return false;
    }
  }

  /** True when no tab is available — the page is reachable only via a code the user does have. */
  protected get hasNoAccessibleTab(): boolean {
    return this.activeTab === '';
  }

  onTabSelect(tab: string): void {
    if (!tab || this.activeTab === tab || !this.tabToFunctionCode[tab]) {
      return;
    }

    // IFDM-specific: gate a tab switch on unsaved changes with a Discard-changes confirmation.
    // Scoped to this one tab only — System Security keeps tab switching ungated (system-security.
    // component.ts:608-611).
    if (this.activeTab === FILES_AND_INTERFACES_TABS.interfaceMapping && this.interfaceMappingComponent?.theForm?.dirty) {
      // sympl-tabs already switched its own header state synchronously on click, before this handler
      // runs, and nothing short of a direct activeIndex write undoes that — so resync back now, before
      // the modal opens, via {@link forceTabResync}.
      this.forceTabResync(FILES_AND_INTERFACES_TABS.interfaceMapping);
      this.confirmDiscardInterfaceMappingChanges(tab);
      return;
    }

    this.switchTab(tab);
  }

  /** The actual tab switch, once any dirty-state gate (see {@link onTabSelect}) has cleared. */
  private switchTab(tab: string): void {
    this.activeTab = tab;
    this.updateMyFooter({ description: this.activeTab });
    this.rewriteURL(this.tabToFunctionCode[tab]);

    // Log entry into new tab (first access only)
    this.logTabEntry(this.tabToFunctionCode[tab]);
  }

  /** DOM order of the rendered `sympl-tab` children (tabAccess order, filtered to accessible tabs). Backs {@link forceTabResync}. */
  private get renderedTabOrder(): string[] {
    return (
      [
        [this.tabAccess.dictionaryDataLoad, FILES_AND_INTERFACES_TABS.dictionaryDataLoad],
        [this.tabAccess.patientDataLoad, FILES_AND_INTERFACES_TABS.patientDataLoad],
        [this.tabAccess.fileManager, FILES_AND_INTERFACES_TABS.fileManager],
        [this.tabAccess.interfaceMapping, FILES_AND_INTERFACES_TABS.interfaceMapping],
        [this.tabAccess.outboundInterfaceExport, FILES_AND_INTERFACES_TABS.outboundInterfaceExport],
      ] as const
    )
      .filter(([hasAccess]) => hasAccess)
      .map(([, name]) => name);
  }

  /**
   * Forces `sympl-tabs` to display `tab`, correcting/completing a switch (see {@link onTabSelect}).
   * Writes `activeIndex` directly on the element rather than an Angular binding — Angular's binding
   * only re-pushes on a change from its own last-set value, but `sympl-tabs` already moved its
   * internal `activeIndex` itself on click, so Angular sees no change. A direct write reaches
   * Stencil's `@Watch('activeIndex')`, the only thing that actually re-syncs the header highlight.
   */
  private forceTabResync(tab: string): void {
    const index = this.renderedTabOrder.indexOf(tab);
    const tabsEl = this.tabsRef?.nativeElement as (HTMLElement & { activeIndex: number }) | undefined;
    if (!tabsEl || index < 0) {
      return;
    }
    tabsEl.activeIndex = index;
  }

  /**
   * Same 3-button shape as `ModuleComponent.cancelForm()` (modulecomponent.ts:950-964), reused directly
   * since this shell extends `OpenComponent` instead. Switches to `targetTab` only on Discard or a
   * successful Save ({@link InterfaceMappingComponent.dataSaved}); Cancel, dismiss, or a failed save
   * ({@link InterfaceMappingComponent.saveFailed}) leave the user on Interface Mapping.
   */
  private confirmDiscardInterfaceMappingChanges(targetTab: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'You have unsaved changes on this tab. Would you like to save your changes before switching tabs?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      const choice = modalRef.content?.value;

      if (choice === 'Discard') {
        // Reload the pair from the server so the in-progress edit (e.g. an added row) is actually
        // thrown away, not just left dirty in a form the user is about to navigate away from.
        this.interfaceMappingComponent.discardChanges();
        // The tab content stays mounted across a switch (sympl-tabs doesn't destroy it), so the
        // Facility/Directory pair on the right panel would otherwise still be showing on return.
        // Reset it to the unselected state now, while the user is already leaving the tab.
        this.interfaceMappingComponent.cancelInterfaceMapping();
        this.switchTab(targetTab);
        this.forceTabResync(targetTab);
        return;
      }

      if (choice === 'Save') {
        let successSub: Subscription;
        let failureSub: Subscription;

        successSub = this.interfaceMappingComponent.dataSaved.pipe(take(1)).subscribe(() => {
          failureSub?.unsubscribe();
          // Same reset as Discard — see comment above.
          this.interfaceMappingComponent.cancelInterfaceMapping();
          this.switchTab(targetTab);
          this.forceTabResync(targetTab);
        });
        failureSub = this.interfaceMappingComponent.saveFailed.pipe(take(1)).subscribe(() => {
          successSub?.unsubscribe();
          // Already resynced onto Interface Mapping by onTabSelect — nothing further to do.
        });
        this.subSink.sink = successSub;
        this.subSink.sink = failureSub;

        this.interfaceMappingComponent.saveForm();
      }

      // 'Cancel', or the modal dismissed without a button (backdrop/ESC) — stay on the current tab.
    });
  }

  /**
   * Keeps the URL, the pill route and the visible tab in step, so a refresh or a pill re-select
   * reopens the same tab. Mirrors hcm-maintenance.component.ts:191-203, with one addition: the
   * pill's componentKey moves with the tab as well as the route.
   *
   * The addition is needed because all five codes share one route here, where HCM Maintenance's
   * alternates each have their own DefaultRoute. GetPillKey returns the launching function code, and
   * Navigation.renavigate looks an open pill up by componentKey first (navigation.ts:160) — this line
   * is what makes a same-tab re-launch resolve as "already open" there. A *different*-tab
   * Favorite/mega-menu click, by contrast, always misses that lookup (its code never matches whatever
   * this pill's componentKey currently is) and is instead deduped by the sibling-adoption logic in
   * ngOnInit, entirely local to this component.
   */
  private rewriteURL(newFunctionCode: MidasFunctions): void {
    this.functionCode = newFunctionCode;
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = newFunctionCode;
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    if (this.openItemsService.cmItemList?.OpenItems?.[this.footerItemIndex]) {
      this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    }
    this.openItemsService.setItemKey(this.footerItemIndex, newFunctionCode);
    this.location.go(newUrl);
  }

  onHelp(): void {
    // See HELP_DOCUMENT_KEY_TODO — an empty key opens the help root; a guessed topic name would
    // silently open the wrong document.
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY_TODO);
  }

  /** Mirrors Interface Mapping's dirty/invalid state onto this page's pill and tab icon. */
  ngDoCheck(): void {
    const child = this.interfaceMappingComponent;
    const childForm = child?.theForm;
    const isDirty = childForm?.dirty ?? false;
    if (isDirty !== this.interfaceMappingWasDirty) {
      this.interfaceMappingWasDirty = isDirty;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
    }

    // Gated on !isLoading to skip the brief window before a fresh instance's restore resolves.
    // No tab-retain-on-reopen here (that's not needed) — this only drives the tab's alert icon.
    if (child && !child.isLoading) {
      this.interfaceMappingInvalid = child.submittedInvalid;
    }
  }

  /** True when Interface Mapping tab is active (needs Save buttons in footer). */
  public get isInterfaceMappingActive(): boolean {
    return this.activeTab === FILES_AND_INTERFACES_TABS.interfaceMapping;
  }

  /** Calls save on Interface Mapping component. */
  public saveInterfaceMapping(): void {
    this.interfaceMappingComponent?.saveForm();
  }

  /** Calls saveAndClose on Interface Mapping component, closing the module on success. */
  public saveAndCloseInterfaceMapping(): void {
    this.interfaceMappingComponent?.saveAndClose(() => this.originalCancelForm());
  }

  /**
   * Calls cancel on Interface Mapping component. Checks for unsaved changes first and prompts
   * the user to save/discard before clearing the form.
   */
  public cancelInterfaceMapping(): void {
    // Check if form is dirty before allowing cancel
    if (this.interfaceMappingComponent?.theForm?.dirty) {
      this.confirmDiscardInterfaceMappingChangesOnCancel();
      return;
    }

    // Form is clean, proceed with cancel
    this.interfaceMappingComponent?.cancelInterfaceMapping();
  }

  /**
   * Shows unsaved changes modal when user clicks Cancel on a dirty Interface Mapping form.
   * Cancel button only resets the form (back to unselected state), doesn't close the module.
   */
  private confirmDiscardInterfaceMappingChangesOnCancel(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. What would you like to do?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      const choice = modalRef.content?.value;

      if (choice === 'Discard') {
        // Discard changes and reset form to unselected state (same pattern as tab switching)
        if (this.interfaceMappingComponent) {
          // Reload from server to discard unsaved edits
          this.interfaceMappingComponent.discardChanges();
          // Reset to unselected state
          this.interfaceMappingComponent.cancelInterfaceMapping();
        }
        return;
      }

      if (choice === 'Save') {
        if (!this.interfaceMappingComponent) {
          return;
        }

        // Subscribe to both success and failure
        let successSub: Subscription;
        let failureSub: Subscription;

        successSub = this.interfaceMappingComponent.dataSaved.pipe(take(1)).subscribe(() => {
          successSub?.unsubscribe();
          failureSub?.unsubscribe();
          // Save succeeded, now reset to unselected state
          if (this.interfaceMappingComponent) {
            this.interfaceMappingComponent.cancelInterfaceMapping();
          }
        });

        failureSub = this.interfaceMappingComponent.saveFailed.pipe(take(1)).subscribe(() => {
          successSub?.unsubscribe();
          failureSub?.unsubscribe();
          // Save failed, leave user on the form to fix issues
        });

        this.interfaceMappingComponent.saveForm();
        return;
      }

      // 'Cancel', or the modal dismissed without a button (backdrop/ESC) — stay on the form
    });
  }

  protected getDataToStore(): FilesAndInterfacesStorageEntity {
    return { Title: this.title, ActiveTab: this.activeTab };
  }

  /**
   * Logs entry into a tab on first access only. Guards on `accessedTabs` (set synchronously)
   * so a fast double-access can't log twice while the first request is in flight.
   * Mirrors System Security's logTabAccessOnce pattern.
   */
  private logTabEntry(functionCode: MidasFunctions): void {
    if (!functionCode || this.accessedTabs.has(functionCode)) {
      return;
    }

    // Mark accessed immediately to prevent double-logging
    this.accessedTabs.add(functionCode);

    let accessLog = GetDefaultAccessLog();

    // Entry log fields - manually set instead of using setAccessLogAction. Action is only meaningful
    // for Interface Mapping (IFDM) — the one tab with its own per-save Modify/Access audit contract
    // (task 18.33). Legacy never sets Action for any of these five system-level (Process/None level)
    // functions — General.SetAccessLogAction is only invoked for Patient/Encounter level functions
    // (FormFunctions/General.vb:55-73) — so the other four tabs keep Action null, matching legacy,
    // same as before the entry-log Action fix was (over-broadly) applied to every tab.
    accessLog.FunctionCode = functionCode;
    accessLog.Action = functionCode === MidasFunctions.IFDM ? AccessLogAction.Access : null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    // System-level functions: no patient/encounter/employee. GenericID carries the function code
    // so the tabs are distinguishable in the audit trail (mirrors System Security pattern).
    accessLog.GenericID = functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.subSink.sink = this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.tabAccessLogIds.set(functionCode, logId);
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      }
    });
  }

  /**
   * Updates one tab's entry log row with an exit/save snapshot — the one POST both
   * {@link logAllTabsExit} (session close, looping every accessed tab) and
   * {@link logInterfaceMappingSave} (immediate, right on Save) make. Requires the entry log's id to
   * already have resolved (`tabAccessLogIds`, populated by {@link logTabEntry}'s response), same as
   * before this was extracted.
   *
   * Returns whether it actually posted. `logInterfaceMappingSave` only marks a tab as
   * `tabsAlreadyExitLogged` when this returns true — if the entry log's id hasn't resolved yet
   * (Save fired before `logTabEntry`'s POST came back), nothing was posted here, and marking the tab
   * anyway would make `logAllTabsExit` skip it at session close too, losing that save's audit row
   * entirely.
   */
  private postTabAccessLog(functionCode: MidasFunctions, dataSaved: boolean): boolean {
    const accessLogId = this.tabAccessLogIds.get(functionCode);
    if (!accessLogId) {
      return false;
    }

    let accessLog = GetDefaultAccessLog();

    // Exit log fields - manually set instead of using setAccessLogAction. Action is only meaningful
    // for Interface Mapping (IFDM), same reasoning as the entry log above: Modify when a save
    // happened, Access when the tab was only viewed. The other four tabs keep Action null, matching
    // legacy — none of FileLoad.vb, PatDataBatchLoad.vb or FileManager.vb's exit-log code (the only
    // three of the five with any explicit AccessLog handling) ever sets .Action, only .DataSaved,
    // .EntryLog and .OID.
    accessLog.FunctionCode = functionCode;
    accessLog.Action = functionCode === MidasFunctions.IFDM ? (dataSaved ? AccessLogAction.Modify : AccessLogAction.Access) : null;
    accessLog.DataSaved = dataSaved;
    accessLog.EntryLog = false; // Exit log
    accessLog.OID = accessLogId; // Identifies which record to update

    // System-level functions: no patient/encounter/employee. GenericID carries the function code.
    accessLog.GenericID = functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    // Fire-and-forget: not tied to subSink so navigation doesn't cancel an in-flight log.
    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => {
        console.error(`Failed to create access log for ${functionCode}:`, err);
      }
    });

    return true;
  }

  /**
   * Logs exit for ALL tabs that were accessed during this module session, except any already posted
   * immediately by {@link logInterfaceMappingSave}.
   * Called ONLY from ngOnDestroy() which fires for all exit paths (Close button → navigation → destroy,
   * pill X → destroy, app close → destroy).
   * Updates each accessed tab's entry log with exit time and DataSaved flag.
   */
  private logAllTabsExit(): void {
    if (this.accessedTabs.size === 0) {
      return;
    }

    // Check if user is logged in (matches System Security pattern)
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    for (const functionCode of this.accessedTabs) {
      if (this.tabsAlreadyExitLogged.has(functionCode)) {
        continue;
      }
      this.postTabAccessLog(functionCode, this.tabsWithDataSaved.has(functionCode));
    }
  }

  /**
   * Marks that data was saved on the current tab. Called by child components (Dictionary Data Load,
   * Patient Data Load, Outbound Interface Export) when they successfully process files.
   * Records against the current active tab's function code for exit logging.
   */
  public markDataSavedOnCurrentTab(): void {
    const functionCode = this.tabToFunctionCode[this.activeTab];
    if (functionCode) {
      this.tabsWithDataSaved.add(functionCode);
    }
  }

  /**
   * Interface Mapping's own `(dataSaved)` handler. Unlike the other three save-capable tabs — which
   * only flip a flag consumed once, at session exit, via {@link markDataSavedOnCurrentTab} — this
   * form's task (18.33) requires a Modify audit row **per save**, not just a `DataSaved` flag folded
   * into one exit row. Reuses {@link postTabAccessLog}, the exact POST `logAllTabsExit` already makes,
   * so there is no second implementation of the same call; `tabsAlreadyExitLogged` then stops
   * `logAllTabsExit` from posting a redundant second row against the same `accessLogId` at session
   * close.
   */
  public logInterfaceMappingSave(): void {
    const functionCode = this.tabToFunctionCode[FILES_AND_INTERFACES_TABS.interfaceMapping];
    if (!functionCode || !(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    this.tabsWithDataSaved.add(functionCode);
    if (this.postTabAccessLog(functionCode, true)) {
      this.tabsAlreadyExitLogged.add(functionCode);
    }
  }

  /**
   * Override cancelForm to check for unsaved changes on Interface Mapping tab before closing.
   * Called by pill close (X button) and Close button on non-Interface-Mapping tabs.
   * Original cancelForm implementation is at line 474 - calls markPillClosing, purgeSelf, and navigates.
   */
  private originalCancelForm(): void {
    // Real close (not a pill switch) — clear the facility selection instead of persisting it.
    // Exit logging happens in ngOnDestroy() which fires after navigation.
    this.interfaceMappingComponent?.markPillClosing();
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  cancelForm(): void {
    // If on Interface Mapping tab and form is dirty, prompt before closing
    if (this.activeTab === FILES_AND_INTERFACES_TABS.interfaceMapping && this.interfaceMappingComponent?.theForm?.dirty) {
      this.confirmDiscardInterfaceMappingChangesOnClose();
      return;
    }

    // Otherwise proceed with normal close
    this.originalCancelForm();
  }

  /**
   * Shows unsaved changes modal when user tries to close module with dirty Interface Mapping form.
   * Similar to {@link confirmDiscardInterfaceMappingChanges} but for module close instead of tab switch.
   */
  private confirmDiscardInterfaceMappingChangesOnClose(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. What would you like to do?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      const choice = modalRef.content?.value;

      if (choice === 'Discard') {
        // Discard changes and close module - mark form pristine first
        if (this.interfaceMappingComponent?.theForm) {
          this.interfaceMappingComponent.theForm.markAsPristine();
        }
        // Mark pill as closing and navigate away
        this.interfaceMappingComponent?.markPillClosing();
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
        return;
      }

      if (choice === 'Save') {
        // Save then close
        if (this.interfaceMappingComponent) {
          this.interfaceMappingComponent.saveAndClose(() => {
            this.interfaceMappingComponent?.markPillClosing();
            this.purgeSelf();
            this.router.navigate([this.getReturnRoute()]);
          });
        }
        return;
      }

      // 'Cancel', or the modal dismissed without a button (backdrop/ESC) — stay on the form
    });
  }

  override ngOnDestroy(): void {
    // Log exit for ALL accessed tabs when destroying - user is navigating away or closing the pill
    this.logAllTabsExit();

    // OpenComponent.ngOnDestroy only unsubscribes — the pill's session-storage write is the derived
    // class's job, so the active tab survives navigating away and back.
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
