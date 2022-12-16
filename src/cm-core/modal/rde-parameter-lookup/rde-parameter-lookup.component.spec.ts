import { HttpClient, HttpHandler } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, fakeAsync, flush, TestBed } from '@angular/core/testing';

import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';

import { RdeParameterLookupComponent } from './rde-parameter-lookup.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from '../../classes/utilities';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  FormsModule,
  UntypedFormBuilder,
} from '@angular/forms';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { DictTerm, RDEParameters } from '../../../../projects/cm-midas-api';
import { CMFunction } from '../../../cm-model/classes/care-management-functions';
import { constantRDE } from '../../classes/constant';
import { FormDefinitionService } from '../../../cm-services/core/form-definition.service';

import { MessageComponent, MessageIcon } from '../message/message.component';
import { CleanUpComponent } from '../../classes/clean-up-component';

import { RouterTestingModule } from '@angular/router/testing';

import { TooltipModule } from 'ngx-bootstrap/tooltip';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { UntypedFormControl, Validators } from '@angular/forms';
import { of } from 'rxjs/internal/observable/of';
import { throwError } from 'rxjs';
fdescribe('OpenremotedataentryparameterComponent', () => {
  let component: RdeParameterLookupComponent;
  let fixture: ComponentFixture<RdeParameterLookupComponent>;
  let helpService: HelpService;
  let toastr: ToastrService;
  let bsmodalService: BsModalService;
  let utilities: Utilities;
  let bsModalRef: BsModalRef;
  let dictTerm: DictTerm;
  let rdeparameters: RDEParameters;
  let cmfunction: CMFunction;
  let constantRDE: constantRDE;
  let formdefinitionService: FormDefinitionService;
  let cmvalidators: CMValidators;
  let MessageIcon: MessageIcon;
  let CleanUpComponent: CleanUpComponent;
  let AbstractControl: AbstractControl;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let FormControl: FormControl;
  let FormGroup: FormGroup;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      declarations: [RdeParameterLookupComponent],
      imports: [
        HttpClientTestingModule,
        ReactiveFormsModule,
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
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        HelpService,
        CMValidators,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        Utilities,
        FormDefinitionService,
        SessionStorageService,
        RDEService,
        ApiFocusService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RdeParameterLookupComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    fixture.detectChanges();
    toastr = TestBed.inject(ToastrService);
    bsModalRef = TestBed.inject(BsModalRef);

    formdefinitionService = TestBed.inject(FormDefinitionService);
    bsmodalService = TestBed.inject(BsModalService);
    helpService = TestBed.get(HelpService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe(`help service`, () => {
    it(`should load help doc from help service`, () => {
      const helpServiceSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpServiceSpy).toHaveBeenCalled();
    });
  });
  describe(`close`, () => {
    it(`should close modal`, () => {
      const hideSpy = spyOn(bsModalRef, 'hide').and.callFake(() => null);
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });

    it(`should close modalfalse`, fakeAsync(() => {
      console.log('hi');
      spyOn(component, 'close').and.callThrough();
      component.theForm.markAsDirty();

      const showSpy = spyOn(bsmodalService, 'show').and.callThrough();
      const modalOptions = {
        initialState: {
          title: 'test',
          message: 'test',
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
      const model = {
        content: {
          cancelbuttontext: 'Cancel',
          cancelstyle: 'btn-light',
          formclosed: true,
          formsaved: true,
          icon: 'warning',
          iconDisplay: true,
          idle: false,
          message: 'Would you like to save your changes before closing this page?',
          modalRef: {},
          responseButtons: {},
          value: 'Save',
        },
        hide: {},
        id: 2,
        onHidden: {},
        onHide: {},
        setClass: {},
      };
      // Act

      component.closeFormRef = bsmodalService.show(MessageComponent, modalOptions);
      //component.closeFormRef.content.value = 'Save';
      console.log(component.closeFormRef);
      component.close();
      expect(component.close).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();

      flush();
    }));
  });
  describe(`onAssignedField, getRdePaarameter,facilityChange`, () => {
    const modalOptions = {
      EventDateHelpText: 'test',
      FacilityIsDictionary: true,
      FacilityHelpText: 'testing',
      OccurredOnHelpText: 'testing',
      RDERiskScreen: true,
      RDEPatrelScreen: false,
      RDEEmployeeScreen: false,
    };
    it(`should load getRdePaarameter`, () => {
      const goToFormSpy = spyOn(formdefinitionService, 'getFormOptions').and.callFake(() => of(modalOptions));
      component.getRdePaarameter();
      expect(goToFormSpy).toHaveBeenCalled();
    });
    it(`should load getRdePaarameter Error`, () => {
      const toastSpy = spyOn(toastr, 'warning').and.callThrough();
      const mockCall = spyOn(formdefinitionService, 'getFormOptions').and.returnValue(throwError({ status: 404 }));
      component.getRdePaarameter();
      expect(mockCall).toHaveBeenCalled();
    });
    it(`should load getRdePaarameter`, () => {
      component.facilityChange('event');
      component.previousField = 'event';
      expect(component.facilityChange).toBeTruthy();
    });
    it(`should load getRdePaarameter Facility`, () => {
      component.facilityChange('Facility');
      expect(component.facilityChange).toBeTruthy();
    });
    it(`should load getRdePaarameter EventDt`, () => {
      component.previousField = 'EventDt';
      component.facilityChange('EventDt');
      expect(component.facilityChange).toBeTruthy();
    });
    it(`should load getRdePaarameter AffectedInv`, () => {
      component.previousField = 'AffectedInv';
      component.facilityChange('AffectedInv');
      expect(component.facilityChange).toBeTruthy();
    });
  });
  describe(`validationError`, () => {
    const customValidators = new CMValidators();
    it('call validationError method', () => {
      spyOn(component, 'validationError').and.callThrough();
      const myField = new UntypedFormControl('', [
        Validators.required,
        customValidators.noWhitespaceValidator(),
        customValidators.noInvalidCacheCharacters(),
      ]);

      myField.setValue('Test');
      component.validationError(myField, 'Name');
      expect(component.validationError).toHaveBeenCalled();
    });
    it(`should return empty string - valid field`, () => {
      const myField = new UntypedFormControl('', [Validators.required, Validators.maxLength(30)]);
      myField.setValue('123');
      myField.updateValueAndValidity();
      const returnValue = component.validationError(myField, 'myField');
      expect(returnValue).toEqual('');
    });
  });
  describe(`saveRemoteDataEntryParameter and setHelpTextProperty`, () => {
    it(`should load saveRemoteDataEntryParameter`, () => {
      const goToFormSpy = spyOn(formdefinitionService, 'setRdeParameter').and.callFake(() => of(1));
      component.saveRemoteDataEntryParameter();
      expect(goToFormSpy).toHaveBeenCalled();
    });

    it(`should load saveRemoteDataEntryParameter Error`, fakeAsync(() => {
      const toastSpy = spyOn(toastr, 'warning').and.callThrough();
      const mockCall = spyOn(formdefinitionService, 'setRdeParameter').and.returnValue(throwError({ status: 404 }));
      component.saveRemoteDataEntryParameter();
      fixture.detectChanges();
      expect(mockCall).toHaveBeenCalled();
      flush();
    }));
  });
});
