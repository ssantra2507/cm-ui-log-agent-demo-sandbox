import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IndicatorGraphComponent } from './indicator-graph.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UntypedFormGroup, UntypedFormControl, Validators } from '@angular/forms';

describe('IndicatorGraphComponent', () => {
  let component: IndicatorGraphComponent;
  let fixture: ComponentFixture<IndicatorGraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndicatorGraphComponent]
    })
      .compileComponents();

    component.graphForm = new UntypedFormGroup({
      testField: new UntypedFormControl(null, Validators.required)
    });

    fixture = TestBed.createComponent(IndicatorGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return custom required message when required error occurs', () => {
    const control = component.graphForm.get('testField')!;
    control.markAsTouched();
    control.setErrors({ required: true });

    const result = component.validationError(
      control,
      'Indicator',
      true
    );

    expect(result).toBe('Please select at least one Indicator');
  });

  it('should fall back to Utilities validation for non-required errors', () => {
    const control = component.graphForm.get('testField')!;
    control.setErrors({ invalidEmail: true });

    spyOn(Utilities, 'validationError').and.returnValue('Enter a valid Email');

    const result = component.validationError(
      control,
      'Email',
      true
    );

    expect(result).toBe('Enter a valid Email');
  });

  it('should not override required message when form is not submitted', () => {
    const control = component.graphForm.get('testField')!;
    control.setErrors({ required: true });

    spyOn(Utilities, 'validationError').and.returnValue('Required');

    const result = component.validationError(
      control,
      'Indicator',
      false
    );

    expect(result).toBe('Required');
  });

  it('should return empty string when field is valid', () => {
    const control = component.graphForm.get('testField')!;
    control.setErrors(null);

    spyOn(Utilities, 'validationError').and.returnValue('');

    const result = component.validationError(
      control,
      'Indicator',
      true
    );

    expect(result).toBe('');
  });

});
