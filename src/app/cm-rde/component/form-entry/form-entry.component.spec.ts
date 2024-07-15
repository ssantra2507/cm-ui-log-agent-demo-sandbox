import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormEntryComponent } from './form-entry.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { Keepalive } from '@ng-idle/keepalive';
import { RdeTimeoutComponent } from '../rde-timeout/rde-timeout.component';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/app/cm-core/modal/message/message.component';
import { Idle, IdleExpiry } from '@ng-idle/core';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
  FocusService as ApiFocusService,
  FocusDefnType,
} from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/app/cm-core/classes/clean-up-component';
import { BrowserTestingModule } from '@angular/platform-browser/testing';
import { Injectable } from '@angular/core';

const modalOptions: any = {
  initialState: {
    title: 'test',
    message: 'test',
    icon: 'test',
    cancelbuttontext: 'test',
    cancelstyle: 'test',
    responseButtons: [{ text: 'test', value: 'test' }],
  },
  animated: true,
  keyboard: false,
  backdrop: 'static' as 'static',
  ignoreBackdropClick: true,
  class: 'message-dialog',
};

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

describe('FormEntryComponent', () => {
  let component: FormEntryComponent;
  let fixture: ComponentFixture<FormEntryComponent>;
  let modalService: BsModalService;
  let modalRef: BsModalRef;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        CmCoreModule,
        FormsModule,
        ReactiveFormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      declarations: [FormEntryComponent, RdeTimeoutComponent],
      providers: [
        AuthenticationService,
        Keepalive,
        HelpService,
        BsModalService,
        BsModalRef,
        Idle,
        IdleExpiry,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
        { provide: FormEntryComponent, useClass: CleanUpComponent },
        { provide: IdleExpiry, useClass: MockExpiry },
        BrowserTestingModule,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormEntryComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`checkAccess`, () => {
    it(`should return true if timeout has not expired and rde modules are allowed`, () => {
      // Arrange
      component.rdeService.timeoutExpired = false;
      component.rdeService.rdeAccess = true;
      component.attachModalRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
      // Act
      component.checkAccess();
      // Assert
      expect(component.checkAccess()).toEqual(true);
      expect(hideSpy).toHaveBeenCalledTimes(0);
    });

    it(`should return false if service has timed out`, () => {
      // Arrange
      component.rdeService.timeoutExpired = true;
      component.rdeService.rdeAccess = true;
      component.attachModalRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
      // Act
      component.checkAccess();
      // Assert
      expect(component.checkAccess()).toEqual(false);
      expect(hideSpy).toHaveBeenCalled();
    });

    it(`should return false if no rde modules are allowed`, () => {
      // Arrange
      component.rdeService.timeoutExpired = false;
      component.rdeService.rdeAccess = false;
      component.attachModalRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
      // Act
      component.checkAccess();
      // Assert
      expect(component.checkAccess()).toEqual(false);
      expect(hideSpy).toHaveBeenCalled();
    });
  });
});
