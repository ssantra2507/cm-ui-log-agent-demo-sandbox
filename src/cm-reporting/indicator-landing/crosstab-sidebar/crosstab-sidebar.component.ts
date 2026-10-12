import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  HostListener,
  signal,
} from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, FormControl } from '@angular/forms';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { SubSink } from 'subsink';
import { Subscription, forkJoin } from 'rxjs';
import { take, catchError } from 'rxjs/operators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import {
  DictItem,
  SmarTrackCompileCrossTab,
  SelectItem,
  IndicatorProfileService as IndicatorProfileServiceAPI,
  SmarTrackCompileGINDInput,
  SmarTrackCompileGINDIndicator,
  DictTerm,
  SmarTrackCompileProfileType,
  SmarTrackCompileTrend,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';

/** Extended form data with UI state for session storage only */
interface CrossTabStorageData extends CrossTabFormData {
  draftInputValue?: string;
  isExpanded?: boolean;
}

/** Selected indicator data for graph view (provider or crosstab) */
interface SelectedIndicatorData {
  ProviderVar?: DictItem;
  CrossTabVar?: DictItem;
  CrossTabDict?: DictItem;
  indicatorOID: number;
  indicatorName: string;
  indicatorNameFromAPI?: string; // API indicator name without facility for payload
  indicatorCode?: string;
  facilitiesStructure?: {
    Facilities?: DictTerm[];
    AllFacilities?: boolean;
  };
  allFacilitiesSelected?: boolean;
  facilityOID?: number;
  facilityName?: string;
  facilityCode?: string;
}

@Component({
  selector: 'cm-app-crosstab-sidebar',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, CmCoreModule],
  templateUrl: './crosstab-sidebar.component.html',
  styleUrl: './crosstab-sidebar.component.scss',
})
export class CrosstabSidebarComponent implements OnInit, OnDestroy {
  /**
   * Second consumer: Indicator Profile Definition (`DINP`) reuses this panel to **define** a crosstab variable's
   * values, where `indicator-landing` (its first consumer) uses it to pick values for a report run. All four
   * members below are additive and default to the run-time behaviour, so `indicator-landing` is unchanged.
   *
   * `definitionMode` hides the run-time "include in the report" checkbox and subtitle (meaningless when
   * defining a profile), caps a free-text value at {@link textMaxLength} (legacy `grdTextValues.MaxLength = 40`),
   * and emits every change through {@link crossTabsChange} so the host can write it onto its own form.
   */
  @Input() definitionMode = false;
  /** Header text in definition mode — legacy's live "Values for <x>" caption. */
  @Input() valuesTitle = '';
  /** Per-session lookup id for a values dictionary with no enum member (legacy `IndicatorCTVLookupID`). */
  @Input() valuesLookupID = '';
  /** Free-text value length cap in definition mode; 0 = uncapped. */
  @Input() textMaxLength = 0;
  /** Definition mode only: the panel's crosstabs, without the UI-only `isSelected`, after every change. */
  @Output() crossTabsChange = new EventEmitter<Array<Omit<CrossTabFormData, 'isSelected'>>>();

  private subSink = new SubSink();
  private modalSubscription: Subscription | null = null;
  public showSidebar: boolean = false;
  public crossTabData: CrossTabObj | null = null;
  public crossTabs: Array<SmarTrackCompileCrossTab> = [];
  public crossTabForm!: UntypedFormGroup;
  public isDataReady: boolean = false;
  public crossTabDescriptions: string[] = [];
  public expandedItems: { [key: number]: boolean } = {};
  public ftxInputControls: { [key: number]: FormControl } = {};
  public ftxErrorMessage: { [key: number]: string } = {};
  public setInputValue: { [key: number]: string } = {};
  public setErrorMessage: { [key: number]: string } = {};
  private customValidators = new CMValidators();

  // New properties for crosstab items selection view
  public showCrosstabItemsView: boolean = false;
  public selectedIndicatorData: SelectedIndicatorData | null = null;
  public crosstabItems: Array<{ Value: string; Count: number; OID?: number; Code?: string; selected: boolean }> = [];
  public filteredCrosstabItems: Array<{
    Value: string;
    Count: number;
    OID?: number;
    Code?: string;
    selected: boolean;
  }> = [];
  public searchText: string = '';
  public graphDetailsExpanded: boolean = true;
  public maxSelectionCount: number = 13;

  // New properties for provider items selection view
  public showProviderItemsView: boolean = false;
  public providerItems: Array<{ Value: string; Count: number; OID?: number; Code?: string; selected: boolean }> = [];
  public filteredProviderItems: Array<{
    Value: string;
    Count: number;
    OID?: number;
    Code?: string;
    selected: boolean;
  }> = [];
  public providerSearchText: string = '';

  // New property for indicator radio selection
  public selectedIndicatorIndex: number | null = null;

  // Properties for selected items tooltip
  public showSelectedItemsTooltip = signal(false);
  public selectedModalType: 'crosstab' | 'provider' | null = null;

