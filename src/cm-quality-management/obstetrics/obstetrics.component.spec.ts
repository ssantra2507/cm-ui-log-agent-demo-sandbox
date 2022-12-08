import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { ObstetricsComponent } from './obstetrics.component';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';

import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';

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

xdescribe('SurgeryComponent', () => {
  let component: ObstetricsComponent;
  let fixture: ComponentFixture<ObstetricsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ObstetricsComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ModalModule.forRoot(),
      ],
      providers: [
        AccessLogService,
        RiskEventService,
        PatientService,
        OpenitemsService,
        LockingService,
        DictionaryService,
        CoreService,
        AuthenticationService,
        RulesService,
        LoaderService,
        FieldRulesService,
        CMValidators,
        NgxSpinnerService,
        BsModalService,
        BsModalRef,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ObstetricsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
