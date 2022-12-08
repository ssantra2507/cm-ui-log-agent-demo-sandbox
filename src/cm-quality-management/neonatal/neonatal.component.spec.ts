import { ComponentFixture, getTestBed, TestBed } from '@angular/core/testing';
import { NeonatalComponent } from './neonatal.component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  AuthService,
  PatientService as ApiPatientService,
  QMService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { FormBuilder } from '@angular/forms';
import { Injectable } from '@angular/core';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';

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

xdescribe('NeonatalComponent', () => {
  let component: NeonatalComponent;
  let fixture: ComponentFixture<NeonatalComponent>;
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let authservice: AuthenticationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [NeonatalComponent],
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
        FieldRulesService,
        LoaderService,
        RulesService,
        AuthenticationService,
        BsModalRef,
        AccessLogService,
        PatientService,
        OpenitemsService,
        LockingService,
        CoreService,
        CMValidators,
        HelpService,
        ApiCoreService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        ApiPatientService,
        FormBuilder,
        QMService,
        ApiHelpService,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NeonatalComponent);
    component = fixture.componentInstance;
    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    authservice = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
