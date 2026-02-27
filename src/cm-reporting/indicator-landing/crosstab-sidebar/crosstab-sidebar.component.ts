import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  ReactiveFormsModule,
  FormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  UntypedFormArray,
} from '@angular/forms';
import { SubSink } from 'subsink';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CrossTabObj } from 'src/cm-model/sidebarComments';
import { DictItem, SmarTrackCompileCrossTab } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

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
  public checkedStates: boolean[] = [];
  public crossTabDescriptions: string[] = [];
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
    this.checkedStates = [];
    this.crossTabDescriptions = [];

    this.crossTabs.forEach((crossTab, index) => {
      const checkboxName = `crossTab_checkbox_${index}`;
      const valuesName = `crossTab_values_${index}`;

      // Always default to checked (true)
      this.crossTabForm.addControl(checkboxName, this.fb.control(true));

      // Store state in array for template binding
      this.checkedStates[index] = true;

      // Default to empty array for selected values
      const valuesControl = this.fb.control([]);
      this.crossTabForm.addControl(valuesName, valuesControl);
      // keep the same control in our array for ignore-list generation

      this.crossTabDescriptions[index] = this.computeDescription(crossTab, index);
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

  private computeDescription(crossTab: SmarTrackCompileCrossTab, index: number): string {
    const checkboxName = `crossTab_checkbox_${index}`;
    const isChecked = this.crossTabForm.get(checkboxName)?.value || false;

    if (!isChecked) {
      return 'Not included in the report';
    }

    const valuesName = `crossTab_values_${index}`;
    const selectedValues = this.crossTabForm.get(valuesName)?.value || [];

    if (selectedValues.length > 0) {
      return `Summary and ${selectedValues.length} selected values`;
    }

    // Check if there are entries
    if (crossTab.CrossTabEntries && crossTab.CrossTabEntries.length > 0) {
      return `Summary and ${crossTab.CrossTabEntries.length} selected values`;
    }

    return 'Summary of all the data';
  }

  private updateDescription(index: number): void {
    if (this.crossTabs[index]) {
      this.crossTabDescriptions[index] = this.computeDescription(this.crossTabs[index], index);
    }
  }

  public onCheckboxChange(index: number, event: CustomEvent | Event): void {
    // Sympl checkbox emits a custom event with detail.checked
    const customEvent = event as CustomEvent;
    console.log('Checkbox change event:', event);
    const checked = customEvent?.detail?.checked ?? false;
    const checkboxName = `crossTab_checkbox_${index}`;

    this.crossTabForm.get(checkboxName)?.setValue(checked);
    this.checkedStates[index] = checked;

    this.updateDescription(index);

    this.cdRef.detectChanges();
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
  public openDictionarySearch(_index?, _item?, seed?): void {
    const selectionMode: 'single' | 'multiple' = 'multiple';
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: _item.CrossTabDictNumber,
        lookuptitle: _item.CrossTabVar.Name,
        fieldLabelText: _item.CrossTabDict?.Name || '',
        ignoreList: this.generateIgnoreList(_index),
        selectionMode,
        searchSelectors: ['Code', 'Description'],
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const selected = this.bsModalRef.content?.selectedData || [];
      if (selected.length > 0 && _index != null) {
        const controlName = `crossTab_values_${_index}`;
        const existing = this.crossTabForm.get(controlName)?.value || [];
        const merged = [...existing];
        selected.forEach((item) => {
          const exists = merged.some((e) => (e?.OID && item?.OID ? e.OID === item.OID : e === item));
          if (!exists) {
            merged.push(item);
          }
        });
        this.crossTabForm.get(controlName)?.setValue(merged);
        this.refreshDescription(_index);
      }
    });
  }

  /**
   * Build list of OIDs already selected in other crossTab controls.
   * These values will be passed to the dictionary lookup so they can be
   * disabled inside the modal.
   */
  /**
   * generateIgnoreList - Loops through provided form array to generate OIDs to disable.
   * @param fa - FormArray containing value controls
   * @param index - index being edited (skip when building ignore list)
   */
  protected generateIgnoreList(index: number): DictItem[] {
    const controlName = `crossTab_values_${index}`;
    const ignoreList: DictItem[] = this.crossTabForm.get(controlName)?.value || [];
    return ignoreList;
  }
}
