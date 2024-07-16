import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { NonPatientComponent } from './non-patient.component';
import { TextComponent } from '../../controls/text/text.component';
import { DictionaryComponent } from '../../controls/dictionary/dictionary.component';
import { DateComponent } from '../../controls/date/date.component';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { DatePipe } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/app/cm-core/modal/message/message.component';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { FormsModule } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { Utilities } from '../../classes/utilities';

describe('NonPatientComponent', () => {
  let component: NonPatientComponent;
  let fixture: ComponentFixture<NonPatientComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [NonPatientComponent, MessageComponent, TextComponent, DateComponent, DictionaryComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        DatePipe,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        Utilities,
      ],
      teardown: { destroyAfterEach: false },
    })
      /*.overrideModule(BrowserDynamicTestingModule, {
        set: {
          entryComponents: [MessageComponent],
        },
      })*/
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NonPatientComponent);
    component = fixture.componentInstance;
    component.theForm = formBuilder.group({
      NonPTName: '',
      NonPTID: '',
      NonPTDOB: '',
      NonPTAge: '',
      NonPTOccupation: '',
      NonPTSex: '',
      NonPTAddress1: '',
      NonPTAddress2: '',
      NonPTCity: '',
      NonPTState: '',
      NonPTZIP: '',
      NonPTHomePhone: '',
      NonPTWorkPhone: '',
      NonPTCellPhone: '',
      CurrentAge: '',
      DateOfEvent: '',
    });

    fixture.detectChanges();
  });

  afterEach(() => {
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
