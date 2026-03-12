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
import { SubSink } from 'subsink';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { CrossTabFormData } from 'src/cm-model/crosstab-form';
import { DictItem, SmarTrackCompileCrossTab } from 'projects/cm-midas-api';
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
      this.ftxExpandedItems[index] = crossTab.CrossTabType === 'FTX' && (formData.CrossTabEntries?.length === 0);
    });
  }

  /**
   * Helper method to extract selected values from CrossTabEntries for display purposes
   * Returns an array of DictItem for UI rendering
   */
  private getSelectedValuesFromEntries(formData: CrossTabFormData): DictItem[] {
    if (!formData.CrossTabEntries?.length) return [];

    if (formData.CrossTabType === 'DICT') {
      return formData.CrossTabEntries
        .map((entry) => entry.CrossTabDictEntry)
        .filter((item): item is DictItem => item != null);
    }

    if (formData.CrossTabType === 'FTX' || formData.CrossTabType === 'RNG') {
      return formData.CrossTabEntries
        .filter((entry) => entry.CrossTabEntry)
        .map((entry, idx) => ({
          OID: idx,
          Name: entry.CrossTabEntry?.replace(/^=/, '') || '',
          Code: entry.CrossTabEntry?.replace(/^=/, '') || '',
        } as DictItem));
    }

    return [];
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
      return 'Add free text entries';
    }

    // For RNG type, show count instead of values to avoid duplication
    if (formData.CrossTabType === 'RNG') {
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
      if (!checked && this.isExpanded(index)) {
        this.expandedItems[index] = false;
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

    this.subSink.sink = this.modalService.onHide.subscribe(() => {
      this.handleModalClose(_index);
    });
  }

  private handleModalClose(index: number): void {
    const selected = this.bsModalRef.content?.selectedData || [];
    const currentFormData = this.getFormDataByIndex(index);

    if (currentFormData && this.bsModalRef.content?.isClosedByXButton === false) {
      const selectedValues = this.getSelectedValuesFromEntries(currentFormData);
      const mergedValues = this.mergeSelectedValues(selectedValues, selected);

      // Convert merged values back to CrossTabEntries format
      const updatedEntries = mergedValues.map(item => ({
        CrossTabDictEntry: item,
        CrossTabEntry: undefined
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

    const trimmedValue = inputValue.trim();

    // Check for duplicates in existing entries
    const isDuplicate = currentFormData.CrossTabEntries.some(
      (entry) => entry.CrossTabEntry?.replace(/^=/, '').toLowerCase() === trimmedValue.toLowerCase()
    );

    if (isDuplicate) {
      this.ftxErrorMessage[index] = 'Duplicate entries found';
      setTimeout(() => {
        this.ftxErrorMessage[index] = '';
        this.cdRef.markForCheck();
      }, 3000);
      this.cdRef.markForCheck();
      return;
    }

    // Clear any previous error
    this.ftxErrorMessage[index] = '';

    // Create new entry in API format (with "=" prefix for FTX type)
    const newEntry = {
      CrossTabDictEntry: undefined,
      CrossTabEntry: `=${trimmedValue}`,
    };

    // Add to CrossTabEntries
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
   * Remove FTX entry for a specific crosstab item
   * @param index - crosstab index
   * @param valueIndex - index of the value to remove
   */
  public removeFTXEntry(index: number, valueIndex: number): void {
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

    // Clear any error message
    this.ftxErrorMessage[index] = '';

    // Update description
    this.refreshDescription(index);
    this.cdRef.markForCheck();
  }
}
