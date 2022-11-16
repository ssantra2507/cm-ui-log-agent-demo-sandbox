import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ObservationComponent } from './observation.component';

import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Injectable } from '@angular/core';
import { Keepalive } from '@ng-idle/keepalive';

import {
  AuthService,
  PatientService as ApiPatientService,
  QMService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  ReportsService,
  RiskService,
} from 'projects/cm-midas-api';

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

xdescribe('ObservationComponent', () => {
  let component: ObservationComponent;
  let fixture: ComponentFixture<ObservationComponent>;
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ObservationComponent],
      imports: [
        ModalModule.forRoot(),
        HttpClientTestingModule,
        RouterTestingModule,
        FormsModule,
        ReactiveFormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      providers: [
        HttpClientTestingModule,
        AuthenticationService,
        BsModalService,
        BsModalRef,
        CoreService,
        ApiCoreService,
        LockingService,
        OpenitemsService,
        AccessLogService,
        PatientService,
        LoaderService,
        RulesService,
        RiskEventService,
        CMValidators,
        HelpService,
        FieldRulesService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        ApiPatientService,
        QMService,
        ApiHelpService,
        { provide: ModuleComponent, useClass: ObservationComponent },
        ApiEncounterService,
        ReportsService,
        RiskService,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ObservationComponent);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
