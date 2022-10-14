import { ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';

import { MicrobiologyComponent } from './microbiology.component';
import {ModalModule,BsModalService,BsModalRef} from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';

import { RouterTestingModule } from '@angular/router/testing';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';

describe('MicrobiologyComponent', () => {
  let component: MicrobiologyComponent;
  let fixture: ComponentFixture<MicrobiologyComponent>;
  let authservice:AuthenticationService;
  let cCoreService: CoreService

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MicrobiologyComponent],
      imports:[
        ModalModule.forRoot(),
        HttpClientTestingModule,
        RouterTestingModule
      ],
      providers:[
        BsModalService,
        AccessLogService,
        AuthenticationService,
        CoreService,
        DictionaryService,
        LockingService,
        OpenitemsService,
        PatientService,
        BsModalRef,
        RiskEventService,{provide:ModuleComponent, useClass:MicrobiologyComponent}]
    }).compileComponents();
  });

  beforeEach(fakeAsync(() => {
    fixture = TestBed.createComponent(MicrobiologyComponent);
    component = fixture.componentInstance;
    authservice = TestBed.inject(AuthenticationService);
    cCoreService = TestBed.inject(CoreService);
    fixture.detectChanges();
  }));

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });
});
