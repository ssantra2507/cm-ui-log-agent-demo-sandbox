import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DatatableTypeComponent } from './grid-type.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { DomSanitizer } from '@angular/platform-browser';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('DatatableTypeComponent', () => {
  let component: DatatableTypeComponent;
  let fixture: ComponentFixture<DatatableTypeComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;
  let gridVisibilitySubject: Subject<any>;

  function buildFieldConfig(): any {
    const fa = new UntypedFormArray([]);
    const fb = new UntypedFormBuilder();
    // Add one row
    const row = fb.group({ col1: '', col2: '' });
    fa.push(row);

    const templateOpts = {
      label: 'Test Grid',
      required: false,
      columns: [
        { name: 'Column 1', prop: 'col1', width: 150 },
        { name: 'Column 2', prop: 'col2', width: 200 },
      ],
      rowHeight: 35,
      footerHeight: 40,
      scrollbarH: true,
      reorderable: true,
    };

    return {
      key: 'testGrid',
      formControl: fa,
      fieldGroup: [
        {
          fieldGroup: [
            { key: 'col1', templateOptions: {} },
            { key: 'col2', templateOptions: {} },
          ],
        },
      ],
      fieldArray: {
        fieldGroup: [
          { key: 'col1' },
          { key: 'col2' },
        ],
      },
      templateOptions: templateOpts,
      props: templateOpts,
      data: {
        fieldID: 'testGrid',
        fieldType: 'Grid',
        fieldWidth: '500px',
        promptWidth: 'col-2',
        field: {
          Column: 0,
          Prompt: 'Test Grid',
          Fields: [
            { Name: 'Column 1', Type: 'TextSingle', Mandatory: false },
            { Name: 'Column 2', Type: 'Numeric', Mandatory: false },
          ],
        },
        isInquiry: false,
        gridFields: ['col1', 'col2'],
        model: {
          isMandatory: new Map(),
          invalidGrids: [],
          invalidMultiDictControls: [],
        },
      },
    };
  }

  beforeEach(waitForAsync(() => {
    gridVisibilitySubject = new Subject<any>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: of(''),
      isGridFieldVisibilityChange$: gridVisibilitySubject.asObservable(),
      canCheckGridValidations: false,
      gridNewRowFields: null,
      setGridControls: jasmine.createSpy('setGridControls'),
      setGridCurentRowIndex: jasmine.createSpy('setGridCurentRowIndex'),
      setGridTypeValidity: jasmine.createSpy('setGridTypeValidity'),
      setGridFieldsState: jasmine.createSpy('setGridFieldsState'),
      getGridFieldsState: jasmine.createSpy('getGridFieldsState').and.returnValue(undefined),
      processAppVarRuleByFieldId: jasmine.createSpy('processAppVarRuleByFieldId'),
      processRuleByAffectedFieldID: jasmine.createSpy('processRuleByAffectedFieldID'),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
        theModel: { isDisabled: new Map() },
      },
    };

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['showHideFieldRulesIcon']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustHtml']);
    mockSanitizer.bypassSecurityTrustHtml.and.returnValue('sanitized' as any);

    TestBed.configureTestingModule({
      declarations: [DatatableTypeComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: DomSanitizer, useValue: mockSanitizer },
        Utilities,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(DatatableTypeComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DatatableTypeComponent);
    component = fixture.componentInstance;
    component.field = buildFieldConfig();
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set fieldData from field.data', () => {
      component.ngOnInit();
      expect((component as any).fieldData).toBeDefined();
      expect((component as any).fieldData.fieldID).toBe('testGrid');
    });

    it('should call setGridControls and setGridCurentRowIndex', () => {
      component.ngOnInit();
      expect(mockRulesService.setGridControls).toHaveBeenCalledWith('testGrid');
      expect(mockRulesService.setGridCurentRowIndex).toHaveBeenCalledWith(0);
    });

    it('should set canCheckGridValidations to true', () => {
      component.ngOnInit();
      expect(mockRulesService.canCheckGridValidations).toBeTrue();
    });

    it('should replace br tags in column names', () => {
      component.field.templateOptions.columns[0].name = 'Column<br>1';
      component.ngOnInit();
      expect(component.field.templateOptions.columns[0].name).toBe('Column\n1');
    });

    it('should subscribe to validationDisplayStatus$', () => {
      component.ngOnInit();
      expect(() => mockRulesService.validationDisplayStatus$.next(true)).not.toThrow();
    });

    it('should subscribe to isGridFieldVisibilityChange$ for hidden action', () => {
      component.ngOnInit();
      const initialColCount = component.field.templateOptions.columns.length;
      gridVisibilitySubject.next({ gridId: 'testGrid', fieldId: 'col1', action: 'hidden', value: true });
      expect(component.field.templateOptions.columns.length).toBeLessThan(initialColCount);
    });

    it('should ignore isGridFieldVisibilityChange$ for different grid', () => {
      component.ngOnInit();
      const initialColCount = component.field.templateOptions.columns.length;
      gridVisibilitySubject.next({ gridId: 'otherGrid', fieldId: 'col1', action: 'hidden', value: true });
      expect(component.field.templateOptions.columns.length).toBe(initialColCount);
    });

    it('should add row when gridVisible action received and grid is empty', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      fa.clear();

      const addSpy = spyOn(component as any, 'addGridRow');

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      expect(addSpy).not.toHaveBeenCalled();

      tick(50);
      expect(addSpy).toHaveBeenCalled();
    }));

    it('should NOT add row when gridVisible received but grid has rows', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;

      const addSpy = spyOn(component as any, 'addGridRow');

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      tick(50);

      expect(addSpy).not.toHaveBeenCalled();
    }));

    it('should cancel previous timeout when gridVisible received twice', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      fa.clear();

      const addSpy = spyOn(component as any, 'addGridRow');

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      tick(25);

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      tick(25);
      expect(addSpy).not.toHaveBeenCalled();

      tick(25);
      expect(addSpy).toHaveBeenCalledTimes(1);
    }));

    it('should NOT add row when component destroyed before timeout', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      fa.clear();

      const addSpy = spyOn(component as any, 'addGridRow');

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      tick(25);

      component.ngOnDestroy();

      tick(50);

      expect(addSpy).not.toHaveBeenCalled();
    }));

    it('should catch error silently when addGridRow throws', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      fa.clear();

      spyOn(component as any, 'addGridRow').and.throwError('Test error');

      gridVisibilitySubject.next({
        gridId: 'testGrid',
        fieldId: 'testGrid',
        action: 'gridVisible',
        value: true
      });

      expect(() => tick(50)).not.toThrow();
    }));

    it('should call addGridRow when no controls exist and not inquiry', () => {
      (component.field.formControl as UntypedFormArray).clear();
      spyOn(component as any, 'addGridRow').and.callFake(() => {});
      component.ngOnInit();
      expect((component as any).addGridRow).toHaveBeenCalled();
    });

    it('should call addGridRow for inquiry mode when no controls', () => {
      (component.field as any).data.isInquiry = true;
      (component.field.formControl as UntypedFormArray).clear();
      spyOn(component as any, 'addGridRow').and.callFake(() => {});
      component.ngOnInit();
      expect((component as any).addGridRow).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe subSink and set canCheckGridValidations to false', () => {
      component.ngOnInit();
      const spy = spyOn(component.subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
      expect(mockRulesService.canCheckGridValidations).toBeFalse();
    });

    it('should set destroyed flag to true', () => {
      component.ngOnInit();
      component.ngOnDestroy();
      expect((component as any).destroyed).toBeTrue();
    });

    it('should clear gridVisibleTimeout on destroy', () => {
      component.ngOnInit();
      (component as any).gridVisibleTimeout = setTimeout(() => {}, 1000);
      spyOn(window, 'clearTimeout');

      component.ngOnDestroy();

      expect(window.clearTimeout).toHaveBeenCalled();
      expect((component as any).gridVisibleTimeout).toBeNull();
    });
  });

  describe('resetGridColumn', () => {
    it('should remove column when hidden is true and column exists', () => {
      component.ngOnInit();
      const initialLength = component.field.templateOptions.columns.length;
      component.resetGridColumn('col1', true);
      expect(component.field.templateOptions.columns.length).toBe(initialLength - 1);
    });

    it('should add column back when hidden is false and column is missing', () => {
      component.ngOnInit();
      component.resetGridColumn('col1', true);
      const afterRemove = component.field.templateOptions.columns.length;
      component.resetGridColumn('col1', false);
      expect(component.field.templateOptions.columns.length).toBe(afterRemove + 1);
    });

    it('should do nothing when hiding a column that does not exist', () => {
      component.ngOnInit();
      const initialLength = component.field.templateOptions.columns.length;
      component.resetGridColumn('nonexistent', true);
      expect(component.field.templateOptions.columns.length).toBe(initialLength);
    });
  });

  describe('getField', () => {
    it('should return the correct field for a given column and row', () => {
      component.ngOnInit();
      const result = component.getField(component.field, { prop: 'col1' } as any, 0);
      expect(result).toBeDefined();
      expect(result.key).toBe('col1');
    });

    it('should set rowIndex and gridId on templateOptions', () => {
      component.ngOnInit();
      const result = component.getField(component.field, { prop: 'col1' } as any, 0);
      expect(result.templateOptions.rowIndex).toBe(0);
      expect(result.templateOptions.gridId).toBe('testGrid');
    });
  });

  describe('hasRequiredError', () => {
    it('should return true when control has required error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      (fa.controls[0] as UntypedFormGroup).controls['col1'].setErrors({ required: true });
      expect(component.hasRequiredError({ prop: 'col1' } as any, 0)).toBeTrue();
    });

    it('should return false when control has no required error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      (fa.controls[0] as UntypedFormGroup).controls['col1'].setErrors(null);
      expect(component.hasRequiredError({ prop: 'col1' } as any, 0)).toBeFalse();
    });
  });

  describe('getGridWidth', () => {
    it('should return fieldWidth + px when defined', () => {
      component.ngOnInit();
      (component as any).fieldData.field.FieldWidth = 800;
      expect(component.getGridWidth()).toBe('800px');
    });

    it('should return 100% when FieldWidth is not defined', () => {
      component.ngOnInit();
      (component as any).fieldData.field.FieldWidth = undefined;
      expect(component.getGridWidth()).toBe('100%');
    });
  });

  describe('getColumnWidth', () => {
    it('should return column width when larger than minWidth', () => {
      component.ngOnInit();
      const col = { width: 300, field: { Type: 'TextSingle' } };
      expect(component.getColumnWidth(col)).toBe(300);
    });

    it('should return minWidth when column width is smaller', () => {
      component.ngOnInit();
      const col = { width: 50, field: { Type: 'TextSingle' } };
      expect(component.getColumnWidth(col)).toBe(200);
    });

    it('should add 6 for mandatory columns when header is true', () => {
      component.ngOnInit();
      const col = { width: 300, field: { Type: 'TextSingle', Mandatory: true } };
      expect(component.getColumnWidth(col, true)).toBe(306);
    });

    it('should return undefined when type is not in enum', () => {
      component.ngOnInit();
      const col = { width: 100, field: { Type: 'UnknownType' } };
      expect(component.getColumnWidth(col)).toBeUndefined();
    });

    it('should handle column with no field type', () => {
      component.ngOnInit();
      const col = { width: 200 };
      expect(component.getColumnWidth(col)).toBe(200);
    });
  });

  describe('clearItem', () => {
    it('should clear all fields in item', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.controls['col1'].setValue('test');
      row.controls['col2'].setValue('123');
      component.clearItem(row);
      expect(row.controls['col1'].value).toBe('');
      expect(row.controls['col2'].value).toBe('');
    });
  });

  describe('clearItemFields', () => {
    it('should clear only specified fields', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.controls['col1'].setValue('test');
      row.controls['col2'].setValue('123');
      component.clearItemFields(row, ['col1']);
      expect(row.controls['col1'].value).toBe('');
      expect(row.controls['col2'].value).toBe('123');
    });
  });

  describe('getJsonForComparison', () => {
    it('should return JSON string excluding dt- prefixed keys', () => {
      const value = { col1: 'test', col2: 'value', 'dt-field-time': '10:00' };
      const result = component.getJsonForComparison(value);
      expect(result).toContain('col1');
      expect(result).not.toContain('dt-field-time');
    });

    it('should replace "#" with null', () => {
      const value = { col1: '#' };
      const result = component.getJsonForComparison(value);
      expect(result).toContain('null');
    });
  });

  describe('sanitizeHtml', () => {
    it('should call bypassSecurityTrustHtml', () => {
      component.sanitizeHtml('<b>test</b>');
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<b>test</b>');
    });
  });

  describe('updateGridMandatoryFieldsMap', () => {
    it('should populate gridMandatoryFields from model isMandatory map', () => {
      (component.field as any).data.model.isMandatory = new Map([
        ['col1', true],
        ['col2', false],
        ['testGrid', true],
      ]);
      component.ngOnInit();
      component.updateGridMandatoryFieldsMap();
      expect((component as any).gridMandatoryFields.has('col1')).toBeTrue();
      expect((component as any).gridMandatoryFields.has('col2')).toBeFalse();
      expect((component as any).gridMandatoryFields.has('testGrid')).toBeTrue();
    });

    it('should not add fields not in gridFields', () => {
      (component.field as any).data.model.isMandatory = new Map([
        ['otherField', true],
      ]);
      component.ngOnInit();
      component.updateGridMandatoryFieldsMap();
      expect((component as any).gridMandatoryFields.has('otherField')).toBeFalse();
    });
  });

  describe('onChange', () => {
    it('should not throw', () => {
      component.ngOnInit();
      expect(() => (component as any).onChange()).not.toThrow();
    });
  });

  describe('onSelect', () => {
    it('should log selection', () => {
      spyOn(console, 'log');
      (component as any).onSelect({ selected: [] });
      expect(console.log).toHaveBeenCalled();
    });
  });

  describe('onActivate', () => {
    it('should log activation', () => {
      spyOn(console, 'log');
      (component as any).onActivate({ type: 'click' });
      expect(console.log).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set bodyHeight and remove fixed-header from its own table element', () => {
      component.ngOnInit();
      (component.field as any).data.field.FieldHeight = 300;
      const tableElement = document.createElement('div');
      tableElement.classList.add('fixed-header');
      component.table = { bodyComponent: { _bodyHeight: '' }, element: tableElement };

      component.ngAfterViewInit();

      expect(component.table.bodyComponent._bodyHeight).toBe('300px');
      expect(tableElement.classList.contains('fixed-header')).toBeFalse();
    });

    it('should use rows when FieldHeight is not set', () => {
      component.ngOnInit();
      (component.field as any).data.field.FieldHeight = undefined;
      (component.field as any).data.rows = 200;
      component.table = { bodyComponent: { _bodyHeight: '' }, element: document.createElement('div') };

      component.ngAfterViewInit();

      expect(component.table.bodyComponent._bodyHeight).toBe('200px');
    });

    it('should not throw when the datatable is not rendered (no rows/columns) and no #grid exists', () => {
      component.ngOnInit();
      component.table = undefined;
      expect(document.getElementById('grid')).toBeNull();

      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it('should not touch another grid on the page that shares id="grid"', () => {
      component.ngOnInit();
      const otherGrid = document.createElement('div');
      otherGrid.id = 'grid';
      otherGrid.classList.add('fixed-header');
      document.body.appendChild(otherGrid);
      component.table = { bodyComponent: { _bodyHeight: '' }, element: document.createElement('div') };

      component.ngAfterViewInit();

      expect(otherGrid.classList.contains('fixed-header')).toBeTrue();
      document.body.removeChild(otherGrid);
    });
  });

  describe('setCurrentRow', () => {
    it('should set currentRow and call setGridCurentRowIndex', () => {
      component.ngOnInit();
      (component as any).setCurrentRow(2);
      expect(component.currentRow).toBe(2);
      expect(mockRulesService.setGridCurentRowIndex).toHaveBeenCalledWith(2);
    });
  });

  describe('fillLastItem', () => {
    it('should not add row when isInquiry is true', () => {
      component.ngOnInit();
      (component as any).fieldData.isInquiry = true;
      const addSpy = spyOn(component as any, 'addGridRow');
      const fa = component.field.formControl as UntypedFormArray;
      (component as any).fillLastItem(fa.controls, 0);
      expect(addSpy).not.toHaveBeenCalled();
    });

    it('should add row when last item has value and index is last', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'data', col2: 'data' });
      fa.push(row);
      const addSpy = spyOn(component as any, 'addGridRow').and.callFake(() => {});
      (component as any).fillLastItem(fa.controls, 0);
      expect(addSpy).toHaveBeenCalled();
    });

    it('should call processAppVarRuleByFieldId even when row not added for last index', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: '', col2: '' });
      fa.push(row);
      (component as any).fillLastItem(fa.controls, 0);
      expect(mockRulesService.processAppVarRuleByFieldId).toHaveBeenCalled();
    });
  });

  describe('removeItem', () => {
    it('should clear item when only one row exists', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'test', col2: 'val' });
      fa.push(row);
      const clearSpy = spyOn(component, 'clearItem');
      (component as any).removeItem(0, fa.controls[0]);
      expect(clearSpy).toHaveBeenCalledWith(fa.controls[0]);
    });

    it('should remove item when multiple rows exist', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'a', col2: 'b' }));
      fa.push(fb.group({ col1: 'c', col2: 'd' }));
      const removeSpy = spyOn(component as any, 'remove').and.callFake(() => {});
      (component as any).removeItem(0, fa.controls[0]);
      expect(removeSpy).toHaveBeenCalledWith(0);
    });

    it('should not remove last empty item if previous has value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'data' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const removeSpy = spyOn(component as any, 'remove');
      (component as any).removeItem(1, fa.controls[1]);
      expect(removeSpy).not.toHaveBeenCalled();
    });
  });

  describe('canDeleteItem', () => {
    it('should return false when item is null', () => {
      component.ngOnInit();
      expect((component as any).canDeleteItem(0, null)).toBeFalse();
    });

    it('should return true when item has value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'data', col2: 'val' });
      fa.push(row);
      const item = fa.controls[0];
      (item as any)._parent = fa;
      expect((component as any).canDeleteItem(0, item)).toBeTrue();
    });

    it('should return true when not on last item', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const item = fa.controls[0];
      (item as any)._parent = fa;
      expect((component as any).canDeleteItem(0, item)).toBeTrue();
    });

    it('should return false when last empty item and previous has value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const item = fa.controls[1];
      (item as any)._parent = fa;
      expect((component as any).canDeleteItem(1, item)).toBeFalse();
    });

    it('should return true when last empty item and previous is also empty', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const item = fa.controls[1];
      (item as any)._parent = fa;
      expect((component as any).canDeleteItem(1, item)).toBeTrue();
    });
  });

  describe('cutItem', () => {
    it('should not cut if item has no value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      (component as any).cutItem(0, fa.controls[0], 'gridItem');
      expect(component.clipboard['gridItem']).toBeUndefined();
    });

    it('should not cut if only one row', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'data', col2: 'val' });
      fa.push(row);
      (row as any)._parent = fa;
      (component as any).cutItem(0, fa.controls[0], 'gridItem');
      expect(component.clipboard['gridItem']).toBeUndefined();
    });

    it('should cut item to clipboard when valid', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      fa.push(fb.group({ col1: 'x', col2: 'y' }));
      const item = fa.controls[0];
      (item as any)._parent = fa;
      const removeSpy = spyOn(component as any, 'removeItem').and.callFake(() => {});
      (component as any).cutItem(0, item, 'gridItem');
      expect(component.clipboard['gridItem']).toBeDefined();
      expect(removeSpy).toHaveBeenCalled();
    });
  });

  describe('copyItem', () => {
    it('should copy item to clipboard when item has value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      const item = fa.controls[0];
      (item as any)._parent = fa;
      (component as any).copyItem(0, item, 'gridItem');
      expect(component.clipboard['gridItem']).toBeDefined();
    });

    it('should not copy when item has no value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      const item = fa.controls[0];
      (item as any)._parent = fa;
      (component as any).copyItem(0, item, 'gridItem');
      expect(component.clipboard['gridItem']).toBeUndefined();
    });
  });

  describe('pasteItem', () => {
    it('should paste from clipboard into empty item', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      const copiedRow = fb.group({ col1: 'copied', col2: 'data' });
      component.clipboard['gridItem'] = copiedRow;
      const addSpy = spyOn(component as any, 'addGridRow').and.callFake(() => {});
      (component as any).pasteItem(0, fa.controls[0], 'gridItem');
      expect(fa.controls[0].value).toEqual({ col1: 'copied', col2: 'data' });
      expect(addSpy).toHaveBeenCalled();
    });

    it('should add new row when pasting into item with value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'existing', col2: 'val' }));
      const copiedRow = fb.group({ col1: 'copied', col2: 'data' });
      component.clipboard['gridItem'] = copiedRow;
      const addSpy = spyOn(component as any, 'add').and.callFake(() => {});
      spyOn(component as any, 'addGridRow').and.callFake(() => {});
      (component as any).pasteItem(0, fa.controls[0], 'gridItem');
      expect(addSpy).toHaveBeenCalled();
    });

    it('should still call addGridRow when clipboard is empty', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      const addSpy = spyOn(component as any, 'addGridRow').and.callFake(() => {});
      (component as any).pasteItem(0, fa.controls[0], 'gridItem');
      expect(addSpy).toHaveBeenCalled();
    });
  });

  describe('isClipboardEmpty', () => {
    it('should return true when clipboard item is null', () => {
      component.ngOnInit();
      expect((component as any).isClipboardEmpty('gridItem')).toBeTrue();
    });

    it('should return false when clipboard has item', () => {
      component.ngOnInit();
      component.clipboard['gridItem'] = { value: 'data' };
      expect((component as any).isClipboardEmpty('gridItem')).toBeFalse();
    });

    it('should return true when clipboard is null', () => {
      component.ngOnInit();
      component.clipboard = null;
      expect((component as any).isClipboardEmpty('gridItem')).toBeTrue();
    });
  });

  describe('insertItem', () => {
    it('should insert an empty row after the given index', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      const item = fa.controls[0];
      (item as any)._parent = fa;
      const initialLength = fa.length;
      (component as any).insertItem(0, item, { col1: null, col2: null });
      expect(fa.length).toBe(initialLength + 1);
    });
  });

  describe('getControls', () => {
    it('should return controls for a valid form array field', () => {
      component.ngOnInit();
      const fb = new UntypedFormBuilder();
      const form = fb.group({ items: fb.array([fb.control('a'), fb.control('b')]) });
      spyOn(console, 'log');
      const result = component.getControls(form, 'items');
      expect(result.length).toBe(2);
    });

    it('should return undefined for a non-existent field', () => {
      component.ngOnInit();
      const fb = new UntypedFormBuilder();
      const form = fb.group({ items: fb.array([]) });
      const result = component.getControls(form, 'nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('checkInvalidControl', () => {
    it('should return false when control value OID is 0', () => {
      component.ngOnInit();
      const ctrl = new UntypedFormControl({ OID: 0 });
      expect((component as any).checkInvalidControl(ctrl)).toBeFalse();
    });

    it('should return false when control value is null', () => {
      component.ngOnInit();
      const ctrl = new UntypedFormControl(null);
      expect((component as any).checkInvalidControl(ctrl)).toBeFalse();
    });

    it('should return false when control value.value is empty string', () => {
      component.ngOnInit();
      const ctrl = new UntypedFormControl({ value: '' });
      expect((component as any).checkInvalidControl(ctrl)).toBeFalse();
    });

    it('should return true when control has a valid value', () => {
      component.ngOnInit();
      const ctrl = new UntypedFormControl('some value');
      expect((component as any).checkInvalidControl(ctrl)).toBeTrue();
    });

    it('should return true when control value has OID > 0', () => {
      component.ngOnInit();
      const ctrl = new UntypedFormControl({ OID: 5 });
      expect((component as any).checkInvalidControl(ctrl)).toBeTrue();
    });
  });

  describe('checkGridMandatory', () => {
    it('should return true when isMandatory map has the field', () => {
      component.ngOnInit();
      (component as any).fieldData.model.isMandatory = new Map([['testGrid', true]]);
      expect((component as any).checkGridMandatory()).toBeTrue();
    });

    it('should return false when isMandatory map does not have the field', () => {
      component.ngOnInit();
      (component as any).fieldData.model.isMandatory = new Map();
      expect((component as any).checkGridMandatory()).toBeFalse();
    });
  });

  describe('addGridRow', () => {
    it('should call add with index when index is provided', () => {
      component.ngOnInit();
      const addSpy = spyOn(component as any, 'add').and.callFake(() => {});
      (component as any).addGridRow(2);
      expect(addSpy).toHaveBeenCalledWith(2, (component as any).defaultFieldData);
    });

    it('should call add without arguments when no index', () => {
      component.ngOnInit();
      const addSpy = spyOn(component as any, 'add').and.callFake(() => {});
      (component as any).addGridRow();
      expect(addSpy).toHaveBeenCalledWith();
    });
  });

  describe('displayGridValidations', () => {
    it('should call processValidations after timeout', fakeAsync(() => {
      component.ngOnInit();
      const processSpy = spyOn(component as any, 'processValidations').and.callFake(() => {});
      (component as any).displayGridValidations(0);
      tick(0);
      expect(processSpy).toHaveBeenCalled();
    }));
  });

  describe('processValidations', () => {
    it('should set isDisplayvalidation false for inquiry mode', () => {
      component.ngOnInit();
      (component as any).fieldData.isInquiry = true;
      (component as any).processValidations();
      expect((component as any).isDisplayvalidation).toBeFalse();
    });

    it('should push NotTouched error when not dirty and mandatory fields exist', () => {
      component.ngOnInit();
      (component as any).gridMandatoryFields = new Map([['col1', true]]);
      (component as any).fieldData.isInquiry = false;
      const fa = component.field.formControl as UntypedFormArray;
      fa.controls.forEach((c) => c.markAsPristine());
      (component as any).processValidations();
      expect((component as any).gridErrors.length).toBeGreaterThan(0);
    });

    it('should set parent errors to null when no grid errors', () => {
      component.ngOnInit();
      (component as any).gridMandatoryFields = new Map();
      (component as any).fieldData.isInquiry = false;
      const fa = component.field.formControl as UntypedFormArray;
      const parentGroup = new UntypedFormGroup({ testGrid: fa });
      spyOn(parentGroup, 'setErrors');
      (component as any).processValidations();
    });
  });

  describe('displayValidation getter', () => {
    // The getter calls processValidations() internally which resets gridErrors,
    // so we must stub processValidations to test the message formatting logic.
    it('should return required message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 0 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toContain('is required');
    });

    it('should return year too high message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 1 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toContain('must be before 2700');
    });

    it('should return not touched message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: undefined, type: 2 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('Enter at least one value');
    });

    it('should return invalid time message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 3 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('Invalid Time');
    });

    it('should return invalid cache characters message', () => {
      component.ngOnInit();
      (component as any).invalidCharacters = '|^';
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 4 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('Cannot contain |^');
    });

    it('should return invalid number message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 5 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('Invalid Number');
    });

    it('should return invalid date message', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = true;
        (component as any).gridErrors = [{ column: 'Column 1', type: 6 }];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('Invalid Date');
    });

    it('should return empty string when isDisplayvalidation is false', () => {
      component.ngOnInit();
      spyOn(component as any, 'processValidations').and.callFake(() => {
        (component as any).isDisplayvalidation = false;
        (component as any).gridErrors = [];
      });
      const result = (component as any).displayValidation;
      expect(result).toBe('');
    });
  });

  describe('validationDisplayStatus$ subscription', () => {
    it('should process validations and set isSaveButtonClicked when value is true', () => {
      component.ngOnInit();
      const processSpy = spyOn(component as any, 'processValidations').and.callFake(() => {});
      spyOn(component as any, 'displayGridValidations').and.callFake(() => {});
      mockRulesService.validationDisplayStatus$.next(true);
      expect((component as any).isSaveButtonClicked).toBeTrue();
      expect(processSpy).toHaveBeenCalled();
    });
  });

  describe('isGridFieldVisibilityChange$ mandatory action', () => {
    it('should call processValidations for mandatory action', () => {
      component.ngOnInit();
      const processSpy = spyOn(component as any, 'processValidations').and.callFake(() => {});
      gridVisibilitySubject.next({ gridId: 'testGrid', fieldId: 'col1', action: 'mandatory', value: true });
      expect(processSpy).toHaveBeenCalled();
    });
  });

  describe('addGridMandatoryFields', () => {
    it('should set grid fields state when gridFields and isMandatory exist', () => {
      (component.field as any).data.model.isMandatory = new Map([['col1', true]]);
      component.ngOnInit();
      (component as any).gridMandatoryFields = new Map([['col1', true]]);
      mockRulesService.getGridFieldsState.and.returnValue(undefined);
      (component as any).addGridMandatoryFields(0);
      expect(mockRulesService.setGridFieldsState).toHaveBeenCalled();
    });

    it('should set state for specific index when getGridFieldsState returns value', () => {
      (component.field as any).data.model.isMandatory = new Map([['col1', true]]);
      component.ngOnInit();
      (component as any).gridMandatoryFields = new Map([['col1', true]]);
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: true });
      (component as any).addGridMandatoryFields(1);
      expect(mockRulesService.setGridFieldsState).toHaveBeenCalledWith('testGrid', 1, 'col1', 'mandatory', true);
    });
  });

  describe('ngOnInit with defaultFieldData', () => {
    it('should set defaultFieldData from last control value when controls exist', () => {
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'val1', col2: 'val2' }));
      component.ngOnInit();
      expect((component as any).defaultFieldData).toBeDefined();
    });
  });

  describe('attachRowValueChange', () => {
    it('should subscribe to control valueChanges and call setCurrentRow', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: '', col2: '' });
      fa.push(row);
      spyOn(component as any, 'setCurrentRow').and.callFake(() => {});
      (component as any).attachRowValueChange(fa.controls[0]);
      fa.controls[0].get('col1').setValue('changed', { emitEvent: true });
      tick(100);
      expect((component as any).setCurrentRow).toHaveBeenCalledWith(0);
    }));

    it('should not call setCurrentRow when control is removed from array', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: '', col2: '' });
      fa.push(row);
      const ctrl = fa.controls[0];
      spyOn(component as any, 'setCurrentRow').and.callFake(() => {});
      (component as any).attachRowValueChange(ctrl);
      fa.removeAt(0);
      ctrl.get('col1').setValue('changed', { emitEvent: true });
      tick(100);
      expect((component as any).setCurrentRow).not.toHaveBeenCalled();
    }));

    it('should not throw when control is null', () => {
      component.ngOnInit();
      expect(() => (component as any).attachRowValueChange(null)).not.toThrow();
    });

    // ── Regression tests for AB#1666936 ────────────────────────────────────

    it('should subscribe a row control only once even when called multiple times', fakeAsync(() => {
      // displayGridValidations runs on every save click and every grid mutation
      // and used to push a fresh valueChanges subscriber each time. The fix
      // tracks attached controls in a WeakSet so only one subscriber exists.
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      const ctrl = fa.controls[0];

      const setCurrentRow = spyOn(component as any, 'setCurrentRow').and.callFake(() => {});

      (component as any).attachRowValueChange(ctrl);
      (component as any).attachRowValueChange(ctrl);
      (component as any).attachRowValueChange(ctrl);

      ctrl.get('col1').setValue('changed', { emitEvent: true });
      tick(100);

      // Without the WeakSet guard, setCurrentRow would have been called 3 times.
      expect(setCurrentRow).toHaveBeenCalledTimes(1);
    }));

    it('should attach independent subscribers to different row controls', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));

      const setCurrentRow = spyOn(component as any, 'setCurrentRow').and.callFake(() => {});

      (component as any).attachRowValueChange(fa.controls[0]);
      (component as any).attachRowValueChange(fa.controls[1]);

      fa.controls[0].get('col1').setValue('a', { emitEvent: true });
      fa.controls[1].get('col1').setValue('b', { emitEvent: true });
      tick(100);

      expect(setCurrentRow).toHaveBeenCalledTimes(2);
      expect(setCurrentRow).toHaveBeenCalledWith(0);
      expect(setCurrentRow).toHaveBeenCalledWith(1);
    }));

    // ── Grid rule row tracking: the blank last row must not steal the current row ──

    it('should not move the current row to the blank last row when addGridRow clears it', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'typed', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const setCurrentRow = spyOn(component as any, 'setCurrentRow').and.callFake(() => {});

      (component as any).attachRowValueChange(fa.controls[1]);
      component.clearItem(fa.controls[1]);
      tick(100);

      expect(setCurrentRow).not.toHaveBeenCalled();
    }));

    it('should still move the current row to a non-last row cleared to empty', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'typed', col2: '' }));
      fa.push(fb.group({ col1: '', col2: '' }));
      const setCurrentRow = spyOn(component as any, 'setCurrentRow').and.callFake(() => {});

      (component as any).attachRowValueChange(fa.controls[0]);
      fa.controls[0].get('col1').setValue('');
      tick(100);

      expect(setCurrentRow).toHaveBeenCalledWith(0);
    }));
  });

  describe('findInvalidControls', () => {
    it('should push Required error for dirty row with empty mandatory field', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: true });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 0)).toBeTrue(); // Required
    });

    it('should push YearTooHigh error when control has yearTooHigh error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      row.controls['col1'].setErrors({ yearTooHigh: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 1)).toBeTrue(); // YearTooHigh
    });

    // AB#1737699: a CombinedDateTime grid column's actual yearTooHigh validator runs on the
    // `dt-{key}-date` sub-control, not the parent control itself — the parent never gets the error
    // directly, so the fallback check must look at the sub-control for CombinedDateTime columns.
    it('should push YearTooHigh via the CombinedDateTime date sub-control fallback when the parent control has no error of its own', () => {
      component.ngOnInit();
      (component as any).to.columns[0].field = { Type: 'CombinedDateTime' };
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.addControl('dt-col1-date', new UntypedFormControl(''));
      row.markAsDirty();
      row.controls['col1'].setErrors(null);
      row.controls['dt-col1-date'].setErrors({ yearTooHigh: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 1)).toBeTrue(); // YearTooHigh
    });

    it('should NOT apply the CombinedDateTime sub-control fallback to a non-CombinedDateTime column', () => {
      component.ngOnInit();
      // to.columns[0].field.Type defaults to 'TextSingle' per buildFieldConfig()
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.addControl('dt-col1-date', new UntypedFormControl(''));
      row.markAsDirty();
      row.controls['col1'].setErrors(null);
      row.controls['dt-col1-date'].setErrors({ yearTooHigh: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 1)).toBeFalse(); // YearTooHigh
    });

    it('should push InvalidTime error when control has invalidTime error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      row.controls['col1'].setErrors({ invalidTime: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 3)).toBeTrue(); // InvalidTime
    });

    it('should push InvalidCacheCharacters error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      row.controls['col1'].setErrors({ invalidCacheCharacters: '|^' });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 4)).toBeTrue(); // InvalidCacheCharacters
    });

    it('should push InvalidNumber error', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      row.controls['col1'].setErrors({ invalidNumber: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 5)).toBeTrue(); // InvalidNumber
    });

    it('should push InvalidDate error when dateSyntax error exists', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsDirty();
      row.controls['col1'].setErrors({ dateSyntax: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 6)).toBeTrue(); // InvalidDate
    });

    it('should markAsDirty and recurse when last row has valid control value', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: '' }));
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsPristine();
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, true);
      expect(row.dirty).toBeTrue();
    });

    it('should clear errors for pristine last row with no values', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      const row = fa.controls[0] as UntypedFormGroup;
      row.markAsPristine();
      row.controls['col1'].setErrors({ required: true });
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, true);
      expect(row.controls['col1'].errors).toBeNull();
    });
  });

  describe('getGridError', () => {
    it('should return error object with column name and type', () => {
      component.ngOnInit();
      const error = (component as any).getGridError(0, 0);
      expect(error.column).toBe('Column 1');
      expect(error.type).toBe(0);
    });

    it('should default to Required type', () => {
      component.ngOnInit();
      const error = (component as any).getGridError(0);
      expect(error.type).toBe(0);
    });
  });

  describe('checkMandatoryField', () => {
    it('should return mandatory value from rules service', () => {
      component.ngOnInit();
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: true });
      expect((component as any).checkMandatoryField('col1', 0)).toBeTrue();
    });

    it('should return false when getGridFieldsState returns undefined', () => {
      component.ngOnInit();
      mockRulesService.getGridFieldsState.and.returnValue(undefined);
      expect((component as any).checkMandatoryField('col1', 0)).toBeFalse();
    });
  });

  describe('showRowAction', () => {
    it('should return true when item has value', () => {
      component.ngOnInit();
      const fb = new UntypedFormBuilder();
      const item = fb.group({ col1: 'data' });
      expect((component as any).showRowAction(item)).toBeTrue();
    });

    it('should return false when item has no value', () => {
      component.ngOnInit();
      const fb = new UntypedFormBuilder();
      const item = fb.group({ col1: '' });
      expect((component as any).showRowAction(item)).toBeFalse();
    });
  });

  describe('onChange - with isDisplayvalidation true', () => {
    it('should call displayGridValidations when isDisplayvalidation is true', () => {
      component.ngOnInit();
      (component as any).isDisplayvalidation = true;
      const displaySpy = spyOn(component as any, 'displayGridValidations').and.callFake(() => {});
      (component as any).onChange();
      expect(displaySpy).toHaveBeenCalledWith(0);
    });
  });

  describe('processValidations - dirty formGroup markAsPristine when fromGroupIterator returns false', () => {
    it('should mark dirty formGroup as pristine when fromGroupIterator returns false', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.controls[0].markAsDirty();
      spyOn(component as any, 'fromGroupIterator').and.returnValue(false);
      spyOn(component as any, 'findInvalidControls').and.callFake(() => {});
      (component as any).gridMandatoryFields = new Map();
      (component as any).processValidations();
      expect(fa.controls[0].pristine).toBeTrue();
    });

    it('should not mark dirty formGroup as pristine when fromGroupIterator returns true', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      fa.controls[0].markAsDirty();
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridMandatoryFields = new Map();
      (component as any).processValidations();
      expect(fa.controls[0].dirty).toBeTrue();
    });
  });

  describe('processValidations - checkGridMandatory with no values in controls', () => {
    it('should push NotTouched error when grid is mandatory but no controls have values', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      fa.controls[0].markAsDirty();
      (component as any).isDirty = true;
      (component as any).gridMandatoryFields = new Map();
      (component.field as any).data.model.isMandatory = new Map([['testGrid', true]]);
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).processValidations();
      expect((component as any).gridErrors.some((e: any) => e.type === 2)).toBeTrue();
    });

    it('should not push NotTouched when grid is mandatory and controls have values', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: '' }));
      fa.controls[0].markAsDirty();
      (component as any).isDirty = true;
      (component as any).gridMandatoryFields = new Map();
      (component.field as any).data.model.isMandatory = new Map([['testGrid', true]]);
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).processValidations();
      expect((component as any).gridErrors.some((e: any) => e.type === 2)).toBeFalse();
    });
  });

  describe('processValidations - isSaveButtonClicked with invalidGrids', () => {
    it('should push field key to invalidGrids when errors exist and field not already in list', () => {
      component.ngOnInit();
      (component as any).isSaveButtonClicked = true;
      (component as any).fieldData.model.invalidGrids = [];
      (component as any).gridMandatoryFields = new Map([['col1', true]]);
      const fa = component.field.formControl as UntypedFormArray;
      fa.controls.forEach((c) => c.markAsPristine());
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: true });
      (component as any).processValidations();
      expect((component as any).fieldData.model.invalidGrids).toContain('testGrid');
    });

    it('should remove field key from invalidGrids when no errors', () => {
      component.ngOnInit();
      (component as any).isSaveButtonClicked = true;
      (component as any).fieldData.model.invalidGrids = ['testGrid'];
      (component as any).gridMandatoryFields = new Map();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      fa.controls[0].markAsDirty();
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).processValidations();
      expect((component as any).fieldData.model.invalidGrids).not.toContain('testGrid');
    });
  });

  describe('fromGroupIterator', () => {
    it('should return true when form group has valid values', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: 'data', col2: 'val' }));
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      const result = (component as any).fromGroupIterator();
      expect(result).toBeTrue();
    });

    it('should set required errors when validationRequired is true', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      fa.push(fb.group({ col1: '', col2: '' }));
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: true });
      (component as any).fromGroupIterator(true);
      const row = fa.controls[0] as UntypedFormGroup;
      expect(row.controls['col1'].hasError('required')).toBeTrue();
    });
  });

  describe('ngOnInit - currentRow fallback branch', () => {
    it('should pass 0 to setGridCurentRowIndex when currentRow is 0 (falsy)', () => {
      component.currentRow = 0;
      component.ngOnInit();
      expect(mockRulesService.setGridCurentRowIndex).toHaveBeenCalledWith(0);
    });

    it('should pass currentRow to setGridCurentRowIndex when currentRow is truthy', () => {
      component.currentRow = 3;
      component.ngOnInit();
      expect(mockRulesService.setGridCurentRowIndex).toHaveBeenCalledWith(3);
    });
  });

  describe('getControls - early return when form array not found', () => {
    it('should return undefined when fieldName does not exist in form', () => {
      component.ngOnInit();
      const fb = new UntypedFormBuilder();
      const form = fb.group({ other: '' });
      const result = component.getControls(form, 'nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('findInvalidControls - CombinedDateTime invalidTime on dt-key-time control', () => {
    it('should push InvalidTime error when CombinedDateTime dt-key-time has invalidTime', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'someValue', col2: '', 'dt-col1-time': '' });
      fa.push(row);
      row.markAsDirty();
      row.controls['dt-col1-time'].setErrors({ invalidTime: true });
      // Set up column with CombinedDateTime type
      component.field.templateOptions.columns[0].field = { Type: 'CombinedDateTime', Mandatory: false };
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 3)).toBeTrue();
    });
  });

  describe('findInvalidControls - CombinedDateTime dateSyntax on dt-key-date control', () => {
    it('should push InvalidDate error when CombinedDateTime dt-key-date has dateSyntax', () => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      const fb = new UntypedFormBuilder();
      fa.clear();
      const row = fb.group({ col1: 'someValue', col2: '', 'dt-col1-date': '' });
      fa.push(row);
      row.markAsDirty();
      row.controls['dt-col1-date'].setErrors({ dateSyntax: true });
      // Set up column with CombinedDateTime type
      component.field.templateOptions.columns[0].field = { Type: 'CombinedDateTime', Mandatory: false };
      mockRulesService.getGridFieldsState.and.returnValue({ mandatory: false });
      (component as any).gridErrors = [];
      (component as any).findInvalidControls(row, 0, false);
      expect((component as any).gridErrors.some((e) => e.type === 6)).toBeTrue();
    });
  });

  describe('displayGridValidations - early return when no controls', () => {
    it('should return early when controls array is empty', fakeAsync(() => {
      component.ngOnInit();
      const fa = component.field.formControl as UntypedFormArray;
      fa.clear();
      const attachSpy = spyOn(component as any, 'attachRowValueChange');
      (component as any).displayGridValidations(0);
      tick(0);
      expect(attachSpy).not.toHaveBeenCalled();
    }));
  });
});
