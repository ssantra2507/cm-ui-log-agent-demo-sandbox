// import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

// import { FormPreviewComponent } from './form-preview.component';

// import { HttpClientTestingModule } from '@angular/common/http/testing';
// import { RouterTestingModule } from '@angular/router/testing';
// import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
// import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormControl, Validators } from '@angular/forms';
// import { ToastrModule } from 'ngx-toastr';
// import { BsModalService } from 'ngx-bootstrap/modal';
// import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
// import { PositioningService } from 'ngx-bootstrap/positioning';
// import { CMValidators } from 'src/cm-core/classes/validators';
// import {
//   AuthenticationService,
//   PatientService,
//   LockingService,
//   CoreService,
//   QMService,
// } from 'src/cm-services/public-api';
// import * as testData from 'src/cm-app/app/test-data/variables';
// import { HelpService } from 'src/cm-help/service/help.service';
// import { of, throwError } from 'rxjs';
// import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
// import { ActivatedRoute, convertToParamMap } from '@angular/router';
// import { Component, Injectable } from '@angular/core';
// import { RdeService } from 'src/cm-services/core/rde.service';
// import { Utilities } from 'src/cm-core/classes/utilities';
// import {
//   PatientService as ApiPatientService,
//   CoreService as ApiCoreService,
//   AuthService as ApiAuthService,
//   HelpService as ApiHelpService,
//   EncounterService as ApiEncounterService,
//   WorklistService as ApiWorklistService,
//   RDEService as ApiRDEService,
//   FocusService as ApiFocusService,
//   FocusDefnType,
//   QMService as ApiQMService,
//   RiskService,
//   FocusDefnCriteriaOrigin,
//   BaseFieldTypes,
// } from 'projects/cm-midas-api';

// const theData = {
//   RootField: {
//     Columns: 1,
//     FieldID: 'F0',
//     Fields: [
//       {
//         FieldID: 'F1',
//         FieldWidth: 210,
//         FieldHeight: 20,
//         Name: 'DJH Text Box',
//         ProcessFocusColumnHeader: 'DJH Text Box',
//         Prompt: 'DJH Text Box:',
//         PromptWidth: 120,
//         RuleDisplayName: 'DJH Text Box',
//         Type: BaseFieldTypes.TextSingle,
//       },
//       {
//         FieldID: 'F2',
//         FieldWidth: 70,
//         FieldHeight: 20,
//         Name: 'DJH adding a new time field',
//         ProcessFocusColumnHeader: 'DJH adding a new time field',
//         Prompt: 'DJH adding a new time field:',
//         PromptWidth: 120,
//         RuleDisplayName: 'DJH adding a new time field',
//         Type: BaseFieldTypes.TextMultiple,
//       },
//     ],
//     Type: BaseFieldTypes.Group,
//   },
//   PatientOID: 19231,
//   EncounterOID: 250301,
//   EpisodeOID: 2,
//   ProviderOID: 0,
//   OrganizationOID: 0,
//   FocusIDNumber: '20-175',
//   OID: 336,
//   Name: 'DJH IE11 TEXT BOX TEST',
//   HasSpecialValidation: false,
//   SessionID: 101379,
//   WorkID: 2,
//   DateOfFocus: '07/28/2020',
//   Completed: false,
//   Type: FocusDefnType.Encounter,
//   LockID: 0,
//   FocusOID: 336,
//   AuthenticationRequired: true,
//   Draft: false,
//   Origin: FocusDefnCriteriaOrigin.Focus,
// };

// const formItem = {
//   OID: 1213,
//   Name: 'TLB FOCUS PATIENT',
//   HasSpecialValidation: false,
//   SessionID: 104094,
//   WorkID: 1,
//   HelpText: 'Help Text for Patient Focus',
//   Type: FocusDefnType.Patient,
//   FocusOID: 1213,
//   AuthenticationRequired: false,
//   Draft: false,
//   Origin: FocusDefnType.Patient,
// };

// @Injectable()
// class MockAuthenticationService extends AuthenticationService {
//   getUser() {
//     return testData.midasUser;
//   }
//   logout() {}
// }

