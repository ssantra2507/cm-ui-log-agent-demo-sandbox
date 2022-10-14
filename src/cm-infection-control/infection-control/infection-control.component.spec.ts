import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InfectionControlComponent } from './infection-control.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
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
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ChangeDetectorRef } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('InfectionControlComponent', () => {
  let component: InfectionControlComponent;
  let fixture: ComponentFixture<InfectionControlComponent>;
  let httpTestingController: HttpTestingController;
  let httpClient: HttpClient

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ InfectionControlComponent ],
      imports:[ModalModule.forRoot(),
        HttpClientTestingModule, 
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      providers:[BsModalService,BsModalRef,
        AccessLogService,AuthenticationService,
        CoreService, DictionaryService,LockingService,
        OpenitemsService, ChangeDetectorRef,PatientService,CMValidators, RiskEventService
      ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InfectionControlComponent);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    httpClient = TestBed.inject(HttpClient);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
