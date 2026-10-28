import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { ChangeDetectorRef } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

import { ResponseRadiogroupComponent } from './response-radiogroup.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { AuthService, CoreService, FocusService, NeonatalService, QMService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('ResponseRadiogroupComponent', () => {
  let component: ResponseRadiogroupComponent;
  let fixture: ComponentFixture<ResponseRadiogroupComponent>;
  let fieldTabService: FieldTabService;
  let formDefinitionService: FormDefinitionService;

  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== null) {
        this.lastDate = value;
      }
      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ResponseRadiogroupComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        FieldTabService,
        FormDefinitionService,
        FormBuilder,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        RDEService,
        CoreService,
        FocusService,
        AuthService,
        // LockingService (reached via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService.
        QMService,
        NeonatalService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponseRadiogroupComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize radioGroupTab and add row if empty', () => {
      const mockFormGroup = new FormGroup({
        RadioGroups: new FormArray([]),
      });
      component.definitionGridData = mockFormGroup;

      spyOn(component, 'addRow');

      component.ngOnInit();

      expect(component.radioGroupTab).toBeDefined();
      expect(component.addRow).toHaveBeenCalled();
    });

    it('should not add row if radioGroupTab has values', () => {
      const mockFormGroup = new FormGroup({
        RadioGroups: new FormArray([
          new FormGroup({
            RadioButtonValue: new FormControl('test'),
          }),
        ]),
      });
      component.definitionGridData = mockFormGroup;

      spyOn(component, 'addRow');

      component.ngOnInit();

      expect(component.addRow).not.toHaveBeenCalled();
    });
  });

  describe('validationError', () => {
    it('should return validation error message', () => {
      const control = new FormControl('test');
      const result = component.validationError(control);
      expect(result).toBeDefined();
    });
  });

  describe('radioGroup getter', () => {
    it('should return RadioGroups FormArray', () => {
      const mockFormArray = new FormArray([]);
      const mockFormGroup = new FormGroup({
        RadioGroups: mockFormArray,
      });
      component.definitionGridData = mockFormGroup;

      const result = component.radioGroup;

      expect(result).toBe(mockFormArray);
    });
  });

  describe('addRow', () => {
    it('should add a new row to radioGroupTab', () => {
      const mockFormArray = new FormArray([]);
      const mockFormGroup = new FormGroup({
        RadioGroups: mockFormArray,
      });
      component.definitionGridData = mockFormGroup;
      component.radioGroupTab = mockFormArray;

      const mockRow = new FormGroup({
        RadioButtonActive: new FormControl(false),
      });
      spyOn(fieldTabService, 'getRadioGroups').and.returnValue(mockRow);
      spyOn(fieldTabService.tabvalid, 'next');

      component.addRow();

      expect(component.radioGroupTab.length).toBe(1);
      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
    });
  });

  describe('generateUniqueFieldID', () => {
    it('should call ReturnMax with radioGroup value', () => {
      const mockFormArray = new FormArray([
        new FormGroup({
          FieldID: new FormControl(1),
        }),
      ]);
      const mockFormGroup = new FormGroup({
        RadioGroups: mockFormArray,
      });
      component.definitionGridData = mockFormGroup;

      spyOn(formDefinitionService, 'ReturnMax').and.returnValue(2);

      const result = component.generateUniqueFieldID();

      expect(formDefinitionService.ReturnMax).toHaveBeenCalledWith(mockFormArray.value);
      expect(result).toBe(2);
    });
  });

  describe('onHeaderMenu', () => {
    it('should call cloneRow when CloneRow menu item is selected', () => {
      spyOn(component, 'cloneRow');

      component.onHeaderMenu({ detail: 'CloneRow' }, 0);

      expect(component.cloneRow).toHaveBeenCalledWith(0);
    });

    it('should call deleteRow when Delete menu item is selected', () => {
      spyOn(component, 'deleteRow');

      component.onHeaderMenu({ detail: 'Delete' }, 0);

      expect(component.deleteRow).toHaveBeenCalledWith(0);
    });
  });

  describe('cloneRow', () => {
    it('should clone a row and insert it after the selected row', () => {
      const mockRow = new FormGroup({
        RadioButtonValue: new FormControl('test'),
        RadioGroupDefault: new FormControl(true),
        RadioButtonActive: new FormControl(true),
      });
      const mockFormArray = new FormArray([mockRow]);
      component.radioGroupTab = mockFormArray;

      const clonedRow = new FormGroup({
        RadioButtonValue: new FormControl('test'),
        RadioGroupDefault: new FormControl(true),
        RadioButtonActive: new FormControl(true),
      });
      spyOn(fieldTabService, 'getRadioGroups').and.returnValue(clonedRow);

      component.cloneRow(0);

      expect(component.radioGroupTab.length).toBe(2);
      expect(component.radioGroupTab.at(1).get('RadioButtonValue').value).toBe('');
      expect(component.radioGroupTab.at(1).get('RadioGroupDefault').value).toBe(false);
    });
  });

  describe('deleteRow', () => {
    it('should remove a row and call tabvalid.next with false when form is valid', () => {
      const mockFormArray = new FormArray([
        new FormGroup({
          RadioButtonValue: new FormControl('test1'),
        }),
        new FormGroup({
          RadioButtonValue: new FormControl('test2'),
        }),
      ]);
      const mockFormGroup = new FormGroup({
        RadioGroups: mockFormArray,
      });
      component.definitionGridData = mockFormGroup;
      component.radioGroupTab = mockFormArray;

      spyOn(fieldTabService.tabvalid, 'next');

      component.deleteRow(0);

      expect(component.radioGroupTab.length).toBe(1);
      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(false);
    });

    it('should remove a row and call tabvalid.next with true when form is invalid', () => {
      const mockFormArray = new FormArray([
        new FormGroup({
          RadioButtonValue: new FormControl('test1'),
        }),
        new FormGroup({
          RadioButtonValue: new FormControl('test2'),
        }),
      ]);
      const mockFormGroup = new FormGroup({
        RadioGroups: mockFormArray,
      });

      component.definitionGridData = mockFormGroup;
      component.radioGroupTab = mockFormArray;

      spyOn(fieldTabService.tabvalid, 'next');
      spyOnProperty(mockFormGroup, 'status', 'get').and.returnValue('INVALID');

      component.deleteRow(0);

      expect(component.radioGroupTab.length).toBe(1);
      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
    });
  });

  describe('setHeaderItems', () => {
    it('should set radiogroupContextList', () => {
      const mockFormArray = new FormArray([
        new FormGroup({
          RadioButtonValue: new FormControl('test'),
        }),
      ]);
      component.radioGroupTab = mockFormArray;

      const mockMenuItems = [
        { text: 'Clone Row', icon: 'clone', key: 'CloneRow', disabled: false },
        { text: 'Delete', icon: 'delete', key: 'Delete', disabled: false },
      ];
      spyOn(fieldTabService, 'setRadiogroupMenuItems').and.returnValue(mockMenuItems);

      component.setHeaderItems({});

      expect(fieldTabService.setRadiogroupMenuItems).toHaveBeenCalledWith({}, true);
      expect(component.radiogroupContextList).toBe(mockMenuItems);
    });

    it('should pass false for the single-row flag when there are several rows', () => {
      component.radioGroupTab = new FormArray([new FormGroup({}), new FormGroup({})]);
      spyOn(fieldTabService, 'setRadiogroupMenuItems').and.returnValue([]);

      component.setHeaderItems({});

      expect(fieldTabService.setRadiogroupMenuItems).toHaveBeenCalledWith({}, false);
    });
  });

  describe('checkGroupDefault', () => {
    it('should uncheck RadioGroupDefault for all rows except the selected one', () => {
      const mockFormArray = new FormArray([
        new FormGroup({
          RadioGroupDefault: new FormControl(true),
        }),
        new FormGroup({
          RadioGroupDefault: new FormControl(true),
        }),
        new FormGroup({
          RadioGroupDefault: new FormControl(true),
        }),
      ]);
      component.radioGroupTab = mockFormArray;

      component.checkGroupDefault(1);

      expect(component.radioGroupTab.at(0).get('RadioGroupDefault').value).toBe(false);
      expect(component.radioGroupTab.at(1).get('RadioGroupDefault').value).toBe(true);
      expect(component.radioGroupTab.at(2).get('RadioGroupDefault').value).toBe(false);
    });
  });

  describe('RadioButtonID allocation', () => {
    const buttonRow = (id: string) => fieldTabService.getRadioGroups({ RadioButtonLabel: 'L' + id, RadioButtonID: id });

    beforeEach(() => {
      component['cdRef'] = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
      component.radioGroupTab = new FormArray([buttonRow('1'), buttonRow('4')]);
    });

    it('gives a new row the next RadioButtonID from the grid', () => {
      component.addRow();
      expect(component.radioGroupTab.at(2).get('RadioButtonID').value).toBe('5');
    });

    it("gives a cloned row its own RadioButtonID instead of its source's", () => {
      component.cloneRow(1);
      expect(component.radioGroupTab.at(1).get('RadioButtonID').value).toBe('4');
      expect(component.radioGroupTab.at(2).get('RadioButtonID').value).toBe('5');
    });
  });
});
