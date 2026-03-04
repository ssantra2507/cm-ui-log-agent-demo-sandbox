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
import { DictItem, SmarTrackCompileCrossTab } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

export interface CrossTabFormData {
  crossTab: SmarTrackCompileCrossTab;
  isSelected: boolean;
  selectedValues: DictItem[];
}

@Component({
  selector: 'cm-app-crosstab-sidebar',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule],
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
  constructor(
    private sidebarService: SidebarCommentsService,
    private fb: UntypedFormBuilder,
    private cdRef: ChangeDetectorRef,
    private modalService: BsModalService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    // Subscribe to sidebar visibility changes
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showSidebar = status;
      this.cdRef.detectChanges();
    });

    // Subscribe to crosstab data changes
    this.subSink.sink = this.sidebarService.getCrossTabDetails().subscribe((data) => {
      if (data && data.crossTabs) {
        this.isDataReady = false;
        this.crossTabData = data;
        this.crossTabs = data.crossTabs || [];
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
    // Clear existing form controls first
    Object.keys(this.crossTabForm.controls).forEach((key) => {
      this.crossTabForm.removeControl(key);
    });

    // Clear arrays
    this.crossTabDescriptions = [];
    this.expandedItems = {};

    this.crossTabs.forEach((crossTab, index) => {
      const controlName = `crossTab_${index}`;

      // Get existing selected values from CrossTabEntries if available
      const existingSelectedValues: DictItem[] = (crossTab.CrossTabEntries || [])
        .map((entry) => entry.CrossTabDictEntry)
        .filter((item) => item != null);

      // Create form data with complete CrossTab data
      const formData: CrossTabFormData = {
        crossTab,
        isSelected: true, // Default to checked
        selectedValues: existingSelectedValues,
      };

      this.crossTabForm.addControl(controlName, this.fb.control(formData));

      this.crossTabDescriptions[index] = this.computeDescription(formData);
      // Default to collapsed (false)
      this.expandedItems[index] = false;
    });
  }

  public closeSidebar(): void {
    this.sidebarService.setCrossTabSidebarStatus(false);
  }

  public onSave(): void {
    // Handle save logic
    // You can emit an event or call a service method to save the data
    this.closeSidebar();
  }

  public onCancel(): void {
    this.crossTabForm.reset();
    this.closeSidebar();
  }

  private computeDescription(formData: CrossTabFormData): string {
    if (!formData.isSelected) {
      return 'Not included in the report';
    }

    if (formData.selectedValues.length > 0) {
      return `Summary and ${formData.selectedValues.length} selected values`;
    }

    // Check if there are entries in the original CrossTab
    if (formData.crossTab.CrossTabEntries && formData.crossTab.CrossTabEntries.length > 0) {
      return `Summary and ${formData.crossTab.CrossTabEntries.length} selected values`;
    }

    return 'Summary of all the data';
  }

  private updateDescription(index: number): void {
    const controlName = `crossTab_${index}`;
    const formData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;
    if (formData) {
      this.crossTabDescriptions[index] = this.computeDescription(formData);
    }
  }

  public onCheckboxChange(index: number, event: CustomEvent | Event): void {
    //const checked = customEvent?.target?. ?? false;
    const controlName = `crossTab_${index}`;
    const checked = (event as CustomEvent)?.detail ?? false;

    const currentFormData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;
    if (currentFormData) {
      const updatedFormData: CrossTabFormData = {
        ...currentFormData,
        isSelected: checked,
      };
      this.crossTabForm.get(controlName)?.setValue(updatedFormData, { emitEvent: true });
      this.updateDescription(index);
      console.log('CrossTab Form Value:', this.crossTabForm.value);
      console.log('Updated isSelected for index', index, ':', checked);

      // Mark for check with OnPush strategy
      this.cdRef.markForCheck();
    }
  }

  public onSelectValues(index: number): void {
    console.log('Select values for index:', index);
  }

  /**
   * Public method to update description after values are selected.
   * Call this method after updating the form control for selected values.
   */
  public refreshDescription(index: number): void {
    this.updateDescription(index);
    this.cdRef.detectChanges();
  }
  protected bsModalRef: BsModalRef;
  public openDictionarySearch(_index?: number, _item?: SmarTrackCompileCrossTab): void {
    if (_index == null || !_item) return;

    const selectionMode: 'single' | 'multiple' = 'multiple';
    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: _item.CrossTabDictNumber,
        title: 'Select Crosstab Values',
        lookuptitle: _item.CrossTabVar?.Name || '',
        fieldLabelText: _item.CrossTabDict?.Name || 'Select Values',
        ignoreList: this.generateIgnoreList(_index),
        selectionMode,
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected = this.bsModalRef.content?.selectedData || [];
      if (selected.length > 0 && _index != null) {
        const controlName = `crossTab_${_index}`;
        const currentFormData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;

        if (currentFormData) {
          const merged = [...currentFormData.selectedValues];
          selected.forEach((item: DictItem) => {
            const exists = merged.some((e) => (e?.OID && item?.OID ? e.OID === item.OID : e === item));
            if (!exists) {
              merged.push(item);
            }
          });

          const updatedFormData: CrossTabFormData = {
            ...currentFormData,
            selectedValues: merged,
          };
          this.crossTabForm.get(controlName)?.setValue(updatedFormData);
          this.refreshDescription(_index);
        }
      }
    });
  }

  /**
   * Build list of OIDs already selected for the current crossTab control.
   * These values will be passed to the dictionary lookup so they can be
   * disabled inside the modal.
   * @param index - index being edited
   */
  protected generateIgnoreList(index: number): DictItem[] {
    const controlName = `crossTab_${index}`;
    const formData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;
    return formData?.selectedValues || [];
  }

  /**
   * Get the isSelected state for a specific crossTab index
   * @param index - crossTab index
   */
  public getIsSelected(index: number): boolean {
    const controlName = `crossTab_${index}`;
    const formData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;
    const isSelected = formData?.isSelected ?? false;
    console.log(`getIsSelected(${index}):`, isSelected);
    return isSelected;
  }

  /**
   * Get the complete form data for a specific crossTab index
   * @param index - crossTab index
   */
  public getCrossTabFormData(index: number): CrossTabFormData | null {
    const controlName = `crossTab_${index}`;
    return (this.crossTabForm.get(controlName)?.value as CrossTabFormData) || null;
  }

  /**
   * Get all CrossTab form data (for passing to other components or state management)
   */
  public getAllCrossTabFormData(): CrossTabFormData[] {
    const result: CrossTabFormData[] = [];
    this.crossTabs.forEach((_, index) => {
      const controlName = `crossTab_${index}`;
      const formData = this.crossTabForm.get(controlName)?.value as CrossTabFormData;
      if (formData) {
        result.push(formData);
      }
    });
    return result;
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
   * Check if a crosstab item is expanded
   * @param index - crosstab index
   */
  public isExpanded(index: number): boolean {
    return this.expandedItems[index] ?? false;
  }
}
