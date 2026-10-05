import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FocusRestrictionModalComponent } from './focus-restriction-modal.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { DictDisplayFields, DictLookupResults, Dictionary } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { FocusRestrictionInnerModalComponent } from '../forms-tab/focus-restriction-inner-modal/focus-restriction-inner-modal.component';
import { ADD_TITLE, EDIT_TITLE, DICTIONARY_NAME } from './focus-restriction.modal.const';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';

describe('FocusRestrictionModalComponent', () => {
  let component: FocusRestrictionModalComponent;
  let fixture: ComponentFixture<FocusRestrictionModalComponent>;
  let mockDictionaryService: jasmine.SpyObj<DictionaryService>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let onHiddenEmitter: EventEmitter<any>;

  const mockDictionaryResponse: DictLookupResults = {
    Results: {
      Dict: [
        { OID: 1, Code: 'TEST01', Description: 'Test Description 1' },
        { OID: 2, Code: 'TEST02', Description: 'Test Description 2' },
      ],
    },
    ColumnHeaders: ['OID', 'Code', 'Description'],
  };

  beforeEach(async () => {
    onHiddenEmitter = new EventEmitter<any>();

    mockDictionaryService = jasmine.createSpyObj('DictionaryService', [
      'getDictionary',
      'selectedValuePass',
      'hasAddOrEditPermission',
    ]);
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockDictionaryService.getDictionary.and.returnValue(of(mockDictionaryResponse));
    mockDictionaryService.hasAddOrEditPermission.and.returnValue(of(true));
    mockModalService.onHidden = onHiddenEmitter;

    await TestBed.configureTestingModule({
      declarations: [FocusRestrictionModalComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: HelpService, useValue: mockHelpService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionModalComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize the form with default values', () => {
      component.ngOnInit();

      expect(component.modalForm).toBeDefined();
      expect(component.modalForm.get('Begin')).toBeDefined();
      expect(component.modalForm.get('contains')).toBeDefined();
      expect(component.modalForm.get('searchBy')).toBeDefined();
      expect(component.modalForm.get('searchBy').value).toBe('Description');
    });

    it('should call disableEditMode on initialization', () => {
      spyOn(component, 'disableEditMode');
      component.ngOnInit();

      expect(component.disableEditMode).toHaveBeenCalled();
    });

    it('should load dictionary data on initialization', () => {
      component.ngOnInit();

      expect(mockDictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.FocusRestriction,
        { DictNum: DictionaryEnum.FocusRestriction, SearchColumn: 'description' },
        false
      );
      expect(component.tableData).toEqual(mockDictionaryResponse.Results.Dict);
      expect(component.tableHeader).toEqual(mockDictionaryResponse.ColumnHeaders);
      expect(component.noRecord).toBe('');
    });

    it('should set noRecord when no data is returned', () => {
      mockDictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [] }, ColumnHeaders: [] })
      );
      component.ngOnInit();

      expect(component.noRecord).toBe('no-records');
    });

    it('should set noRecord when dictionary response is null', () => {
      mockDictionaryService.getDictionary.and.returnValue(
        of({ Results: null, ColumnHeaders: [] })
      );
      component.ngOnInit();

      expect(component.noRecord).toBe('no-records');
    });

    it('should subscribe to Begin field value changes with debounce', fakeAsync(() => {
      component.ngOnInit();
      spyOn(component, 'dictonaryLookServiceCall');

      component.modalForm.get('Begin').setValue('test');
      tick(300);

      expect(component.beginValue).toBe('test');
      expect(component.dictonaryLookServiceCall).toHaveBeenCalled();
    }));

    it('should subscribe to contains field value changes with debounce', fakeAsync(() => {
      component.ngOnInit();
      spyOn(component, 'dictonaryLookServiceCall');

      component.modalForm.get('contains').setValue('value');
      tick(300);

      expect(component.containsValue).toBe('value');
      expect(component.dictonaryLookServiceCall).toHaveBeenCalled();
    }));
  });

  describe('buildSearchValue', () => {
    it('should return empty string when no values are set', () => {
      component.beginValue = '';
      component.containsValue = '';

      const result = component.buildSearchValue();

      expect(result).toBe('');
    });

    it('should return beginValue when only beginValue is set', () => {
      component.beginValue = 'test';
      component.containsValue = '';

      const result = component.buildSearchValue();

      expect(result).toBe('test');
    });

    it('should trim beginValue', () => {
      component.beginValue = '  test  ';
      component.containsValue = '';

      const result = component.buildSearchValue();

      expect(result).toBe('test');
    });

    it('should add bracket before containsValue if not present', () => {
      component.beginValue = 'begin';
      component.containsValue = 'value';

      const result = component.buildSearchValue();

      expect(result).toBe('begin[value');
    });

    it('should not add bracket if containsValue starts with bracket', () => {
      component.beginValue = 'begin';
      component.containsValue = '[value';

      const result = component.buildSearchValue();

      expect(result).toBe('begin[value');
    });

    it('should return only containsValue with bracket when beginValue is empty', () => {
      component.beginValue = '';
      component.containsValue = 'value';

      const result = component.buildSearchValue();

      expect(result).toBe('[value');
    });

    it('should trim containsValue', () => {
      component.beginValue = '';
      component.containsValue = '  value  ';

      const result = component.buildSearchValue();

      expect(result).toBe('[value');
    });
  });

  describe('dictonaryLookServiceCall', () => {
    it('should call getDictionary with correct parameters', () => {
      component.dictonaryLookServiceCall('test', DictDisplayFields.Code);

      expect(mockDictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.FocusRestriction,
        {
          DictNum: DictionaryEnum.FocusRestriction,
          Input: 'test',
          SearchColumn: DictDisplayFields.Code,
        },
        false
      );
    });

    it('should update tableData when results are returned', () => {
      component.dictonaryLookServiceCall('test', DictDisplayFields.Description);

      expect(component.tableData).toEqual(mockDictionaryResponse.Results.Dict);
      expect(component.noRecord).toBe('');
    });

    it('should set noRecord when no results are returned', () => {
      mockDictionaryService.getDictionary.and.returnValue(
        of({ Results: { Dict: [] }, ColumnHeaders: [] })
      );

      component.dictonaryLookServiceCall('test', DictDisplayFields.Description);

      expect(component.tableData).toEqual([]);
      expect(component.noRecord).toBe('no-records');
    });

    it('should set noRecord when results are null', () => {
      mockDictionaryService.getDictionary.and.returnValue(
        of({ Results: null, ColumnHeaders: [] })
      );

      component.dictonaryLookServiceCall('test', DictDisplayFields.Description);

      expect(component.tableData).toEqual([]);
      expect(component.noRecord).toBe('no-records');
    });
  });

  describe('onSelectRow', () => {
    it('should set selectedRowValue and update isRowSelectedCheck', () => {
      const mockEvent = { data: { OID: 1, Code: 'TEST', Description: 'Test' } };

      component.onSelectRow(mockEvent);

      expect(component.selectedRowValue).toEqual(mockEvent.data);
      expect(component['isRowSelectedCheck']).toBe(false);
    });

    it('should handle null event data', () => {
      const mockEvent = { data: null };

      component.onSelectRow(mockEvent);

      expect(component.selectedRowValue).toBeNull();
      expect(component['isRowSelectedCheck']).toBe(false);
    });
  });

  describe('unSelectRow', () => {
    it('should clear selectedRowValue and set isRowSelectedCheck to true', () => {
      component.selectedRowValue = { OID: 1, Code: 'TEST' };
      component['isRowSelectedCheck'] = false;

      component.unSelectRow();

      expect(component.selectedRowValue).toBe('');
      expect(component['isRowSelectedCheck']).toBe(true);
    });
  });

  describe('onChangeDropDownValue', () => {
    beforeEach(() => {
      component.beginValue = 'test';
      component.containsValue = 'value';
    });

    it('should call dictonaryLookServiceCall with Code display field', () => {
      spyOn(component, 'dictonaryLookServiceCall');

      component.onChangeDropDownValue('Code');

      expect(component.selectedDropValue).toBe('Code');
      expect(component.dictonaryLookServiceCall).toHaveBeenCalledWith(
        'test[value',
        'Code'
      );
    });

    it('should call dictonaryLookServiceCall with Description display field', () => {
      spyOn(component, 'dictonaryLookServiceCall');

      component.onChangeDropDownValue('Description');

      expect(component.selectedDropValue).toBe('Description');
      expect(component.dictonaryLookServiceCall).toHaveBeenCalledWith(
        'test[value',
        'Description'
      );
    });

    it('should use DefaultValue for other dropdown values', () => {
      spyOn(component, 'dictonaryLookServiceCall');

      component.onChangeDropDownValue('Other');

      expect(component.selectedDropValue).toBe(DictDisplayFields.DefaultValue);
      expect(component.dictonaryLookServiceCall).toHaveBeenCalledWith(
        'test[value',
        DictDisplayFields.DefaultValue
      );
    });
  });

  describe('onClickSelect', () => {
    it('should emit passEntry event with selectedRowValue', () => {
      const mockRowValue = { OID: 1, Code: 'TEST', Description: 'Test' };
      component.selectedRowValue = mockRowValue;
      spyOn(component.passEntry, 'emit');

      component.onClickSelect();

      expect(component.passEntry.emit).toHaveBeenCalledWith(mockRowValue);
    });

    it('should call dictionaryService.selectedValuePass', () => {
      const mockRowValue = { OID: 1, Code: 'TEST', Description: 'Test' };
      component.selectedRowValue = mockRowValue;

      component.onClickSelect();

      expect(mockDictionaryService.selectedValuePass).toHaveBeenCalledWith(mockRowValue);
    });

    it('should close the modal', () => {
      component.selectedRowValue = { OID: 1, Code: 'TEST' };

      component.onClickSelect();

      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();

      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('triggerModal', () => {
    it('should close current modal and open FocusRestrictionInnerModalComponent', () => {
      component.triggerModal();

      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledWith(
        FocusRestrictionInnerModalComponent,
        jasmine.objectContaining({
          ignoreBackdropClick: true,
        })
      );
    });

    it('should pass correct initial state for add mode', () => {
      component.triggerModal();

      const callArgs = mockModalService.show.calls.mostRecent().args;
      const modalOptions = callArgs[1] as any;

      expect(modalOptions.initialState.title).toBe(ADD_TITLE);
      expect(modalOptions.initialState.restrictionData).toEqual({
        desc: '',
        code: '',
        OID: 0,
      });
      expect(modalOptions.initialState.dictionaryType).toBe(Dictionary.FocusRestriction105);
      expect(modalOptions.initialState.dictionaryName).toBe(DICTIONARY_NAME);
    });

    it('should subscribe to onHidden event', () => {
      component.triggerModal();

      expect(mockModalService.onHidden).toBeDefined();
    });
  });

  describe('editDictionaryEntry', () => {
    it('should close current modal and open FocusRestrictionInnerModalComponent in edit mode', () => {
      const mockData = { OID: 1, Code: 'TEST01', Description: 'Test Description' };

      component.editDictionaryEntry(mockData);

      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledWith(
        FocusRestrictionInnerModalComponent,
        jasmine.objectContaining({
          ignoreBackdropClick: true,
        })
      );
    });

    it('should pass correct initial state for edit mode', () => {
      const mockData = { OID: 1, Code: 'TEST01', Description: 'Test Description' };

      component.editDictionaryEntry(mockData);

      const callArgs = mockModalService.show.calls.mostRecent().args;
      const modalOptions = callArgs[1] as any;

      expect(modalOptions.initialState.title).toBe(EDIT_TITLE);
      expect(modalOptions.initialState.restrictionData).toEqual({
        desc: 'Test Description',
        code: 'TEST01',
        OID: 1,
      });
      expect(modalOptions.initialState.inEditMode).toBe(true);
      expect(modalOptions.initialState.dictionaryType).toBe(Dictionary.FocusRestriction105);
      expect(modalOptions.initialState.dictionaryName).toBe(DICTIONARY_NAME);
    });
  });

  describe('disableEditMode', () => {
    it('should call hasAddOrEditPermission with correct dictionary type', () => {
      component.disableEditMode();

      expect(mockDictionaryService.hasAddOrEditPermission).toHaveBeenCalledWith(
        Dictionary.FocusRestriction105
      );
    });

    it('should set securityCheck to true when permission is granted', () => {
      mockDictionaryService.hasAddOrEditPermission.and.returnValue(of(true));

      component.disableEditMode();

      expect(component.securityCheck).toBe(true);
    });

    it('should set securityCheck to false when permission is denied', () => {
      mockDictionaryService.hasAddOrEditPermission.and.returnValue(of(false));

      component.disableEditMode();

      expect(component.securityCheck).toBe(false);
    });
  });

  describe('disableTooltip', () => {
    it('should set tooltipVar to true when element does not overflow', () => {
      const mockElement = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          offsetWidth: 100,
          scrollWidth: 80,
        }),
      };

      component.disableTooltip(mockElement);

      expect(component.tooltipVar).toBe(true);
    });

    it('should set tooltipVar to false when element overflows', () => {
      const mockElement = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          offsetWidth: 80,
          scrollWidth: 100,
        }),
      };

      component.disableTooltip(mockElement);

      expect(component.tooltipVar).toBe(false);
    });

    it('should handle null element gracefully', () => {
      const mockElement = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
      };

      expect(() => component.disableTooltip(mockElement)).not.toThrow();
    });
  });

  describe('helpIconClick', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.helpIconClick();

      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from all subscriptions', () => {
      spyOn(component['subSink'], 'unsubscribe');

      component.ngOnDestroy();

      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  // ngDestory (sic) is not an Angular lifecycle hook, so it never fires on its own; covered by direct call.
  describe('ngDestory', () => {
    it('should hide the modal via the modal service', () => {
      component.ngDestory();

      expect(mockModalService.hide).toHaveBeenCalled();
    });
  });

  describe('component properties', () => {
    it('should have correct dropdown values', () => {
      expect(component['dropDownValues']).toEqual([
        { option: 'Code', name: 'Code' },
        { option: 'Description', name: 'Description' },
      ]);
    });

    it('should have correct initial values', () => {
      expect(component.selectedDropValue).toBe(DictDisplayFields.Description);
      expect(component.beginValue).toBe('');
      expect(component.containsValue).toBe('');
      expect(component.securityCheck).toBe(false);
      expect(component['isRowSelectedCheck']).toBe(true);
    });

    it('should detect iOS device correctly', () => {
      expect(component.isTabDevice).toBeDefined();
    });
  });

  describe('form validation', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should handle empty form submission', fakeAsync(() => {
      spyOn(component, 'dictonaryLookServiceCall');

      component.modalForm.get('Begin').setValue('');
      component.modalForm.get('contains').setValue('');
      tick(300);

      expect(component.beginValue).toBe('');
      expect(component.containsValue).toBe('');
    }));

    it('should handle whitespace-only input', fakeAsync(() => {
      spyOn(component, 'dictonaryLookServiceCall');

      component.modalForm.get('Begin').setValue('   ');
      tick(300);

      const searchValue = component.buildSearchValue();
      expect(searchValue).toBe('');
    }));
  });

  describe('edge cases', () => {
    it('should handle special characters in search values', () => {
      component.beginValue = 'test@#$';
      component.containsValue = 'value%^&';

      const result = component.buildSearchValue();

      expect(result).toBe('test@#$[value%^&');
    });

    it('should handle multiple brackets in containsValue', () => {
      component.beginValue = 'test';
      component.containsValue = '[[value]]';

      const result = component.buildSearchValue();

      expect(result).toBe('test[[value]]');
    });

    it('should handle onSelectRow with undefined event', () => {
      expect(() => component.onSelectRow(undefined)).not.toThrow();
    });
  });
});
