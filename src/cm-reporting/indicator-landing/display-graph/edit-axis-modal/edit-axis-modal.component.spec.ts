import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { EditAxisModalComponent, EditAxisTabData } from './edit-axis-modal.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

class MockToastService {
  ErrorToast = jasmine.createSpy('ErrorToast');
}

describe('EditAxisModalComponent', () => {
  let component: EditAxisModalComponent;
  let fixture: ComponentFixture<EditAxisModalComponent>;
  let toastService: MockToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAxisModalComponent, ReactiveFormsModule],
      providers: [{ provide: ToastNotificationService, useClass: MockToastService }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(EditAxisModalComponent);
    component = fixture.componentInstance;
    toastService = TestBed.inject(ToastNotificationService) as unknown as MockToastService;
    component.ngOnInit();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /* -------------------------
     initialization
  ------------------------- */
  it('should create two tab forms', () => {
    expect(component.tabForms.length).toBe(2);
  });

  it('should have two tabs configured', () => {
    expect(component.tabs.length).toBe(2);
    expect(component.tabs[0].name).toBe('Value Axis');
    expect(component.tabs[1].name).toBe('Time Line Axis');
  });

  it('should initialize each tab form with 3 title groups', () => {
    const titles0 = component.getTitleControls(0);
    const titles1 = component.getTitleControls(1);
    expect(titles0.length).toBe(3);
    expect(titles1.length).toBe(3);
  });

  it('should have default label values', () => {
    const form = component.tabForms[0];
    expect(form.get('labelAngle')?.value).toBe('0');
    expect(form.get('labelFontFamily')?.value).toBe('Tahoma');
    expect(form.get('labelFontSize')?.value).toBe('8.25');
    expect(form.get('labelBold')?.value).toBeFalse();
    expect(form.get('labelItalic')?.value).toBeFalse();
    expect(form.get('labelTextColor')?.value).toBe('#767676');
    expect(form.get('automaticScaling')?.value).toBeTrue();
  });

  it('should have default title values', () => {
    const titleGroup = component.getTitleControls(0)[0];
    expect(titleGroup.get('text')?.value).toBe('');
    expect(titleGroup.get('alignment')?.value).toBe('center');
    expect(titleGroup.get('textColor')?.value).toBe('#292e35');
    expect(titleGroup.get('fontFamily')?.value).toBe('Tahoma');
    expect(titleGroup.get('bold')?.value).toBeFalse();
    expect(titleGroup.get('italic')?.value).toBeFalse();
  });

  it('should sort font family options alphabetically', () => {
    const names = component.fontFamilyOptions.map((o) => o.text);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  /* -------------------------
     activeTabIndex
  ------------------------- */
  it('should default activeTabIndex to 0', () => {
    expect(component.activeTabIndex).toBe(0);
  });

  /* -------------------------
     selectedTabWithInfo
  ------------------------- */
  it('should set activeTabIndex for Value Axis', () => {
    component.selectedTabWithInfo({ detail: { name: 'Value Axis' } });
    expect(component.activeTabIndex).toBe(0);
  });

  it('should set activeTabIndex for Time Line Axis', () => {
    component.selectedTabWithInfo({ detail: { name: 'Time Line Axis' } });
    expect(component.activeTabIndex).toBe(1);
  });

  it('should fallback to 0 for unknown tab name', () => {
    component.selectedTabWithInfo({ detail: { name: 'Unknown' } });
    expect(component.activeTabIndex).toBe(0);
  });

  it('should handle missing detail', () => {
    component.selectedTabWithInfo({});
    expect(component.activeTabIndex).toBe(0);
  });

  /* -------------------------
     updateTitleFormValue
  ------------------------- */
  it('should update a single title field and mark form dirty', () => {
    component.updateTitleFormValue(0, 1, 'text', 'My Title');
    expect(component.getTitleControls(0)[1].get('text')?.value).toBe('My Title');
    expect(component.tabForms[0].dirty).toBeTrue();
  });

  /* -------------------------
     updateAllTitlesFormat
  ------------------------- */
  it('should update alignment on all titles', () => {
    component.updateAllTitlesFormat(0, 'alignment', 'left');
    component.getTitleControls(0).forEach((g) => {
      expect(g.get('alignment')?.value).toBe('left');
    });
    expect(component.tabForms[0].dirty).toBeTrue();
  });

  it('should update fontFamily on all titles', () => {
    component.updateAllTitlesFormat(0, 'fontFamily', 'Arial');
    component.getTitleControls(0).forEach((g) => {
      expect(g.get('fontFamily')?.value).toBe('Arial');
    });
  });

  /* -------------------------
     updateAllTitlesCheckbox
  ------------------------- */
  it('should set bold on all titles', () => {
    component.updateAllTitlesCheckbox(0, 'bold', true);
    component.getTitleControls(0).forEach((g) => {
      expect(g.get('bold')?.value).toBeTrue();
    });
    expect(component.tabForms[0].dirty).toBeTrue();
  });

  it('should set italic on all titles', () => {
    component.updateAllTitlesCheckbox(1, 'italic', true);
    component.getTitleControls(1).forEach((g) => {
      expect(g.get('italic')?.value).toBeTrue();
    });
  });

  /* -------------------------
     updateFormValue
  ------------------------- */
  it('should update a label form value and mark dirty', () => {
    component.updateFormValue(0, 'labelAngle', '45');
    expect(component.tabForms[0].get('labelAngle')?.value).toBe('45');
    expect(component.tabForms[0].dirty).toBeTrue();
  });

  it('should update labelFontFamily', () => {
    component.updateFormValue(1, 'labelFontFamily', 'Georgia');
    expect(component.tabForms[1].get('labelFontFamily')?.value).toBe('Georgia');
  });

  /* -------------------------
     updateCheckboxValue
  ------------------------- */
  it('should update labelBold checkbox', () => {
    component.updateCheckboxValue(0, 'labelBold', true);
    expect(component.tabForms[0].get('labelBold')?.value).toBeTrue();
    expect(component.tabForms[0].dirty).toBeTrue();
  });

  it('should populate min/max when automaticScaling is unchecked', () => {
    component.chartMinMax = { min: 10, max: 100, step: 5 };
    component.updateCheckboxValue(0, 'automaticScaling', false);

    expect(component.tabForms[0].get('scaleMinimum')?.value).toBe('10');
    expect(component.tabForms[0].get('scaleMaximum')?.value).toBe('100');
    expect(component.tabForms[0].get('scaleTickInterval')?.value).toBe('5');
  });

  it('should clear min/max/step when automaticScaling is checked', () => {
    component.updateFormValue(0, 'scaleMinimum', '10');
    component.updateFormValue(0, 'scaleMaximum', '100');
    component.updateFormValue(0, 'scaleTickInterval', '5');

    component.updateCheckboxValue(0, 'automaticScaling', true);

    expect(component.tabForms[0].get('scaleMinimum')?.value).toBe('');
    expect(component.tabForms[0].get('scaleMaximum')?.value).toBe('');
    expect(component.tabForms[0].get('scaleTickInterval')?.value).toBe('');
  });

  /* -------------------------
     getTitleValue
  ------------------------- */
  it('should return title value for a given field', () => {
    component.updateTitleFormValue(0, 0, 'text', 'Test Title');
    expect(component.getTitleValue(0, 0, 'text')).toBe('Test Title');
  });

  it('should return boolean for checkbox fields', () => {
    component.updateAllTitlesCheckbox(0, 'bold', true);
    expect(component.getTitleValue(0, 0, 'bold')).toBeTrue();
  });

  /* -------------------------
     description setters
  ------------------------- */
  it('should set title description for alignment', () => {
    component.setTitleDesc('alignment');
    expect(component.titleDesc.title).toBe('Alignment');
  });

  it('should set title description for text with index', () => {
    component.setTitleDesc('text', 0);
    expect(component.titleDesc.title).toBe('Title 1');
  });

  it('should set title description for text_1', () => {
    component.setTitleDesc('text', 1);
    expect(component.titleDesc.title).toBe('Title 2');
  });

  it('should set label description for angle', () => {
    component.setLabelDesc('angle');
    expect(component.labelDesc.title).toBe('Angle');
  });

  it('should set label description for fontFamily', () => {
    component.setLabelDesc('fontFamily');
    expect(component.labelDesc.title).toBe('Font Family');
  });

  it('should set scale description for automaticScaling', () => {
    component.setScaleDesc('automaticScaling');
    expect(component.scaleDesc.title).toBe('Automatic Scaling');
  });

  it('should set scale description for minimum', () => {
    component.setScaleDesc('minimum');
    expect(component.scaleDesc.title).toBe('Minimum');
  });

  it('should not change description for unknown key', () => {
    const before = { ...component.titleDesc };
    component.setTitleDesc('nonExistentKey');
    expect(component.titleDesc).toEqual(before);
  });

  /* -------------------------
     isAnyFormDirty / areAllFormsValid
  ------------------------- */
  it('should return false for isAnyFormDirty initially', () => {
    expect(component.isAnyFormDirty).toBeFalse();
  });

  it('should return true for isAnyFormDirty after update', () => {
    component.updateFormValue(0, 'labelAngle', '90');
    expect(component.isAnyFormDirty).toBeTrue();
  });

  it('should return true for areAllFormsValid when forms are valid', () => {
    expect(component.areAllFormsValid).toBeTrue();
  });

  it('should return false for areAllFormsValid when a form is invalid', () => {
    component.tabForms[0].get('labelFontSize')?.setValue('abc');
    component.tabForms[0].get('labelFontSize')?.markAsTouched();
    component.tabForms[0].get('labelFontSize')?.updateValueAndValidity();
    expect(component.areAllFormsValid).toBeFalse();
  });

  /* -------------------------
     validation
  ------------------------- */
  it('should invalidate labelFontSize below 6', () => {
    component.tabForms[0].get('labelFontSize')?.setValue('3');
    component.tabForms[0].get('labelFontSize')?.updateValueAndValidity();
    expect(component.tabForms[0].get('labelFontSize')?.valid).toBeFalse();
  });

  it('should invalidate labelFontSize above 40', () => {
    component.tabForms[0].get('labelFontSize')?.setValue('50');
    component.tabForms[0].get('labelFontSize')?.updateValueAndValidity();
    expect(component.tabForms[0].get('labelFontSize')?.valid).toBeFalse();
  });

  it('should validate labelFontSize within range', () => {
    component.tabForms[0].get('labelFontSize')?.setValue('12');
    component.tabForms[0].get('labelFontSize')?.updateValueAndValidity();
    expect(component.tabForms[0].get('labelFontSize')?.valid).toBeTrue();
  });

  it('should invalidate title text exceeding 100 chars', () => {
    const longText = 'a'.repeat(101);
    const titleGroup = component.getTitleControls(0)[0];
    titleGroup.get('text')?.setValue(longText);
    titleGroup.get('text')?.updateValueAndValidity();
    expect(titleGroup.get('text')?.valid).toBeFalse();
  });

  it('should validate title text at 100 chars', () => {
    const text100 = 'a'.repeat(100);
    const titleGroup = component.getTitleControls(0)[0];
    titleGroup.get('text')?.setValue(text100);
    titleGroup.get('text')?.updateValueAndValidity();
    expect(titleGroup.get('text')?.valid).toBeTrue();
  });

  it('should invalidate scaleMinimum with non-numeric', () => {
    component.tabForms[0].get('scaleMinimum')?.setValue('abc');
    component.tabForms[0].get('scaleMinimum')?.updateValueAndValidity();
    expect(component.tabForms[0].get('scaleMinimum')?.valid).toBeFalse();
  });

  it('should validate scaleMinimum with negative number', () => {
    component.tabForms[0].get('scaleMinimum')?.setValue('-5.5');
    component.tabForms[0].get('scaleMinimum')?.updateValueAndValidity();
    expect(component.tabForms[0].get('scaleMinimum')?.valid).toBeTrue();
  });

  it('should invalidate scaleDecimals above 10', () => {
    component.tabForms[0].get('scaleDecimals')?.setValue('11');
    component.tabForms[0].get('scaleDecimals')?.updateValueAndValidity();
    expect(component.tabForms[0].get('scaleDecimals')?.valid).toBeFalse();
  });

  it('should validate scaleDecimals at 10', () => {
    component.tabForms[0].get('scaleDecimals')?.setValue('10');
    component.tabForms[0].get('scaleDecimals')?.updateValueAndValidity();
    expect(component.tabForms[0].get('scaleDecimals')?.valid).toBeTrue();
  });

  /* -------------------------
     onSave
  ------------------------- */
  it('should emit saveData when all forms are valid', () => {
    spyOn(component.saveData, 'emit');
    component.modalRef = { nativeElement: { open: () => {}, close: () => {} } } as any;

    component.updateFormValue(0, 'labelAngle', '45');

    component.onSave();

    expect(component.saveData.emit).toHaveBeenCalled();
    const emitted = (component.saveData.emit as jasmine.Spy).calls.first().args[0] as EditAxisTabData[];
    expect(emitted.length).toBe(2);
    expect(emitted[0].labelAngle).toBe('45');
  });

  it('should show toast and not emit when form is invalid', () => {
    spyOn(component.saveData, 'emit');
    component.tabForms[0].get('labelFontSize')?.setValue('abc');
    component.tabForms[0].get('labelFontSize')?.updateValueAndValidity();

    component.onSave();

    expect(toastService.ErrorToast).toHaveBeenCalledWith('Validation Error', 'Please fix the errors in all tabs');
    expect(component.saveData.emit).not.toHaveBeenCalled();
  });

  /* -------------------------
     onCancel
  ------------------------- */
  it('should close modal on cancel', () => {
    const closeSpy = jasmine.createSpy('close');
    component.modalRef = { nativeElement: { open: () => {}, close: closeSpy } } as any;

    component.onCancel();

    expect(closeSpy).toHaveBeenCalled();
  });

  /* -------------------------
     open
  ------------------------- */
  it('should open modal', () => {
    const openSpy = jasmine.createSpy('open');
    component.modalRef = { nativeElement: { open: openSpy, close: () => {} } } as any;

    component.open();

    expect(openSpy).toHaveBeenCalled();
  });

  /* -------------------------
     ngOnInit with initialData
  ------------------------- */
  it('should patch forms from initialData on init', () => {
    component.initialData[0].labelFontFamily = 'Arial';
    component.initialData[0].titles[0].text = 'Y Axis Title';
    component.initialData[1].labelStaggered = true;

    component.ngOnInit();

    expect(component.tabForms[0].get('labelFontFamily')?.value).toBe('Arial');
    expect(component.getTitleControls(0)[0].get('text')?.value).toBe('Y Axis Title');
    expect(component.tabForms[1].get('labelStaggered')?.value).toBeTrue();
  });

  it('should mark forms as pristine after init', () => {
    component.ngOnInit();
    expect(component.tabForms[0].pristine).toBeTrue();
    expect(component.tabForms[1].pristine).toBeTrue();
  });

  /* -------------------------
     recalculateStep via updateFormValue
  ------------------------- */
  it('should recalculate step when scaleMinimum changes with auto scaling off', () => {
    component.updateCheckboxValue(0, 'automaticScaling', false);
    component.updateFormValue(0, 'scaleMinimum', '0');
    component.updateFormValue(0, 'scaleMaximum', '100');

    const step = component.tabForms[0].get('scaleTickInterval')?.value;
    expect(parseFloat(step)).toBeGreaterThan(0);
  });

  it('should not recalculate step when auto scaling is on', () => {
    component.tabForms[0].get('automaticScaling')?.setValue(true);
    component.updateFormValue(0, 'scaleTickInterval', '5');
    component.updateFormValue(0, 'scaleMinimum', '0');

    expect(component.tabForms[0].get('scaleTickInterval')?.value).toBe('5');
  });
});
