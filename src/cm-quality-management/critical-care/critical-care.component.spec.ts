import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DrugTherapyComponent } from '../drug-therapy/drug-therapy.component';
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

import { ChangeDetectorRef } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService, ModalModule, BsModalRef } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';

import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { NgxSpinnerService } from 'ngx-spinner';

import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

xdescribe('DrugTherapyComponent', () => {
  let component: DrugTherapyComponent;
  let fixture: ComponentFixture<DrugTherapyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DrugTherapyComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgxSpinnerService,
        FormsModule,
        ReactiveFormsModule,
      ],
      providers: [
        RiskEventService,
        PatientService,
        OpenitemsService,
        LockingService,
        DictionaryService,
        CoreService,
        AuthenticationService,
        AccessLogService,
        ChangeDetectorRef,
        BsModalService,
        BsModalRef,
        CMValidators,
        HelpService,
        FieldRulesService,
        LoaderService,
        RulesService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DrugTherapyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
