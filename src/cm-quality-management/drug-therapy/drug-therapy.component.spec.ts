import { ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';

import { DrugTherapyComponent } from './drug-therapy.component';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { BsModalService,BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClient } from '@angular/common/http';
import { ToastrModule } from 'ngx-toastr';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';

import { ChangeDetectorRef } from '@angular/core';

import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { NgxSpinnerService } from 'ngx-spinner';

describe('DrugTherapyComponent', () => {
  let component: DrugTherapyComponent;
  let fixture: ComponentFixture<DrugTherapyComponent>;
  let authenticationService: AuthenticationService;
  let httpTestingController:HttpTestingController;
  let httpClient:HttpClient;
  let coreService:CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DrugTherapyComponent ],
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
        NgxSpinnerService
      ],
      providers:[
        {provide:ModuleComponent, useClass:DrugTherapyComponent},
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
        LockingService
      ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DrugTherapyComponent);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
    authenticationService = TestBed.inject(AuthenticationService);
    coreService = TestBed.inject(CoreService)
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
