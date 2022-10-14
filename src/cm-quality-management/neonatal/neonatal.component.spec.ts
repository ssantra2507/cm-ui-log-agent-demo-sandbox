import { ComponentFixture, TestBed } from '@angular/core/testing';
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

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';

describe('NeonatalComponent', () => {
  let component: NeonatalComponent;
  let fixture: ComponentFixture<NeonatalComponent>;
  let httpClient:HttpClient;
  let httpTestingController: HttpTestingController;
  let authservice:AuthenticationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [NeonatalComponent],
      imports:[ModalModule.forRoot(), HttpClientTestingModule, 
        RouterTestingModule,     
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),],
      providers:[{provide:ModuleComponent, useClass:NeonatalComponent},
        BsModalService,FieldRulesService,LoaderService,RulesService,AuthenticationService,
        BsModalRef,AccessLogService,PatientService,OpenitemsService,LockingService,CoreService,
        CMValidators,HelpService]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NeonatalComponent);
    component = fixture.componentInstance;
    httpClient= TestBed.inject(HttpClient);
    httpTestingController =  TestBed.inject(HttpTestingController);
    authservice = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
