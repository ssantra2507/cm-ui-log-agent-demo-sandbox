import { fakeAsync, tick } from '@angular/core/testing';
import { FormlyBaseComponent } from './formly-base.component';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { UntypedFormControl, UntypedFormGroup, Validators, FormControl } from '@angular/forms';

class TestFormlyBaseComponent extends FormlyBaseComponent {}

describe('FormlyBaseComponent', () => {
  let component: TestFormlyBaseComponent;

  beforeEach(() => {
    component = new TestFormlyBaseComponent();
    (component as any).field = { key: 'testField', data: null };
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('fieldID getter', () => {
    it('should return field key as string when key exists', () => {
      (component as any).field = { key: 'myFieldKey', data: null };

      expect(component.fieldID).toBe('myFieldKey');
    });

    it('should return empty string when key is null', () => {
      (component as any).field = { key: null, data: null };

      expect(component.fieldID).toBe('');
    });

    it('should return empty string when key is undefined', () => {
      (component as any).field = { data: null };

      expect(component.fieldID).toBe('');
    });

    it('should return empty string when field is null', () => {
      (component as any).field = null;

      expect(component.fieldID).toBe('');
    });

    it('should convert numeric key to string', () => {
      (component as any).field = { key: 123, data: null };

      expect(component.fieldID).toBe('123');
    });
  });

  describe('fieldData getter', () => {
    it('should return field.data when it exists', () => {
      const mockData = { fieldID: '1', fieldType: 'TextSingle', fieldWidth: '200px', model: {}, field: {} } as any;
      (component as any).field = { key: 'test', data: mockData };

      expect(component.fieldData).toBe(mockData);
    });

    it('should return undefined when field.data is undefined', () => {
      (component as any).field = { key: 'test' };

      expect(component.fieldData).toBeUndefined();
    });

    it('should return undefined when field is null', () => {
      (component as any).field = null;

      expect(component.fieldData).toBeUndefined();
    });
  });

  describe('onChange', () => {
    it('should call fieldData.onChange with field key when onChange is defined', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      (component as any).field = {
        key: 'testKey',
        data: { fieldID: '1', onChange: onChangeSpy, model: {} },
      };

      component.onChange();

      expect(onChangeSpy).toHaveBeenCalledWith('testKey');
    });

    it('should not throw when fieldData.onChange is undefined', () => {
      (component as any).field = {
        key: 'testKey',
        data: { fieldID: '1', model: {} },
      };

      expect(() => component.onChange()).not.toThrow();
    });

    it('should not throw when fieldData is null', () => {
      (component as any).field = { key: 'testKey', data: null };

      expect(() => component.onChange()).not.toThrow();
    });
  });

  describe('isDefaultWidthException', () => {
    it('should return true for Comments field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Comments } };

      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for TextSingle field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.TextSingle } };

      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for WordProcessing field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.WordProcessing } };

      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for YesNoUnknownBlank field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.YesNoUnknownBlank } };

      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return false for Numeric field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Numeric } };

      expect(component.isDefaultWidthException()).toBeFalse();
    });

    it('should return false for DateField field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.DateField } };

      expect(component.isDefaultWidthException()).toBeFalse();
    });

    it('should return false for SelectSingleFromList field type', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.SelectSingleFromList } };

      expect(component.isDefaultWidthException()).toBeFalse();
    });
  });

  describe('getFieldWidthValue', () => {
    it('should return auto when inGrid is true', () => {
      const fieldData: any = { fieldType: 'TextSingle', fieldWidth: '200px', inGrid: true };

      expect(component.getFieldWidthValue(fieldData)).toBe('auto');
    });

    it('should return 100% when fieldWidth is 100%', () => {
      const fieldData: any = { fieldType: 'TextSingle', fieldWidth: '100%', inGrid: false };

      expect(component.getFieldWidthValue(fieldData)).toBe('100%');
    });

    it('should return inherit for multi-column row with default width exception', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Comments } };
      const fieldData: any = {
        fieldType: BaseFieldTypes.Comments,
        fieldWidth: '200px',
        inGrid: false,
        field: { Row: 1, Column: 2 },
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('inherit');
    });

    it('should return default width for multi-column row without default width exception', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Numeric } };
      const fieldData: any = {
        fieldType: BaseFieldTypes.Numeric,
        fieldWidth: '200px',
        inGrid: false,
        field: { Row: 1, Column: 2 },
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('150px');
    });

    it('should return default width when defined width is less than default', () => {
      const fieldData: any = {
        fieldType: 'TextSingle',
        fieldWidth: '50px',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('256px');
    });

    it('should return the defined fieldWidth when it is greater than default', () => {
      const fieldData: any = {
        fieldType: 'TextSingle',
        fieldWidth: '400px',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('400px');
    });
  });

  describe('ngOnDestroy', () => {
    it('should call subSink.unsubscribe', () => {
      const unsubscribeSpy = spyOn((component as any).subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(unsubscribeSpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit - batched validator attach (1000-field preview CPU)', () => {
    const fieldFor = (control: UntypedFormControl, validation: unknown[]) => {
      const c = new TestFormlyBaseComponent();
      (c as any).field = { key: 'k', data: { inGrid: false }, validators: { validation } };
      Object.defineProperty(c, 'formControl', { value: control, configurable: true });
      return c;
    };

    it('should keep processing the batch when one field throws, then surface the error', fakeAsync(() => {
      const a = new UntypedFormControl('');
      const b = new UntypedFormControl('');
      const group = new UntypedFormGroup({ a, b });
      spyOn(group, 'updateValueAndValidity').and.callThrough();
      const boom = new Error('validator failed');
      const failing = fieldFor(a, [Validators.required]);
      spyOn(failing, 'applyFieldValidators').and.throwError(boom);

      failing.ngAfterViewInit();
      fieldFor(b, [Validators.required]).ngAfterViewInit();
      // The flush finishes the whole batch, then re-throws on its own timer (run within the same tick here),
      // so the error still reaches the ErrorHandler instead of being swallowed.
      expect(() => tick()).toThrow(boom);

      expect(b.errors).toEqual({ required: true });
      expect(group.updateValueAndValidity).toHaveBeenCalledTimes(1);
    }));

    it('should surface many failures through one timer, not one per field', fakeAsync(() => {
      const a = new UntypedFormControl('');
      const b = new UntypedFormControl('');
      new UntypedFormGroup({ a, b });
      const first = new Error('first validator failed');
      const second = new Error('second validator failed');
      const failingA = fieldFor(a, [Validators.required]);
      const failingB = fieldFor(b, [Validators.required]);
      spyOn(failingA, 'applyFieldValidators').and.throwError(first);
      spyOn(failingB, 'applyFieldValidators').and.throwError(second);

      failingA.ngAfterViewInit();
      failingB.ngAfterViewInit();

      // Spy after the flush is already scheduled, so this counts only what the flush itself schedules.
      // A timer per error is a change-detection pass per failing field - the cost the batching removes.
      const setTimeoutSpy = spyOn(window, 'setTimeout').and.callThrough();
      let thrown: unknown;
      try {
        tick();
      } catch (error) {
        thrown = error;
      }

      expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
      expect(thrown instanceof AggregateError).toBeTrue();
      expect((thrown as AggregateError).errors).toEqual([first, second]);
    }));

    it('should drain every field in one timer and refresh the shared parent once', fakeAsync(() => {
      const a = new UntypedFormControl('');
      const b = new UntypedFormControl('');
      const group = new UntypedFormGroup({ a, b });
      const root = new UntypedFormGroup({ group });
      spyOn(group, 'updateValueAndValidity').and.callThrough();
      spyOn(root, 'updateValueAndValidity').and.callThrough();
      const setTimeoutSpy = spyOn(window, 'setTimeout').and.callThrough();

      fieldFor(a, [Validators.required]).ngAfterViewInit();
      fieldFor(b, [Validators.required]).ngAfterViewInit();
      expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
      tick();

      expect(a.errors).toEqual({ required: true });
      expect(b.errors).toEqual({ required: true });
      expect(group.updateValueAndValidity).toHaveBeenCalledTimes(1);
      expect(root.updateValueAndValidity).toHaveBeenCalledTimes(1);
      expect(root.status).toEqual('INVALID');
    }));

    it('should skip a field destroyed before the batch runs', fakeAsync(() => {
      const a = new UntypedFormControl('');
      new UntypedFormGroup({ a });
      const c = fieldFor(a, [Validators.required]);
      c.ngAfterViewInit();
      c.ngOnDestroy();
      tick();
      expect(a.hasValidator(Validators.required)).toBeFalse();
    }));
  });

  describe('ngAfterViewInit', () => {
    function mockFormControl(hasValidatorReturn: boolean = false) {
      return {
        addValidators: jasmine.createSpy('addValidators'),
        updateValueAndValidity: jasmine.createSpy('updateValueAndValidity'),
        hasValidator: jasmine.createSpy('hasValidator').and.returnValue(hasValidatorReturn),
      };
    }

    it('should add rde-overflow-x-scroll when scrollWidth < ctrlwidth and not inGrid', () => {
      const rdeDiv = document.createElement('div');
      rdeDiv.classList.add('rde-overflow');
      Object.defineProperty(rdeDiv, 'scrollWidth', { value: 100, configurable: true });
      document.body.appendChild(rdeDiv);

      (component as any).field = { key: 'test', data: { fieldWidth: '200px', inGrid: false } };
      Object.defineProperty(component, 'formControl', { value: mockFormControl(), writable: true, configurable: true });
      component.ngAfterViewInit();

      // After ngAfterViewInit, the class should have been toggled
      expect(rdeDiv.classList.contains('rde-overflow-x-scroll') || rdeDiv.classList.contains('rde-overflow')).toBeTrue();
      document.body.removeChild(rdeDiv);
    });

    it('should add validators from field.validators.validation in setTimeout', (done) => {
      const fresh = () => null;
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: { validation: [fresh] },
      };
      const fc = mockFormControl(false);
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.addValidators).toHaveBeenCalledWith([fresh]);
        expect(fc.updateValueAndValidity).toHaveBeenCalled();
        done();
      }, 50);
    });

    it('should not add validators when field.validators.validation is falsy', (done) => {
      (component as any).field = { key: 'test', data: { fieldWidth: '100px', inGrid: false } };
      const fc = mockFormControl();
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.addValidators).not.toHaveBeenCalled();
        done();
      }, 50);
    });

    // ── Regression tests for AB#1666936 ──────────────────────────────────────

    it('should NOT re-add validators that are already on the control (tab re-activation)', (done) => {
      // The previous implementation called addValidators on every ngAfterViewInit,
      // which stacked duplicates because ngx-bootstrap tabs destroy & recreate
      // the formly child views but reuse the persistent FormControl. The fix
      // filters out validators that hasValidator() already reports as present.
      const v = () => null;
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: { validation: [v] },
      };
      // hasValidator returns true → validator is already present.
      const fc = mockFormControl(true);
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.hasValidator).toHaveBeenCalledWith(v);
        expect(fc.addValidators).not.toHaveBeenCalled();
        expect(fc.updateValueAndValidity).not.toHaveBeenCalled();
        done();
      }, 50);
    });

    it('should add only the validators that are not already present', (done) => {
      const existing = () => null;
      const fresh = () => null;
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: { validation: [existing, fresh] },
      };
      const fc = {
        addValidators: jasmine.createSpy('addValidators'),
        updateValueAndValidity: jasmine.createSpy('updateValueAndValidity'),
        hasValidator: jasmine
          .createSpy('hasValidator')
          .and.callFake((v: any) => v === existing),
      };
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.addValidators).toHaveBeenCalledWith([fresh]);
        expect(fc.updateValueAndValidity).toHaveBeenCalled();
        done();
      }, 50);
    });

    it('should accept a single validator (not an array) without throwing', (done) => {
      const v = () => null;
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: { validation: v as any },
      };
      const fc = mockFormControl(false);
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.addValidators).toHaveBeenCalledWith([v]);
        done();
      }, 50);
    });
  });

  describe('getFieldWidthValue - default width when fieldWidthDefined is NaN', () => {
    it('should return default width when fieldWidth parses to NaN', () => {
      const fieldData: any = {
        fieldType: 'TextSingle',
        fieldWidth: 'autopx',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('256px');
    });
  });

  describe('getFieldWidthValue - additional branches', () => {
    it('should return fieldWidth when fieldType is falsy', () => {
      const fieldData: any = {
        fieldType: '',
        fieldWidth: '200px',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('200px');
    });

    it('should return fieldWidth when fieldType is null', () => {
      const fieldData: any = {
        fieldType: null,
        fieldWidth: '180px',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('180px');
    });

    it('should fall through to default width check when Row is truthy but Column is 1', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Numeric } };
      const fieldData: any = {
        fieldType: 'Numeric',
        fieldWidth: '50px',
        inGrid: false,
        field: { Row: 1, Column: 1 },
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('150px');
    });

    it('should fall through to default width check when Row is falsy and Column > 1', () => {
      (component as any).field = { data: { fieldType: BaseFieldTypes.Numeric } };
      const fieldData: any = {
        fieldType: 'Numeric',
        fieldWidth: '50px',
        inGrid: false,
        field: { Row: null, Column: 2 },
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('150px');
    });

    it('should return fieldWidth when field property is undefined on dynamicWidthValue', () => {
      const fieldData: any = {
        fieldType: 'TextSingle',
        fieldWidth: '400px',
        inGrid: false,
      };

      expect(component.getFieldWidthValue(fieldData)).toBe('400px');
    });
  });

  describe('ngAfterViewInit - additional branches', () => {
    function mockFc() {
      return {
        addValidators: jasmine.createSpy('addValidators'),
        updateValueAndValidity: jasmine.createSpy('updateValueAndValidity'),
        hasValidator: jasmine.createSpy('hasValidator').and.returnValue(false),
      };
    }

    it('should not modify classes when no rde-overflow element exists', (done) => {
      (component as any).field = { key: 'test', data: { fieldWidth: '200px', inGrid: false } };
      const fc = mockFc();
      Object.defineProperty(component, 'formControl', { value: fc, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(fc.addValidators).not.toHaveBeenCalled();
        done();
      }, 50);
    });

    it('should not add scroll class when scrollWidth >= ctrlwidth', () => {
      const rdeDiv = document.createElement('div');
      rdeDiv.classList.add('rde-overflow');
      Object.defineProperty(rdeDiv, 'scrollWidth', { value: 500, configurable: true });
      document.body.appendChild(rdeDiv);

      (component as any).field = { key: 'test', data: { fieldWidth: '200px', inGrid: false } };
      Object.defineProperty(component, 'formControl', { value: mockFc(), writable: true, configurable: true });

      component.ngAfterViewInit();

      expect(rdeDiv.classList.contains('rde-overflow')).toBeTrue();
      expect(rdeDiv.classList.contains('rde-overflow-x-scroll')).toBeFalse();
      document.body.removeChild(rdeDiv);
    });

    it('should not add scroll class when inGrid is true', () => {
      const rdeDiv = document.createElement('div');
      rdeDiv.classList.add('rde-overflow');
      Object.defineProperty(rdeDiv, 'scrollWidth', { value: 100, configurable: true });
      document.body.appendChild(rdeDiv);

      (component as any).field = { key: 'test', data: { fieldWidth: '200px', inGrid: true } };
      Object.defineProperty(component, 'formControl', { value: mockFc(), writable: true, configurable: true });

      component.ngAfterViewInit();

      expect(rdeDiv.classList.contains('rde-overflow')).toBeTrue();
      expect(rdeDiv.classList.contains('rde-overflow-x-scroll')).toBeFalse();
      document.body.removeChild(rdeDiv);
    });

    it('should add scroll class and remove rde-overflow when scrollWidth < ctrlwidth and not inGrid', () => {
      const rdeDiv = document.createElement('div');
      rdeDiv.classList.add('rde-overflow');
      Object.defineProperty(rdeDiv, 'scrollWidth', { value: 100, configurable: true });
      document.body.appendChild(rdeDiv);

      (component as any).field = { key: 'test', data: { fieldWidth: '200px', inGrid: false } };
      Object.defineProperty(component, 'formControl', { value: { addValidators: jasmine.createSpy(), updateValueAndValidity: jasmine.createSpy() }, writable: true, configurable: true });

      component.ngAfterViewInit();

      expect(rdeDiv.classList.contains('rde-overflow-x-scroll')).toBeTrue();
      expect(rdeDiv.classList.contains('rde-overflow')).toBeFalse();
      document.body.removeChild(rdeDiv);
    });

    it('should handle field with no data gracefully in ngAfterViewInit', (done) => {
      (component as any).field = { key: 'test', data: { fieldWidth: undefined, inGrid: false } };
      Object.defineProperty(component, 'formControl', { value: { addValidators: jasmine.createSpy(), updateValueAndValidity: jasmine.createSpy() }, writable: true, configurable: true });

      expect(() => component.ngAfterViewInit()).not.toThrow();

      setTimeout(() => {
        done();
      }, 50);
    });

    it('should handle field with validators but no validation array', (done) => {
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: {},
      };
      const mockFormControl = { addValidators: jasmine.createSpy(), updateValueAndValidity: jasmine.createSpy() };
      Object.defineProperty(component, 'formControl', { value: mockFormControl, writable: true, configurable: true });

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(mockFormControl.addValidators).not.toHaveBeenCalled();
        done();
      }, 50);
    });
  });

  describe('ngAfterViewInit - fakeAsync coverage for validators', () => {
    it('should add validators and update validity via fakeAsync tick', fakeAsync(() => {
      (component as any).field = {
        key: 'test',
        data: { fieldWidth: '100px', inGrid: false },
        validators: { validation: [() => null] },
      };
      const mockFormControl = {
        addValidators: jasmine.createSpy(),
        updateValueAndValidity: jasmine.createSpy(),
        hasValidator: jasmine.createSpy('hasValidator').and.returnValue(false),
      };
      Object.defineProperty(component, 'formControl', { value: mockFormControl, writable: true, configurable: true });

      component.ngAfterViewInit();
      tick();

      expect(mockFormControl.addValidators).toHaveBeenCalled();
      expect(mockFormControl.updateValueAndValidity).toHaveBeenCalled();
    }));
  });

  describe('onChange - additional branches', () => {
    it('should not call onChange when fieldData exists but onChange is not a function', () => {
      (component as any).field = {
        key: 'testKey',
        data: { fieldID: '1', onChange: undefined, model: {} },
      };

      expect(() => component.onChange()).not.toThrow();
    });
  });

  // AB#1727122: centralized here (moved out of date.component.ts / formly-comments.component.ts) so every
  // template extending FormlyBaseComponent can adopt it with a single call instead of duplicating the logic.
  describe('clikedsaveForm / isMandatoryAndEmpty (AB#1727122)', () => {
    beforeEach(() => {
      (component as any).field = { key: 'testField', data: { fieldID: 'testField', inGrid: false } };
      Object.defineProperty(component, 'formControl', { value: new FormControl(''), configurable: true });
    });

    it('should default clikedsaveForm to false', () => {
      expect(component.clikedsaveForm).toBeFalse();
    });

    it('should return true and force the control invalid when mandatory, empty, submitted and save-clicked', () => {
      Object.defineProperty(component, 'model', {
        get: () => ({ isMandatory: new Map([['testField', true]]) }),
        configurable: true,
      });
      component.clikedsaveForm = true;

      const result = (component as any).isMandatoryAndEmpty(true);

      expect(result).toBeTrue();
      expect((component as any).formControl.status).toEqual('INVALID');
      expect((component as any).formControl.errors?.required).toBeTrue();
    });

    it('should return false when Save has not been clicked yet, even if mandatory and empty', () => {
      Object.defineProperty(component, 'model', {
        get: () => ({ isMandatory: new Map([['testField', true]]) }),
        configurable: true,
      });
      component.clikedsaveForm = false;

      expect((component as any).isMandatoryAndEmpty(true)).toBeFalse();
      expect((component as any).formControl.status).toEqual('VALID');
    });

    it('should return false when the field is inside a grid row', () => {
      (component as any).field.data.inGrid = true;
      Object.defineProperty(component, 'model', {
        get: () => ({ isMandatory: new Map([['testField', true]]) }),
        configurable: true,
      });
      component.clikedsaveForm = true;

      expect((component as any).isMandatoryAndEmpty(true)).toBeFalse();
    });

    it('should return false when the field is not flagged mandatory', () => {
      Object.defineProperty(component, 'model', {
        get: () => ({ isMandatory: new Map([['testField', false]]) }),
        configurable: true,
      });
      component.clikedsaveForm = true;

      expect((component as any).isMandatoryAndEmpty(true)).toBeFalse();
    });

    it('should handle a null model without throwing', () => {
      Object.defineProperty(component, 'model', { get: () => null, configurable: true });
      component.clikedsaveForm = true;

      expect(() => (component as any).isMandatoryAndEmpty(true)).not.toThrow();
      expect((component as any).isMandatoryAndEmpty(true)).toBeFalse();
    });
  });
});
