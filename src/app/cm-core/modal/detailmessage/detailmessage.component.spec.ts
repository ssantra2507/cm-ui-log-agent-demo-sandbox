import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ModalModule } from 'ngx-bootstrap/modal';
import { DetailMessageComponent } from './detailmessage.component';
import { HelpService } from 'src/app/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  QMService as ApiQMService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { QMService } from 'src/app/cm-services/public-api';
xdescribe('DetailMessageComponent', () => {
  let component: DetailMessageComponent;
  let fixture: ComponentFixture<DetailMessageComponent>;
  let modalRef: BsModalRef;
  let spy: any;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DetailMessageComponent],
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
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiQMService,
        ApiRiskService,
        QMService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DetailMessageComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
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
    spy = spyOn(modalRef, 'hide');
    component.close();
    expect(spy).toHaveBeenCalled();
  });

  it('ngOnInit test', () => {
    // Arrange
    component.patientOID = 1;
    component.dictionaryEntry = { OID: 3, Name: 'Signa Health Plan' };
    component.purpose = 'Payer';

    // Act
    component.ngOnInit();

    // Assert
    expect(component.title).toEqual('Payer Info for Signa Health Plan');
  });
});
