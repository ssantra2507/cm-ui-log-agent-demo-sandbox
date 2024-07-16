/* eslint-disable @typescript-eslint/no-unused-vars */
import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { RdeHomeComponent } from './rde-home.component';
import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive, NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ListboxModule } from 'primeng/listbox';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Injectable, NO_ERRORS_SCHEMA } from '@angular/core';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DatePipe } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { HelpService } from 'src/app/cm-help/service/help.service';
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

xdescribe('RdeHomeComponent', () => {
  let component: RdeHomeComponent;
  let fixture: ComponentFixture<RdeHomeComponent>;
  let modalService: BsModalService;
  let modalRef: BsModalRef;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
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
        { provide: IdleExpiry, useClass: MockExpiry },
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
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeHomeComponent);
    component = fixture?.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  // describe('cancelFormLookup',()=>{
  //   // it('on btn click call cancelFormLookup()', fakeAsync(()=>{
  //   //   spyOn(component, 'cancelFormLookup').and.callThrough();
  //   //   fixture.debugElement.nativeElement.querySelector('.ipad-cancel-button').click();
  //   //   tick();
  //   //   fixture.detectChanges();
  //   //   expect(component.cancelFormLookup).toHaveBeenCalled();
  //   // }));

  //   it('on btn click call cancelFormLookup() is cancelButtonClicked is true / false', fakeAsync(()=>{
  //     spyOn(component, 'cancelFormLookup');
  //     const buttonclicked = true;
  //     component.cancelFormLookup();
  //     fixture.detectChanges();
  //     expect(component.cancelButtonClicked).toEqual(false);
  //   }));
  // });

  // describe('cancelPatientLookup',()=>{

  //   it('on btn click call cancelPatientLookup() is showpatienlookup is true / false', fakeAsync(()=>{
  //     spyOn(component, 'cancelPatientLookup');
  //     const showpatienlookup = false;
  //     component.cancelPatientLookup();
  //     fixture.detectChanges();
  //     expect(component.showPatientLookup).toEqual(showpatienlookup);
  //   }));

  //   it('updateFormHeaders by calling cancelPatientLookup method', fakeAsync(()=>{
  //     const spy_updatefromHeader = spyOn(component,'updateFormHeaders').and.callThrough();
  //     component.cancelPatientLookup();
  //     expect(spy_updatefromHeader).toHaveBeenCalled();
  //   }));
  // });

  // describe('updateFormHeaders method',()=>{
  //   describe('condition 1-- if true and form value avaliable',()=>{
  //     it('updates form headers given location within form navigation (titles...)', fakeAsync(()=>{
  //       component.showPatientLookup = true;
  //       component.rdeForm.controls.selectedForm.setValue({ Name: 'Form' });
  //       component.updateFormHeaders();
  //       let title = 'Select a Patient and Encounter';
  //       expect(component.formTitle).toEqual(title);
  //     }));

  //     it('updates form headers given location within form navigation (titles...)', fakeAsync(()=>{
  //       component.showPatientLookup = true;
  //       component.rdeForm.controls.selectedForm.setValue({ Name: 'Form' });
  //       const spy_showFormHeader = spyOn(component.rdeService,'showFormHeader').and.callThrough();
  //       component.updateFormHeaders();
  //       expect(spy_showFormHeader).toHaveBeenCalled();
  //     }));
  //   });
  //   describe('condition 2-- else/false',()=>{
  //     it('updates form headers given location within form navigation (titles...)',fakeAsync(()=>{
  //       component.showPatientLookup = false;
  //       component.updateFormHeaders();
  //       let title = 'Form Selected';
  //       expect(component.formTitle).toEqual(title);
  //     }));

  //     it('updates form headers given location within form navigation (titles...)',fakeAsync(()=>{
  //       component.showPatientLookup = false;
  //       const spy_showFormHeader = spyOn(component.rdeService,'showFormHeader').and.callThrough();
  //       component.updateFormHeaders();
  //       expect(spy_showFormHeader).toHaveBeenCalled();
  //     }));
  //   });
  // });

  xdescribe(`checkAccess`, () => {
    xit(`should return true if timeout has not expired and rde modules are allowed`, () => {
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

    xit(`should return false if service has timed out`, () => {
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

    xit(`should return false if no rde modules are allowed`, () => {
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

  xdescribe(`cancelPatientLookup`, () => {
    xit(`should set showPatientLookup to false and call updateHeaders() method`, () => {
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

  xdescribe(`updateFormHeaders`, () => {
    xit(`should update title and show header for patient lookup screen`, () => {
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

    xit(`should update title and show header for facility lookup screens`, () => {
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
