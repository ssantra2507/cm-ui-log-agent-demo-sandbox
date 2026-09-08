import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DoCheck,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
  HostListener,
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CriticalEventScanComponent,
  CriticalEventScanStorageEntity,
} from '../critical-event-scan/critical-event-scan.component';
import {
  MissingDataScanComponent,
  MissingDataScanStorageEntity,
} from '../missing-data-scan/missing-data-scan.component';

export interface DataScanStorageEntity extends PillEntity {
  Title: string;
  activeTab: string;
  missingDataScan?: MissingDataScanStorageEntity;
  criticalEventScan?: CriticalEventScanStorageEntity;
}

const TAB_FUNCTION_CODES: Record<string, MidasFunctions> = {
  'Critical Events': 'URCES' as MidasFunctions,
  'Missing Data': 'URMDS' as MidasFunctions,
};

@Component({
  selector: 'cm-data-scan',
  templateUrl: './data-scan.component.html',
  styleUrls: ['./data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    CriticalEventScanComponent,
    MissingDataScanComponent,
  ],
})
export class DataScanComponent
  extends OpenComponent<DataScanStorageEntity>
  implements OnInit, OnDestroy, DoCheck
{
  title: string = 'Data Scan';
  functionCode: MidasFunctions;
  activeTab = 'Critical Events';

  private readonly helpService = inject(HelpService);

  @ViewChild(MissingDataScanComponent) missingDataScan?: MissingDataScanComponent;
  @ViewChild(CriticalEventScanComponent) criticalEventScan?: CriticalEventScanComponent;

  /** Missing Data state read back from session storage, kept so it is written out again even if that tab is never touched this visit. */
  private cachedMissingDataScan?: MissingDataScanStorageEntity;
  /** Critical Events state read back from session storage, kept so it is written out again even if that tab is never touched this visit. */
  private cachedCriticalEventScan?: CriticalEventScanStorageEntity;

  /** Handle for the deferred hand-off of stored state to the tabs, cleared if the pill closes first. */
  private restoreTimerId: ReturnType<typeof setTimeout> | null = null;

  /** Last dirty state pushed to the pill, so the flag is only written when it actually changes. */
  private pillIsDirty = false;

  /** Set once the pill is on its way out, so the destroy-time save does not write the pill back after it was purged. */
  private isClosing = false;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private location: Location,
    private authenticationService: AuthenticationService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    const moduleFunction = CMFunctionsTree.DataScan;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.assignDataFromStorage(storedData);
      }
    }

    // A stored/default tab can point at a tab whose legacy security (URCES / URMDS) has since
    // been unchecked for this user - fall back to whichever tab they still have.
    if (this.activeTab === 'Critical Events' && !this.canViewCriticalEvents) {
      this.activeTab = 'Missing Data';
    }
    if (this.activeTab === 'Missing Data' && !this.canViewMissingData) {
      this.activeTab = 'Critical Events';
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  /** Mirrors how Certification's menu entry (URC/URCI) is gated: hidden once legacy security
   * unchecks the function's access for this user. */
  get canViewCriticalEvents(): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      TAB_FUNCTION_CODES['Critical Events'],
      true,
      false,
      false,
      false
    );
  }

  /** Same legacy-security gating as canViewCriticalEvents, for the Missing Data tab (URMDS). */
  get canViewMissingData(): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      TAB_FUNCTION_CODES['Missing Data'],
      true,
      false,
      false,
      false
    );
  }

  /**
   * assignDataFromStorage - restores the pill from its stored entity, handing each tab back the state
   * it saved. Mirrors the pattern used by ConcurrentReviewStaffAssignmentComponent.
   */
  private assignDataFromStorage(storedData: DataScanStorageEntity): void {
    if (!storedData) {
      return;
    }
    this.title = storedData.Title ?? this.title;
    if (storedData.activeTab) {
      this.activeTab = storedData.activeTab;
    }
    this.cachedMissingDataScan = storedData.missingDataScan;
    this.cachedCriticalEventScan = storedData.criticalEventScan;
    if (this.cachedMissingDataScan || this.cachedCriticalEventScan) {
      // The tabs are view children that do not exist yet, so hand their state over on the next tick.
      this.restoreTimerId = setTimeout(() => {
        this.restoreTimerId = null;
        this.missingDataScan?.assignDataFromStorage(this.cachedMissingDataScan);
        this.criticalEventScan?.assignDataFromStorage(this.cachedCriticalEventScan);
      });
    }
  }

  /**
   * Keeps the pill's unsaved-changes icon in step with the tabs' forms.
   */
  ngDoCheck(): void {
    const dirty = (this.missingDataScan?.isDirty ?? false) || (this.criticalEventScan?.isDirty ?? false);
    if (dirty !== this.pillIsDirty) {
      this.pillIsDirty = dirty;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, dirty);
    }
  }

  /**
   * persistState - writes the pill's state to session storage. Skipped once the pill is closing (the
   * state has already been purged) and when the user is logging out.
   */
  private persistState(): void {
    if (this.isClosing || !this.authenticationService.isUserLoggedIn()) {
      return;
    }
    this.saveDataToSessionStorage();
  }

  /** A browser refresh destroys the component without a navigation, so state is flushed here too. */
  @HostListener('window:pagehide') pagehideHandler(): void {
    this.persistState();
  }

  onTabSelect(tab: string): void {
    if (!tab || this.activeTab === tab) {
      return;
    }
    this.activeTab = tab;
    const newFunctionCode = TAB_FUNCTION_CODES[tab];
    if (newFunctionCode) {
      this.rewriteURL(newFunctionCode);
    }
  }

  private rewriteURL(newFunctionCode: MidasFunctions): void {
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = newFunctionCode;
    const newUrl = this.router.serializeUrl(currentUrlTree);
    if (this.openItemsService.cmItemList?.OpenItems?.[this.footerItemIndex]) {
      this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    }
    this.location.go(newUrl);
  }

  cancelForm(): void {
    this.isClosing = true;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  protected getDataToStore(): DataScanStorageEntity {
    return {
      Title: this.title,
      activeTab: this.activeTab,
      missingDataScan: this.missingDataScan?.getDataToStore() ?? this.cachedMissingDataScan,
      criticalEventScan: this.criticalEventScan?.getDataToStore() ?? this.cachedCriticalEventScan,
    };
  }

  override ngOnDestroy(): void {
    if (this.restoreTimerId !== null) {
      clearTimeout(this.restoreTimerId);
      this.restoreTimerId = null;
    }
    this.persistState();
    super.ngOnDestroy();
  }
}