  constructor(
    private sidebarService: SidebarCommentsService,
    private fb: UntypedFormBuilder,
    private cdRef: ChangeDetectorRef,
    private modalService: BsModalService,
    private indicatorProfileApi: IndicatorProfileServiceAPI,
    private spinner: NgxSpinnerService,
    private toastService: ToastNotificationService,
    private helpService: HelpService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showSidebar = status;
      this.cdRef.detectChanges();
    });

    this.subSink.sink = this.sidebarService.crossTabCloseRequest$.subscribe(() => {
      this.closeSidebar();
    });

    // Definition mode: hand every change straight back to the host form, so nothing typed here can be lost
    // when the panel closes or the host saves (the host's flush, legacy ValidateDependentGrid step 1).
    this.subSink.sink = this.crossTabForm.valueChanges.subscribe(() => {
      if (this.definitionMode) {
        this.crossTabsChange.emit(this.getAllCrossTabsForAPI());
      }
    });

    this.subSink.sink = this.sidebarService.getCrossTabDetails().subscribe((data) => {
      if (data && data.crossTabs && data.profileOID !== null && data.profileOID !== undefined) {
        this.isDataReady = false;
        this.crossTabData = data;
        this.crossTabs = data.crossTabs;

        // Check for componentState from session storage
        let hasRestoredState = false;
        if (data.componentState) {
          this.restoreStateFromStorage(data.componentState);
          hasRestoredState = true;
        }

        // Only populate fresh form if we didn't restore any saved state and we have crosstabs
        if (!hasRestoredState && this.crossTabs.length > 0) {
          this.populateForm();
          // Reset view state for fresh sidebar (no restored state)
          this.resetViewState();
        }

        // Only set isDataReady if we actually have form controls (either restored or populated)
        this.isDataReady = Object.keys(this.crossTabForm.controls).length > 0;
        this.cdRef.detectChanges();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.modalSubscription) {
      this.modalSubscription.unsubscribe();
    }
    this.subSink.unsubscribe();
  }

  public loadHelpDocument(helpPageDetails:string): void {
    const helpPageName = (helpPageDetails === 'Crosstab graph') || (helpPageDetails ===  'Crosstab variables') ? 'Re-graphing_by_Crosstab_variables' : 'Re-graphing_by_Provider';
    this.helpService?.loadHelpDocument(helpPageName);
  }

  /**
   * Get current state as serializable object for session storage.
   */
  public getStateForStorage(): Record<string, unknown> {
    const formData: Record<string, CrossTabStorageData> = {};
    Object.keys(this.crossTabForm.controls).forEach((key) => {
      const data: CrossTabStorageData = { ...(this.crossTabForm.get(key)?.value as CrossTabFormData) };
      const index = Number(key.replace('crossTab_', ''));

      // Fold draft input value (FTX text or SET dropdown selection)
      if (data.CrossTabType === 'FTX' && this.ftxInputControls[index]) {
        data.draftInputValue = this.ftxInputControls[index].value || '';
      } else if (data.CrossTabType === 'SET') {
        data.draftInputValue = this.setInputValue[index] || '';
      }

      // Fold expansion state
      data.isExpanded = this.expandedItems[index] ?? false;

      formData[key] = data;
    });

    // Calculate checked count for form-based crosstabs (profile view)
    let checkedCount = 0;
    Object.keys(this.crossTabForm.controls).forEach((key) => {
      const ctrlData = this.crossTabForm.get(key)?.value as CrossTabFormData;
      if (ctrlData?.isSelected) {
        checkedCount++;
      }
    });

    return {
      formData,
      // Sidebar visibility state
      wasSidebarOpen: this.showSidebar,
      // Checked count for profile view
      checkedCount,
      // View state for crosstab/provider graph
      showCrosstabItemsView: this.showCrosstabItemsView,
      showProviderItemsView: this.showProviderItemsView,
      selectedIndicatorIndex: this.selectedIndicatorIndex,
      selectedIndicatorData: this.selectedIndicatorData,
      // Selected items with their selection state
      crosstabItems: this.crosstabItems,
      providerItems: this.providerItems,
      // Search text
      searchText: this.searchText,
      providerSearchText: this.providerSearchText,
    };
  }

  /**
   * Restore state from session storage.
   */
  public restoreStateFromStorage(state: Record<string, unknown>): void {
    if (!state) {
      return;
    }

    // Clear existing form
    Object.keys(this.crossTabForm.controls).forEach((key) => {
      this.crossTabForm.removeControl(key);
    });
    this.expandedItems = {};
    this.setInputValue = {};
    this.crossTabDescriptions = [];

    if (state.formData) {
      const formData = state.formData as Record<string, CrossTabStorageData>;
      Object.keys(formData).forEach((key) => {
        const data = formData[key];
        const index = Number(key.replace('crossTab_', ''));

        // Extract UI state before storing in form control
        this.expandedItems[index] = data.isExpanded ?? false;

        // Recreate FTX input controls and restore draft value
        if (data.CrossTabType === 'FTX') {
          this.createFTXInputControl(index);
          if (data.draftInputValue) {
            this.ftxInputControls[index].setValue(data.draftInputValue, { emitEvent: false });
          }
        } else if (data.CrossTabType === 'SET' && data.draftInputValue) {
          this.setInputValue[index] = data.draftInputValue;
        }

        this.crossTabForm.addControl(key, this.fb.control(data));
        this.crossTabDescriptions[index] = this.computeDescription(data);
      });
    }

    // Restore view state for crosstab/provider graph
    if (state.showCrosstabItemsView !== undefined) {
      this.showCrosstabItemsView = state.showCrosstabItemsView as boolean;
    }
    if (state.showProviderItemsView !== undefined) {
      this.showProviderItemsView = state.showProviderItemsView as boolean;
    }
    if (state.selectedIndicatorIndex !== undefined) {
      this.selectedIndicatorIndex = state.selectedIndicatorIndex as number | null;
    }
    if (state.selectedIndicatorData) {
      this.selectedIndicatorData = state.selectedIndicatorData as SelectedIndicatorData;
    }

    // Restore selected items with their selection state
    if (state.crosstabItems) {
      this.crosstabItems = state.crosstabItems as Array<{
        Value: string;
        Count: number;
        OID?: number;
        selected: boolean;
      }>;
      // Update filtered items based on search text
      const searchText = (state.searchText as string) || '';
      this.searchText = searchText;
      if (searchText) {
        this.filteredCrosstabItems = this.crosstabItems.filter((item) =>
          item.Value.toLowerCase().includes(searchText.toLowerCase())
        );
      } else {
        this.filteredCrosstabItems = [...this.crosstabItems];
      }
    }

    if (state.providerItems) {
      this.providerItems = state.providerItems as Array<{
        Value: string;
        Count: number;
        OID?: number;
        selected: boolean;
      }>;
      // Update filtered items based on search text
      const providerSearchText = (state.providerSearchText as string) || '';
      this.providerSearchText = providerSearchText;
      if (providerSearchText) {
        this.filteredProviderItems = this.providerItems.filter((item) =>
          item.Value.toLowerCase().includes(providerSearchText.toLowerCase())
        );
      } else {
        this.filteredProviderItems = [...this.providerItems];
      }
    }

    this.updateCheckedCount();
    this.cdRef.detectChanges();
  }

  private initializeForm(): void {
    this.crossTabForm = this.fb.group({});
  }

  private populateForm(): void {
    Object.keys(this.crossTabForm.controls).forEach((key) => this.crossTabForm.removeControl(key));
    this.crossTabDescriptions = [];
    this.expandedItems = {};
    this.ftxInputControls = {};
    this.ftxErrorMessage = {};
    this.setInputValue = {};
    this.setErrorMessage = {};

    this.crossTabs.forEach((crossTab, index) => {
      // Check if isSelected property exists (for graph view indicators), default to true for normal crosstabs
      const isSelected = 'isSelected' in crossTab ? (crossTab as { isSelected?: boolean }).isSelected ?? true : true;

      const formData: CrossTabFormData = {
        CrossTabCount: crossTab.CrossTabCount || '',
        CrossTabDict: crossTab.CrossTabDict,
        CrossTabDictNumber: crossTab.CrossTabDictNumber,
        CrossTabEntries: crossTab.CrossTabEntries || [],
        CrossTabType: crossTab.CrossTabType || '',
        CrossTabVar: crossTab.CrossTabVar,
        isSelected,
      };

      this.crossTabForm.addControl(this.getControlName(index), this.fb.control(formData));
      this.crossTabDescriptions[index] = this.computeDescription(formData);
      // Expand by default if no entries exist for FTX or SET types
      this.expandedItems[index] =
        ['FTX', 'SET'].includes(crossTab.CrossTabType || '') && formData.CrossTabEntries?.length === 0;

      // Create FTX input FormControl for FTX type crosstabs
      if (crossTab.CrossTabType === 'FTX') {
        this.createFTXInputControl(index);
      }
    });

    // Initialize the checked count
    this.updateCheckedCount();
  }

  /**
   * Helper method to extract selected values from CrossTabEntries for display purposes
   * Returns an array of DictItem for UI rendering
   */
  private getSelectedValuesFromEntries(formData: CrossTabFormData): DictItem[] {
    if (!formData.CrossTabEntries?.length) return [];

    if (formData.CrossTabType === 'DICT') {
      return formData.CrossTabEntries.map((entry) => entry.CrossTabDictEntry).filter(
        (item): item is DictItem => item != null
      );
    }

    if (formData.CrossTabType === 'FTX' || formData.CrossTabType === 'RNG') {
      return formData.CrossTabEntries.filter((entry) => entry.CrossTabEntry).map(
        (entry, idx) =>
          ({
            OID: idx,
            Name: entry.CrossTabEntry?.replace(/^=/, '') || '',
            Code: entry.CrossTabEntry?.replace(/^=/, '') || '',
          } as DictItem)
      );
    }

    if (formData.CrossTabType === 'SET') {
      return formData.CrossTabEntries.filter((entry) => entry.CrossTabEntry).map(
        (entry, idx) =>
          ({
            OID: idx,
            Name: entry.CrossTabEntry || '',
            Code: entry.CrossTabEntry || '',
          } as DictItem)
      );
    }

    return [];
  }

  /**
   * Convert CrossTabSetItems to ISymplDropdownOption format
   * @param setItems - Array of SelectItem from API
   * @returns Formatted options for sympl-dropdown
   */
  public getSetDropdownOptions(setItems?: Array<SelectItem>): ISymplDropdownOption[] {
    if (!setItems || setItems.length === 0) {
      return [];
    }

    return setItems.map((item) => ({
      key: item.InternalValue || '',
      text: item.ExternalValue || item.InternalValue || '',
    }));
  }

  private getControlName(index: number): string {
    return `crossTab_${index}`;
  }

  private getFormDataByIndex(index: number): CrossTabFormData | null {
    return (this.crossTabForm.get(this.getControlName(index))?.value as CrossTabFormData) || null;
  }

  /**
   * Get indicator display name by looking up OID from payload indicators
   * and combining with facility name to show "Indicator (Facility)" format
   */
  public getIndicatorDisplayName(crossTab: SmarTrackCompileCrossTab): string {
    // Get the original indicator OID stored in CrossTabVar
    const originalOID = (crossTab.CrossTabVar as Record<string, unknown>)?.OriginalIndicatorOID as number;

    // Get the full display name from API (includes facility)
    const apiDisplayName = crossTab.CrossTabVar?.Name || '';

    if (originalOID && this.crossTabData?.indicators) {
      // Look up indicator name from payload by OID
      const indicator = this.crossTabData.indicators.find((ind) => ind.OID === originalOID);
      if (indicator) {
        // Extract facility part from the API display name
        // API name format: "Indicator Name (Facility)" or "Indicator Name (All Facilities)"
        const facilityMatch = apiDisplayName.match(/\(([^)]+)\)$/);
        const facilityPart = facilityMatch ? ` (${facilityMatch[1]})` : '';

        // Combine payload indicator name with facility
        return indicator.Name + facilityPart;
      }
    }

    // Fallback to API response name (may be truncated)
    return apiDisplayName;
  }

  public closeSidebar(): void {
    if (this.hasValidationErrors()) {
      this.focusOnFirstError();
      return;
    }

    // Just close the sidebar - don't reset the state
    // The state will be preserved so if the user reopens or switches pills,
    // they'll see their previous selections
    this.sidebarService.setCrossTabSidebarStatus(false);
  }

  private hasFTXError = (index: string): boolean =>
    !!(this.ftxInputControls[index]?.hasError('invalidCacheCharacters') || this.ftxErrorMessage[index]);

  private hasSETError = (index: string): boolean => !!this.setErrorMessage[index];

  public hasValidationErrors(): boolean {
    return (
      Object.keys(this.ftxInputControls).some(this.hasFTXError) ||
      Object.keys(this.setErrorMessage).some(this.hasSETError)
    );
  }

  public focusOnFirstError(): void {
    const ftxErrorIndex = Object.keys(this.ftxInputControls).find(this.hasFTXError);
    if (ftxErrorIndex !== undefined) {
      this.expandAndFocusError(Number(ftxErrorIndex), 'FTX');
      return;
    }

    const setErrorIndex = Object.keys(this.setErrorMessage).find(this.hasSETError);
    if (setErrorIndex !== undefined) {
      this.expandAndFocusError(Number(setErrorIndex), 'SET');
    }
  }

  private expandAndFocusError(index: number, type: 'FTX' | 'SET'): void {
    const isExpanded = type === 'FTX' ? this.isFTXExpanded(index) : this.isSETExpanded(index);
    if (!isExpanded) {
      if (type === 'FTX') {
        this.toggleFTXExpansion(index);
      } else {
        this.toggleSETExpansion(index);
      }
      this.cdRef.detectChanges();
    }

    setTimeout(() => {
      const elementId = type === 'FTX' ? `#ftx-input-${index}` : `#set-dropdown-${index}`;
      const element = document.querySelector(elementId);

      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });

        if (type === 'FTX') {
          const input = element.querySelector('input');
          input?.focus();
        } else {
          (element as HTMLElement).focus();
        }
      }
    }, 150);
  }

  private computeDescription(formData: CrossTabFormData): string {
    if (!formData.isSelected) return 'Not included in the report';

    const selectedCount = formData.CrossTabEntries?.length || 0;

    if (selectedCount > 0) {
      return `${selectedCount} Crosstab variable${selectedCount > 1 ? 's' : ''} selected`;
    }

    return 'No Crosstab variable selected';
  }

  private updateDescription(index: number): void {
    const formData = this.getFormDataByIndex(index);
    if (formData) {
      this.crossTabDescriptions[index] = this.computeDescription(formData);
    }
  }

  public onCheckboxChange(index: number, event: CustomEvent | Event): void {
    const checked = (event as CustomEvent)?.detail ?? false;
    const currentFormData = this.getFormDataByIndex(index);

    if (currentFormData) {
      this.crossTabForm
        .get(this.getControlName(index))
        ?.setValue({ ...currentFormData, isSelected: checked }, { emitEvent: true });
      this.updateDescription(index);

      // Collapse the item if it's being unchecked and is currently expanded
      if (!checked && this.expandedItems[index]) {
        this.expandedItems[index] = false;
      }

      // Update the checked count in the service signal
      this.updateCheckedCount();

      this.cdRef.markForCheck();
    }
  }

  private updateCheckedCount(): void {
    let checkedCount = 0;
    Object.keys(this.crossTabForm.controls).forEach((key) => {
      const formData = this.crossTabForm.get(key)?.value as CrossTabFormData;
      if (formData?.isSelected) {
        checkedCount++;
      }
    });
    this.sidebarService.crossTabCheckedCount.set(checkedCount);
  }

  public refreshDescription(index: number): void {
    this.updateDescription(index);
    this.cdRef.detectChanges();
  }

  protected bsModalRef: BsModalRef;
  public openDictionarySearch(_index?: number): void {
    if (_index == null) return;

    const formData = this.getFormDataByIndex(_index);
    if (!formData) return;

    // Clean up previous subscription if exists
    if (this.modalSubscription) {
      this.modalSubscription.unsubscribe();
    }

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: formData.CrossTabDictNumber,
        title: 'Select Crosstab Values',
        lookuptitle: formData.CrossTabVar?.Name || '',
        fieldLabelText: formData.CrossTabDict?.Name || 'Select Values',
        ignoreList: this.generateIgnoreList(_index),
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        // Definition mode only: a values dictionary with no enum member is identified by a per-session id.
        ...(this.valuesLookupID ? { addlParams: { LookupID: this.valuesLookupID } } : {}),
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    // Subscribe once and clean up after handling
    this.modalSubscription = this.modalService.onHide.pipe(take(1)).subscribe(() => {
      this.handleModalClose(_index);
      this.modalSubscription = null;
    });
  }

  private handleModalClose(index: number): void {
    const selected = this.bsModalRef.content?.selectedData || [];
    const currentFormData = this.getFormDataByIndex(index);

    if (currentFormData && this.bsModalRef.content?.isClosedByXButton === false) {
      const selectedValues = this.getSelectedValuesFromEntries(currentFormData);
      const mergedValues = this.mergeSelectedValues(selectedValues, selected);

      // Convert merged values back to CrossTabEntries format
      const updatedEntries = mergedValues.map((item) => ({
        CrossTabDictEntry: item,
        CrossTabEntry: undefined,
      }));

      this.crossTabForm.get(this.getControlName(index))?.setValue({
        ...currentFormData,
        CrossTabEntries: updatedEntries,
      });
      this.refreshDescription(index);
    }
  }

  private mergeSelectedValues(existing: DictItem[], selected: DictItem[]): DictItem[] {
    const merged = existing.filter((existingItem) =>
      selected.some((item) =>
        // eslint-disable-next-line eqeqeq
        existingItem?.OID && item?.OID ? existingItem.OID == item.OID : existingItem === item
      )
    );

    selected.forEach((item) => {
      // eslint-disable-next-line eqeqeq
      const exists = merged.some((e) => (e?.OID && item?.OID ? e.OID == item.OID : e === item));
      if (!exists) merged.push(item);
    });

    return merged;
  }

  protected generateIgnoreList(index: number): DictItem[] {
    const formData = this.getFormDataByIndex(index);
    return formData ? this.getSelectedValuesFromEntries(formData) : [];
  }

  /**
   * Select indicator for crosstab (Graph View)
   */
  public selectIndicatorForCrosstab(index: number): void {
    const formData = this.getFormDataByIndex(index);
    if (formData && formData.CrossTabVar?.OID) {
      // Emit the indicator selection event through the service
      // This will trigger the display-graph component to load the crosstab items
      this.sidebarService.selectIndicatorForCrosstab(formData.CrossTabVar.OID);
    }
  }

  /**
   * Show crosstab items selection view in sidebar
   */
  public showCrosstabItemsSelectionView(): void {
    // Switch to the crosstab items view
    this.showCrosstabItemsView = true;

    // Force change detection with markForCheck instead of detectChanges
    this.cdRef.markForCheck();

    // Also trigger detectChanges after a brief delay to ensure the view updates
    setTimeout(() => {
      this.cdRef.detectChanges();
    }, 0);
  }

  /**
   * Load crosstab items for the selected indicator
   */
  public loadCrosstabItemsForIndicator(
    items: Array<{ Value: string; Count: number; OID?: number; Code?: string }>
  ): void {
    // Clear existing items first
    this.crosstabItems = [];
    this.filteredCrosstabItems = [];
    this.searchText = '';

    // Set new items
    this.crosstabItems = items.map((item) => ({ ...item, selected: false }));
    this.filteredCrosstabItems = [...this.crosstabItems];

    // Mark for check and detect changes
    this.cdRef.markForCheck();
    this.cdRef.detectChanges();
  }

  /**
   * Filter crosstab items based on search text
   */
  public onSearchChange(event: string | CustomEvent | Event): void {
    // sympl-search-box emits the value directly as a string
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchText = value.toLowerCase();

    if (!this.searchText) {
      this.filteredCrosstabItems = [...this.crosstabItems];
    } else {
      this.filteredCrosstabItems = this.crosstabItems.filter((item) =>
        item.Value.toLowerCase().includes(this.searchText)
      );
    }
    this.cdRef.detectChanges();
  }

  /**
   * Toggle checkbox selection for crosstab item
   */
  public onCrosstabItemCheckboxChange(
    item: { Value: string; Count: number; OID?: number; selected: boolean },
    event: CustomEvent | Event
  ): void {
    const checked = (event as CustomEvent)?.detail ?? false;
    item.selected = checked;
    this.cdRef.detectChanges();
  }

  /**
   * Get count of selected crosstab items
   */
  public getSelectedCrosstabItemsCount(): number {
    return this.crosstabItems.filter((item) => item.selected).length;
  }

  /**
   * Toggle graph details expansion
   */
  public toggleGraphDetails(): void {
    this.graphDetailsExpanded = !this.graphDetailsExpanded;
    this.cdRef.detectChanges();
  }

  /**
   * Reset all view state (used when opening a fresh sidebar without restored state)
   */
  private resetViewState(): void {
    this.showCrosstabItemsView = false;
    this.showProviderItemsView = false;
    this.crosstabItems = [];
    this.filteredCrosstabItems = [];
    this.providerItems = [];
    this.filteredProviderItems = [];
    this.searchText = '';
    this.providerSearchText = '';
    this.selectedIndicatorData = null;
    this.selectedIndicatorIndex = null;
  }

  /**
   * Go back to indicators list
   */
  public goBackToIndicators(): void {
    // Switch back to indicator list view and clear the item selections
    this.showCrosstabItemsView = false;
    this.showProviderItemsView = false;
    this.crosstabItems = [];
    this.filteredCrosstabItems = [];
    this.providerItems = [];
    this.filteredProviderItems = [];
    this.searchText = '';
    this.providerSearchText = '';
    this.selectedIndicatorData = null;
    // Keep selectedIndicatorIndex so the indicator remains highlighted
    this.cdRef.detectChanges();
  }

  /**
   * Cancel crosstab items selection
   */
  public cancelCrosstabSelection(): void {
    this.closeSidebar();
  }

  /**
   * View graph with selected crosstab items - NEW API IMPLEMENTATION
   * Fetches data from API for each selected crosstab item and binds to graph
   */
  public viewGraphWithCrosstab(): void {
    const selectedItems = this.crosstabItems.filter((item) => item.selected);

    if (selectedItems.length === 0) {
      this.toastService.ErrorToast('Validation Error', 'Please select at least one item.');
      return;
    }

    if (selectedItems.length > this.maxSelectionCount) {
      this.toastService.ErrorToast('Validation Error', `You can only select up to ${this.maxSelectionCount} items.`);
      return;
    }

    // Show spinner
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // Build API calls for each selected crosstab item
    const apiCalls = selectedItems.map((item) => this.buildApiCallForCrosstabItem(item));

    // Execute all API calls in parallel
    forkJoin(apiCalls)
      .pipe(
        take(1),
        catchError((error) => {
          console.error('Error fetching crosstab data:', error);
          this.spinner.hide();
          this.toastService.ErrorToast('Error', 'Failed to fetch crosstab data. Please try again.');
          throw error;
        })
      )
      .subscribe((responses: SmarTrackCompileGINDIndicator[]) => {
        this.spinner.hide();

        // Transform API responses: Add Facility field for each selected crosstab item
        const formattedResponses: SmarTrackCompileGINDIndicator[] = responses.map((response, index) => {
          const selectedItem = selectedItems[index];
          return {
            ...response,
            Facility: {
              OID: selectedItem.OID || 0,
              Name: `${selectedItem.Value} (${selectedItem.Count})`,
              Code: selectedItem.Value,
            } as DictTerm,
          };
        });

        // Emit the formatted data to parent component
        this.sidebarService.applyCrosstabFromSidebar({
          indicator: this.selectedIndicatorData,
          selectedItems,
          apiResponses: formattedResponses, // Pass the formatted API responses with Facility info
        });
      });
  }

  /**
   * Build API call for a single crosstab item
   */
  private buildApiCallForCrosstabItem(item: {
    Value: string;
    Count: number;
    OID?: number;
    Code?: string;
    selected: boolean;
  }) {
    const isProviderMode = this.isProviderMode();
    const crossTabVar = isProviderMode
      ? this.selectedIndicatorData?.ProviderVar
      : this.selectedIndicatorData?.CrossTabVar;

    const crossTabDict = this.selectedIndicatorData?.CrossTabDict;

    // If item has no OID, it means it came from CrossTabEntry (not CrossTabDictEntry)
    const isFromCrossTabEntry = !item.OID;

    const payload: SmarTrackCompileGINDInput = {
      ByFiscalYear: this.crossTabData?.byFiscalYear || false,
      CrossTab: {
        CrossTabCount: item.Count?.toString() || '0',
        CrossTabDict: {
          OID: crossTabDict?.OID || 0,
          Name: crossTabDict?.Name || '',
          Code: crossTabDict?.Code || '',
        } as DictTerm,
        CrossTabDictNumber: undefined,
        CrossTabEntries: [
          {
            CrossTabDictEntry: isFromCrossTabEntry
              ? undefined
              : ({
                  OID: item.OID,
                  Name: item.Value,
                  Code: item.Code,
                } as DictTerm),
            CrossTabEntry: isFromCrossTabEntry ? item.Value : undefined,
          },
        ],
        CrossTabType: undefined,
        CrossTabVar: {
          OID: crossTabVar?.OID || 0,
          Name: crossTabVar?.Name || '',
          Code: crossTabVar?.Code || '',
        } as DictTerm,
      },
      CurrentTypeOID: 0,
      EndDate: this.crossTabData?.endDate || '',
      Facilities: this.selectedIndicatorData?.facilityOID
        ? {
            Facilities: [
              {
                OID: this.selectedIndicatorData?.facilityOID,
                Name: this.selectedIndicatorData?.facilityName || '',
                Code: this.selectedIndicatorData?.facilityCode || '',
              } as DictTerm,
            ],
            AllFacilities: false,
          }
        : {
            AllFacilities: true,
          },
      Indicators: [
        {
          OID: this.selectedIndicatorData?.indicatorOID || 0,
          Name: this.selectedIndicatorData?.indicatorNameFromAPI || this.selectedIndicatorData?.indicatorName || '',
          Code: this.selectedIndicatorData?.indicatorCode || '',
        } as DictTerm,
      ],
      NoofComparisonPeriods: 0,
      ProfileType: (isProviderMode ? 'Provider' : 'Crosstab') as SmarTrackCompileProfileType,
      StartDate: this.crossTabData?.startDate || '',
      Trend: (this.crossTabData?.trend || 'Quarterly') as SmarTrackCompileTrend,
      SchedRecurrenceOID: 0,
      IndicatorDatesRelative: false,
    };

    return this.indicatorProfileApi.smarTrackCompileGINDSummaryGet(payload);
  }

  /**
   * Check if sidebar is showing indicators (Graph View)
   */
  public isShowingIndicators(): boolean {
    return (
      this.crossTabs?.length > 0 &&
      (this.crossTabs[0]?.CrossTabType === 'INDICATOR' || this.crossTabs[0]?.CrossTabType === 'PROVIDER')
    );
  }

  /**
   * Check if current mode is provider
   */
  public isProviderMode(): boolean {
    return this.crossTabs?.length > 0 && this.crossTabs[0]?.CrossTabType === 'PROVIDER';
  }

  /**
   * Get sidebar header title
   */
  public getSidebarHeaderTitle(): string {
    if (this.showProviderItemsView || this.showCrosstabItemsView) {
      return this.isProviderMode() ? 'Provider graph' : 'Crosstab graph';
    }
    if (this.isShowingIndicators()) {
      return this.isProviderMode() ? 'Provider graph' : 'Crosstab graph';
    }
    return 'Crosstab variables';
  }

  /**
   * Get sidebar title based on context (legacy)
   */
  public getSidebarTitle(): string {
    if (this.isShowingIndicators()) {
      return 'Select an Indicator';
    }
    return 'Crosstab variables';
  }

  // ========== PROVIDER SELECTION METHODS ==========

  /**
   * Load provider items for the selected indicator
   */
  public loadProviderItemsForIndicator(
    items: Array<{ Value: string; Count: number; OID?: number; Code?: string }>
  ): void {
    this.providerItems = items.map((item) => ({ ...item, selected: false }));
    this.filteredProviderItems = [...this.providerItems];
    this.cdRef.markForCheck();
    this.cdRef.detectChanges();
  }

  /**
   * Show provider items selection view
   */
  public showProviderItemsSelectionView(): void {
    this.showProviderItemsView = true;
    this.showCrosstabItemsView = false;
    this.cdRef.markForCheck();
    this.cdRef.detectChanges();
  }

  /**
   * Handle provider search
   */
  public onProviderSearchChange(event: string | CustomEvent | Event): void {
    // sympl-search-box emits the value directly as a string
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.providerSearchText = value;
    const searchTerm = this.providerSearchText.toLowerCase().trim();
    if (!searchTerm) {
      this.filteredProviderItems = [...this.providerItems];
    } else {
      this.filteredProviderItems = this.providerItems.filter((item) => item.Value.toLowerCase().includes(searchTerm));
    }
    this.cdRef.markForCheck();
  }

  /**
   * Handle provider item checkbox change
   */
  public onProviderItemCheckboxChange(
    item: { Value: string; Count: number; OID?: number; selected: boolean },
    event: CustomEvent | Event
  ): void {
    const checked = (event as CustomEvent)?.detail ?? false;
    item.selected = checked;
    this.cdRef.detectChanges();
  }

  /**
   * Get selected provider items count
   */
  public getSelectedProviderItemsCount(): number {
    return this.providerItems.filter((item) => item.selected).length;
  }

  /**
   * Cancel provider selection and close sidebar
   */
  public cancelProviderSelection(): void {
    this.closeSidebar();
  }

  /**
   * View graph with selected provider items
   */
  public viewGraphWithProvider(): void {
    const selectedItems = this.providerItems.filter((item) => item.selected);

    if (selectedItems.length === 0) {
      this.toastService.ErrorToast('Validation Error', 'Please select at least one provider.');
      return;
    }

    if (selectedItems.length > this.maxSelectionCount) {
      this.toastService.ErrorToast(
        'Validation Error',
        `You can only select up to ${this.maxSelectionCount} providers.`
      );
      return;
    }

    // Show spinner
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // Build API calls for each selected provider item
    const apiCalls = selectedItems.map((item) => this.buildApiCallForProviderItem(item));

    // Execute all API calls in parallel
    forkJoin(apiCalls)
      .pipe(
        take(1),
        catchError((error) => {
          console.error('Error fetching provider data:', error);
          this.spinner.hide();
          this.toastService.ErrorToast('Error', 'Failed to fetch provider data. Please try again.');
          throw error;
        })
      )
      .subscribe((responses: SmarTrackCompileGINDIndicator[]) => {
        this.spinner.hide();
        const formattedResponses: SmarTrackCompileGINDIndicator[] = responses.map((response, index) => {
          const selectedItem = selectedItems[index];
          return {
            ...response,
            Facility: {
              OID: selectedItem.OID || 0,
              Name: `${selectedItem.Value} (${selectedItem.Count})`,
              Code: selectedItem?.Code,
            } as DictTerm,
          };
        });

        // Emit the formatted data to parent component
        this.sidebarService.applyProviderFromSidebar({
          indicator: this.selectedIndicatorData,
          selectedItems,
          apiResponses: formattedResponses, // Pass the formatted API responses with Facility info
        });
      });
  }

  /**
   * Build API call for a single provider item
   */
  private buildApiCallForProviderItem(item: {
    Value: string;
    Count: number;
    OID?: number;
    Code?: string;
    selected: boolean;
  }) {
    // Build the API payload for provider
    const payload: SmarTrackCompileGINDInput = {
      ByFiscalYear: this.crossTabData?.byFiscalYear || false,
      CurrentTypeOID: item?.OID || 0, // Provider OID
      EndDate: this.crossTabData?.endDate || '',
      Facilities: this.selectedIndicatorData?.facilityOID
        ? {
            Facilities: [
              {
                OID: this.selectedIndicatorData?.facilityOID,
                Name: this.selectedIndicatorData?.facilityName || '',
                Code: this.selectedIndicatorData?.facilityCode || '',
              } as DictTerm,
            ],
            AllFacilities: false,
          }
        : {
            AllFacilities: true,
          },
      Indicators: [
        {
          OID: this.selectedIndicatorData?.indicatorOID || 0,
          Name: this.selectedIndicatorData?.indicatorNameFromAPI || this.selectedIndicatorData?.indicatorName || '',
          Code: this.selectedIndicatorData?.indicatorCode || '',
        } as DictTerm,
      ],
      NoofComparisonPeriods: 0,
      ProfileType: 'Provider' as SmarTrackCompileProfileType,
      StartDate: this.crossTabData?.startDate || '',
      Trend: (this.crossTabData?.trend || 'Quarterly') as SmarTrackCompileTrend,
      SchedRecurrenceOID: 0,
      IndicatorDatesRelative: false,
    };

    // Call the API
    return this.indicatorProfileApi.smarTrackCompileGINDSummaryGet(payload);
  }

  // ========== INDICATOR SELECTION WITH RADIO BUTTONS ==========

  /**
   * Select indicator using radio button
   */
  public selectIndicatorRadio(index: number): void {
    this.selectedIndicatorIndex = index;
    this.cdRef.markForCheck();
  }

  /**
   * Select indicator and proceed to item selection (combined action)
   */
  public selectIndicatorAndProceed(index: number): void {
    this.selectedIndicatorIndex = index;
    const selectedCrossTab = this.crossTabs[index];
    const indicatorOID = selectedCrossTab.CrossTabVar?.OID;

    if (indicatorOID) {
      this.sidebarService.selectIndicatorForCrosstab(indicatorOID);
    }
  }

  /**
   * Proceed to item selection after selecting indicator
   */
  public proceedToItemSelection(): void {
    if (this.selectedIndicatorIndex === null) {
      return;
    }

    const selectedCrossTab = this.crossTabs[this.selectedIndicatorIndex];
    const indicatorOID = selectedCrossTab.CrossTabVar?.OID;

    if (indicatorOID) {
      // Trigger indicator selection which will load items
      this.sidebarService.selectIndicatorForCrosstab(indicatorOID);
    }
  }

  /**
   * Get indicator item count (providers or crosstab items)
   */
  public getIndicatorItemCount(index: number): string {
    const crossTab = this.crossTabs[index];
    const count = crossTab?.CrossTabCount || '0';

    if (this.isProviderMode()) {
      return `${count} providers`;
    }
    return `${count} items`;
  }

  /**
   * Toggle tooltip showing selected items
   */
  public openSelectedItemsModal(type: 'crosstab' | 'provider'): void {
    this.selectedModalType = type;
    this.showSelectedItemsTooltip.set(!this.showSelectedItemsTooltip());
  }

  /**
   * Get selected crosstab items as array for p-table
   */
  public getSelectedCrosstabItemsArray(): Array<{ Value: string; Count: number; OID?: number; selected: boolean }> {
    return this.crosstabItems?.filter((item) => item.selected) || [];
  }

  /**
   * Get selected provider items as array for p-table
   */
  public getSelectedProviderItemsArray(): Array<{ Value: string; Count: number; OID?: number; selected: boolean }> {
    return this.providerItems?.filter((item) => item.selected) || [];
  }

  /**
   * Get selected items based on current modal type (unified getter)
   */
  public getSelectedItemsArray(): Array<{ Value: string; Count: number; OID?: number; selected: boolean }> {
    return this.selectedModalType === 'crosstab'
      ? this.getSelectedCrosstabItemsArray()
      : this.getSelectedProviderItemsArray();
  }

  /**
   * Get modal title based on type
   */
  public getModalTitle(): string {
    return this.selectedModalType === 'crosstab' ? 'Selected Items' : 'Selected Providers';
  }

  /**
   * Close the selected items tooltip
   */
  public closeSelectedItemsTooltip(): void {
    this.showSelectedItemsTooltip.set(false);
    this.selectedModalType = null;
  }

  /**
   * Handle item removal from tooltip
   */
  public onRemoveItemFromTooltip(item: { Value: string; Count: number; OID?: number; selected: boolean }): void {
    if (this.selectedModalType === 'crosstab') {
      this.unselectItemFromModal('crosstab', item);
    } else if (this.selectedModalType === 'provider') {
      this.unselectItemFromModal('provider', item);
    }
    this.cdRef.markForCheck();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.showSelectedItemsTooltip()) {
      const tooltip = document.querySelector('.selected-items-tooltip');
      const badge = event.target as HTMLElement;
      const clickedInsideBadge = badge.closest('.badge-wrapper');
      const clickedInsideTooltip = tooltip && tooltip.contains(event.target as Node);

      if (!clickedInsideBadge && !clickedInsideTooltip) {
        this.closeSelectedItemsTooltip();
      }
    }
  }

  /**
   * Get count of selected items in modal
   */
  public getModalSelectedCount(): number {
    if (this.selectedModalType === 'crosstab') {
      return this.getSelectedCrosstabItemsCount();
    } else if (this.selectedModalType === 'provider') {
      return this.getSelectedProviderItemsCount();
    }
    return 0;
  }

  /**
   * Unselect an item from the modal
   */
  public unselectItemFromModal(
    type: 'crosstab' | 'provider',
    item: { Value: string; Count: number; OID?: number; selected: boolean }
  ): void {
    item.selected = false;

    // Update filtered lists
    if (type === 'crosstab') {
      this.filteredCrosstabItems = this.crosstabItems.filter((i) =>
        i.Value.toLowerCase().includes(this.searchText.toLowerCase())
      );
    } else {
      this.filteredProviderItems = this.providerItems.filter((i) =>
        i.Value.toLowerCase().includes(this.providerSearchText.toLowerCase())
      );
    }

    this.cdRef.markForCheck();
  }

  /**
   * Get the isSelected state for a specific crossTab index
   * @param index - crossTab index
   */
  public getIsSelected(index: number): boolean {
    return this.getFormDataByIndex(index)?.isSelected ?? false;
  }

  public getCrossTabFormData(index: number): CrossTabFormData | null {
    return this.getFormDataByIndex(index);
  }

  /**
   * Get all selected crosstabs in API-ready format
   * Only includes crosstabs where isSelected is true
   * Removes the isSelected UI-only field before returning
   */
  public getSelectedCrossTabsForAPI(): Array<Omit<CrossTabFormData, 'isSelected'>> {
    const selectedCrossTabs: Array<Omit<CrossTabFormData, 'isSelected'>> = [];

    Object.keys(this.crossTabForm.controls).forEach((key) => {
      const formData = this.crossTabForm.get(key)?.value as CrossTabFormData;
      if (formData && formData.isSelected) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { isSelected, ...apiData } = formData;
        selectedCrossTabs.push(apiData);
      }
    });

    return selectedCrossTabs;
  }

  /**
   * Get all crosstabs (both selected and unselected) in API-ready format
   * Removes the isSelected UI-only field before returning
   */
  public getAllCrossTabsForAPI(): Array<Omit<CrossTabFormData, 'isSelected'>> {
    const allCrossTabs: Array<Omit<CrossTabFormData, 'isSelected'>> = [];

    Object.keys(this.crossTabForm.controls).forEach((key) => {
      const formData = this.crossTabForm.get(key)?.value as CrossTabFormData;
      if (formData) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { isSelected, ...apiData } = formData;
        allCrossTabs.push(apiData);
      }
    });

    return allCrossTabs;
  }

  /**
   * Check if a crosstab item is expanded
   * @param index - crosstab index
   */
  public isExpanded(index: number): boolean {
    return this.expandedItems[index] ?? false;
  }

  /**
   * Toggle expand/collapse state for a specific crosstab item
   * @param index - crosstab index
   */
  public toggleExpand(index: number): void {
    this.expandedItems[index] = !this.expandedItems[index];
    this.cdRef.markForCheck();
  }

  // Convenience methods for FTX and SET types that map to the same expandedItems
  public toggleFTXExpansion(index: number): void {
    this.toggleExpand(index);
  }

  public isFTXExpanded(index: number): boolean {
    return this.isExpanded(index);
  }

  public toggleSETExpansion(index: number): void {
    this.toggleExpand(index);
  }

  public isSETExpanded(index: number): boolean {
    return this.isExpanded(index);
  }

  /**
   * Create FTX input FormControl with validator
   * @param index - crosstab index
   */
  private createFTXInputControl(index: number): void {
    this.ftxInputControls[index] = new FormControl('', this.customValidators.noInvalidCacheCharacters());
    // Clear duplicate error when user changes input
    this.subSink.sink = this.ftxInputControls[index].valueChanges.subscribe(() => {
      this.ftxErrorMessage[index] = '';
    });
  }

  /**
   * Get FormControl for FTX input
   * @param index - crosstab index
   */
  public getFTXInputControl(index: number): FormControl {
    return this.ftxInputControls[index];
  }

  /**
   * Add FTX entry for a specific crosstab item
   * @param index - crosstab index
   */
  public addFTXEntry(index: number): void {
    const inputControl = this.getFTXInputControl(index);
    const inputValue = inputControl.value;

    if (!inputValue || inputValue.trim() === '') {
      return;
    }

    // Don't add if there are invalid characters
    if (inputControl.hasError('invalidCacheCharacters')) {
      return;
    }

    const currentFormData = this.getFormDataByIndex(index);
    if (!currentFormData) {
      return;
    }

    // Ensure CrossTabEntries is an array
    if (!currentFormData.CrossTabEntries || !Array.isArray(currentFormData.CrossTabEntries)) {
      currentFormData.CrossTabEntries = [];
    }

    const trimmedValue = inputValue.trim();

    if (this.definitionMode && this.textMaxLength > 0 && trimmedValue.length > this.textMaxLength) {
      this.ftxErrorMessage[index] = `Cannot exceed ${this.textMaxLength} characters.`;
      this.cdRef.markForCheck();
      return;
    }

    // Check for duplicates in existing entries (case-sensitive)
    const isDuplicate = currentFormData.CrossTabEntries.some(
      (entry) => entry.CrossTabEntry?.replace(/^=/, '') === trimmedValue
    );

    if (isDuplicate) {
      this.ftxErrorMessage[index] = 'Duplicate entries found';
      this.cdRef.markForCheck();
      return;
    }

    const newEntry = {
      CrossTabDictEntry: undefined,
      CrossTabEntry: `=${trimmedValue}`,
    };

    const updatedEntries = [...currentFormData.CrossTabEntries, newEntry];

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    inputControl.setValue('');
    this.refreshDescription(index);
    this.cdRef.markForCheck();
  }

  /**
   * Remove entry for a specific crosstab item (works for FTX, SET, and RNG types)
   * @param index - crosstab index
   * @param valueIndex - index of the value to remove
   */
  public removeEntry(index: number, valueIndex: number): void {
    const currentFormData = this.getFormDataByIndex(index);
    if (!currentFormData) {
      return;
    }

    const updatedEntries = currentFormData.CrossTabEntries.filter((_, i) => i !== valueIndex);

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    this.ftxErrorMessage[index] = '';
    this.setErrorMessage[index] = '';
    this.refreshDescription(index);
    this.cdRef.markForCheck();
  }

  /**
   * Handle dropdown value change for SET type
   * @param index - crosstab index
   * @param event - Custom event from sympl-dropdown
   */
  public onSETDropdownChange(index: number, event: CustomEvent): void {
    this.setInputValue[index] = event.detail;
    this.setErrorMessage[index] = '';
    this.cdRef.markForCheck();
  }

  /**
   * Add SET entry for a specific crosstab item
   * @param index - crosstab index
   */
  public addSETEntry(index: number): void {
    const selectedValue = this.setInputValue[index];

    if (!selectedValue?.trim()) {
      this.setErrorMessage[index] = 'Please select a value';
      this.cdRef.markForCheck();
      return;
    }

    const currentFormData = this.getFormDataByIndex(index);
    if (!currentFormData) return;

    currentFormData.CrossTabEntries = currentFormData.CrossTabEntries || [];

    const isDuplicate = currentFormData.CrossTabEntries.some(
      (entry) => entry.CrossTabEntry?.toLowerCase() === selectedValue.toLowerCase()
    );

    if (isDuplicate) {
      this.setErrorMessage[index] = 'This value has already been selected';
      this.cdRef.markForCheck();
      return;
    }

    const updatedEntries = [
      ...currentFormData.CrossTabEntries,
      { CrossTabDictEntry: undefined, CrossTabEntry: selectedValue },
    ];

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    this.setInputValue[index] = '';
    this.refreshDescription(index);
    this.cdRef.markForCheck();
  }

  /**
   * Get display text for SET entry by looking up in CrossTabSetItems
   * @param index - crosstab index
   * @param internalValue - the InternalValue to look up
   */
  public getSETDisplayText(index: number, internalValue: string): string {
    const crossTab = this.crossTabs[index];
    if (!crossTab?.CrossTabSetItems) {
      return internalValue;
    }

    const setItem = crossTab.CrossTabSetItems.find((item) => item.InternalValue === internalValue);

    return setItem?.ExternalValue || internalValue;
  }
}
