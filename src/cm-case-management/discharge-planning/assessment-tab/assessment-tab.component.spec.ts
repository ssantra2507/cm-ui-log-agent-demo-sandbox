import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { AssessmentTabComponent } from './assessment-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  HomeService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('AssessmentTabComponent', () => {
  let component: AssessmentTabComponent;
  let fixture: ComponentFixture<AssessmentTabComponent>;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        AssessmentTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        BsModalService,
        FormBuilder,
        HCMService,
        HomeService,
        PatientService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(AssessmentTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      PAComments: [''],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isTabDevice defined', () => {
      expect(component.isTabDevice).toBeDefined();
    });

    it('should have currentFormGroup as null', () => {
      expect(component.currentFormGroup).toBeNull();
    });

    it('should have tableDataAgency initialized', () => {
      expect(component.tableDataAgency).toBeDefined();
      expect(component.tableDataAgency.length).toBe(2);
    });

    it('should have tableDataDependentCare initialized', () => {
      expect(component.tableDataDependentCare).toBeDefined();
      expect(component.tableDataDependentCare.length).toBe(2);
    });

    it('should have tableDataCaretaker initialized', () => {
      expect(component.tableDataCaretaker).toBeDefined();
      expect(component.tableDataCaretaker.length).toBe(2);
    });

    it('should have tableParamAgency initialized', () => {
      expect(component.tableParamAgency).toBeDefined();
      expect(component.tableParamAgency.id).toBe('CurrentAgency');
    });

    it('should have tableParamDependentCare initialized', () => {
      expect(component.tableParamDependentCare).toBeDefined();
      expect(component.tableParamDependentCare.id).toBe('DependentCare');
    });

    it('should have tableParamCaretaker initialized', () => {
      expect(component.tableParamCaretaker).toBeDefined();
      expect(component.tableParamCaretaker.id).toBe('PatientCare');
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError with the field', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('');
      const result = component.validationError(component.theForm.get('PAComments'));
      expect(spy).toHaveBeenCalled();
      expect(result).toBe('');
    });
  });

  describe('updateSelectedIndex', () => {
    it('should emit selectedindexfromassesment with event index and grid name', () => {
      const emitSpy = spyOn(component.selectedindexfromassesment, 'emit');
      component.updateSelectedIndex(2, 'CurrentAgency');
      expect(emitSpy).toHaveBeenCalledWith({ selectedIndex: 2, gridname: 'CurrentAgency' });
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });
  });
});
