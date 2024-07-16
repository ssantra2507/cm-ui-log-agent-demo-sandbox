import { async, ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';
import { FooterRdeComponent } from './footer-rde.component';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, Directive, Injectable } from '@angular/core';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { Keepalive } from '@ng-idle/keepalive';
import { Router } from '@angular/router';
import * as testData from '../../test-data/variables';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { Idle, IdleExpiry } from '@ng-idle/core';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';
import { RdeService } from 'src/app/cm-services/core/rde.service';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('FooterRdeComponent', () => {
  let router: Router;
  let authenticationService: AuthenticationService;
  let component: FooterRdeComponent;
  let fixture: ComponentFixture<FooterRdeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FooterRdeComponent],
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
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalRef,
        BsModalService,
        AuthenticationService,
        Keepalive,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        ApiRDEService,
        RdeService,
      ],
    })
      //.overrideModule(BrowserDynamicTestingModule, { set: { entryComponents: [] } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FooterRdeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
