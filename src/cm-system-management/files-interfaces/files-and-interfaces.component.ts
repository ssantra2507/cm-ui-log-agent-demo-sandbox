import { CommonModule, Location } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DoCheck, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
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
  /** See {@link FilesAndInterfacesComponent.interfaceMappingInvalid}. */
  InterfaceMappingInvalid: boolean;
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

  /** Tab active before the current one — where the Interface Mapping lock's Cancel returns to. */
  private previousTab: string = '';

  /** Reference to Interface Mapping component for save actions. */
  @ViewChild(InterfaceMappingComponent) interfaceMappingComponent: InterfaceMappingComponent;

  /** Last dirty state pushed to the pill; OpenComponent has no auto dirty->pill propagation. */
  private interfaceMappingWasDirty = false;

  /** Last read-only state pushed to the pill description. */
  private interfaceMappingWasInquiryMode = false;

  /** True once a rejected Interface Mapping save; survives a pill switch (CF-031 tab icon). */
  protected interfaceMappingInvalid = false;

  /**
   * Tab label -> function code. Drives both the URL rewrite on tab change and which pill the user
   * lands back on, so the code in the URL always matches the tab on screen.
   */
  private readonly tabToFunctionCode: Record<string, MidasFunctions> = {
    [FILES_AND_INTERFACES_TABS.dictionaryDataLoad]: 'FLOAD' as MidasFunctions,
    [FILES_AND_INTERFACES_TABS.patientDataLoad]: 'LOAD' as MidasFunctions,
    [FILES_AND_INTERFACES_TABS.fileManager]: 'FM' as MidasFunctions,
    [FILES_AND_INTERFACES_TABS.interfaceMapping]: 'IFDM' as MidasFunctions,
    [FILES_AND_INTERFACES_TABS.outboundInterfaceExport]: 'OUTB' as MidasFunctions,
  };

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
    private location: Location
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

    // This shell's five tabs are five distinct function codes with distinct pill keys (kept in sync
    // with whichever tab is active by rewriteURL below), so Navigation.renavigate's own pill-reuse
    // lookup — keyed on the *launching* code — only ever matches when a user re-launches the exact
    // tab that's already active. A Favorite/mega-menu click for a *different* tab of an already-open
    // pill therefore looks like "nothing open" to Navigation, which correctly falls through to its
    // normal routeToPage navigation using that tab's own function code — the URL lands right. Left
    // alone, though, getOrInitializePill below would still register a *second*, duplicate footer pill
    // for the same screen, since neither this route nor this componentKey matches the one already
    // open. Detect that case ourselves — entirely local to this component, no shared navigation code
    // touched — and adopt the sibling pill's slot instead of registering a new one.
    const siblingCode = Object.values(this.tabToFunctionCode).find(
      (code) => code !== this.functionCode && this.openItemsService.getItemIndexByProp('componentKey', code) > -1
    );
    const siblingIndex = siblingCode ? this.openItemsService.getItemIndexByProp('componentKey', siblingCode) : -1;

    let foundPill: boolean;
    if (siblingIndex > -1) {
      this.footerItemIndex = siblingIndex;
      this.openItemsService.selectItem(siblingIndex);
      this.openItemsService.accessArray.push(this.footerItemIndex);
      this.openItemsService.setItemKey(this.footerItemIndex, pillKey);
      this.openItemsService.setItemRoute(this.footerItemIndex, newRoute);
      foundPill = true;
    } else {
      foundPill = this.getOrInitializePill({
        Name: this.title,
        Description: this.activeTab || this.title,
        Route: newRoute,
        componentKey: pillKey,
      });
    }

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title ?? this.title;
        this.interfaceMappingInvalid = storedData.InterfaceMappingInvalid === true;

        // A rejected save takes priority over whichever tab was actually requested, so the user sees
        // it on reopen.
        if (this.interfaceMappingInvalid && this.isTabAccessible(FILES_AND_INTERFACES_TABS.interfaceMapping)) {
          this.activeTab = FILES_AND_INTERFACES_TABS.interfaceMapping;
        }
        // Otherwise activeTab is left exactly as setTabAccess() resolved it above — the tab the
        // launching function code actually named. Restoring storedData.ActiveTab here would undo a
        // deliberate Favorite/mega-menu click on a *different* tab of an already-open pill by falling
        // back to whatever tab was last active instead of the one just clicked (the sibling-adoption
        // branch above is exactly that scenario, but this restore ran unconditionally regardless of
        // which branch found the pill).
      }
    }

    // Update the pill description to show the active tab name on the second line.
    this.updateMyFooter({ description: this.pillDescriptionForTab(this.activeTab) || this.title });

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
    this.previousTab = this.activeTab;
    this.activeTab = tab;
    this.updateMyFooter({ description: this.pillDescriptionForTab(this.activeTab) });
    this.rewriteURL(this.tabToFunctionCode[tab]);
  }

  /** Interface Mapping lock's Cancel: switch back to the previous tab instead of closing the module.
   * Falls back to the first other accessible tab if there's no previous tab or it's no longer accessible. */
  protected onInterfaceMappingLockCancelled(): void {
    const target = this.isTabAccessible(this.previousTab)
      ? this.previousTab
      : Object.keys(this.tabToFunctionCode).find(
          (tab) => tab !== FILES_AND_INTERFACES_TABS.interfaceMapping && this.isTabAccessible(tab)
        );

    if (!target || target === this.activeTab) {
      return;
    }

    this.activeTab = target;
    this.updateMyFooter({ description: this.pillDescriptionForTab(this.activeTab) });
    this.rewriteURL(this.tabToFunctionCode[target]);
  }

  /** Pill's second line for `tab` — suffixed "- Read-Only" while the Interface Mapping lock is held. */
  private pillDescriptionForTab(tab: string): string {
    if (tab === FILES_AND_INTERFACES_TABS.interfaceMapping && this.interfaceMappingComponent?.isInquiryMode) {
      return `${tab} - Read-Only`;
    }
    return tab;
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

  /**
   * Closes the page. There is no module-level lock to release: none of the five legacy forms takes a
   * record lock (FileLoad.vb serialises the load through the interface message queue instead), so
   * nothing here calls lockRequest and nothing has to call cleanupPage. Navigation's pre-navigation
   * check still runs, but FeatureLevel.System pins its lockCheckID to the constant 1 — see
   * CMFunctionsTree.FilesAndInterfaces.
   *
   * Interface Mapping's own web-only tab lock is released by its own `ngOnDestroy` — nothing to do here.
   */
  cancelForm(): void {
    // Real close (not a pill switch) — clear the facility selection instead of persisting it.
    this.interfaceMappingComponent?.markPillClosing();
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  onHelp(): void {
    // See HELP_DOCUMENT_KEY_TODO — an empty key opens the help root; a guessed topic name would
    // silently open the wrong document.
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY_TODO);
  }

  /** Mirrors Interface Mapping's dirty/invalid/read-only state onto this page's pill. */
  ngDoCheck(): void {
    const childForm = this.interfaceMappingComponent?.theForm;
    const isDirty = childForm?.dirty ?? false;
    if (isDirty !== this.interfaceMappingWasDirty) {
      this.interfaceMappingWasDirty = isDirty;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
    }

    // Gated on !isLoading to skip the brief window before a fresh instance's restore resolves.
    const child = this.interfaceMappingComponent;
    if (child && !child.isLoading) {
      this.interfaceMappingInvalid = child.isInvalidAfterSubmit;
    }

    // Suffixes the pill's tab-name line "- Read-Only" while the Interface Mapping lock is held.
    const isInquiryMode = child?.isInquiryMode ?? false;
    if (isInquiryMode !== this.interfaceMappingWasInquiryMode) {
      this.interfaceMappingWasInquiryMode = isInquiryMode;
      this.updateMyFooter({ description: this.pillDescriptionForTab(this.activeTab) });
    }
  }

  /** True when Interface Mapping tab is active (needs Save buttons in footer). */
  public get isInterfaceMappingActive(): boolean {
    return this.activeTab === FILES_AND_INTERFACES_TABS.interfaceMapping;
  }

  /** Calls save on Interface Mapping component. Button is hidden while read-only, so no guard needed here. */
  public saveInterfaceMapping(): void {
    this.interfaceMappingComponent?.saveForm();
  }

  /** Calls saveAndClose on Interface Mapping component, closing the module on success. */
  public saveAndCloseInterfaceMapping(): void {
    this.interfaceMappingComponent?.saveAndClose(() => this.cancelForm());
  }

  /** Calls cancel on Interface Mapping component. */
  public cancelInterfaceMapping(): void {
    this.interfaceMappingComponent?.cancelForm();
    // Cancel abandons the rejected attempt outright — nothing left to flag.
    this.interfaceMappingInvalid = false;
  }

  protected getDataToStore(): FilesAndInterfacesStorageEntity {
    return { Title: this.title, ActiveTab: this.activeTab, InterfaceMappingInvalid: this.interfaceMappingInvalid };
  }

  override ngOnDestroy(): void {
    // OpenComponent.ngOnDestroy only unsubscribes — the pill's session-storage write is the derived
    // class's job, so the active tab survives navigating away and back.
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
