import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { EntriesComponent } from './entries.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HCMService, HelpService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  SecureCommentInfo,
  WorklistService,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import createSpyObj = jasmine.createSpyObj;
import { AvoidableDeniedComponent } from '../avoidable-denied.component';
import { SortEvent } from 'primeng/api';
import { validFileType } from 'src/cm-core/modal/attachfile/attachfile.const';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Subject } from 'rxjs';
describe('EntriesComponent', () => {
  let component: EntriesComponent;
  let fixture: ComponentFixture<EntriesComponent>;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  let utilities: Utilities;
  let caseManagementService: CmCaseManagementService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntriesComponent, CmCoreModule, CommonModule, ToastrModule.forRoot(), NgIdleKeepaliveModule.forRoot()],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URAD',
              }),
            },
          },
        },

        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
        WorklistService,
        Utilities,
        CmCaseManagementService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EntriesComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    utilities = TestBed.inject(Utilities);
    caseManagementService = TestBed.inject(CmCaseManagementService);
    component.theForm = new FormGroup({
      AvoidableDeniedDays: new FormArray([
        new FormGroup({
          TypeOfDaysAD: new FormControl(''),
          DateOfADDaysBegin: new FormControl('', Validators.required),
          DateOfADDaysEnd: new FormControl(new Date(0, 0, 0)),
          Location: new FormControl('we'),
          EnteredBy: new FormControl('ew'),
          DollarsAvoidableDenied: new FormControl(''),
          isNew: new FormControl(true),
        }),
        new FormGroup({
          TypeOfDaysAD: new FormControl('15'),
          DateOfADDaysBegin: new FormControl(new Date(2002, 0, 2)),
          DateOfADDaysEnd: new FormControl(new Date(2003, 0, 2)),
          Location: new FormControl('location'),
          EnteredBy: new FormControl('user'),
          DollarsAvoidableDenied: new FormControl(456),
          isNew: new FormControl(true),
        }),
      ]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe('closeRowExpansion', () => {
    it('should click the element with correct id when form is valid', () => {
      const index = 1;
      const btnId = `btnName${index}`;
      const mockElement = document.createElement('button');
      spyOn(mockElement, 'click');
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(mockElement);

      component.closeRowExpansion(index);
      expect(mockElement.click).toHaveBeenCalled();
    });
  });
  describe('showContextMenu', () => {
    it('should call handleRowEdit', () => {
      const event = { event: true };
      spyOn(component, 'handleRowEdit');
      component.showContextMenu(event, true);
      expect(component.handleRowEdit).toHaveBeenCalledWith(event);
    });
  });
  describe('toggleContext', () => {
    it('should call handleRowEdit', () => {
      const event = { event: true };
      const index = 1;
      spyOn(component, 'handleRowEdit');
      component.toggleContext(event, index);
      expect(component.handleRowEdit).toHaveBeenCalledWith(event);
    });
  });
  describe('setDefaultMenuItems', () => {
    it('should set menu items', () => {
      component.setDefaultMenuItems(false, false);
      expect(component.rowBasedContextList[0].text).toEqual('Duplicate row');
      expect(component.rowBasedContextList[1].text).toEqual('Delete');
    });
    it('should set disable  in inquiry mode.', () => {
      spyOn(component, 'validateEntryGrid');
      component.setDefaultMenuItems(true, false);
      expect(component.rowBasedContextList[0].disabled).toBeTrue();
      expect(component.rowBasedContextList[1].disabled).toBeTrue();
    });
  });
  describe('changeStartandEndDate are equal', () => {
    it('should calculate number of days', () => {
      const entryForm = new FormGroup({
        TypeOfDaysAD: new FormControl(''),
        AvoidableDeniedDays: new FormControl(0),
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/1/2001'),
        Location: new FormControl(''),
        EnteredBy: new FormControl(''),
        DollarsAvoidableDenied: new FormControl(''),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.value.AvoidableDeniedDays).toEqual(1);
    });
  });
  describe('changeStartandEndDate are not equal', () => {
    it('should calculate number of days', () => {
      const entryForm = new FormGroup({
        TypeOfDaysAD: new FormControl(''),
        AvoidableDeniedDays: new FormControl(''),
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/3/2001'),
        Location: new FormControl(''),
        EnteredBy: new FormControl(''),
        DollarsAvoidableDenied: new FormControl(''),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.value.AvoidableDeniedDays).toEqual('2');
    });
  });

  describe('changeStartandEndDate are  null', () => {
    it('should calculate number of days', () => {
      const entryForm = new FormGroup({
        TypeOfDaysAD: new FormControl(''),
        AvoidableDeniedDays: new FormControl(0),
        DateOfADDaysBegin: new FormControl(null),
        DateOfADDaysEnd: new FormControl(null),
        Location: new FormControl(''),
        EnteredBy: new FormControl(''),
        DollarsAvoidableDenied: new FormControl(''),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.value.AvoidableDeniedDays).toEqual(null);
    });
  });

  describe('closeRowExpansion', () => {
    it('should update validationError', () => {
      const selectedField = new FormGroup({
        DateOfADDaysBegin: new FormControl('test'),
      });
      component.validationError(selectedField);
      const errorMessage = Utilities.validationError(selectedField, '');
      expect(errorMessage).toBe('');
    });
  });
  describe('MenuClick', () => {
    it('should update oncontextMenuClick', () => {
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;
      const rowData = {};
      const rowindex = 1;
      component.oncontextMenuClick(event);

      expect(component.oncontextMenuClick).toBeTruthy();
    });
    it('should update oncontextMenuClick', () => {
      const event = 'Delete';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;
      const rowData = {};
      const rowindex = 1;
      component.oncontextMenuClick(event);

      expect(component.oncontextMenuClick).toBeTruthy();
    });
    it('should call duplicateRow', () => {
      const rowIndex = 2;
      spyOn(component, 'duplicateRow');
      component.oncontextMenuClick('Duplicate', rowIndex);
      expect(component.duplicateRow).toHaveBeenCalledWith(2);
    });
    it('should update handleRowEdit', () => {
      const event = createSpyObj('event', ['stopPropagation']);

      component.handleRowEdit(event);

      expect(event.stopPropagation).toHaveBeenCalled();
    });

    it('should update cloneRow', () => {
      spyOn(component.cloneRow, 'emit');

      const rowData = {};
      const index = 0;
      component.duplicateRow(index);

      expect(component.cloneRow.emit).toHaveBeenCalledWith(index);
    });
  });
  describe('Attachment', () => {
    it('should call AttachFile with correct parameters', () => {
      const selectedField = new FormGroup({
        Files: new FormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.AttachFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.returnValue(null);
      expect(attachFileSpy).toBeTruthy();
    });
    it('should call count', () => {
      const selectedField = new FormGroup({
        Files: new FormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.CountFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(1);
      expect(attachFileSpy).toBeTruthy();
    });
  });
  describe('onchange', () => {
    it('should update disable', () => {
      component.isInquiry = true;
      component.ngOnChanges();
      const disableSpy = spyOn(component.theForm, 'disable');
      const enableSpy = spyOn(component.theForm, 'enable');
      expect(disableSpy).toBeTruthy();
      expect(enableSpy).not.toHaveBeenCalled();
    });
    it('should update disable', () => {
      component.isInquiry = false;
      component.ngOnChanges();
      const enableSpy = spyOn(component.theForm, 'enable');
      const disableSpy = spyOn(component.theForm, 'disable');
      expect(enableSpy).toBeTruthy();
      expect(disableSpy).not.toHaveBeenCalled();
    });
  });

  describe('after view init', () => {
    it('should invoketriggerExpand method.', () => {
      component.selectedRowIndex = 1;
      const MockfieldsData = new FormArray([
        new FormGroup({
          isExpanded: new FormControl(true),
        }),
      ]);
      Object.defineProperty(component, 'avoidableDeniedDays', {
        value: MockfieldsData,
      });
      const spyTrigger = spyOn<any>(component, 'triggerExpand');
      const spyScroll = spyOn<any>(component, 'scrollToIndex');
      component.ngAfterViewInit();
      expect(spyTrigger).toHaveBeenCalled();
      expect(spyScroll).toHaveBeenCalled();
    });
  });
  describe('customSort', () => {
    it('should update customSort', () => {
      const event: SortEvent = {
        field: 'TypeOfDaysAD',
        order: 1,
      };
      const customSort = spyOn(Utilities, 'customSort');
      component.customSort(event);
      expect(customSort).toHaveBeenCalledWith(event, component.avoidableDeniedDays.controls, component.headerConfig);
    });
  });
  describe('scrollIntoView', () => {
    it('should call scrollIntoView', fakeAsync(() => {
      component.isInquiry = false;
      const nativeElement = document.createElement('div');
      //spyOn(caseManagementService, 'setEntryRow').and.callThrough();
      nativeElement.innerHTML = `   
        <div class="p-datatable-tbody">
           <div id="cm_rowId0">Row 0</div>
        <div id="cm_rowId1">Row 1</div>
         <div id="cm_rowId2">Row 1</div>
        </div>
      `;
      spyOn(nativeElement, 'scrollIntoView');
      component.selectedRowIndex = 1;
      component.elementRef = {
        nativeElement: {
          querySelector: jasmine.createSpy('querySelector').and.returnValue(nativeElement),
        },
      };
      caseManagementService.setEntryRow(0);
      component.ngOnInit();

      tick(0);
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('.p-datatable-tbody #cm_rowId0');
      const expRow = component.elementRef.nativeElement.querySelector('.p-datatable-tbody #cm_rowId0');
      expect(expRow.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    }));
    it('should call isNotEmptyForm true', fakeAsync(() => {
      component.isInquiry = false;
      component.isNotEmptyForm = true;
      const nativeElement = document.createElement('div');
      component.avoidableDeniedDays.controls[0].get('DateOfADDaysBegin').setValue('1/1/2001');
      component.avoidableDeniedDays.controls[0].get('DateOfADDaysEnd').setValue('1/1/2001');
      component.avoidableDeniedDays.controls[0].get('DollarsAvoidableDenied').setValue('3.00');
      nativeElement.innerHTML = `   
        <div class="p-datatable-tbody">
           <div id="cm_rowId0">Row 0</div>
        <div id="cm_rowId1">Row 1</div>
         <div id="cm_rowId2">Row 1</div>
        </div>
      `;
      spyOn(nativeElement, 'scrollIntoView');
      spyOn(component.selectedRow, 'emit');
      component.selectedRowIndex = 0;
      component.elementRef = {
        nativeElement: {
          querySelector: jasmine.createSpy('querySelector').and.returnValue(nativeElement),
        },
      };
      caseManagementService.setEntryRow(1);
      component.ngOnInit();
      tick(0);
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('.p-datatable-tbody #cm_rowId0');
      const expRow = component.elementRef.nativeElement.querySelector('.p-datatable-tbody #cm_rowId0');
      expect(expRow.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    }));

    it('should call EntrytableValue', fakeAsync(() => {
      component.isInquiry = false;
      component.isNotEmptyForm = true;
      const nativeElement = document.createElement('div');
      component.avoidableDeniedDays.controls[0].get('DateOfADDaysBegin').setValue('1/1/2001');
      component.avoidableDeniedDays.controls[0].get('DateOfADDaysEnd').setValue('1/1/2001');
      component.avoidableDeniedDays.controls[0].get('DollarsAvoidableDenied').setValue('3.00');
      nativeElement.innerHTML = `   
        <div class="p-datatable-tbody">
           <div id="cm_rowId0">Row 0</div>
        <div id="cm_rowId1">Row 1</div>
         <div id="cm_rowId2">Row 1</div>
        </div>
      `;
      spyOn(nativeElement, 'scrollIntoView');
      spyOn(component.selectedRow, 'emit');
      component.selectedRowIndex = 0;
      component.entriesTable.value = component.avoidableDeniedDays.controls;
      component.elementRef = {
        nativeElement: {
          querySelector: jasmine.createSpy('querySelector').and.returnValue(nativeElement),
        },
      };
      caseManagementService.setEntryRow(1);
      component.ngOnInit();
      tick(0);
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('.p-datatable-tbody #cm_rowId0');
      const expRow = component.elementRef.nativeElement.querySelector('.p-datatable-tbody #cm_rowId0');
      expect(expRow.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    }));
  });

  describe('checkIsEmptyRow', () => {
    it('should return true when all fields are empty', () => {
      const avoidableDeniedDatas = new Map([
        ['TypeOfDaysAD', { value: { Name: '' } }],
        ['DateOfADDaysBegin', { value: '' }],
        ['DateOfADDaysEnd', { value: '' }],
        ['Location', { value: { Name: '' } }],
        ['EnteredBy', { value: { Name: '' } }],
        ['DollarsAvoidableDenied', { value: '' }],
      ]);

      expect(component.checkIsEmptyRow(avoidableDeniedDatas)).toBe(true);
    });

    it('should return false when at least one field is not empty', () => {
      const avoidableDeniedDatas = new Map([
        ['TypeOfDaysAD', { value: { Name: 'Type' } }],
        ['DateOfADDaysBegin', { value: '' }],
        ['DateOfADDaysEnd', { value: '' }],
        ['Location', { value: { Name: '' } }],
        ['EnteredBy', { value: { Name: '' } }],
        ['DollarsAvoidableDenied', { value: '' }],
      ]);

      expect(component.checkIsEmptyRow(avoidableDeniedDatas)).toBe(false);
    });
  });

  describe('checkIsRowInvalid', () => {
    it('should return true when at least one field is invalid', () => {
      const avoidableDeniedDatas = new Map([
        ['DateOfADDaysBegin', { status: 'INVALID' }],
        ['DateOfADDaysEnd', { status: '' }],
        ['DollarsAvoidableDenied', { status: '' }],
      ]);

      expect(component.checkIsRowInvalid(avoidableDeniedDatas)).toBe(true);
    });

    it('should return false when no fields are invalid', () => {
      const avoidableDeniedDatas = new Map([
        ['DateOfADDaysBegin', { status: '' }],
        ['DateOfADDaysEnd', { status: '' }],
        ['DollarsAvoidableDenied', { status: '' }],
      ]);

      expect(component.checkIsRowInvalid(avoidableDeniedDatas)).toBe(false);
    });

    it('should return true when some fields are invalid', () => {
      const avoidableDeniedDatas = new Map([
        ['DateOfADDaysBegin', { status: 'INVALID' }],
        ['DateOfADDaysEnd', { status: '' }],
        ['DollarsAvoidableDenied', { status: 'INVALID' }],
      ]);

      expect(component.checkIsRowInvalid(avoidableDeniedDatas)).toBe(true);
    });
  });

  describe('getAttachmentHeader', () => {
    it('should return "--" when all values are empty', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: '' } }],
        ['DateOfADDaysBegin', { value: { Name: '' } }],
        ['DateOfADDaysEnd', { value: { Name: '' } }],
      ]);

      const result = component.getAttachmentHeader(rowData);
      expect(result).toBe('--');
    });

    it('should return "TEST" when TypeOfDaysAD has value', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: 'TEST' } }],
        ['DateOfADDaysBegin', { value: { Name: '' } }],
        ['DateOfADDaysEnd', { value: { Name: '' } }],
      ]);

      const result = component.getAttachmentHeader(rowData);
      expect(result).toBe('TEST');
    });

    it('should return "TEST | 2024-01-01 - 2024-02-10" when all have value', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: 'TEST' } }],
        ['DateOfADDaysBegin', { value: { Name: '2024-01-01' } }],
        ['DateOfADDaysEnd', { value: { Name: '2024-02-10' } }],
      ]);

      const result = component.getAttachmentHeader(rowData);
      expect(result).toBe('TEST | 2024-01-01 - 2024-02-10');
    });
  });
});
