import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { PatientCareTabComponent } from './patient-care-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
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

describe('PatientCareTabComponent', () => {
  let component: PatientCareTabComponent;
  let fixture: ComponentFixture<PatientCareTabComponent>;
  let formBuilder: FormBuilder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PatientCareTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, FormBuilder, HCMService, HomeService, PatientService],
    }).compileComponents();

    fixture = TestBed.createComponent(PatientCareTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      PAComments: [''],
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have currentFormGroup as null', () => {
      expect(component.currentFormGroup).toBeNull();
    });

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept dependentCareDataDict input', () => {
      const dict = { data: [] } as any;
      component.dependentCareDataDict = dict;
      expect(component.dependentCareDataDict).toBe(dict);
    });

    it('should accept patientCareDataDict input', () => {
      const dict = { data: [] } as any;
      component.patientCareDataDict = dict;
      expect(component.patientCareDataDict).toBe(dict);
    });
  });
});
