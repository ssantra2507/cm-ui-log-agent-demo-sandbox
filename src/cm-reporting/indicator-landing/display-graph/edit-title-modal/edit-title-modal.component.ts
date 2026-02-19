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
  @Output() saveData = new EventEmitter<EditTitleModalData>();

  public validationError = Utilities.validationError;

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

  // Input data from parent component
  initialData: EditTitleModalData = {
    titleText: '',
    textColor: '#292e35',
    fontFamily: 'Lato',
  };

  // Initialize form
  formDashboardDefinition: FormGroup;

  constructor(private fb: FormBuilder, private toastService: ToastNotificationService) {
    this.formDashboardDefinition = this.fb.group({
      titleText: ['', [Validators.required, Validators.maxLength(100)]],
      textColor: ['#292e35', [Validators.required, Validators.pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)]],
      fontFamily: ['Lato', [Validators.required]],
    });
  }

  ngOnInit(): void {
    // Load initial data into the form
    this.formDashboardDefinition.patchValue({
      titleText: this.initialData.titleText || '',
      textColor: this.initialData.textColor || '#292e35',
      fontFamily: this.initialData.fontFamily || 'Lato',
    });

    // Mark form as pristine and untouched so save button is disabled initially
    this.formDashboardDefinition.markAsPristine();
    this.formDashboardDefinition.markAsUntouched();
  }

  updateFormValue(controlName: string, value: string): void {
    const control = this.formDashboardDefinition.get(controlName);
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
        this.formDashboardDefinition.markAsDirty();
      }
    }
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
    // Ensure form is pristine and untouched when modal opens
    this.formDashboardDefinition.markAsPristine();
    this.formDashboardDefinition.markAsUntouched();
    this.modalRef.nativeElement.open();
  }

  onCancel(): void {
    // Reset form to original values
    this.formDashboardDefinition.patchValue({
      titleText: this.initialData.titleText || '',
      textColor: this.initialData.textColor || '#292e35',
      fontFamily: this.initialData.fontFamily || 'Lato',
    });
    this.formDashboardDefinition.markAsPristine();
    this.formDashboardDefinition.markAsUntouched();

    this.modalRef.nativeElement.close();
  }

  onSave(): void {
    // Validate form before saving
    if (this.formDashboardDefinition.invalid) {
      // Check specifically for titleText
      const titleValue = this.formDashboardDefinition.get('titleText')?.value?.trim();

      if (!titleValue) {
        this.toastService.ErrorToast('Title Text is required', 'Please enter a title for the graph');
        return;
      }

      // Generic validation error for other fields
      this.toastService.ErrorToast('Validation Error', 'Please fix the errors in the form');
      return;
    }

    const titleText = this.formDashboardDefinition.value.titleText?.trim();

    if (!titleText) {
      this.toastService.ErrorToast('Title Text is required', 'Please enter a title for the graph');
      return;
    }

    // Emit the result data
    const result: EditTitleModalData = {
      titleText,
      textColor: this.formDashboardDefinition.value.textColor,
      fontFamily: this.formDashboardDefinition.value.fontFamily,
    };

    this.saveData.emit(result);

    // Show success toast
    this.toastService.successToast();

    // Reset form state for next time
    this.formDashboardDefinition.markAsPristine();
    this.formDashboardDefinition.markAsUntouched();

    // Close modal
    this.modalRef.nativeElement.close();
  }
}
