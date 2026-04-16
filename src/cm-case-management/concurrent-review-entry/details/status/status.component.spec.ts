import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { StatusComponent } from './status.component';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('StatusComponent', () => {
  let component: StatusComponent;
  let fixture: ComponentFixture<StatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      PendingReason: new FormControl(''),
      Completed: new FormControl(''),
      DateOfNextReview: new FormControl(''),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have pending as false', () => {
      expect(component.pending).toBeFalse();
    });

    it('should have complete as false', () => {
      expect(component.complete).toBeFalse();
    });

    it('should have isTabDevice defined', () => {
      expect(component.isTabDevice).toBeDefined();
    });
  });

  describe('ngOnChanges', () => {
    it('should set maxlength to 600', () => {
      component.ngOnChanges();
      expect(component.maxlength).toBe(600);
    });
  });

  describe('onStateChange', () => {
    it('should set pending to true and complete to false when status is true', () => {
      component.onStateChange(true);
      expect(component.pending).toBeTrue();
      expect(component.complete).toBeFalse();
    });

    it('should clear DateOfNextReview when status is true', () => {
      component.theForm.get('DateOfNextReview').setValue('01/01/2025');
      component.onStateChange(true);
      expect(component.theForm.get('DateOfNextReview').value).toBe('');
    });

    it('should set pending to false and complete to true when status is false', () => {
      component.onStateChange(false);
      expect(component.pending).toBeFalse();
      expect(component.complete).toBeTrue();
    });

    it('should clear PendingReason when status is false', () => {
      component.theForm.get('PendingReason').setValue('Some reason');
      component.onStateChange(false);
      expect(component.theForm.get('PendingReason').value).toBe('');
    });
  });

  describe('onInputValueChange', () => {
    it('should not call onStateChange when value is "New"', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('New');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not call onStateChange when value is empty string', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should call onStateChange(false) when value is "Complete"', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('Complete');
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should call onStateChange(false) when value is "Y"', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('Y');
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should call onStateChange(true) when value is "Pending"', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('Pending');
      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should call onStateChange(true) for any non-Complete/non-Y/non-New/non-empty value', () => {
      const spy = spyOn(component, 'onStateChange');
      component.onInputValueChange('InProgress');
      expect(spy).toHaveBeenCalledWith(true);
    });
  });

  describe('formStatus setter', () => {
    it('should set _formStatus and call onInputValueChange', () => {
      const spy = spyOn(component, 'onInputValueChange');
      component.formStatus = 'Complete' as any;
      expect(component.formStatus).toBe('Complete' as any);
      expect(spy).toHaveBeenCalledWith('Complete');
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError with the control', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(component.theForm.get('PendingReason'));
      expect(spy).toHaveBeenCalled();
      expect(result).toBeFalsy();
    });
  });

  describe('formStatus getter', () => {
    it('should return the value set via the setter', () => {
      component.formStatus = 'Complete' as any;
      expect(component.formStatus).toBe('Complete' as any);
    });

    it('should return undefined when never set', () => {
      expect(component['_formStatus']).toBeUndefined();
    });
  });

  describe('disableTooltip', () => {
    it('should set tooltipVar to false when element is not found', () => {
      component['disableTooltip']('.non-existent-selector');
      expect(component.tooltipVar).toBeFalse();
    });

    it('should set tooltipVar to true when offsetWidth >= scrollWidth', () => {
      const mockElement = { offsetWidth: 100, scrollWidth: 80 };
      const nativeElement = fixture.nativeElement;
      spyOn(nativeElement, 'querySelector').and.returnValue(mockElement as any);
      component['disableTooltip']('.some-selector');
      expect(component.tooltipVar).toBeTrue();
    });

    it('should set tooltipVar to false when offsetWidth < scrollWidth', () => {
      const mockElement = { offsetWidth: 50, scrollWidth: 100 };
      const nativeElement = fixture.nativeElement;
      spyOn(nativeElement, 'querySelector').and.returnValue(mockElement as any);
      component['disableTooltip']('.some-selector');
      expect(component.tooltipVar).toBeFalse();
    });

    it('should set tooltipVar to true when offsetWidth === scrollWidth', () => {
      const mockElement = { offsetWidth: 100, scrollWidth: 100 };
      const nativeElement = fixture.nativeElement;
      spyOn(nativeElement, 'querySelector').and.returnValue(mockElement as any);
      component['disableTooltip']('.some-selector');
      expect(component.tooltipVar).toBeTrue();
    });
  });

  describe('onDatechange', () => {
    it('should emit validateDate', () => {
      const emitSpy = spyOn(component.validateDate, 'emit');
      component.onDatechange();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
