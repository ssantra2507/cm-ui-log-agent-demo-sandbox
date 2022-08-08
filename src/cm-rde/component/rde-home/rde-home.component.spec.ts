/* eslint-disable @typescript-eslint/no-unused-vars */
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { RdeHomeComponent } from './rde-home.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive } from '@ng-idle/keepalive';
import { ListboxModule } from 'primeng/listbox';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DatePipe } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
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

const modalOptions = {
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

describe('RdeHomeComponent', () => {
  let component: RdeHomeComponent;
  let fixture: ComponentFixture<RdeHomeComponent>;
  let modalService: BsModalService;
  let modalRef: BsModalRef;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        ListboxModule,
        CmCoreModule,
        FormsModule,
        TooltipModule.forRoot(),
        ReactiveFormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [RdeHomeComponent],
      providers: [
        AuthenticationService,
        Keepalive,
        CMValidators,
        DatePipe,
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
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeHomeComponent);
    component = fixture.componentInstance;
    modalService = TestBed.get(BsModalService);
    modalRef = TestBed.get(BsModalRef);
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
      component.multipleEncountersRef = modalService.show(MessageComponent, modalOptions);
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
      component.multipleEncountersRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(modalService, 'hide').and.returnValue(null);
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
      component.multipleEncountersRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(modalService, 'hide').and.returnValue(null);
      // Act
      component.checkAccess();
      // Assert
      expect(component.checkAccess()).toEqual(false);
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`cancelPatientLookup`, () => {
    it(`should set showPatientLookup to false and call updateHeaders() method`, () => {
      // Arrange
      component.showPatientLookup = true;
      const updateHeadersSpy = spyOn(component, 'updateFormHeaders').and.callThrough();
      // Act
      component.cancelPatientLookup();
      // Assert
      expect(component.showPatientLookup).toEqual(false);
      expect(updateHeadersSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe(`updateFormHeaders`, () => {
    it(`should update title and show header for patient lookup screen`, () => {
      // Arrange
      component.showPatientLookup = true;
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Form' });
      const showFormHeaderSpy = spyOn(component.rdeService, 'showFormHeader').and.callThrough();
      // Act
      component.updateFormHeaders();
      // Assert
      expect(component.formTitle).toEqual('Select a Patient and Encounter');
      expect(showFormHeaderSpy).toHaveBeenCalledTimes(1);
    });

    it(`should update title and show header for facility lookup screen`, () => {
      // Arrange
      component.showPatientLookup = false;
      const showFormHeaderSpy = spyOn(component.rdeService, 'showFormHeader').and.callThrough();
      // Act
      component.updateFormHeaders();
      // Assert
      expect(component.formTitle).toEqual('Form Selected ');
      expect(showFormHeaderSpy).toHaveBeenCalledTimes(1);
    });
  });
});
