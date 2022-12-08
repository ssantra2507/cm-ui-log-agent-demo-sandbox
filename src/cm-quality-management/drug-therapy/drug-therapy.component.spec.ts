import { ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';

import { DrugTherapyComponent } from './drug-therapy.component';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClient } from '@angular/common/http';
import { ToastrModule } from 'ngx-toastr';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';

import { ChangeDetectorRef, Injectable } from '@angular/core';

import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  AuthService,
  PatientService as ApiPatientService,
  QMService,
  HelpService as ApiHelpService,
  RiskService,
} from 'projects/cm-midas-api';

import { Idle } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { FormBuilder } from '@angular/forms';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { NgxSpinnerService } from 'ngx-spinner';
import { IdleExpiry } from '@ng-idle/core';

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

xdescribe('DrugTherapyComponent', () => {
  let component: DrugTherapyComponent;
  let fixture: ComponentFixture<DrugTherapyComponent>;
  let authenticationService: AuthenticationService;
  let httpTestingController: HttpTestingController;
  let httpClient: HttpClient;
  let coreService: CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DrugTherapyComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        
      ],
      providers: [
        { provide: ModuleComponent, useClass: DrugTherapyComponent },
        AuthenticationService,
        CoreService,
        BsModalRef,
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        CMValidators,
        HelpService,
        ChangeDetectorRef,
        AccessLogService,
        RiskEventService,
        PatientService,
        OpenitemsService,
        LockingService,
        FormBuilder,
        RiskService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        ApiPatientService,
        QMService,
        ApiHelpService,
        LockingService,
        ApiCoreService,
        NgxSpinnerService
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DrugTherapyComponent);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
    authenticationService = TestBed.inject(AuthenticationService);
    coreService = TestBed.inject(CoreService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
