import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, FormControl } from '@angular/forms';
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
import { CMValidators } from 'src/cm-core/classes/validators';

/** Extended form data with UI state for session storage only */
interface CrossTabStorageData extends CrossTabFormData {
  draftInputValue?: string;
  isExpanded?: boolean;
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

    this.subSink.sink = this.sidebarService.crossTabCloseRequest$.subscribe(() => {
      this.closeSidebar();
    });

    this.subSink.sink = this.sidebarService.getCrossTabDetails().subscribe((data) => {
      if (data?.profileOID && data?.crossTabs) {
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

  /**
   * Get current state as serializable object for session storage.
   * Draft input values and expansion state are folded into each CrossTabFormData
   * so that formData is the single source of truth.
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

    return { formData };
  }

  /**
   * Restore state from session storage.
   * Extracts draft input values and expansion state from each CrossTabFormData,
   * then recomputes descriptions and checked count.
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

  public closeSidebar(): void {
    if (this.hasValidationErrors()) {
      this.focusOnFirstError();
      return;
    }
    this.sidebarService.setCrossTabSidebarStatus(false);
  }

  public hasValidationErrors(): boolean {
    const hasFTXErrors = Object.keys(this.ftxInputControls).some(
      (index) => this.ftxInputControls[index]?.hasError('invalidCacheCharacters') || this.ftxErrorMessage[index]
    );
    const hasSETErrors = Object.keys(this.setErrorMessage).some((index) => this.setErrorMessage[index]);
    return hasFTXErrors || hasSETErrors;
  }

  public focusOnFirstError(): void {
    const ftxErrorIndex = Object.keys(this.ftxInputControls).find(
      (index) => this.ftxInputControls[index]?.hasError('invalidCacheCharacters') || this.ftxErrorMessage[index]
    );

    if (ftxErrorIndex !== undefined) {
      this.expandAndFocusError(Number(ftxErrorIndex), 'FTX');
      return;
    }

    const setErrorIndex = Object.keys(this.setErrorMessage).find((index) => this.setErrorMessage[index]);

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