// describe('FormPreviewComponent', () => {
//   let component: FormPreviewComponent;
//   let fb: UntypedFormBuilder;
//   let modalService: BsModalService;
//   let helpService: HelpService;
//   let patientService: PatientService;
//   let lockingService: LockingService;
//   let coreService: CoreService;
//   let customValidators: CMValidators;
//   let fixture: ComponentFixture<FormPreviewComponent>;

//   beforeEach(waitForAsync(() => {
//     TestBed.configureTestingModule({
//       declarations: [FormPreviewComponent],
//       imports: [
//         FormsModule,
//         ReactiveFormsModule,
//         HttpClientTestingModule,
//         RouterTestingModule,
//         ToastrModule.forRoot({
//           positionClass: 'toast-bottom-center',
//           preventDuplicates: true,
//           timeOut: 4000,
//           closeButton: true,
//           tapToDismiss: true,
//         }),
//         NgIdleKeepaliveModule.forRoot(),
//       ],
//       providers: [
//         BsModalService,
//         ComponentLoaderFactory,
//         PositioningService,
//         CMValidators,
//         HelpService,
//         {
//           provide: AuthenticationService,
//           useClass: MockAuthenticationService,
//         },
//         {
//           provide: ActivatedRoute,
//           useValue: {
//             snapshot: {
//               paramMap: convertToParamMap({
//                 FormOID: '1',
//               }),
//             },
//           },
//         },
//         Utilities,
//         ApiPatientService,
//         ApiCoreService,
//         ApiAuthService,
//         ApiHelpService,
//         ApiEncounterService,
//         ApiWorklistService,
//         ApiRDEService,
//         ApiFocusService,
//         ApiQMService,
//         QMService,
//         RiskService,
//       ],
//     }).compileComponents();
//   }));

//   beforeEach(() => {
//     fixture = TestBed.createComponent(FormPreviewComponent);
//     component = fixture.componentInstance;
//     fb = TestBed.inject(UntypedFormBuilder);
//     modalService = TestBed.inject(BsModalService);
//     helpService = TestBed.inject(HelpService);
//     coreService = TestBed.inject(CoreService);
//     patientService = TestBed.inject(PatientService);
//     lockingService = TestBed.inject(LockingService);
//     customValidators = TestBed.inject(CMValidators);
//     fixture.detectChanges();
//     component.theForm = fb.group({
//       focusDate: new UntypedFormControl(),
//       focusID: new UntypedFormControl(),
//       completed: new UntypedFormControl(),
//       Files: fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
//     });
//     component.theData = theData;
//   });

//   it('should create', () => {
//     expect(component).toBeTruthy();
//   });

//   describe(`ngOnInit`, () => {
//     it(`should initialize default properties for rde-app-footer controls`, () => {
//       // Arrange
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(component.formSaved).toEqual(false);
//       expect(component.rdeService.displayCloseFormModal).toEqual(true);
//       expect(component.rdeService.formEntry).toEqual(true);
//       expect(component.rdeService.formCompleted).toEqual(false);
//       expect(component.formOID).toEqual(1);
//     });

//     it(`should get url parameters`, () => {
//       // Arrange
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(component.formOID).toEqual(1);
//     });

//     it(`should start timeout`, () => {
//       // Arrange
//       const timeoutSpy = spyOn(component.rdeService, 'startTimeout').and.callThrough();
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(timeoutSpy).toHaveBeenCalled();
//     });

//     it(`should request user form item (get)`, () => {
//       // Arrange
//       const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callThrough();
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(userFormGetSpy).toHaveBeenCalled();
//     });

//     it(`should validate form oid`, () => {
//       // Arrange
//       const validateFormSpy = spyOn(component, 'validateFormOID').and.callFake(() => true);
//       const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
//         of({ AuthenticationRequired: true, Type: FocusDefnType.Patient })
//       );

//       // Act
//       component.ngOnInit();

//       // Assert
//       expect(validateFormSpy).toHaveBeenCalled();
//     });

//     it(`should set patient/encounter data when patient/encounter is selected`, () => {
//       // Arrange
//       component.rdeService.selectedPatient = testData.patient;
//       const formItem = {
//         AuthenticationRequired: false,
//       };
//       const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({ Type: 'Process' }));
//       const setPatientSpy = spyOn(component.patientService, 'setPatient').and.callFake(() => of(null));
//       spyOn(component, 'validateFormOID').and.callFake(() => true);

//       // Act
//       component.ngOnInit();

