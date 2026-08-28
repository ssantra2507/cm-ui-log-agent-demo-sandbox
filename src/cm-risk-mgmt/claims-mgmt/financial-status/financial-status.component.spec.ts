import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { DictionaryService } from 'src/cm-services/public-api';
import { ClaimsFinancialStatusComponent } from './financial-status.component';

describe('ClaimsFinancialStatusComponent', () => {
  let component: ClaimsFinancialStatusComponent;
  let fixture: ComponentFixture<ClaimsFinancialStatusComponent>;
  let fb: UntypedFormBuilder;

  const buildForm = (overrides: Record<string, unknown> = {}) =>
    fb.group({
      AmtSettled: [''],
      IndemnityReserveCurrent: [''],
      ClosureMethod: [null],
      AmtExpendedTotal: [''],
      ExpenseReserveCurrent: [''],
      ...overrides,
    });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClaimsFinancialStatusComponent, ReactiveFormsModule],
      providers: [
        {
          provide: DictionaryService,
          useValue: jasmine.createSpyObj('DictionaryService', {
            getDictLookup: of({ DictLookupResults: [] }),
            getDictionaries: of([]),
          }),
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsFinancialStatusComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    component.theForm = buildForm();
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default amtSettled to an empty string', () => {
      expect(component.amtSettled()).toBe('');
    });

    it('should default closureMethodControl value to null', () => {
      expect(component.closureMethodControl.value).toBeNull();
    });

    it('should default isInquiry to undefined (falsy)', () => {
      expect(component.isInquiry).toBeFalsy();
    });
  });

  describe('ngOnInit - AmtSettled mirroring', () => {
    it('should seed amtSettled with the current AmtSettled control value on init', () => {
      component.theForm = buildForm({ AmtSettled: ['1234.56'] });
      component.ngOnInit();
      expect(component.amtSettled()).toBe('1234.56');
    });

    it('should update amtSettled when the shared AmtSettled control changes', () => {
      component.theForm = buildForm();
      component.ngOnInit();
      component.theForm.get('AmtSettled').setValue('999.00');
      expect(component.amtSettled()).toBe('999.00');
    });

    it('should not throw and leave amtSettled unset when AmtSettled control is absent from the form', () => {
      component.theForm = fb.group({});
      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.amtSettled()).toBe('');
    });
  });

  describe('ngOnInit - ClosureMethod sync', () => {
    it('should disable closureMethodControl when isInquiry is true', () => {
      component.theForm = buildForm();
      component.isInquiry = true;
      component.ngOnInit();
      expect(component.closureMethodControl.disabled).toBeTrue();
    });

    it('should leave closureMethodControl enabled when isInquiry is false', () => {
      component.theForm = buildForm();
      component.isInquiry = false;
      component.ngOnInit();
      expect(component.closureMethodControl.disabled).toBeFalse();
    });

    it('should seed closureMethodControl with the shared ClosureMethod value on init', () => {
      const closureValue = { OID: 1, Code: 'SETTLED', Name: 'Settled' };
      component.theForm = buildForm({ ClosureMethod: [closureValue] });
      component.ngOnInit();
      expect(component.closureMethodControl.value).toEqual(closureValue);
    });

    it('should propagate a shared-form ClosureMethod change into the local control', () => {
      component.theForm = buildForm();
      component.ngOnInit();
      const newValue = { OID: 2, Code: 'DISMISSED', Name: 'Dismissed' };
      component.theForm.get('ClosureMethod').setValue(newValue);
      expect(component.closureMethodControl.value).toEqual(newValue);
    });

    it('should not re-set the local control when the shared value is already equal (isEqual guard)', () => {
      const sameValue = { OID: 3, Code: 'SAME', Name: 'Same' };
      component.theForm = buildForm({ ClosureMethod: [sameValue] });
      component.ngOnInit();
      const setValueSpy = spyOn(component.closureMethodControl, 'setValue').and.callThrough();
      component.theForm.get('ClosureMethod').setValue({ ...sameValue });
      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should propagate a local control change into the shared form and mark it dirty', () => {
      component.theForm = buildForm();
      component.ngOnInit();
      const newValue = { OID: 4, Code: 'LOCAL', Name: 'Local Change' };
      component.closureMethodControl.setValue(newValue);
      expect(component.theForm.get('ClosureMethod').value).toEqual(newValue);
      expect(component.theForm.get('ClosureMethod').dirty).toBeTrue();
    });

    it('should not re-set the shared control when the local value is already equal (isEqual guard)', () => {
      const sameValue = { OID: 5, Code: 'SAME2', Name: 'Same Two' };
      component.theForm = buildForm({ ClosureMethod: [sameValue] });
      component.ngOnInit();
      const sharedControl = component.theForm.get('ClosureMethod');
      const setValueSpy = spyOn(sharedControl, 'setValue').and.callThrough();
      component.closureMethodControl.setValue({ ...sameValue });
      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should not throw when ClosureMethod control is absent from the form', () => {
      component.theForm = fb.group({});
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });
});
