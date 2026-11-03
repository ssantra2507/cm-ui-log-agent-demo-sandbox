import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FocusRestrictionFieldComponent } from './focus-restriction-field.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FormDefinitionComponent } from '../../formdefinition/form-definition.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

describe('FocusRestrictionFieldComponent', () => {
  let component: FocusRestrictionFieldComponent;
  let fixture: ComponentFixture<FocusRestrictionFieldComponent>;
  let dictionaryService: DictionaryService;
  let formDefinitionService: FormDefinitionService;
  let focusOutSubject: Subject<void>;

  const mockDictionaryResponse = {
    Results: {
      Dict: [
        {
          Code: 'CODE1',
          Description: 'Description 1',
          DisplayValue: 'Display Value 1',
          OID: 1,
        },
        {
          Code: 'CODE2',
          Description: 'Description 2',
          DisplayValue: 'Display Value 2 - This is a very long description',
          OID: 2,
        },
      ],
    },
    ColumnHeaders: ['Code', 'Description'],
    ColumnWidths: [100, 200],
    Title: 'Focus Restriction',
  };

  beforeEach(async () => {
    focusOutSubject = new Subject<void>();

    const dictionaryServiceStub = {
      getfocusOutObs: jasmine.createSpy('getfocusOutObs').and.returnValue(focusOutSubject.asObservable()),
      getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(mockDictionaryResponse)),
    };

    const formDefinitionServiceStub = jasmine.createSpyObj('FormDefinitionService', ['someMethod']);
    const formDefinitionComponentStub = jasmine.createSpyObj('FormDefinitionComponent', ['someMethod']);

    await TestBed.configureTestingModule({
      declarations: [FocusRestrictionFieldComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule, TooltipModule.forRoot()],
      providers: [
        { provide: DictionaryService, useValue: dictionaryServiceStub },
        { provide: FormDefinitionService, useValue: formDefinitionServiceStub },
        { provide: FormDefinitionComponent, useValue: formDefinitionComponentStub },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    dictionaryService = TestBed.inject(DictionaryService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fixture = TestBed.createComponent(FocusRestrictionFieldComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component.focusRestrictionValue).toBe('');
      expect(component['listDisable']).toBe(false);
      expect(component['closeIcon']).toBe(false);
      expect(component.tooltipVar).toBe(false);
      expect(component.tableValues).toEqual([]);
    });

    it('should detect iOS device on initialization', () => {
      expect(component.isTabDevice).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should initialize focusModal form group', () => {
      component.focusRestrictionValue = 'test value';
      component.ngOnInit();

      expect(component['focusModal']).toBeDefined();
      expect(component['focusModal'].get('focusRestricationField')).toBeDefined();
      expect(component['focusModal'].get('focusRestricationField').value).toBe('test value');
    });

    it('should subscribe to getfocusOutObs and set listDisable to false', () => {
      component.ngOnInit();

      component['listDisable'] = true;
      focusOutSubject.next();

      expect(component['listDisable']).toBe(false);
    });

    it('should call dictionary service when form value changes', fakeAsync(() => {
      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    }));

    it('should populate tableValues when dictionary returns results', fakeAsync(() => {
      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component['listDisable']).toBe(true);
      expect(component.tableValues.length).toBe(2);
      expect(component.tableValues[0].DisplayValue).toBe('Display Value 1');
      expect(component.tableValues[0].OID).toBe(1);
      expect(component.tableValues[0].Code).toBe('CODE1');
    }));

    it('should set isDisable flag based on DisplayValue length', fakeAsync(() => {
      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component.tableValues[0].isDisable).toBe(true); // length <= 21
      expect(component.tableValues[1].isDisable).toBe(false); // length > 21
    }));

    it('should emit null when form value is empty', fakeAsync(() => {
      spyOn(component.SelectedData, 'emit');
      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('');
      tick();

      expect(component.SelectedData.emit).toHaveBeenCalledWith(null);
    }));

    it('should handle empty dictionary results', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(
        of({ Results: { Dict: [] }, ColumnHeaders: [], ColumnWidths: [], Title: '' })
      );

      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component['listDisable']).toBe(false);
      expect(component.tableValues.length).toBe(0);
    }));
  });

  describe('ngOnChanges', () => {
    it('should set closeIcon to true when focusRestrictionValue is provided', () => {
      component.focusRestrictionValue = 'test value';
      component.ngOnChanges();

      expect(component['closeIcon']).toBe(true);
    });

    it('should not set closeIcon when focusRestrictionValue is empty', () => {
      component.focusRestrictionValue = '';
      component['closeIcon'] = false;
      component.ngOnChanges();

      expect(component['closeIcon']).toBe(false);
    });

    it('should not set closeIcon when focusRestrictionValue is null', () => {
      component.focusRestrictionValue = null;
      component['closeIcon'] = false;
      component.ngOnChanges();

      expect(component['closeIcon']).toBe(false);
    });

    it('should disable an enabled field when disabled is true', () => {
      component['focusModal'] = new FormGroup({ focusRestricationField: new FormControl('') });
      component.disabled = true;
      component.ngOnChanges();

      expect(component['focusModal'].get('focusRestricationField').disabled).toBe(true);
    });

    it('should enable a disabled field when disabled is false', () => {
      component['focusModal'] = new FormGroup({ focusRestricationField: new FormControl({ value: '', disabled: true }) });
      component.disabled = false;
      component.ngOnChanges();

      expect(component['focusModal'].get('focusRestricationField').enabled).toBe(true);
    });

    it('should leave the field untouched when its state already matches', () => {
      component['focusModal'] = new FormGroup({ focusRestricationField: new FormControl({ value: '', disabled: true }) });
      component.disabled = true;
      component.ngOnChanges();
      expect(component['focusModal'].get('focusRestricationField').disabled).toBe(true);

      component['focusModal'].get('focusRestricationField').enable();
      component.disabled = false;
      component.ngOnChanges();
      expect(component['focusModal'].get('focusRestricationField').enabled).toBe(true);
    });

    it('should not throw when focusModal is not built yet', () => {
      component['focusModal'] = undefined;
      component.disabled = true;
      expect(() => component.ngOnChanges()).not.toThrow();
      component.disabled = false;
      expect(() => component.ngOnChanges()).not.toThrow();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from all subscriptions', () => {
      component.ngOnInit();
      spyOn(component['subSink'], 'unsubscribe');

      component.ngOnDestroy();

      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('focusOut', () => {
    it('should set listDisable to false', () => {
      component['listDisable'] = true;

      component.focusOut();

      expect(component['listDisable']).toBe(false);
    });
  });

  describe('close', () => {
    it('should reset closeIcon to false', () => {
      component.ngOnInit();
      component['closeIcon'] = true;

      component.close();

      expect(component['closeIcon']).toBe(false);
    });

    it('should clear the form value and emit a null selection', () => {
      component.ngOnInit();
      component['focusModal'].patchValue({ focusRestricationField: 'test value' }, { emitEvent: false });
      spyOn(component.SelectedData, 'emit');
      spyOn(component, 'dictonaryLookServiceCall');

      component.close();

      expect(component['focusModal'].get('focusRestricationField').value).toBe('');
      expect(component.focusRestrictionValue).toBe('');
      expect(component.SelectedData.emit).toHaveBeenCalledWith(null);
      expect(component.dictonaryLookServiceCall).not.toHaveBeenCalled();
    });
  });

  describe('onClickFocusRestriction', () => {
    it('should emit ClickFocusRestrictionText event', () => {
      spyOn(component.ClickFocusRestrictionText, 'emit');

      component.onClickFocusRestriction();

      expect(component.ClickFocusRestrictionText.emit).toHaveBeenCalled();
    });

    it('should not emit when disabled', () => {
      spyOn(component.ClickFocusRestrictionText, 'emit');
      component.disabled = true;

      component.onClickFocusRestriction();

      expect(component.ClickFocusRestrictionText.emit).not.toHaveBeenCalled();
    });
  });

  describe('dictonaryLookServiceCall', () => {
    it('should call dictionaryService.getDictionary with correct parameters', () => {
      const inputValue = '[test';
      const displayFields = 'Description' as any;

      component.dictonaryLookServiceCall(inputValue, displayFields);

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          DisplayFields: displayFields,
          SearchColumn: 'Both',
        },
        false
      );
    });

    it('should call dictionaryService.getDictionary without displayFields', () => {
      const inputValue = '[test';

      component.dictonaryLookServiceCall(inputValue);

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: inputValue,
          DisplayFields: undefined,
          SearchColumn: 'Both',
        },
        false
      );
    });

    it('should return observable from dictionaryService', () => {
      const result = component.dictonaryLookServiceCall('[test');

      expect(result).toBeDefined();
      result.subscribe((data) => {
        expect(data).toEqual(mockDictionaryResponse);
      });
    });
  });

  describe('selectRow', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should set listDisable to false', fakeAsync(() => {
      component['listDisable'] = true;
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();
      component['focusModal'] = component['focusModal'];

      component.selectRow(row);

      expect(component['listDisable']).toBe(false);
    }));

    it('should set closeIcon to true', fakeAsync(() => {
      component['closeIcon'] = false;
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component['closeIcon']).toBe(true);
    }));

    it('should clear tableData', fakeAsync(() => {
      component.tableData = mockDictionaryResponse.Results.Dict as any;
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component.tableData.length).toBe(0);
    }));

    it('should update focusRestrictionValue', fakeAsync(() => {
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component.focusRestrictionValue).toBe('Test Value');
    }));

    it('should update form value', fakeAsync(() => {
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component['focusModal'].get('focusRestricationField').value).toBe('Test Value');
    }));

    it('should emit SelectedData event with row data', fakeAsync(() => {
      spyOn(component.SelectedData, 'emit');
      const row = { DisplayValue: 'Test Value', OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component.SelectedData.emit).toHaveBeenCalledWith(row as any);
    }));

    it('should handle row with null DisplayValue', fakeAsync(() => {
      const row = { DisplayValue: null, OID: 1, Code: 'CODE1' };

      // Unsubscribe to prevent valueChanges from triggering
      component.ngOnDestroy();

      component.selectRow(row);

      expect(component.focusRestrictionValue).toBeNull();
      expect(component['focusModal'].get('focusRestricationField').value).toBeNull();
    }));
  });

  describe('noRecordSelection', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should reset focusRestrictionValue to empty string', () => {
      component.focusRestrictionValue = 'test value';

      component.noRecordSelection();

      expect(component.focusRestrictionValue).toBe('');
    });

    it('should reset form value to empty string', () => {
      component['focusModal'].patchValue({ focusRestricationField: 'test value' });

      component.noRecordSelection();

      expect(component['focusModal'].get('focusRestricationField').value).toBe('');
    });
  });

  describe('disableTooltip', () => {
    let mockElementRef: HTMLElement;

    beforeEach(() => {
      mockElementRef = document.createElement('div');
    });

    it('should set tooltipVar to true when element width >= scroll width and dropdownStatus is false', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('focus-restriction-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 80, writable: false });
      mockElementRef.appendChild(inputElement);

      component.disableTooltip('.focus-restriction-input', mockElementRef, false);

      expect(component.tooltipVar).toBe(true);
    });

    it('should set tooltipVar to false when element width < scroll width and dropdownStatus is false', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('focus-restriction-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 80, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 100, writable: false });
      mockElementRef.appendChild(inputElement);

      component.disableTooltip('.focus-restriction-input', mockElementRef, false);

      expect(component.tooltipVar).toBe(false);
    });

    it('should check both elements when dropdownStatus is true', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('focus-restriction-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 80, writable: false });
      mockElementRef.appendChild(inputElement);

      const dropdownList = document.createElement('div');
      dropdownList.classList.add('drop-down-list');
      const oidWrapper = document.createElement('div');
      oidWrapper.classList.add('oid-wrapper');
      Object.defineProperty(oidWrapper, 'offsetWidth', { value: 150, writable: false });
      Object.defineProperty(oidWrapper, 'scrollWidth', { value: 120, writable: false });
      dropdownList.appendChild(oidWrapper);
      mockElementRef.appendChild(dropdownList);

      component.disableTooltip('.focus-restriction-input', mockElementRef, true);

      expect(component.tooltipVar).toBe(true);
    });

    it('should set tooltipVar to false when dropdown element width < scroll width', () => {
      const inputElement = document.createElement('input');
      inputElement.classList.add('focus-restriction-input');
      Object.defineProperty(inputElement, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(inputElement, 'scrollWidth', { value: 80, writable: false });
      mockElementRef.appendChild(inputElement);

      const dropdownList = document.createElement('div');
      dropdownList.classList.add('drop-down-list');
      const oidWrapper = document.createElement('div');
      oidWrapper.classList.add('oid-wrapper');
      Object.defineProperty(oidWrapper, 'offsetWidth', { value: 100, writable: false });
      Object.defineProperty(oidWrapper, 'scrollWidth', { value: 150, writable: false });
      dropdownList.appendChild(oidWrapper);
      mockElementRef.appendChild(dropdownList);

      component.disableTooltip('.focus-restriction-input', mockElementRef, true);

      expect(component.tooltipVar).toBe(false);
    });

    it('should handle null element reference', () => {
      component.disableTooltip('.focus-restriction-input', null, false);

      expect(component.tooltipVar).toBe(false);
    });

    it('should handle missing selector element', () => {
      component.disableTooltip('.non-existent-selector', mockElementRef, false);

      expect(component.tooltipVar).toBe(false);
    });
  });

  describe('Input and Output properties', () => {
    it('should accept focusRestrictionValue as input', () => {
      component.focusRestrictionValue = 'input value';

      expect(component.focusRestrictionValue).toBe('input value');
    });

    it('should accept focusRestrictionDropdown as input', () => {
      component.focusRestrictionDropdown = true;

      expect(component.focusRestrictionDropdown).toBe(true);
    });

    it('should have ClickFocusRestrictionText as EventEmitter', () => {
      expect(component.ClickFocusRestrictionText).toBeInstanceOf(EventEmitter);
    });

    it('should have SelectedData as EventEmitter', () => {
      expect(component.SelectedData).toBeInstanceOf(EventEmitter);
    });
  });

  describe('Edge Cases', () => {
    it('should handle undefined dictionary response', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of(undefined));

      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component.tableValues.length).toBe(0);
    }));

    it('should handle null dictionary response', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(of(null));

      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component.tableValues.length).toBe(0);
    }));

    it('should handle dictionary response with null Dict', fakeAsync(() => {
      (dictionaryService.getDictionary as jasmine.Spy).and.returnValue(
        of({ Results: { Dict: null }, ColumnHeaders: [], ColumnWidths: [], Title: '' })
      );

      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('test');
      tick();

      expect(component['listDisable']).toBe(false);
    }));

    it('should handle form value change with special characters', fakeAsync(() => {
      component.ngOnInit();
      tick();

      component['focusModal'].get('focusRestricationField').setValue('[test@#$%]');
      tick();

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.FocusRestriction,
        jasmine.objectContaining({
          Input: jasmine.stringContaining('['),
        }),
        false
      );
    }));

    it('should properly clean up on multiple ngOnInit calls', () => {
      component.ngOnInit();
      const firstForm = component['focusModal'];

      component.ngOnInit();
      const secondForm = component['focusModal'];

      expect(secondForm).not.toBe(firstForm);
      expect(component['focusModal']).toBeDefined();
    });
  });
});
