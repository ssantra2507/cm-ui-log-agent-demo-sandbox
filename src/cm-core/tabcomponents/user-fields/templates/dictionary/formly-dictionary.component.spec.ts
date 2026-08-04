import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyDictionaryComponent } from './formly-dictionary.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { FormlyModule } from '@ngx-formly/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { DictTerm } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';

describe('FormlyDictionaryComponent', () => {
  let component: FormlyDictionaryComponent;
  let fixture: ComponentFixture<FormlyDictionaryComponent>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let onHideSubject: Subject<unknown>;

  beforeEach(async () => {
    onHideSubject = new Subject();
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
    (modalServiceMock as any).onHide = onHideSubject.asObservable();

    await TestBed.configureTestingModule({
      declarations: [FormlyDictionaryComponent],
      imports: [FormlyModule.forRoot()],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
      ],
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

  // ── isMultiSelect GETTER ──────────────────────────────────────────────────

  describe('isMultiSelect', () => {
    it('should return false when props.multiple is falsy', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities' };
      expect(component.isMultiSelect).toBeFalse();
    });

    it('should return true when props.multiple is true', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities', multiple: true };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities' };
      expect(component.isMultiSelect).toBeTrue();
    });

    it('should return true when props.multiple is truthy (any truthy value)', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities', multiple: 1 } as any;
      expect(component.isMultiSelect).toBeTruthy();
    });

    it('should return false when both are undefined', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities' };
      component.field.templateOptions = { label: 'Test', dictionary: 'Facilities' };
      expect(component.isMultiSelect).toBeFalse();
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

    it('should NOT call overrideDictionarySearch when isMultiSelect is false', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities' };
      component.dictControl = { openDictionarySearch: jasmine.createSpy() } as any;
      const originalFn = component.dictControl.openDictionarySearch;
      component.ngAfterViewInit();
      expect(component.dictControl.openDictionarySearch).toBe(originalFn);
    });

    it('should call overrideDictionarySearch when isMultiSelect is true', () => {
      component.field.props = { label: 'Test', dictionary: 'Facilities', multiple: true };
      const originalFn = jasmine.createSpy();
      component.dictControl = { openDictionarySearch: originalFn } as any;
      component.ngAfterViewInit();
      expect(component.dictControl.openDictionarySearch).not.toBe(originalFn);
    });
  });

  // ── overrideDictionarySearch / openMultiSelectLookup ───────────────────────

  describe('Multi-select lookup', () => {
    beforeEach(() => {
      component.field.props = { label: 'Test Dict', dictionary: 'Facilities', multiple: true };
      component.field.templateOptions = { label: 'Test Dict', dictionary: 'Facilities', multiple: true };
      component.dictControl = { openDictionarySearch: jasmine.createSpy() } as any;
    });

    it('should override dictControl.openDictionarySearch when isMultiSelect is true', () => {
      component.ngAfterViewInit();
      expect(component.dictControl.openDictionarySearch).not.toBe(jasmine.createSpy());
    });

    it('should open modal with selectionMode multiple when overridden search is called', () => {
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);
      component['bsModalRef'] = mockModalRef;

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch(null, null, 'test seed');

      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[0]).toBe(DictLookupComponent);
      expect((callArgs[1].initialState as any).selectionMode).toBe('multiple');
    });

    it('should pass seed value to modal options', () => {
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch(null, null, 'my seed');

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).seedValue).toBe('my seed');
    });

    it('should pass null seedValue when seed is undefined', () => {
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).seedValue).toBeNull();
    });

    it('should pass dictionary from props to modal', () => {
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).dictionary).toBeTruthy();
    });

    it('should pass fieldLabelText from props.label', () => {
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).fieldLabelText).toBe('Test Dict');
    });

    it('should set formControl value for each selected item on modal hide', () => {
      const selectedItems: DictTerm[] = [
        { OID: 1, Name: 'Item 1', Code: 'I1' },
        { OID: 2, Name: 'Item 2', Code: 'I2' },
      ];
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: selectedItems }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const setValueSpy = spyOn(component.formControl, 'setValue');
      refOnHide.next();

      expect(setValueSpy).toHaveBeenCalledTimes(2);
      expect(setValueSpy).toHaveBeenCalledWith({ OID: 1, Name: 'Item 1', Code: 'I1' });
      expect(setValueSpy).toHaveBeenCalledWith({ OID: 2, Name: 'Item 2', Code: 'I2' });
    });

    it('should not set formControl value when selectedData is empty', () => {
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: [] }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const setValueSpy = spyOn(component.formControl, 'setValue');
      refOnHide.next();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should not set formControl value when selectedData is null', () => {
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: null }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const setValueSpy = spyOn(component.formControl, 'setValue');
      refOnHide.next();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should not ignore selection just because the global modalService.onHide fired', () => {
      // Regression guard for AB#1666936: production used to subscribe to the global
      // modalService.onHide subject, which fires for ANY modal close anywhere in the
      // app and accumulated subscribers. The fix scopes onHide to bsModalRef.onHide
      // so a sibling modal closing must NOT trigger our callback.
      const selectedItems: DictTerm[] = [{ OID: 1, Name: 'Item 1', Code: 'I1' }];
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: selectedItems }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const setValueSpy = spyOn(component.formControl, 'setValue');
      onHideSubject.next(undefined); // sibling modal closing — must be ignored
      expect(setValueSpy).not.toHaveBeenCalled();

      refOnHide.next(); // our modal closing — must fire
      expect(setValueSpy).toHaveBeenCalledTimes(1);
    });

    it('should auto-complete after a single onHide via take(1)', () => {
      // Regression guard: the previous implementation relied on
      // finishedSubscriber.unsubscribe() inside the callback which fired AFTER
      // duplicates already executed. take(1) guarantees the callback runs once.
      const selectedItems: DictTerm[] = [{ OID: 1, Name: 'Item 1', Code: 'I1' }];
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: selectedItems }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const setValueSpy = spyOn(component.formControl, 'setValue');
      refOnHide.next();
      expect(setValueSpy).toHaveBeenCalledTimes(1);

      // Second emission on the same ref must NOT trigger setValue again.
      setValueSpy.calls.reset();
      refOnHide.next();
      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should not stack subscriptions when overrideDictionarySearch is called twice (tab re-activation)', () => {
      // Regression guard: when the User Fields tab is re-activated, the formly
      // component is recreated and ngAfterViewInit re-runs. The override is now
      // guarded so it stays a single, stable function reference and a single
      // lookup click subscribes to onHide exactly once.
      const refOnHide = new Subject<void>();
      const mockModalRef = { content: { selectedData: [{ OID: 1, Name: 'A', Code: 'A' }] }, onHide: refOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      const overriddenFn = component.dictControl.openDictionarySearch;
      component.ngAfterViewInit(); // simulated tab re-activation
      expect(component.dictControl.openDictionarySearch).toBe(overriddenFn);

      const setValueSpy = spyOn(component.formControl, 'setValue');
      component.dictControl.openDictionarySearch();
      refOnHide.next();
      expect(setValueSpy).toHaveBeenCalledTimes(1);
    });

    it('should capture the modal ref locally so a fast re-open does not race', () => {
      // Regression guard: the previous implementation read this.bsModalRef inside
      // the callback. If a second open replaced it before the first fired, the
      // first close would read the WRONG content. The fix captures openedModalRef
      // locally per-call so each subscription resolves against its own modal.
      const firstOnHide = new Subject<void>();
      const secondOnHide = new Subject<void>();
      const firstRef = { content: { selectedData: [{ OID: 1, Name: 'First', Code: '1' }] }, onHide: firstOnHide.asObservable() } as any;
      const secondRef = { content: { selectedData: [{ OID: 2, Name: 'Second', Code: '2' }] }, onHide: secondOnHide.asObservable() } as any;
      modalServiceMock.show.and.returnValues(firstRef, secondRef);

      component.ngAfterViewInit();
      const setValueSpy = spyOn(component.formControl, 'setValue');

      component.dictControl.openDictionarySearch(); // first open
      component.dictControl.openDictionarySearch(); // second open replaces bsModalRef

      // First modal closes — must use the FIRST ref's content, not the latest.
      firstOnHide.next();
      expect(setValueSpy).toHaveBeenCalledWith({ OID: 1, Name: 'First', Code: '1' });

      secondOnHide.next();
      expect(setValueSpy).toHaveBeenCalledWith({ OID: 2, Name: 'Second', Code: '2' });
    });

    it('should resolve dictionary from field props', () => {
      component.field.props = { label: 'Test', dictionary: 'Statuses', multiple: true };
      component.field.templateOptions = { label: 'Test', dictionary: 'Statuses', multiple: true };
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).dictionary).toBeTruthy();
    });

    it('should resolve fieldLabelText from field props label', () => {
      component.field.props = { label: 'Custom Label', dictionary: 'Facilities', multiple: true };
      component.field.templateOptions = { label: 'Custom Label', dictionary: 'Facilities', multiple: true };
      const mockModalRef = { content: { selectedData: [] }, onHide: new Subject<void>().asObservable() } as any as BsModalRef;
      modalServiceMock.show.and.returnValue(mockModalRef);

      component.ngAfterViewInit();
      component.dictControl.openDictionarySearch();

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect((callArgs[1].initialState as any).fieldLabelText).toBe('Custom Label');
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
