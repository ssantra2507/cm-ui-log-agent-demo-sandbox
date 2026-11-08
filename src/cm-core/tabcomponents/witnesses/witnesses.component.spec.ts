import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { WitnessesComponent } from './witnesses.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('WitnessesComponent', () => {
  let component: WitnessesComponent;
  let fixture: ComponentFixture<WitnessesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [WitnessesComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(WitnessesComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.theForm = formBuilder.group({
      PhysicianWitnesses: new UntypedFormArray([]),
      EmployeeWitnesses: new UntypedFormArray([]),
      OtherWitnesses: new UntypedFormArray([
        formBuilder.group({ OtherWitness: '' }),
      ]),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have employeeWitnessTemplate', () => {
    expect(component.employeeWitnessTemplate).toEqual({ EmployeeWitness: [''], EmployeeWitnessName: '' });
  });

  it('should have physicianWitnessTemplate', () => {
    expect(component.physicianWitnessTemplate).toEqual({ PhysicianWitness: [''], PhysicianWitnessName: '' });
  });

  it('should have dictionaryDropdownLeftAlignment from Utilities', () => {
    expect(component.dictionaryDropdownLeftAlignment).toBe(Utilities.dictionaryDropdownLeftAlignment);
  });

  it('should have onKeyPress from Utilities', () => {
    expect(component.onKeyPress).toBe(Utilities.onKeyPress);
  });

  describe('inputs', () => {
    it('should accept submittedInvalid', () => {
      component.submittedInvalid = true;
      expect(component.submittedInvalid).toBeTrue();
    });

    it('should accept isInquiry', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept disableWitnessesForm', () => {
      component.disableWitnessesForm = true;
      expect(component.disableWitnessesForm).toBeTrue();
    });
  });

  describe('getOtherWitnessError', () => {
    it('should return true when form array has the given error', () => {
      spyOn(component.theForm, 'setControl');
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors({ invalidCacheCharacters: 'some characters' });
      const result = component.getOtherWitnessError('invalidCacheCharacters');
      expect(result).toBeTrue();
      expect(component.otherWitnessError).toBe('some characters');
    });

    it('should return false when no error on form array or controls', () => {
      spyOn(component.theForm, 'setControl');
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls.forEach((ctrl) => {
        ctrl.setErrors(null);
        (ctrl as UntypedFormGroup).controls['OtherWitness'].setErrors(null);
      });
      const result = component.getOtherWitnessError('invalidCacheCharacters');
      expect(result).toBeFalse();
    });

    it('should return true when individual control has the error', () => {
      spyOn(component.theForm, 'setControl');
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors({ invalidCacheCharacters: 'bad chars' });
      const result = component.getOtherWitnessError('invalidCacheCharacters');
      expect(result).toBeTrue();
    });

    it('should return true when OtherWitness control within form group has errors', () => {
      spyOn(component.theForm, 'setControl');
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors(null);
      const fg = fa.controls[0] as UntypedFormGroup;
      fg.controls['OtherWitness'].setErrors({ invalidCacheCharacters: 'bad' });
      const result = component.getOtherWitnessError('invalidCacheCharacters');
      expect(result).toBeTrue();
    });

    it('should not throw and should still validate when theModel is undefined', () => {
      spyOn(component.theForm, 'setControl');
      component.theModel = undefined;
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors({ invalidCacheCharacters: 'some characters' });
      let result: boolean;
      expect(() => (result = component.getOtherWitnessError('invalidCacheCharacters'))).not.toThrow();
      expect(result).toBeTrue();
    });

    it('should return false when theModel has no other witnesses', () => {
      spyOn(component.theForm, 'setControl');
      component.theModel = { OtherWitnesses: [] } as any;
      const fa = component.theForm.get('OtherWitnesses') as UntypedFormArray;
      fa.setErrors({ invalidCacheCharacters: 'some characters' });
      expect(component.getOtherWitnessError('invalidCacheCharacters')).toBeFalse();
    });
  });
});
