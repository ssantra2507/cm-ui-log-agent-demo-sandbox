import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ObservationComponent } from './observation.component';

import {   AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService} from 'src/cm-services/public-api';
import {  HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('ObservationComponent', () => {
  let component: ObservationComponent;
  let fixture: ComponentFixture<ObservationComponent>;
  let httpClient: HttpClient;
  let httpTestingController :HttpTestingController
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ObservationComponent],
      imports:[ModalModule.forRoot(),HttpClientTestingModule, 
        RouterTestingModule,
        FormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      providers:[HttpClientTestingModule,
        AuthenticationService,
        BsModalService, 
        BsModalRef,
        CoreService,
        LockingService,
        OpenitemsService,
        AccessLogService,
        PatientService,
      ]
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
