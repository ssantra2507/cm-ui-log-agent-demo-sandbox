import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SurgeryComponent } from './surgery.component';
import { BsModalService, ModalModule,BsModalRef } from 'ngx-bootstrap/modal';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthenticationService, CoreService, OpenitemsService, DictionaryService, AccessLogService, PatientService, LockingService } from 'src/cm-services/public-api';
import {  ChangeDetectorRef } from '@angular/core';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';


describe('SurgeryComponent', () => {
  let component: SurgeryComponent;
  let fixture: ComponentFixture<SurgeryComponent>;
  let httpTestingController: HttpTestingController;
  let httpClient:HttpClient;
  let authservice: AuthenticationService;
  let coreService:CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SurgeryComponent],
      imports:[ModalModule.forRoot(),
         HttpClientTestingModule, RouterTestingModule,
         ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        FormsModule, ReactiveFormsModule
      ],
      providers:[BsModalService,
        BsModalRef,
        AuthenticationService,
        CoreService,
        LockingService,
        OpenitemsService,
        PatientService,
        AccessLogService,
        DictionaryService,
        FieldRulesService,
        LoaderService,
        RulesService,
        ChangeDetectorRef,
        HelpService,
        CMValidators,
      ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SurgeryComponent);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
    authservice = TestBed.inject(AuthenticationService);
    coreService = TestBed.inject(CoreService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

});
