import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ObservationGeneralTabComponent } from './observation-general-tab.component';

describe('ObservationGeneralTabComponent', () => {
  let component: ObservationGeneralTabComponent;
  let fixture: ComponentFixture<ObservationGeneralTabComponent>;
  const fb = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: {} },
        { provide: UIControlComponentService, useValue: {} },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    })
      // Replace the component's CmCoreModule import (which drags in DictionaryService ->
      // CoreService) with just ReactiveFormsModule so the tab can be unit-tested in isolation.
      .overrideComponent(ObservationGeneralTabComponent, {
        set: {
          imports: [ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          // Empty template: the real template binds formControlName to custom cm-date/cm-time
          // elements whose value accessors live in CmCoreModule. We test the .ts logic only.
          template: '',
        },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ObservationGeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      StartDate: [''],
      StartTime: [''],
      EndDate: [''],
      EndTime: [''],
    });
    component.isInquiry = false;
  });

  // Verifies the component is created
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies elapsedTime input defaults to 0:00 before the parent assigns it
    it('should default elapsedTime to "0:00"', () => {
      expect(component.elapsedTime).toBe('0:00');
    });

    // Verifies the dateTimeChanged output emitter is available
    it('should expose a dateTimeChanged EventEmitter', () => {
      expect(component.dateTimeChanged).toBeTruthy();
      expect(component.dateTimeChanged.emit).toEqual(jasmine.any(Function));
    });
  });

  describe('onStartDateChange', () => {
    // Verifies an empty Start Date clears and disables Start Time (entry mode)
    it('should clear and disable Start Time when Start Date is empty and not inquiry', () => {
      component.theForm.get('StartTime').setValue('12:00');
      component.theForm.get('StartDate').setValue('');

      component.onStartDateChange();

      expect(component.theForm.get('StartTime').value).toBe('');
      expect(component.theForm.get('StartTime').disabled).toBeTrue();
    });

    // Verifies an empty Start Date clears but does NOT disable Start Time in inquiry mode
    it('should clear but not disable Start Time when Start Date is empty and inquiry', () => {
      component.isInquiry = true;
      component.theForm.get('StartTime').setValue('12:00');
      component.theForm.get('StartDate').setValue('');

      component.onStartDateChange();

      expect(component.theForm.get('StartTime').value).toBe('');
      expect(component.theForm.get('StartTime').disabled).toBeFalse();
    });

    // Verifies a populated Start Date enables Start Time (entry mode)
    it('should enable Start Time when Start Date has a value and not inquiry', () => {
      component.theForm.get('StartTime').disable();
      component.theForm.get('StartDate').setValue('01/01/2026');

      component.onStartDateChange();

      expect(component.theForm.get('StartTime').enabled).toBeTrue();
    });

    // Verifies a populated Start Date does not toggle Start Time enablement in inquiry mode
    it('should not enable Start Time when Start Date has a value but inquiry', () => {
      component.isInquiry = true;
      component.theForm.get('StartTime').disable();
      component.theForm.get('StartDate').setValue('01/01/2026');

      component.onStartDateChange();

      expect(component.theForm.get('StartTime').disabled).toBeTrue();
    });

    // Verifies End Date validity is re-evaluated (cross-field rule) and change is emitted
    it('should revalidate End Date and emit dateTimeChanged', () => {
      const endDate = component.theForm.get('EndDate');
      const revalidateSpy = spyOn(endDate, 'updateValueAndValidity').and.callThrough();
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');
      component.theForm.get('StartDate').setValue('01/01/2026');

      component.onStartDateChange();

      expect(revalidateSpy).toHaveBeenCalled();
      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('onEndDateChange', () => {
    // Verifies an empty End Date clears and disables End Time (entry mode)
    it('should clear and disable End Time when End Date is empty and not inquiry', () => {
      component.theForm.get('EndTime').setValue('15:00');
      component.theForm.get('EndDate').setValue('');

      component.onEndDateChange();

      expect(component.theForm.get('EndTime').value).toBe('');
      expect(component.theForm.get('EndTime').disabled).toBeTrue();
    });

    // Verifies an empty End Date clears but does NOT disable End Time in inquiry mode
    it('should clear but not disable End Time when End Date is empty and inquiry', () => {
      component.isInquiry = true;
      component.theForm.get('EndTime').setValue('15:00');
      component.theForm.get('EndDate').setValue('');

      component.onEndDateChange();

      expect(component.theForm.get('EndTime').value).toBe('');
      expect(component.theForm.get('EndTime').disabled).toBeFalse();
    });

    // Verifies a populated End Date enables End Time (entry mode)
    it('should enable End Time when End Date has a value and not inquiry', () => {
      component.theForm.get('EndTime').disable();
      component.theForm.get('EndDate').setValue('01/02/2026');

      component.onEndDateChange();

      expect(component.theForm.get('EndTime').enabled).toBeTrue();
    });

    // Verifies a populated End Date does not toggle End Time enablement in inquiry mode
    it('should not enable End Time when End Date has a value but inquiry', () => {
      component.isInquiry = true;
      component.theForm.get('EndTime').disable();
      component.theForm.get('EndDate').setValue('01/02/2026');

      component.onEndDateChange();

      expect(component.theForm.get('EndTime').disabled).toBeTrue();
    });

    // Verifies the change is emitted so the parent recomputes elapsed time
    it('should emit dateTimeChanged', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');

      component.onEndDateChange();

      expect(emitSpy).toHaveBeenCalled();
    });
  });

  describe('onTimeChange', () => {
    // Verifies a time control change emits so the parent recomputes elapsed time
    it('should emit dateTimeChanged', () => {
      const emitSpy = spyOn(component.dateTimeChanged, 'emit');

      component.onTimeChange();

      expect(emitSpy).toHaveBeenCalled();
    });
  });
});
