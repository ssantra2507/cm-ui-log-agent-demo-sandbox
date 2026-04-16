import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  FormsModule,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';

import { EntriesComponent } from './entries.component';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CoreService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GridComponent } from '../grid/grid.component';

describe('EntriesComponent', () => {
  let component: EntriesComponent;
  let fixture: ComponentFixture<EntriesComponent>;

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const mockCaseManagementService = {
    customGridState: { Entry: null } as any,
    getAttachmentHeader: jasmine.createSpy('getAttachmentHeader').and.returnValue('Header'),
  };

  const mockCoreService = {
    getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('Y')),
  };

  beforeEach(async () => {
    mockCoreService.getSiteParameter.calls.reset();
    mockCoreService.getSiteParameter.and.returnValue(of('Y'));
    mockCaseManagementService.customGridState = { Entry: null };
    mockCaseManagementService.getAttachmentHeader.calls.reset();

    await TestBed.configureTestingModule({
      imports: [EntriesComponent, CommonModule, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseManagementService },
        { provide: CoreService, useValue: mockCoreService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(EntriesComponent, {
        remove: { imports: [CmCoreModule, GridComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(EntriesComponent);
    component = fixture.componentInstance;

    component.theForm = new FormGroup({
      AvoidableDeniedDays: new FormArray([
        new FormGroup({
          TypeOfDaysAD: new FormControl(''),
          DateOfADDaysBegin: new FormControl('', Validators.required),
          DateOfADDaysEnd: new FormControl(new Date(0, 0, 0)),
          AvoidableDeniedDays: new FormControl(null),
          Location: new FormControl('we'),
          EnteredBy: new FormControl('ew'),
          DollarsAvoidableDenied: new FormControl(''),
          Files: new FormArray([]),
          isNew: new FormControl(true),
        }),
      ]),
    });
    component.selectedRowIndex = 0;
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have expandRow default to false', () => {
      expect(component.expandRow).toBeFalse();
    });

    it('should have includeCertEndDate default to false', () => {
      expect(component.includeCertEndDate).toBeFalse();
    });

    it('should set isTabDevice as a boolean', () => {
      expect(typeof component.isTabDevice).toBe('boolean');
    });

    it('should initialize tableData as empty array', () => {
      expect(component.tableData).toEqual([]);
    });

    it('should initialize expandedRowIndex as empty object', () => {
      expect(component.expandedRowIndex).toEqual({});
    });

    it('should have utils as Utilities instance', () => {
      expect(component.utils).toBeInstanceOf(Utilities);
    });

    it('should have selectedRow as EventEmitter', () => {
      expect(component.selectedRow).toBeInstanceOf(EventEmitter);
    });

    it('should have cloneRow as EventEmitter', () => {
      expect(component.cloneRow).toBeInstanceOf(EventEmitter);
    });

    it('should have deleteRow as EventEmitter', () => {
      expect(component.deleteRow).toBeInstanceOf(EventEmitter);
    });

    it('should have numOfDays as EventEmitter', () => {
      expect(component.numOfDays).toBeInstanceOf(EventEmitter);
    });

    it('should have attemptCollapse as EventEmitter', () => {
      expect(component.attemptCollapse).toBeInstanceOf(EventEmitter);
    });

    it('should have emptyFormArray as FormArray', () => {
      expect(component.emptyFormArray).toBeInstanceOf(FormArray);
    });
  });

  describe('ngOnInit', () => {
    it('should populate tableData with 8 columns', () => {
      component.ngOnInit();
      expect(component.tableData.length).toBe(8);
    });

    it('should configure first column as Type with TypeOfDaysAD formControl', () => {
      component.ngOnInit();
      expect(component.tableData[0].tableHeader.headerName).toBe('Type');
      expect(component.tableData[0].formControl).toBe('TypeOfDaysAD');
    });

    it('should configure last column as Atts with isFile true', () => {
      component.ngOnInit();
      const lastCol = component.tableData[7];
      expect(lastCol.tableHeader.headerName).toBe('Atts.');
      expect(lastCol.isFile).toBeTrue();
    });

    it('should configure tableParam with correct id and cssClass', () => {
      component.ngOnInit();
      expect(component.tableParam.id).toBe('AvoidableDeniedDays');
      expect(component.tableParam.cssClass).toBe('color-table');
    });

    it('should configure tableParam with 3 headerConfigSort entries', () => {
      component.ngOnInit();
      expect(component.tableParam.headerConfigSort.length).toBe(3);
    });

    it('should configure tableParam with scrollHeight 240', () => {
      component.ngOnInit();
      expect(component.tableParam.scrollHeight).toBe(240);
    });

    it('should configure tableParam with emptyGridMessage', () => {
      component.ngOnInit();
      expect(component.tableParam.emptyGridMessage).toBe('No data has been added.');
    });

    it('should set dtSelectedRows from theForm controls using selectedRowIndex', () => {
      component.ngOnInit();
      expect(component.dtSelectedRows).toBe(component.theForm.controls[component.selectedRowIndex]);
    });

    it('should call coreService.getSiteParameter with correct param', () => {
      component.ngOnInit();
      // eslint-disable-next-line quotes
      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith("HCM - CERT & A/D DAYS AS 'TO'?");
    });

    it('should set includeCertEndDate to true when response is N', () => {
      mockCoreService.getSiteParameter.and.returnValue(of('N'));
      component.ngOnInit();
      expect(component.includeCertEndDate).toBeTrue();
    });

    it('should keep includeCertEndDate false when response is not N', () => {
      mockCoreService.getSiteParameter.and.returnValue(of('Y'));
      component.ngOnInit();
      expect(component.includeCertEndDate).toBeFalse();
    });
  });

  describe('ngOnChanges', () => {
    it('should disable form when isInquiry is true', () => {
      component.isInquiry = true;
      const disableSpy = spyOn(component.theForm, 'disable');
      component.ngOnChanges();
      expect(disableSpy).toHaveBeenCalled();
    });

    it('should enable form when isInquiry is false', () => {
      component.isInquiry = false;
      const enableSpy = spyOn(component.theForm, 'enable');
      component.ngOnChanges();
      expect(enableSpy).toHaveBeenCalled();
    });

    it('should set expandedRowIndex from customGridState.Entry', () => {
      const entryState = { expanded: true, index: 2 };
      mockCaseManagementService.customGridState.Entry = entryState;
      component.ngOnChanges();
      expect(component.expandedRowIndex).toBe(entryState);
    });

    it('should set expandedRowIndex to null when Entry is null', () => {
      mockCaseManagementService.customGridState = { Entry: null };
      component.ngOnChanges();
      expect(component.expandedRowIndex).toBeNull();
    });

    it('should handle null theForm gracefully', () => {
      component.theForm = null;
      component.isInquiry = true;
      expect(() => component.ngOnChanges()).not.toThrow();
    });

    it('should handle undefined customGridState gracefully', () => {
      const original = mockCaseManagementService.customGridState;
      (mockCaseManagementService as any).customGridState = undefined;
      expect(() => component.ngOnChanges()).not.toThrow();
      mockCaseManagementService.customGridState = original;
    });
  });

  describe('setExpandedRow', () => {
    it('should emit selectedObject.ID via selectedRow', () => {
      const emitSpy = spyOn(component.selectedRow, 'emit');
      component.setExpandedRow({ ID: 42 });
      expect(emitSpy).toHaveBeenCalledWith(42);
    });

    it('should set caseManagementService.customGridState.Entry to selectedObject', () => {
      const obj = { ID: 5, data: 'test' };
      component.setExpandedRow(obj);
      expect(mockCaseManagementService.customGridState.Entry).toBe(obj);
    });

    it('should emit undefined when selectedObject is undefined', () => {
      const emitSpy = spyOn(component.selectedRow, 'emit');
      component.setExpandedRow(undefined);
      expect(emitSpy).toHaveBeenCalledWith(undefined);
    });

    it('should emit undefined when selectedObject has no ID property', () => {
      const emitSpy = spyOn(component.selectedRow, 'emit');
      component.setExpandedRow({});
      expect(emitSpy).toHaveBeenCalledWith(undefined);
    });
  });

  describe('getDeletedRow', () => {
    it('should emit index via deleteRow', () => {
      const emitSpy = spyOn(component.deleteRow, 'emit');
      component.getDeletedRow(3);
      expect(emitSpy).toHaveBeenCalledWith(3);
    });

    it('should emit 0 for index 0', () => {
      const emitSpy = spyOn(component.deleteRow, 'emit');
      component.getDeletedRow(0);
      expect(emitSpy).toHaveBeenCalledWith(0);
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError and return result for valid field', () => {
      const field = new FormControl('valid');
      const result = component.validationError(field);
      expect(result).toBe('');
    });

    it('should return validation error for required field', () => {
      const field = new FormControl('', Validators.required);
      field.markAsTouched();
      const result = component.validationError(field);
      expect(result).toBeDefined();
    });

    it('should clear maxlength errors when fieldLabel is DollarsAvoidableDenied and actualLength > requiredLength', () => {
      const field = new FormControl('');
      field.setErrors({ maxlength: { actualLength: 20, requiredLength: 15 } });
      component.validationError(field, 'DollarsAvoidableDenied');
      expect(field.errors).toBeNull();
    });

    it('should not clear errors when fieldLabel is DollarsAvoidableDenied but actualLength <= requiredLength', () => {
      const field = new FormControl('');
      field.setErrors({ maxlength: { actualLength: 10, requiredLength: 15 } });
      component.validationError(field, 'DollarsAvoidableDenied');
      expect(field.errors).not.toBeNull();
    });

    it('should not clear errors when fieldLabel is not DollarsAvoidableDenied', () => {
      const field = new FormControl('');
      field.setErrors({ maxlength: { actualLength: 20, requiredLength: 15 } });
      component.validationError(field, 'OtherField');
      expect(field.errors).not.toBeNull();
    });

    it('should not clear errors when fieldLabel is DollarsAvoidableDenied but error is not maxlength', () => {
      const field = new FormControl('');
      field.setErrors({ required: true });
      component.validationError(field, 'DollarsAvoidableDenied');
      expect(field.errors).toEqual({ required: true });
    });

    it('should handle field with no errors and DollarsAvoidableDenied label', () => {
      const field = new FormControl('valid');
      expect(() => component.validationError(field, 'DollarsAvoidableDenied')).not.toThrow();
    });

    it('should use empty string as default fieldLabel', () => {
      const field = new FormControl('valid');
      const spy = spyOn(Utilities, 'validationError').and.returnValue('');
      component.validationError(field);
      expect(spy).toHaveBeenCalledWith(field);
    });
  });

  describe('AttachFiles', () => {
    it('should call Filefunctions AttachFile with correct parameters when not inquiry', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile');
      const rowData = new FormGroup({ Files: new FormArray([]) });
      component.isInquiry = false;
      component.AttachFiles(rowData);
      expect(attachFileSpy).toHaveBeenCalledWith(
        rowData,
        component['attachModalRef'],
        false,
        'Header',
        mockModalService as any,
        []
      );
    });

    it('should pass isInquiry true to AttachFile when isInquiry is true', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile');
      const rowData = new FormGroup({ Files: new FormArray([]) });
      component.isInquiry = true;
      component.AttachFiles(rowData);
      expect(attachFileSpy).toHaveBeenCalledWith(
        rowData,
        component['attachModalRef'],
        true,
        'Header',
        mockModalService as any,
        []
      );
    });

    it('should call getAttachmentHeader with rowData', () => {
      spyOn(Filefunctions.prototype, 'AttachFile');
      const rowData = { test: true };
      component.AttachFiles(rowData);
      expect(mockCaseManagementService.getAttachmentHeader).toHaveBeenCalledWith(rowData);
    });
  });

  describe('onUIControlDateChange', () => {
    it('should set days to 1 when start and end dates are equal', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/1/2001'),
        AvoidableDeniedDays: new FormControl(null),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toEqual(1);
    });

    it('should calculate days when dates differ and includeCertEndDate is false', () => {
      component.includeCertEndDate = false;
      spyOn(component.utils, 'calculateDays').and.returnValue('5');
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/6/2001'),
        AvoidableDeniedDays: new FormControl(null),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toEqual(5);
    });

    it('should add 1 to days when includeCertEndDate is true and dates differ', () => {
      component.includeCertEndDate = true;
      spyOn(component.utils, 'calculateDays').and.returnValue('5');
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/6/2001'),
        AvoidableDeniedDays: new FormControl(null),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toEqual(6);
    });

    it('should set days to null when startDate is null', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl(null),
        DateOfADDaysEnd: new FormControl('1/3/2001'),
        AvoidableDeniedDays: new FormControl(5),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toBeNull();
    });

    it('should set days to null when endDate is null', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl(null),
        AvoidableDeniedDays: new FormControl(5),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toBeNull();
    });

    it('should set days to null when both dates are null', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl(null),
        DateOfADDaysEnd: new FormControl(null),
        AvoidableDeniedDays: new FormControl(5),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toBeNull();
    });

    it('should set days to null when startDate is empty string', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl(''),
        DateOfADDaysEnd: new FormControl('1/3/2001'),
        AvoidableDeniedDays: new FormControl(5),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.get('AvoidableDeniedDays').value).toBeNull();
    });

    it('should call updateValueAndValidity on both date controls', () => {
      const entryForm = new FormGroup({
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/1/2001'),
        AvoidableDeniedDays: new FormControl(null),
      });
      const beginSpy = spyOn(entryForm.controls['DateOfADDaysBegin'], 'updateValueAndValidity');
      const endSpy = spyOn(entryForm.controls['DateOfADDaysEnd'], 'updateValueAndValidity');
      component.onUIControlDateChange(entryForm);
      expect(beginSpy).toHaveBeenCalled();
      expect(endSpy).toHaveBeenCalled();
    });
  });

  describe('collapseAttempted', () => {
    it('should emit attemptCollapse event', () => {
      const emitSpy = spyOn(component.attemptCollapse, 'emit');
      component.collapseAttempted();
      expect(emitSpy).toHaveBeenCalled();
    });
  });
});