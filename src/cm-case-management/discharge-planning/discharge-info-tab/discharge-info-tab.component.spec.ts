import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DischargeInfoTabComponent } from './discharge-info-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HomeService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

describe('DischargeInfoTabComponent', () => {
  let component: DischargeInfoTabComponent;
  let fixture: ComponentFixture<DischargeInfoTabComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        DischargeInfoTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, FormBuilder, HomeService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(DischargeInfoTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      PhysicianDischarge: new FormControl(''),
      DischargeRisks: new FormControl(''),
      DischargeScreens: new FormControl(''),
      DateOfHCMDisch: new FormControl(''),
      Placement: new FormControl(''),
      DischargeStatus: new FormControl(''),
      AttributionDelays: new FormControl(''),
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

    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });
  });

  describe('INPUTS', () => {
    it('should accept isInquiry input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept theForm input', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('PhysicianDischarge')).toBeTruthy();
    });
  });
});