//       // Assert
//       expect(component.validateFormOID()).toBeTruthy();
//       expect(setPatientSpy).toHaveBeenCalled();
//     });

//     it(`should not set patient/encounter data when patient/encounter is not selected`, () => {
//       // Arrange
//       const setPatientSpy = spyOn(component.patientService, 'setPatient').and.callThrough();
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(setPatientSpy).toHaveBeenCalledTimes(0);
//     });

//     it(`should initialize form`, () => {
//       // Arrange
//       component.rdeService.selectedPatient = testData.patient;
//       const formItem = {
//         AuthenticationRequired: false,
//       };
//       const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({ Type: 'Process' }));
//       const initFormSpy = spyOn(component, 'initForm').and.callThrough();
//       // Act
//       component.ngOnInit();
//       // Assert
//       expect(component.validateFormOID()).toBeTruthy();
//       expect(initFormSpy).toHaveBeenCalled();
//     });
//   });

//   describe(`ngOnDestroy`, () => {
//     it(`should remove lock when lock is set`, () => {
//       // Arrange
//       component.lockId = 1;
//       const removeLockSpy = spyOn(lockingService, 'removeLock').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(removeLockSpy).toHaveBeenCalled();
//     });

//     it(`should not remove lock when lock is not set`, () => {
//       // Arrange
//       const removeLockSpy = spyOn(lockingService, 'removeLock').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(removeLockSpy).toHaveBeenCalledTimes(0);
//     });

//     it(`should cleanup header`, () => {
//       // Arrange
//       const cleanupHeaderSpy = spyOn(component.rdeService, 'cleanupHeader').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(cleanupHeaderSpy).toHaveBeenCalled();
//     });

//     it(`should stop timeout`, () => {
//       // Arrange
//       const stopTimeoutSpy = spyOn(component.rdeService, 'stopTimeout').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(stopTimeoutSpy).toHaveBeenCalled();
//     });

//     it(`should unsubscribe from saveFormSubscription`, () => {
//       // Arrange
//       const saveFormSubscriptionSpy = spyOn(component.saveFormSubscription, 'unsubscribe').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(saveFormSubscriptionSpy).toHaveBeenCalled();
//     });

//     it(`should unsubscribe from closeFormSubscription`, () => {
//       // Arrange
//       const closeFormSubscriptionSpy = spyOn(component.closeFormSubscription, 'unsubscribe').and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(closeFormSubscriptionSpy).toHaveBeenCalled();
//     });

//     it(`should unsubscribe from toggleFormCompleteSubscription`, () => {
//       // Arrange
//       const toggleFormCompleteSubscriptionSpy = spyOn(
//         component.toggleFormCompleteSubscription,
//         'unsubscribe'
//       ).and.callThrough();
//       // Act
//       component.ngOnDestroy();
//       // Assert
//       expect(toggleFormCompleteSubscriptionSpy).toHaveBeenCalled();
//     });
//   });

//   describe(`checkTimeout`, () => {
//     it(`should return false when rde service is not timed out`, () => {
//       // Arrange
//       component.rdeService.timeoutExpired = false;
//       // Act
//       // Assert
//       expect(component.checkTimeout()).toEqual(false);
//     });
//     it(`should return true when rde service is timed out`, () => {
//       // Arrange
//       component.rdeService.timeoutExpired = true;
//       // Act
//       // Assert
//       expect(component.checkTimeout()).toEqual(true);
//     });
//     it(`should close modals when rde service is timed out`, () => {
//       // Arrange
//       component.rdeService.timeoutExpired = true;
//       component.focusName = 'test';
//       component.qualifyingCriteria = 'test';
//       const hideSpy = spyOn(component.modalService, 'hide').and.callThrough();
//       // Act
//       component.OpenQualifyingCriteria();
//       component.checkTimeout();
//       // Assert
//       expect(hideSpy).toHaveBeenCalledTimes(1);
//     });
//   });

//   describe(`validateFormOID`, () => {
//     it(`should redirect user to patient select if form is of type 'P' or 'E' and no patient selected`, () => {
//       // Arrange
//       component.focusType = FocusDefnType.Patient;
//       component.rdeService.selectedPatient = null;
//       component.formItem = { AuthenticationRequired: false };
//       const navigateSpy = spyOn(component.router, 'navigate').and.callFake(() => null);

