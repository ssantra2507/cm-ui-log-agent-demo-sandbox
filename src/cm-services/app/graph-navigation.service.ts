import { Injectable, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { DictTerm, SmarTrackCompileGINDIndicator } from 'projects/cm-midas-api';
import { SmarTrackCompile } from '../../cm-model/smarTrackCompile';
import { DisplayGraphStorageEntity } from '../../cm-model/indicatorStorageEntity';
import { CrosstabSidebarComponent } from '../../cm-reporting/indicator-landing/crosstab-sidebar/crosstab-sidebar.component';
import { ToastNotificationService } from '../core/toast-notification.service';
import { SidebarCommentsService, SidebarSelectionData, SelectedSidebarItem } from './sidebar-comments.service';
import { OpenitemsService } from './openitems.service';
import { DashboardService } from './dashboard.service';

export type NavigationMode = 'crosstab' | 'provider';

/**
 * Service responsible for managing graph navigation and sidebar interactions.
 * Handles both crosstab and provider navigation modes with unified logic.
 */
@Injectable({
  providedIn: 'root',
})
export class GraphNavigationService {
  constructor(
    private sidebarService: SidebarCommentsService,
    private openItemsService: OpenitemsService,
    private dashboardService: DashboardService,
    private toastService: ToastNotificationService,
    private router: Router
  ) {}

  /**
   * Open graph view in sidebar with indicator selection
   */
  openGraphView(
    mode: NavigationMode,
    rawIndicatorData: SmarTrackCompileGINDIndicator[],
    options: SmarTrackCompile,
    facilities: DictTerm[],
    cdr: ChangeDetectorRef
  ): void {
    const isOpen = this.sidebarService.showCrossTabSidebar.value;
    const currentDetails = this.sidebarService.crossTabDetails.value;
    const expectedType = mode === 'crosstab' ? 'INDICATOR' : 'PROVIDER';
    const isCurrentMode = currentDetails?.crossTabs?.[0]?.CrossTabType === expectedType;

    if (isOpen && isCurrentMode) {
      this.closeSidebar(cdr);
      return;
    }

    if (isOpen) {
      this.closeSidebar(cdr);
    }

    if (!rawIndicatorData || rawIndicatorData.length === 0) {
      this.toastService.genericToast('No Data Available', 'No indicators available', 'warning');
      return;
    }

    const crossTabs = rawIndicatorData.map((indData, index) => {
      const indicatorName = indData.Indicator?.Name || `Indicator ${index + 1}`;
      let displayName = indicatorName;

      if (indData.Facility?.Name) {
        displayName = `${indicatorName} (${indData.Facility.Name})`;
      } else if (options?.allFacilitiesSelected || options?.Facilities?.AllFacilities) {
        displayName = `${indicatorName} (All Facilities)`;
      }

      const count =
        mode === 'crosstab'
          ? (indData.CrossTabValues?.length || 0).toString()
          : (indData.Providers?.length || 0).toString();

      return {
        CrossTabVar: {
          OID: indData.Indicator?.OID || index,
          Name: displayName,
          Code: indData.Indicator?.Code || '',
        },
        CrossTabDict: null,
        CrossTabDictNumber: null,
        CrossTabType: expectedType,
        CrossTabEntries: [],
        CrossTabCount: count,
        CrossTabSetItems: null,
        isSelected: false,
      };
    });

    const profileName = mode === 'crosstab' ? 'Graph View - Select Indicator' : 'Provider Graph - Select Indicator';

    this.sidebarService.crossTabCheckedCount.set(0);
    this.sidebarService.setCrossTabDetails({
      crossTabs,
      profileOID: 0,
      profileName,
      checkedCount: 0,
      startDate: options?.StartDate || '',
      endDate: options?.EndDate || '',
      trend: options?.Trend || 'Quarterly',
      facilities: facilities?.map((fac) => fac.Name).join(', ') || 'All facilities',
    });
    this.sidebarService.setCrossTabSidebarStatus(true);
    cdr.detectChanges();
  }

  /**
   * Load items (crosstab or provider) into sidebar for selected indicator
   */
  loadItemsIntoSidebar(
    mode: NavigationMode,
    selectedIndicatorOID: number,
    rawIndicatorData: SmarTrackCompileGINDIndicator[],
    options: SmarTrackCompile,
    facilities: DictTerm[],
    crosstabSidebar: CrosstabSidebarComponent
  ): void {
    const indicatorData = rawIndicatorData?.find((ind) => ind.Indicator?.OID === selectedIndicatorOID);

    if (mode === 'crosstab') {
      if (!indicatorData || !indicatorData.CrossTabValues || indicatorData.CrossTabValues.length === 0) {
        this.toastService.genericToast(
          'No Data Available',
          'No crosstab data available for the selected indicator',
          'warning'
        );
        return;
      }
    } else {
      if (!indicatorData || !indicatorData.Providers || indicatorData.Providers.length === 0) {
        this.toastService.genericToast(
          'No Data Available',
          'No provider data available for the selected indicator',
          'warning'
        );
        return;
      }
    }

    const crossTabDetails = this.sidebarService.crossTabDetails.value;
    const selectedCrossTab = crossTabDetails?.crossTabs?.find((ct) => ct.CrossTabVar?.OID === selectedIndicatorOID);
    const formattedIndicatorName = selectedCrossTab?.CrossTabVar?.Name || indicatorData.Indicator?.Name || '';

    const items: Array<{ Value: string; Count: number; OID?: number }> = [];

    if (mode === 'crosstab') {
      indicatorData.CrossTabValues.forEach((crossTabValue) => {
        if (crossTabValue.CrossTabEntries && crossTabValue.CrossTabEntries.length > 0) {
          const entry = crossTabValue.CrossTabEntries[0];
          if (entry.CrossTabDictEntry && entry.CrossTabDictEntry.Name) {
            items.push({
              Value: entry.CrossTabDictEntry.Name,
              Count: parseInt(crossTabValue.CrossTabCount || '0', 10),
              OID: entry.CrossTabDictEntry.OID,
            });
          }
        }
      });
    } else {
      indicatorData.Providers.forEach((provider) => {
        if (provider.Provider && provider.Provider.Name) {
          items.push({
            Value: provider.Provider.Name,
            Count: parseInt(provider.ProviderCount || '0', 10),
            OID: provider.Provider.OID,
          });
        }
      });
    }

    const varData =
      mode === 'crosstab' ? indicatorData.CrossTabValues[0]?.CrossTabVar : indicatorData.Providers[0]?.ProviderVar;

    const graphDetails = {
      startDate: options?.StartDate || 'N/A',
      endDate: options?.EndDate || 'N/A',
      trend: options?.Trend || 'N/A',
      facilities: facilities?.map((fac) => fac.Name).join(', ') || 'All Facilities',
    };

    setTimeout(() => {
      if (crosstabSidebar) {
        crosstabSidebar.selectedIndicatorData = {
          ...(mode === 'crosstab' ? { CrossTabVar: varData } : { ProviderVar: varData }),
          indicatorOID: indicatorData.Indicator?.OID || 0,
          indicatorName: formattedIndicatorName,
        };

        crosstabSidebar.crossTabData = {
          ...crosstabSidebar.crossTabData,
          startDate: graphDetails.startDate,
          endDate: graphDetails.endDate,
          trend: graphDetails.trend,
          facilities: graphDetails.facilities,
        };

        if (mode === 'crosstab') {
          crosstabSidebar.loadCrosstabItemsForIndicator(items);
          crosstabSidebar.showCrosstabItemsSelectionView();
        } else {
          crosstabSidebar.loadProviderItemsForIndicator(items);
          crosstabSidebar.showProviderItemsSelectionView();
        }
      }
    }, 0);
  }

  /**
   * Apply selection from sidebar - opens new pill with unique route
   */
  applySelectionFromSidebar(
    mode: NavigationMode,
    data: SidebarSelectionData,
    options: SmarTrackCompile,
    functionCode: string,
    getDataToStore: () => DisplayGraphStorageEntity,
    showCrossTabSidebar: { set: (value: boolean) => void }
  ): void {
    const selectedItems = data.selectedItems;
    const indicatorData = data.indicator;
    const indicatorOID = indicatorData.indicatorOID;
    const indicatorName = indicatorData.indicatorName;

    let varName: string;
    let varOID: number;
    let varCode: string;
    let facilitiesMapping: DictTerm[];
    let crossTabType: string;
    let componentKey: string;
    let newRoute: string;
    let pillTitle: string;

    if (mode === 'crosstab') {
      varName = indicatorData.CrossTabVar?.Name || '';
      varOID = indicatorData.CrossTabVar?.OID || 0;
      varCode = indicatorData.CrossTabVar?.Code || '';
      facilitiesMapping = selectedItems.map((item: SelectedSidebarItem) => ({
        OID: item.OID || 0,
        Name: `${item.Value} (${item.Count})`,
        Code: item.Value,
      }));
      crossTabType = 'DICT';
      componentKey = 'INDICATOR_GRAPH_CROSSTAB';
      newRoute = `/reporting/display-graph-crosstab/${functionCode}`;
      pillTitle = 'Crosstab Graph';
    } else {
      varName = indicatorData.ProviderVar?.Name || '';
      varOID = indicatorData.ProviderVar?.OID || 0;
      varCode = indicatorData.ProviderVar?.Code || '';
      facilitiesMapping = selectedItems.map((item: SelectedSidebarItem) => ({
        OID: item.OID || 0,
        Name: `${item.Value} (${item.Count})`,
        Code: item.Value,
      }));
      crossTabType = 'PROVIDER';
      componentKey = 'INDICATOR_GRAPH_PROVIDER';
      newRoute = `/reporting/display-graph-provider/${functionCode}`;
      pillTitle = 'Provider Graph';
    }

    const newOptions: SmarTrackCompile = {
      ...options,
      chartType: options?.chartType || 'bar',
      Indicators: [{ OID: indicatorOID, Name: indicatorName, Code: options.Indicators[0]?.Code || '' }],
      Facilities: {
        ...options.Facilities,
        Facilities: facilitiesMapping,
      },
      allFacilitiesSelected: false,
      CrossTab: {
        CrossTabVar: {
          OID: varOID,
          Name: varName,
          Code: varCode,
        },
        CrossTabType: crossTabType,
        CrossTabEntries: selectedItems.map((item: SelectedSidebarItem) => ({
          CrossTabDictEntry: {
            OID: item.OID || 0,
            Name: item.Value,
            Code: item.Value,
          },
        })),
        CrossTabCount: selectedItems.length.toString(),
      },
    };

    const pillDescription = `${indicatorName} - ${varName}`;

    this.sidebarService.requestCloseCrossTabSidebar();
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.sidebarService.setCrossTabDetails(null);
    this.sidebarService.crossTabCheckedCount.set(0);
    showCrossTabSidebar.set(false);
    const hasApiResponses = data.apiResponses && Array.isArray(data.apiResponses) && data.apiResponses.length > 0;

    const existingItem = this.openItemsService.getItemByProp('componentKey', componentKey);

    let pillIndex: number;

    if (existingItem && !existingItem.isHidden) {
      pillIndex = existingItem.id;
      this.openItemsService.setItemDescription(pillIndex, pillDescription);

      const storageKey = `OpenItems|${pillIndex}`;
      const storageData: DisplayGraphStorageEntity = {
        ...getDataToStore(),
        options: newOptions,
        rawIndicatorData: hasApiResponses ? data.apiResponses : undefined, // Use API responses if available
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: false,
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    } else {
      pillIndex = this.openItemsService.registerItem(pillTitle, pillDescription, newRoute, componentKey);

      const storageKey = `OpenItems|${pillIndex}`;
      const storageData: DisplayGraphStorageEntity = {
        ...getDataToStore(),
        options: newOptions,
        rawIndicatorData: hasApiResponses ? data.apiResponses : undefined, // Use API responses if available
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: false, // Don't auto-open sidebar for pills created from sidebar view graph action
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    }

    this.dashboardService.graphPayload$.next(newOptions);
    this.openItemsService.selectItem(pillIndex);
    this.router.navigate([newRoute]);
    setTimeout(() => {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
    }, 100);
  }

  private closeSidebar(cdr: ChangeDetectorRef): void {
    this.sidebarService.requestCloseCrossTabSidebar();
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.sidebarService.setCrossTabDetails(null);
    this.sidebarService.crossTabCheckedCount.set(0);
    cdr.detectChanges();
  }
}
