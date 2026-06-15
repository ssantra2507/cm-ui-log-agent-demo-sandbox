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
      this.toastService.genericToast('No data available', 'No Indicators available', 'error');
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

      // Calculate count by validating CrossTabEntries and CrossTabDictEntry existence
      let count = '0';
      if (mode === 'crosstab') {
        // Only count CrossTabValues that have valid data in CrossTabEntries
        const validCount =
          indData.CrossTabValues?.filter((ctv) => {
            if (ctv.CrossTabEntries && ctv.CrossTabEntries.length > 0) {
              const entry = ctv.CrossTabEntries[0];
              // Check CrossTabDictEntry.Name first
              if (entry.CrossTabDictEntry && entry.CrossTabDictEntry.Name) {
                return true;
              }
              // Check CrossTabEntry as fallback
              if (entry.CrossTabEntry) {
                return true;
              }
            }
            return false;
          }).length || 0;
        count = validCount.toString();
      } else {
        // Only count Providers that have valid Provider data
        const validCount = indData.Providers?.filter((prov) => prov.Provider && prov.Provider.Name).length || 0;
        count = validCount.toString();
      }

      // Create unique OID for each indicator+facility combination
      // Use index + 1 as the unique identifier (avoid 0 which is falsy)
      const uniqueOID = index + 1;

      return {
        CrossTabVar: {
          OID: uniqueOID,
          Name: displayName,
          Code: indData.Indicator?.Code || '',
          // Store original indicator OID and facility OID for lookup
          OriginalIndicatorOID: indData.Indicator?.OID,
          FacilityOID: indData.Facility?.OID,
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
      byFiscalYear: options?.ByFiscalYear || false,
      indicators:
        options?.Indicators?.filter((ind) => ind.OID && ind.Name).map((ind) => ({
          OID: ind.OID as number,
          Name: ind.Name as string,
          Code: ind.Code,
        })) || [], // Pass payload indicators for OID lookup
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
    // selectedIndicatorOID is index + 1, convert back to array index
    const arrayIndex = selectedIndicatorOID - 1;
    const indicatorData = rawIndicatorData?.[arrayIndex];

    if (mode === 'crosstab') {
      if (!indicatorData || !indicatorData.CrossTabValues || indicatorData.CrossTabValues.length === 0) {
        this.toastService.genericToast(
          'No data available',
          'No Crosstab data available for the selected Indicator',
          'error'
        );
        return;
      }
    } else {
      if (!indicatorData || !indicatorData.Providers || indicatorData.Providers.length === 0) {
        this.toastService.genericToast(
          'No data available',
          'No Provider data available for the selected Indicator',
          'error'
        );
        return;
      }
    }

    const items: Array<{ Value: string; Count: number; OID?: number; Code?: string }> = [];

    if (mode === 'crosstab') {
      indicatorData.CrossTabValues.forEach((crossTabValue) => {
        if (!crossTabValue.CrossTabEntries || crossTabValue.CrossTabEntries.length === 0) {
          return;
        }

        const entry = crossTabValue.CrossTabEntries[0];
        let itemValue = '';
        let itemOID: number | undefined;
        let itemCode: string | undefined;

        // Priority 1: Use CrossTabDictEntry.Name if available
        if (entry.CrossTabDictEntry && entry.CrossTabDictEntry.Name) {
          itemValue = entry.CrossTabDictEntry.Name;
          itemOID = entry.CrossTabDictEntry.OID;
          itemCode = entry.CrossTabDictEntry.Code;
        }
        // Priority 2: Fall back to CrossTabEntry if CrossTabDictEntry is not available
        else if (entry.CrossTabEntry) {
          itemValue = entry.CrossTabEntry;
          itemOID = undefined;
          itemCode = entry.CrossTabEntry;
        }

        if (itemValue) {
          items.push({
            Value: itemValue,
            Count: parseInt(crossTabValue.CrossTabCount || '0', 10),
            OID: itemOID,
            Code: itemCode,
          });
        }
      });
    } else {
      indicatorData.Providers.forEach((provider) => {
        if (provider.Provider && provider.Provider.Name) {
          items.push({
            Value: provider.Provider.Name,
            Count: parseInt(provider.ProviderCount || '0', 10),
            OID: provider.Provider.OID,
            Code: provider.Provider.Code,
          });
        }
      });
    }

    // Check if any valid items were found after filtering
    if (items.length === 0) {
      this.toastService.genericToast(
        'No data available',
        mode === 'crosstab'
          ? 'No Crosstab data available for the selected Indicator'
          : 'No Provider data available for the selected Indicator',
        'error'
      );
      return;
    }

    const varData =
      mode === 'crosstab' ? indicatorData.CrossTabValues[0]?.CrossTabVar : indicatorData.Providers[0]?.ProviderVar;

    const dictData = mode === 'crosstab' ? indicatorData.CrossTabValues[0]?.CrossTabDict : undefined;

    const graphDetails = {
      startDate: options?.StartDate || 'N/A',
      endDate: options?.EndDate || 'N/A',
      trend: options?.Trend || 'N/A',
      facilities: facilities?.map((fac) => fac.Name).join(', ') || 'All Facilities',
      byFiscalYear: options?.ByFiscalYear || false,
    };

    setTimeout(() => {
      if (crosstabSidebar) {
        // Look up indicator name from payload by OID (for display)
        const indicatorOID = indicatorData.Indicator?.OID || 0;
        const payloadIndicator = options?.Indicators?.find((ind) => ind.OID === indicatorOID);
        const baseIndicatorName = payloadIndicator?.Name || indicatorData.Indicator?.Name || '';

        // Get API indicator name (without facility) for payload
        const apiIndicatorName = indicatorData.Indicator?.Name?.split(' (')[0] || '';

        crosstabSidebar.selectedIndicatorData = {
          ...(mode === 'crosstab' ? { CrossTabVar: varData, CrossTabDict: dictData } : { ProviderVar: varData }),
          indicatorOID,
          indicatorName: baseIndicatorName,
          indicatorNameFromAPI: apiIndicatorName, // Store API name for payload
          indicatorCode: indicatorData.Indicator?.Code || '',
          facilitiesStructure: options.Facilities,
          allFacilitiesSelected: options.allFacilitiesSelected || false,
          facilityOID: indicatorData.Facility?.OID,
          facilityName: indicatorData.Facility?.Name,
          facilityCode: indicatorData.Facility?.Code,
        };

        crosstabSidebar.crossTabData = {
          ...crosstabSidebar.crossTabData,
          startDate: graphDetails.startDate,
          endDate: graphDetails.endDate,
          trend: graphDetails.trend,
          facilities: graphDetails.facilities,
          byFiscalYear: graphDetails.byFiscalYear,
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
    functionCode: string
  ): void {
    const selectedItems = data.selectedItems;
    const indicatorData = data.indicator;
    const indicatorOID = indicatorData.indicatorOID;
    // Use API indicator name (without facility) from sidebar
    const indicatorNameFromAPI = indicatorData.indicatorNameFromAPI || indicatorData.indicatorName || '';

    let varName: string;
    let varOID: number;
    let varCode: string;
    let crossTabDict: DictTerm | undefined;
    let facilitiesMapping: DictTerm[];
    let crossTabType: string;
    let componentKey: string;
    let newRoute: string;
    let pillTitle: string;

    if (mode === 'crosstab') {
      varName = indicatorData.CrossTabVar?.Name || '';
      varOID = indicatorData.CrossTabVar?.OID || 0;
      varCode = indicatorData.CrossTabVar?.Code || '';
      crossTabDict = indicatorData.CrossTabDict;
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

    const pillDescription = `${indicatorNameFromAPI} - ${varName}`;

    const hasApiResponses = data.apiResponses && Array.isArray(data.apiResponses) && data.apiResponses.length > 0;

    const existingItem = this.openItemsService.getItemByProp('componentKey', componentKey);

    let pillIndex: number;
    // Always default to 'bar' when opening crosstab/provider graph from sidebar
    const finalChartType = 'bar';

    if (existingItem && !existingItem.isHidden) {
      pillIndex = existingItem.id;
      this.openItemsService.setItemDescription(pillIndex, pillDescription);
    } else {
      // New pill - register it
      pillIndex = this.openItemsService.registerItem(pillTitle, pillDescription, newRoute, componentKey);
    }

    // Build options with appropriate chart type
    // Destructure to exclude chartType from parent options
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { chartType, ...optionsWithoutChartType } = options || {};

    const newOptions: SmarTrackCompile = {
      ...optionsWithoutChartType,
      chartType: finalChartType, // Always use finalChartType (bar for new pills, restored for existing)
      Indicators: [{ OID: indicatorOID, Name: indicatorNameFromAPI, Code: options.Indicators[0]?.Code || '' }],
      Facilities: {
        ...options.Facilities,
        Facilities: facilitiesMapping,
      },
      allFacilitiesSelected: false, // Always false for crosstab/provider graphs (drilling into specific items)
      CrossTab: {
        CrossTabVar: {
          OID: varOID,
          Name: varName,
          Code: varCode,
        },
        CrossTabDict: crossTabDict,
        CrossTabType: crossTabType,
        CrossTabEntries: selectedItems.map((item: SelectedSidebarItem) => {
          const isFromCrossTabEntry = !item.OID;
          return {
            CrossTabDictEntry: isFromCrossTabEntry
              ? undefined
              : {
                  OID: item.OID,
                  Name: item.Value,
                  Code: item.Code || item.Value,
                },
            CrossTabEntry: isFromCrossTabEntry ? item.Value : undefined,
          };
        }),
        CrossTabCount: selectedItems.reduce((sum, item) => sum + item.Count, 0).toString(),
      },
    };

    // Save to session storage with default values (no inheritance from parent graph)
    const storageKey = `OpenItems|${pillIndex}`;
    const storageData: DisplayGraphStorageEntity = {
      Title: pillTitle, // Use crosstab/provider specific title
      chartType: finalChartType, // Default to 'bar'
      options: newOptions,
      rawIndicatorData: hasApiResponses ? data.apiResponses : undefined,
      indData: undefined,
      chartData: undefined,
      graphSecondaryTitle: indicatorData.facilityName || 'All Facilities',
      shouldAutoOpenSidebar: true,
      sidebarState: {
        wasSidebarOpen: false,
        crossTabDetails: null,
        checkedCount: 0,
      },
      // All other properties will be undefined/default (not inherited from parent)
    };
    sessionStorage.setItem(storageKey, JSON.stringify(storageData));

    this.dashboardService.graphPayload$.next(newOptions);
    this.openItemsService.selectItem(pillIndex);
    this.router.navigate([newRoute]);
  }

  private closeSidebar(cdr: ChangeDetectorRef): void {
    this.sidebarService.requestCloseCrossTabSidebar();
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.sidebarService.setCrossTabDetails(null);
    this.sidebarService.crossTabCheckedCount.set(0);
    cdr.detectChanges();
  }
}
