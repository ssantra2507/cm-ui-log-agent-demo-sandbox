import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InfectionControlComponent } from './infection-control.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
  CoreService as ApiCoreService,
} from 'src/cm-services/public-api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ChangeDetectorRef } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder } from '@angular/forms';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { HelpService } from 'projects/cm-midas-api/api/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

xdescribe('InfectionControlComponent', () => {
  let component: InfectionControlComponent;
  let fixture: ComponentFixture<InfectionControlComponent>;
  let httpTestingController: HttpTestingController;
  let httpClient: HttpClient;
  let openItemsService: OpenitemsService;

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
      providers:[
        BsModalRef,
        AuthenticationService,
        PatientService,
        FormBuilder,
        ToastrService,
        BsModalService,
        OpenitemsService,
        CMValidators,
        LockingService,
        ChangeDetectorRef,
        CoreService,
        AccessLogService,
        FieldRulesService,
        LoaderService,
        RulesService,
        NgxSpinnerService,
        HelpService,
        CommonPropertiesService,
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
