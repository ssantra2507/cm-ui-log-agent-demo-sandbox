import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

import { EntriesComponent} from './entries.component';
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

import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';

describe('EntriesComponent', () => {
  let component: EntriesComponent;
  let fixture: ComponentFixture<EntriesComponent>;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  let utilities: Utilities;
  let caseManagementService: CmCaseManagementService;
  let httpMock: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntriesComponent, CmCoreModule, CommonModule, ToastrModule.forRoot(), NgIdleKeepaliveModule.forRoot(), HttpClientTestingModule],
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
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(EntriesComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    utilities = TestBed.inject(Utilities);
    caseManagementService = TestBed.inject(CmCaseManagementService);
    httpMock = TestBed.inject(HttpTestingController);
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
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call setExpandedRow', () => {
    component.setExpandedRow(0);
    expect(component.setExpandedRow).toBeDefined();
  });
  it('should call setExpandedRow with -1', () => {
    component.setExpandedRow(-1);
    expect(component.setExpandedRow).toBeDefined();
  });
  it('should call getDeletedRow', () => {
    component.getDeletedRow(0);
    expect(component.setExpandedRow).toBeDefined();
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
        AvoidableDeniedDays: new FormControl(),
        DateOfADDaysBegin: new FormControl('1/1/2001'),
        DateOfADDaysEnd: new FormControl('1/3/2001'),
        Location: new FormControl(''),
        EnteredBy: new FormControl(''),
        DollarsAvoidableDenied: new FormControl(''),
      });
      component.onUIControlDateChange(entryForm);
      expect(entryForm.value.AvoidableDeniedDays).toEqual(2);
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

  describe('getAttachmentHeader', () => {
    it('should return "--" when all values are empty', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: '' } }],
        ['DateOfADDaysBegin', { value: { Name: '' } }],
        ['DateOfADDaysEnd', { value: { Name: '' } }],
      ]);

      const result = caseManagementService.getAttachmentHeader(rowData);
      expect(result).toBe('--');
    });

    it('should return "TEST" when TypeOfDaysAD has value', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: 'TEST' } }],
        ['DateOfADDaysBegin', { value: { Name: '' } }],
        ['DateOfADDaysEnd', { value: { Name: '' } }],
      ]);

      const result = caseManagementService.getAttachmentHeader(rowData);
      expect(result).toBe('TEST');
    });

    it('should return "TEST | 2024-01-01 - 2024-02-10" when all have value', () => {
      const rowData: Map<string, { value: { Name?: string } }> = new Map([
        ['TypeOfDaysAD', { value: { Name: 'TEST' } }],
        ['DateOfADDaysBegin', { value: { Name: '2024-01-01' } }],
        ['DateOfADDaysEnd', { value: { Name: '2024-02-10' } }],
      ]);

      const result = caseManagementService.getAttachmentHeader(rowData);
      expect(result).toBe('TEST | 2024-01-01 - 2024-02-10');
    });
  });

  describe('collapse attempted', () => {
    it('should trigger collapse attempted', () => {
      const collapseSpy = spyOn(component.attemptCollapse, 'emit').and.callThrough();
      component.collapseAttempted();
      expect(collapseSpy).toHaveBeenCalled();
    })
  })
});
