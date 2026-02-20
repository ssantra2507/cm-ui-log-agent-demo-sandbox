import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, OnInit, Output, EventEmitter, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

export interface EditTitleModalData {
  titleText: string;
  textColor: string;
  fontFamily: string;
}

export interface TabConfig {
  name: string;
  key: string;
}

@Component({
  selector: 'cm-app-edit-title-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-title-modal.component.html',
  styleUrl: './edit-title-modal.component.scss',
})
export class EditTitleModalComponent implements OnInit {
  // eslint-disable-next-line no-undef
  @ViewChild('modal') modalRef!: ElementRef<HTMLSymplModalElement>;
  @Output() saveData = new EventEmitter<EditTitleModalData[]>();
  activeTabIndex = 0;
  public validationError = Utilities.validationError;

  // Dynamic tabs configuration
  tabs: TabConfig[] = [
    { name: 'Title 1', key: 'tab1' },
    { name: 'Title 2', key: 'tab2' },
    { name: 'Title 3', key: 'tab3' },
  ];

  fontFamily = [
    { key: 'Lato', text: 'Lato' },
    { key: 'Arial', text: 'Arial' },
    { key: 'Helvetica', text: 'Helvetica' },
    { key: 'Times New Roman', text: 'Times New Roman' },
    { key: 'Georgia', text: 'Georgia' },
    { key: 'Courier New', text: 'Courier New' },
    { key: 'Verdana', text: 'Verdana' },
    { key: 'Impact', text: 'Impact' },
    { key: 'Lucida Console', text: 'Lucida Console' },
  ];

  // Input data from parent component - array of data for each tab
  initialData: EditTitleModalData[] = [
    { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
    { titleText: '', textColor: '#292e35', fontFamily: 'Lato' },
  ];

  // Form group for each tab
  tabForms: FormGroup[] = [];

  constructor(private fb: FormBuilder, private toastService: ToastNotificationService) {
    // Create a form group for each tab
    for (let i = 0; i < 3; i++) {
      // First tab has required titleText, other tabs are optional
      const titleValidators = i === 0 ? [Validators.required, Validators.maxLength(100)] : [Validators.maxLength(100)];

      const form = this.fb.group({
        titleText: ['', titleValidators],
        textColor: [{ value: '#292e35', disabled: true }, [Validators.pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)]],
        fontFamily: [{ value: 'Lato', disabled: true }, []],
      });

      this.tabForms.push(form);
    }
  }

  ngOnInit(): void {
    // Load initial data into each form
    this.tabForms.forEach((form, index) => {
      const titleText = this.initialData[index]?.titleText || '';

      form.patchValue({
        titleText,
        textColor: this.initialData[index]?.textColor || '#292e35',
        fontFamily: this.initialData[index]?.fontFamily || 'Lato',
      });

      // Enable/disable fields based on titleText
      this.updateFieldsState(index, titleText);

      // Mark form as pristine and untouched so save button is disabled initially
      form.markAsPristine();
      form.markAsUntouched();
    });
  }

  updateFormValue(tabIndex: number, controlName: string, value: string): void {
    const form = this.tabForms[tabIndex];
    const control = form?.get(controlName);
    if (control) {
      // Special handling for color values to ensure proper hex format
      if (controlName === 'textColor') {
        value = this.formatHexColor(value);
      }

      // Only update and mark as dirty if the value actually changed
      const currentValue = control.value;
      if (currentValue !== value) {
        control.setValue(value, { emitEvent: true });
        control.updateValueAndValidity();
        form.markAsDirty();
      }

      // If titleText changed, update the enabled/disabled state of other fields
      if (controlName === 'titleText') {
        this.updateFieldsState(tabIndex, value);
      }
    }
  }