//       // Act
//       component.validateFormOID();

//       // Assert
//       expect(navigateSpy).toHaveBeenCalled();
//     });

//     it(`should not redirect user if form is of type 'P' or 'E' and patient is selected`, () => {
//       // Arrange
//       component.formItem = { AuthenticationRequired: true };
//       component.focusType = FocusDefnType.Patient;
//       component.rdeService.selectedPatient = testData.patient;
//       const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
//         of({ AuthenticationRequired: true, Type: FocusDefnType.Patient })
//       );
//       spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
//       const navigateSpy = spyOn(component.router, 'navigate').and.callFake(() => null);
//       spyOn<any>(component, 'getForm').and.callFake(() => null);

//       // Act
//       component.validateFormOID();

//       // Assert
//       expect(navigateSpy).toHaveBeenCalledTimes(0);
//     });

//     it(`should remove selected patient and cleanup header if form is of type 'PR' and patient is selected`, () => {
//       // Arrange
//       component.focusType = 'Process';
//       component.rdeService.selectedPatient = testData.patient;
//       component.formItem = { AuthenticationRequired: false };
//       const cleanupHeaderSpy = spyOn(component.rdeService, 'cleanupHeader').and.callThrough();
//       // Act
//       component.validateFormOID();
//       // Assert
//       // expect(component.rdeService.selectedPatient).toEqual(null);
//       expect(cleanupHeaderSpy).toHaveBeenCalledTimes(1);
//     });
//   });

//   describe(`getReturnRoute`, () => {
//     it(`should return route for process focus studies`, () => {
//       // Arrange
//       component.returnRoute = '/focus';
//       component.focusType = FocusDefnType.Process;

//       // Assert
//       expect(component.getReturnRoute()).toEqual(component.returnRoute);
//     });

//     it(`should return route for non-process focus studies`, () => {
//       // Arrange
//       component.returnRoute = '/focus';
//       component.focusType = FocusDefnType.Patient;

//       // Assert
//       expect(component.getReturnRoute()).toEqual('/focus/home/1');
//     });
//   });

//   describe(`toggleFormComplete`, () => {
//     it(`should set formCompleted flag to opposite of current boolean value`, () => {
//       // Arrange
//       component.rdeService.formCompleted = true;
//       // Act
//       component.toggleFormComplete();
//       // Assert
//       expect(component.rdeService.formCompleted).toEqual(false);
//     });
//     it(`should act as dirtying form by setting displayCloseFormModal to true`, () => {
//       // Arrange
//       component.rdeService.displayCloseFormModal = false;
//       // Act
//       component.toggleFormComplete();
//       // Assert
//       expect(component.rdeService.displayCloseFormModal).toEqual(true);
//     });
//   });

//   describe(`finishLoading`, () => {
//     it(`should set loader to false`, () => {
//       // Arrange
//       component.isLoading = true;
//       // Act
//       component.finishLoading();
//       // Assert
//       expect(component.isLoading).toEqual(false);
//     });
//   });

//   describe(`loadHelpDocument`, () => {
//     it(`should load help document`, () => {
//       // Arrange
//       const helpSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
//       // Act
//       component.loadHelpDocument();
//       // Assert
//       expect(helpSpy).toHaveBeenCalled();
//     });
//   });

//   describe(`navigateToReturnRoute`, () => {
//     it(`if part`, () => {
//       // Arrange
//       const routerSpy = spyOn(component.router, 'navigate').and.callFake(() => null);
//       component.returnRoute = 'abc';
//       // component.authenticationService.showSwitchSitesMenu = false;
//       // Act
//       component.navigateToReturnRoute();
//       // Assert
//       // expect(routerSpy).toHaveBeenCalledWith([component.returnRoute], { queryParams: { menu: 0 } });
//       expect(routerSpy).toHaveBeenCalled();
//     });

//     it(`else part`, () => {
//       // Arrange
//       const routerSpy = spyOn(component.router, 'navigate').and.callFake(() => null);
//       component.returnRoute = 'abc';
//       // component.authenticationService.showSwitchSitesMenu = true;
//       // Act
//       component.navigateToReturnRoute();
//       // Assert
//       expect(routerSpy).toHaveBeenCalledWith([component.returnRoute]);
//     });
//   });
// });
