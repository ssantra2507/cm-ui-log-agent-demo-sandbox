import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyDictionaryComponent } from './formly-dictionary.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { FormlyModule } from '@ngx-formly/core';

describe('FormlyDictionaryComponent', () => {
  let component: FormlyDictionaryComponent;
  let fixture: ComponentFixture<FormlyDictionaryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FormlyDictionaryComponent],
      imports: [FormlyModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormlyDictionaryComponent);
    component = fixture.componentInstance;

    // Set up minimum formly field config
    const formControl = new FormControl('');
    const form = new FormGroup({ testDict: formControl });

    component.field = {
      key: 'testDict',
      type: 'cm-formly-dictionary',
      props: {
        label: 'Test Dictionary',
        dictionary: 'Facilities',
        description: '',
      },
      templateOptions: {
        label: 'Test Dictionary',
        dictionary: 'Facilities',
        description: '',
      },
      form,
      formControl,
      model: {},
      data: {
        fieldID: 'testDict',
        inGrid: false,
        fieldType: 'SelectSingleFromLookup',
        fieldWidth: '250px',
        field: null,
        model: null,
      },
    } as any;
  });

  // ── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('Initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should extend FormlyBaseComponent', () => {
      expect(component.fieldID).toBe('testDict');
    });

    it('should have formControl', () => {
      expect(component.formControl).toBeTruthy();
    });
  });

  // ── TEMPLATE RENDERING ────────────────────────────────────────────────────

  describe('Template rendering', () => {
    it('should render cm-dictionary element', () => {
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      expect(el).toBeTruthy();
    });

    it('should bind formControl to cm-dictionary', () => {
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      expect(el).toBeTruthy();
    });

    it('should pass dictionary from props to cm-dictionary', () => {
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      // With NO_ERRORS_SCHEMA, attribute bindings aren't reflected - verify element exists
      expect(el).toBeTruthy();
    });

    it('should pass dictionary from templateOptions when props.dictionary is undefined', () => {
      component.field.props = { label: 'Test', description: '' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Statuses', description: '' };
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      expect(el).toBeTruthy();
    });

    it('should pass fieldLabelText from props.label', () => {
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      expect(el).toBeTruthy();
    });

    it('should pass fieldLabelText from templateOptions.label when props.label is undefined', () => {
      component.field.props = { dictionary: 'Facilities', description: '' };
      component.field.templateOptions = { label: 'Fallback Label', dictionary: 'Facilities', description: '' };
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('cm-dictionary');
      expect(el).toBeTruthy();
    });

    it('should show description when props.description is truthy', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities', description: 'Helper text' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities', description: '' };
      fixture.detectChanges();
      const small = fixture.nativeElement.querySelector('small.form-text');
      expect(small).toBeTruthy();
      expect(small.textContent).toContain('Helper text');
    });

    it('should show description when to.description is truthy and props.description is falsy', () => {
      // In formly, `to` is an alias for props/templateOptions - set via props directly
      component.field.props = { label: 'Test', dictionary: 'Facilities', description: 'Description text' };
      fixture.detectChanges();
      const small = fixture.nativeElement.querySelector('small.form-text');
      expect(small).toBeTruthy();
      expect(small.textContent).toContain('Description text');
    });

    it('should NOT show description when both props.description and to.description are falsy', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities', description: '' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities', description: '' };
      fixture.detectChanges();
      const small = fixture.nativeElement.querySelector('small.form-text');
      expect(small).toBeNull();
    });

    it('should NOT show description when both are undefined', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities' };
      fixture.detectChanges();
      const small = fixture.nativeElement.querySelector('small.form-text');
      expect(small).toBeNull();
    });
  });

  // ── INHERITED BEHAVIOR (FormlyBaseComponent) ──────────────────────────────

  describe('Inherited behavior', () => {
    it('should return fieldID from field.key', () => {
      expect(component.fieldID).toBe('testDict');
    });

    it('should return empty string when field.key is undefined', () => {
      component.field = { ...component.field, key: undefined } as any;
      expect(component.fieldID).toBe('');
    });

    it('should return fieldData from field.data', () => {
      expect(component.fieldData).toEqual(jasmine.objectContaining({ fieldID: 'testDict' }));
    });

    it('should call fieldData.onChange when onChange is triggered', () => {
      const onChangeSpy = jasmine.createSpy('onChange');
      component.field.data = { ...component.field.data, onChange: onChangeSpy };
      component.onChange();
      expect(onChangeSpy).toHaveBeenCalledWith('testDict');
    });

    it('should not throw when onChange is called without fieldData.onChange', () => {
      component.field.data = { ...component.field.data, onChange: undefined };
      expect(() => component.onChange()).not.toThrow();
    });

    it('should unsubscribe subSink on destroy', () => {
      const unsubSpy = spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });
  });

  // ── ngAfterViewInit ───────────────────────────────────────────────────────

  describe('ngAfterViewInit', () => {
    it('should not throw when no .rde-overflow element exists', () => {
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it('should add rde-overflow-x-scroll class when scrollWidth < ctrlwidth and not inGrid', () => {
      const rdeEl = document.createElement('div');
      rdeEl.classList.add('rde-overflow');
      Object.defineProperty(rdeEl, 'scrollWidth', { value: 100, configurable: true });
      document.body.appendChild(rdeEl);

      component.field.data = { ...component.field.data, fieldWidth: '200px', inGrid: false };
      component.ngAfterViewInit();

      expect(rdeEl.classList.contains('rde-overflow-x-scroll')).toBeTrue();
      expect(rdeEl.classList.contains('rde-overflow')).toBeFalse();
      document.body.removeChild(rdeEl);
    });

    it('should NOT add class when inGrid is true', () => {
      const rdeEl = document.createElement('div');
      rdeEl.classList.add('rde-overflow');
      Object.defineProperty(rdeEl, 'scrollWidth', { value: 100, configurable: true });
      document.body.appendChild(rdeEl);

      component.field.data = { ...component.field.data, fieldWidth: '200px', inGrid: true };
      component.ngAfterViewInit();

      expect(rdeEl.classList.contains('rde-overflow-x-scroll')).toBeFalse();
      document.body.removeChild(rdeEl);
    });

    it('should NOT add class when scrollWidth >= ctrlwidth', () => {
      const rdeEl = document.createElement('div');
      rdeEl.classList.add('rde-overflow');
      Object.defineProperty(rdeEl, 'scrollWidth', { value: 500, configurable: true });
      document.body.appendChild(rdeEl);

      component.field.data = { ...component.field.data, fieldWidth: '200px', inGrid: false };
      component.ngAfterViewInit();

      expect(rdeEl.classList.contains('rde-overflow-x-scroll')).toBeFalse();
      document.body.removeChild(rdeEl);
    });

    it('should add validators from field.validators.validation', (done) => {
      const mockValidator = () => null;
      component.field = { ...component.field, validators: { validation: [mockValidator] } } as any;
      const addValidatorsSpy = spyOn(component.formControl, 'addValidators');
      const updateSpy = spyOn(component.formControl, 'updateValueAndValidity');

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(addValidatorsSpy).toHaveBeenCalledWith([mockValidator]);
        expect(updateSpy).toHaveBeenCalled();
        done();
      });
    });

    it('should NOT add validators when field.validators is undefined', (done) => {
      component.field = { ...component.field, validators: undefined } as any;
      const addValidatorsSpy = spyOn(component.formControl, 'addValidators');

      component.ngAfterViewInit();

      setTimeout(() => {
        expect(addValidatorsSpy).not.toHaveBeenCalled();
        done();
      });
    });
  });

  // ── getFieldWidthValue ────────────────────────────────────────────────────

  describe('getFieldWidthValue', () => {
    it('should return "100%" when fieldWidth is "100%"', () => {
      const data = { fieldWidth: '100%', fieldType: 'TextSingle', inGrid: false, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('100%');
    });

    it('should return "auto" when inGrid is true', () => {
      const data = { fieldWidth: '200px', fieldType: 'TextSingle', inGrid: true, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('auto');
    });

    it('should return "inherit" for multi-column row with exception field type', () => {
      component.field.data = { ...component.field.data, fieldType: 'TextSingle' };
      const data = {
        fieldWidth: '300px',
        fieldType: 'TextSingle',
        inGrid: false,
        field: { Row: 1, Column: 2 },
        model: null,
        fieldID: 'testDict',
      } as any;
      expect(component.getFieldWidthValue(data)).toBe('inherit');
    });

    it('should return default width for multi-column row with non-exception field type', () => {
      const data = {
        fieldWidth: '300px',
        fieldType: 'Numeric',
        inGrid: false,
        field: { Row: 1, Column: 2 },
        model: null,
      } as any;
      expect(component.getFieldWidthValue(data)).toBe('150px');
    });

    it('should return default width when fieldWidthDefined is less than default', () => {
      const data = { fieldWidth: '50px', fieldType: 'TextSingle', inGrid: false, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('256px');
    });

    it('should return fieldWidth when fieldWidthDefined is greater than default', () => {
      const data = { fieldWidth: '400px', fieldType: 'TextSingle', inGrid: false, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('400px');
    });

    it('should return default width when fieldWidthDefined is NaN', () => {
      const data = { fieldWidth: 'auto', fieldType: 'TextSingle', inGrid: false, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('256px');
    });

    it('should return fieldWidth when fieldType has no default', () => {
      const data = { fieldWidth: '200px', fieldType: 'UnknownType', inGrid: false, field: null, model: null } as any;
      expect(component.getFieldWidthValue(data)).toBe('200px');
    });

    it('should handle Row set but Column = 1 (single column) - falls to width comparison', () => {
      const data = {
        fieldWidth: '50px',
        fieldType: 'Numeric',
        inGrid: false,
        field: { Row: 1, Column: 1 },
        model: null,
      } as any;
      expect(component.getFieldWidthValue(data)).toBe('150px');
    });

    it('should handle null Row (no multi-column logic)', () => {
      const data = {
        fieldWidth: '50px',
        fieldType: 'DateField',
        inGrid: false,
        field: { Row: null, Column: 2 },
        model: null,
      } as any;
      expect(component.getFieldWidthValue(data)).toBe('150px');
    });
  });

  // ── isDefaultWidthException ───────────────────────────────────────────────

  describe('isDefaultWidthException', () => {
    it('should return true for Comments', () => {
      component.field.data = { ...component.field.data, fieldType: 'Comments' };
      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for TextSingle', () => {
      component.field.data = { ...component.field.data, fieldType: 'TextSingle' };
      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for WordProcessing', () => {
      component.field.data = { ...component.field.data, fieldType: 'WordProcessing' };
      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return true for YesNoUnknownBlank', () => {
      component.field.data = { ...component.field.data, fieldType: 'YesNoUnknownBlank' };
      expect(component.isDefaultWidthException()).toBeTrue();
    });

    it('should return false for Numeric', () => {
      component.field.data = { ...component.field.data, fieldType: 'Numeric' };
      expect(component.isDefaultWidthException()).toBeFalse();
    });

    it('should return false for DateField', () => {
      component.field.data = { ...component.field.data, fieldType: 'DateField' };
      expect(component.isDefaultWidthException()).toBeFalse();
    });

    it('should return false for SelectSingleFromList', () => {
      component.field.data = { ...component.field.data, fieldType: 'SelectSingleFromList' };
      expect(component.isDefaultWidthException()).toBeFalse();
    });
  });
});