  // Enable/disable textColor and fontFamily based on titleText value
  private updateFieldsState(tabIndex: number, titleText: string): void {
    const form = this.tabForms[tabIndex];
    const textColorControl = form.get('textColor');
    const fontFamilyControl = form.get('fontFamily');

    if (titleText && titleText.trim()) {
      // Enable fields when titleText has value
      textColorControl?.enable({ emitEvent: false });
      fontFamilyControl?.enable({ emitEvent: false });

      // Add validators when enabled
      textColorControl?.setValidators([Validators.required, Validators.pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)]);
      fontFamilyControl?.setValidators([Validators.required]);
    } else {
      // Disable fields when titleText is empty
      textColorControl?.disable({ emitEvent: false });
      fontFamilyControl?.disable({ emitEvent: false });

      // Remove required validator when disabled, keep pattern validator for textColor
      textColorControl?.setValidators([Validators.pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)]);
      fontFamilyControl?.clearValidators();
    }

    textColorControl?.updateValueAndValidity({ emitEvent: false });
    fontFamilyControl?.updateValueAndValidity({ emitEvent: false });
  }

  private formatHexColor(color: string): string {
    // Remove any whitespace
    color = color.trim();

    // If it doesn't start with #, add it
    if (color && !color.startsWith('#')) {
      color = '#' + color;
    }

    // Convert to lowercase for consistency
    return color.toLowerCase();
  }

  open(): void {
    // Ensure all forms are pristine and untouched when modal opens
    this.tabForms.forEach((form, index) => {
      const titleText = form.getRawValue().titleText || '';
      // Update enabled/disabled state based on current titleText
      this.updateFieldsState(index, titleText);

      form.markAsPristine();
      form.markAsUntouched();
    });
    this.modalRef.nativeElement.open();
  }

  onCancel(): void {
    // Reset all forms to original values
    this.tabForms.forEach((form, index) => {
      const titleText = this.initialData[index]?.titleText || '';

      form.patchValue({
        titleText,
        textColor: this.initialData[index]?.textColor || '#292e35',
        fontFamily: this.initialData[index]?.fontFamily || 'Lato',
      });

      // Restore enabled/disabled state based on titleText
      this.updateFieldsState(index, titleText);

      form.markAsPristine();
      form.markAsUntouched();
    });

    this.modalRef.nativeElement.close();
  }

  onSave(): void {
    // Validate all forms before saving
    const anyInvalid = this.tabForms.some((form) => form.invalid);

    if (anyInvalid) {
      this.toastService.ErrorToast('Validation Error', 'Please fix the errors in all tabs');
      return;
    }

    // Check for blank titleText in first tab (required)
    const mainTitleText = this.tabForms[0].getRawValue().titleText?.trim();
    if (!mainTitleText) {
      this.toastService.ErrorToast('Main Title is required', 'Please enter a title for Title 1');
      return;
    }

    // Collect results from all tabs (use getRawValue to include disabled fields)
    const results: EditTitleModalData[] = this.tabForms.map((form) => {
      const rawValue = form.getRawValue();
      return {
        titleText: rawValue.titleText?.trim() || '',
        textColor: rawValue.textColor || '#292e35',
        fontFamily: rawValue.fontFamily || 'Lato',
      };
    });

    this.saveData.emit(results);

    // Show success toast
    this.toastService.successToast();

    // Reset form states for next time
    this.tabForms.forEach((form) => {
      form.markAsPristine();
      form.markAsUntouched();
    });

    // Close modal
    this.modalRef.nativeElement.close();
  }

  selectedTabWithInfo(selected: { detail?: { name?: string } }): void {
    const name = selected?.detail?.name?.toLowerCase();
    this.activeTabIndex = this.tabs.findIndex((tab) => tab.name.toLowerCase() === name);
    if (this.activeTabIndex === -1) {
      this.activeTabIndex = 0;
    }
  }

  // Check if any form is dirty (for save button state)
  get isAnyFormDirty(): boolean {
    return this.tabForms.some((form) => form.dirty);
  }

  // Check if all forms are valid (for save button state)
  get areAllFormsValid(): boolean {
    return this.tabForms.every((form) => form.valid);
  }
}
