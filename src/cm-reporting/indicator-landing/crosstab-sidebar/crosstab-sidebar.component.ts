import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { SubSink } from 'subsink';
import { Subscription } from 'rxjs';
import { take } from 'rxjs/operators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import { DictItem, SmarTrackCompileCrossTab, SelectItem } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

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
  private subSink = new SubSink();
  private modalSubscription: Subscription | null = null;
  public showSidebar: boolean = false;
  public crossTabData: CrossTabObj | null = null;
  public crossTabs: Array<SmarTrackCompileCrossTab> = [];
  public crossTabForm!: UntypedFormGroup;
  public isDataReady: boolean = false;
  public crossTabDescriptions: string[] = [];
  public expandedItems: { [key: number]: boolean } = {};
  public ftxExpandedItems: { [key: number]: boolean } = {};
  public ftxInputValue: { [key: number]: string } = {};
  public ftxErrorMessage: { [key: number]: string } = {};
  public setInputValue: { [key: number]: string } = {};
  public setErrorMessage: { [key: number]: string } = {};
  public setExpandedItems: { [key: number]: boolean } = {};
  constructor(
    private sidebarService: SidebarCommentsService,
    private fb: UntypedFormBuilder,
    private cdRef: ChangeDetectorRef,
    private modalService: BsModalService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showSidebar = status;
      this.cdRef.detectChanges();
    });

    this.subSink.sink = this.sidebarService.getCrossTabDetails().subscribe((data) => {
      if (data?.crossTabs) {
        this.isDataReady = false;
        this.crossTabData = data;
        this.crossTabs = data.crossTabs;
        this.populateForm();
        this.isDataReady = true;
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

  private initializeForm(): void {
    this.crossTabForm = this.fb.group({});
  }

  private populateForm(): void {
    Object.keys(this.crossTabForm.controls).forEach((key) => this.crossTabForm.removeControl(key));
    this.crossTabDescriptions = [];
    this.expandedItems = {};
    this.ftxExpandedItems = {};
    this.ftxInputValue = {};
    this.ftxErrorMessage = {};
    this.setInputValue = {};
    this.setErrorMessage = {};
    this.setExpandedItems = {};

    this.crossTabs.forEach((crossTab, index) => {
      const formData: CrossTabFormData = {
        CrossTabCount: crossTab.CrossTabCount || '',
        CrossTabDict: crossTab.CrossTabDict,
        CrossTabDictNumber: crossTab.CrossTabDictNumber,
        CrossTabEntries: crossTab.CrossTabEntries || [],
        CrossTabType: crossTab.CrossTabType || '',
        CrossTabVar: crossTab.CrossTabVar,
        isSelected: true,
      };

      this.crossTabForm.addControl(this.getControlName(index), this.fb.control(formData));
      this.crossTabDescriptions[index] = this.computeDescription(formData);
      this.expandedItems[index] = false;
      // For FTX type, expand by default if no values, collapse if has values
      this.ftxExpandedItems[index] = crossTab.CrossTabType === 'FTX' && formData.CrossTabEntries?.length === 0;
      // For SET type, expand by default if no values, collapse if has values
      this.setExpandedItems[index] = crossTab.CrossTabType === 'SET' && formData.CrossTabEntries?.length === 0;
    });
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

  public closeSidebar(): void {
    this.sidebarService.setCrossTabSidebarStatus(false);
  }

  private computeDescription(formData: CrossTabFormData): string {
    if (!formData.isSelected) return 'Not included in the report';

    const selectedCount = formData.CrossTabEntries?.length || 0;

    // For FTX type, show count instead of values to avoid duplication
    if (formData.CrossTabType === 'FTX') {
      if (selectedCount > 0) {
        return `Summary and ${selectedCount} selected value${selectedCount > 1 ? 's' : ''}`;
      }
      return 'Summary of all the data';
    }

    // For RNG type, show count instead of values to avoid duplication
    if (formData.CrossTabType === 'RNG') {
      if (selectedCount > 0) {
        return `Summary and ${selectedCount} selected value${selectedCount > 1 ? 's' : ''}`;
      }
      return 'Summary of all the data';
    }

    // For SET type, show count similar to FTX
    if (formData.CrossTabType === 'SET') {
      if (selectedCount > 0) {
        return `Summary and ${selectedCount} selected value${selectedCount > 1 ? 's' : ''}`;
      }
      return 'Summary of all the data';
    }

    if (selectedCount > 0) return `Summary and ${selectedCount} selected values`;

    return 'Summary of all the data';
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
      if (!checked) {
        if (this.isExpanded(index)) {
          this.expandedItems[index] = false;
        }
        if (this.isFTXExpanded(index)) {
          this.ftxExpandedItems[index] = false;
        }
        if (this.isSETExpanded(index)) {
          this.setExpandedItems[index] = false;
        }
      }

      this.cdRef.markForCheck();
    }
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
        // Remove UI-only field and return API-ready data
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
        // Remove UI-only field and return API-ready data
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

  /**
   * Toggle FTX expansion state for a specific crosstab item
   * @param index - crosstab index
   */
  public toggleFTXExpansion(index: number): void {
    this.ftxExpandedItems[index] = !this.ftxExpandedItems[index];
    this.cdRef.markForCheck();
  }

  /**
   * Check if an FTX item is expanded
   * @param index - crosstab index
   */
  public isFTXExpanded(index: number): boolean {
    return this.ftxExpandedItems[index] ?? false;
  }

  /**
   * Toggle SET expansion state for a specific crosstab item
   * @param index - crosstab index
   */
  public toggleSETExpansion(index: number): void {
    this.setExpandedItems[index] = !this.setExpandedItems[index];
    this.cdRef.markForCheck();
  }

  /**
   * Check if a SET item is expanded
   * @param index - crosstab index
   */
  public isSETExpanded(index: number): boolean {
    return this.setExpandedItems[index] ?? false;
  }

  /**
   * Clear FTX error message when user types in the input
   * @param index - crosstab index
   */
  public onFTXInputChange(index: number): void {
    this.ftxErrorMessage[index] = '';
  }

  /**
   * Add FTX entry for a specific crosstab item
   * @param index - crosstab index
   */
  public addFTXEntry(index: number): void {
    const inputValue = this.ftxInputValue[index];

    if (!inputValue || inputValue.trim() === '') {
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

    // Check for duplicates in existing entries
    const isDuplicate = currentFormData.CrossTabEntries.some(
      (entry) => entry.CrossTabEntry?.replace(/^=/, '').toLowerCase() === trimmedValue.toLowerCase()
    );

    if (isDuplicate) {
      this.ftxErrorMessage[index] = 'Duplicate entries found';
      this.cdRef.markForCheck();
      return;
    }

    // Clear error and create new entry
    this.ftxErrorMessage[index] = '';

    const newEntry = {
      CrossTabDictEntry: undefined,
      CrossTabEntry: `=${trimmedValue}`,
    };

    const updatedEntries = [...currentFormData.CrossTabEntries, newEntry];

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    // Clear input but keep expanded
    this.ftxInputValue[index] = '';

    // Update description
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

    // Remove the entry at the specified index
    const updatedEntries = currentFormData.CrossTabEntries.filter((_, i) => i !== valueIndex);

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    // Clear any error messages
    this.ftxErrorMessage[index] = '';
    this.setErrorMessage[index] = '';

    // Update description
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
    // Clear any previous error when user makes a selection
    this.setErrorMessage[index] = '';
    this.cdRef.markForCheck();
  }

  /**
   * Add SET entry for a specific crosstab item
   * @param index - crosstab index
   */
  public addSETEntry(index: number): void {
    const selectedValue = this.setInputValue[index];

    // Validate selection exists
    if (!selectedValue || selectedValue.trim() === '') {
      this.setErrorMessage[index] = 'Please select a value';
      this.cdRef.markForCheck();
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

    // Check for duplicates (case-insensitive)
    const isDuplicate = currentFormData.CrossTabEntries.some(
      (entry) => entry.CrossTabEntry?.toLowerCase() === selectedValue.toLowerCase()
    );

    if (isDuplicate) {
      this.setErrorMessage[index] = 'This value has already been selected';
      this.cdRef.markForCheck();
      return;
    }

    // Clear error and create new entry
    this.setErrorMessage[index] = '';

    const newEntry = {
      CrossTabDictEntry: undefined,
      CrossTabEntry: selectedValue,
    };

    const updatedEntries = [...currentFormData.CrossTabEntries, newEntry];

    this.crossTabForm.get(this.getControlName(index))?.setValue({
      ...currentFormData,
      CrossTabEntries: updatedEntries,
    });

    // Clear dropdown selection but keep expanded
    this.setInputValue[index] = '';

    // Update description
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
