import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ModalModule } from 'ngx-bootstrap/modal';
import { FieldRulesMessageComponent } from './fieldrulesmessage.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { HelpService as ApiHelpService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';

describe('FieldRulesMessageComponent', () => {
  let component: FieldRulesMessageComponent;
  let fixture: ComponentFixture<FieldRulesMessageComponent>;
  let modalRef: BsModalRef;
  let helpService: HelpService;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FieldRulesMessageComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        ApiHelpService,
        BsModalRef,
        ApiCoreService,
        ApiHomeService,
        ApiAuthService,
        ApiPatientService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldRulesMessageComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
    helpService = TestBed.inject(HelpService);
    fixture.detectChanges();
  });

  afterEach(() => {
    modalRef = null;
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('close test', () => {
    const hideSpy = spyOn(modalRef, 'hide');
    component.close();
    expect(hideSpy).toHaveBeenCalled();
  });
});
