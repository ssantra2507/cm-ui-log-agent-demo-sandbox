import { ComponentFixture, inject, TestBed } from '@angular/core/testing';
import { AuthorizationComponent } from './authorization.component';
import { BsModalService,BsModalRef,ModalModule } from 'ngx-bootstrap/modal';
import { RegistrationService } from 'projects/cm-midas-api';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,AccessLogService
} from 'src/cm-services/public-api';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';

describe('AuthorizationComponent', () => {
  let component: AuthorizationComponent;
  let fixture: ComponentFixture<AuthorizationComponent>;
  let httpTestingController: HttpTestingController;
  let httpClient:HttpClient;
  let authservice:AuthenticationService;
  let coreService:CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AuthorizationComponent],
      imports:[ModalModule.forRoot(),HttpClientTestingModule,RouterTestingModule],
      providers:[BsModalService,
        {provide:ModuleComponent, useClass:AuthorizationComponent},
        BsModalRef,RegistrationService,HelpService,RulesService,FieldRulesService,
        AuthenticationService,CoreService,LockingService,OpenitemsService,
        PatientService,AccessLogService,RiskEventService,LoaderService
      ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AuthorizationComponent);
    component = fixture.componentInstance;
    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    coreService = TestBed.inject(CoreService);
    authservice =  TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });


  afterEach(()=>{
    httpTestingController.verify();
  });
});
