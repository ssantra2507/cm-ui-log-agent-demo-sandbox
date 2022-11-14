import { ComponentFixture, inject, TestBed } from '@angular/core/testing';
import { AuthorizationComponent } from './authorization.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { RegistrationService } from 'projects/cm-midas-api';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
  AccessLogService,
} from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  AuthService,
  PatientService as ApiPatientService,
  QMService,
  HelpService as ApiHelpService,
  RiskService,
} from 'projects/cm-midas-api';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Injectable } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}
xdescribe('AuthorizationComponent', () => {
  let component: AuthorizationComponent;
  let fixture: ComponentFixture<AuthorizationComponent>;
  let httpTestingController: HttpTestingController;
  let httpClient: HttpClient;
  let authservice: AuthenticationService;
  let coreService: CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AuthorizationComponent],
      imports: [
        ModalModule.forRoot(),
        HttpClientTestingModule,
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        { provide: ModuleComponent, useClass: AuthorizationComponent },
        BsModalRef,
        RegistrationService,
        HelpService,
        RulesService,
        FieldRulesService,
        AuthenticationService,
        CoreService,
        LockingService,
        OpenitemsService,
        PatientService,
        AccessLogService,
        RiskEventService,
        LoaderService,
        FormBuilder,
        RiskService,
        NgxSpinnerService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        ApiPatientService,
        QMService,
        ApiHelpService,
        LockingService,
        ApiCoreService,
        CMValidators,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AuthorizationComponent);
    component = fixture.componentInstance;
    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    coreService = TestBed.inject(CoreService);
    authservice = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  afterEach(() => {
    httpTestingController.verify();
  });
});
