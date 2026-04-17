import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RGHomeComponent } from './home.component';
import { ReactiveFormsModule, UntypedFormArray, Validators, UntypedFormBuilder, FormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { TextComponent } from 'src/cm-core/controls/text/text.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('RGHomeComponent', () => {
  let component: RGHomeComponent;
  let fixture: ComponentFixture<RGHomeComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async() => {
    await TestBed.configureTestingModule({
      declarations: [RGHomeComponent, DictionaryComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        FormsModule,
        TypeaheadModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
        ApiPatientService,
        Utilities,
      ],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RGHomeComponent);
    component = fixture.componentInstance;

    component.theModel = {};
    component.theForm = formBuilder.group({
      /** Demographic Tab */
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumbers: new UntypedFormArray([]),
      DOB: [
        '',
        [Validators.required, , customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()],
      ],
      Age: '',
      Sex: ['', Validators.required],
      DateOfDeath: [
        '',
        [
          customValidators.noFutureDateValidator(),
          customValidators.dateSyntaxValidator(),
          customValidators.notBeforeOtherDateValidator('DOB'),
        ],
      ],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: new UntypedFormArray([]),
      /** PhysiciansDirectives Tab */
      Physicians: new UntypedFormArray([]),
      AdvanceDirective: new UntypedFormArray([]),
      /** Home Tab */
      Address1: '',
      Address2: '',
      City: '',
      HomeCounty: '',
      State: '',
      ZIP: '',
      HomeCountry: '',
      HomePhoneNumber: '',
      HomeEmail: '',
      /** Work Tab */
      WorkAddress1: '',
      WorkAddress2: '',
      WorkCity: '',
      WorkCounty: '',
      WorkState: '',
      WorkZIP: '',
      WorkCountry: '',
      WorkPhoneNumber: '',
      WorkEmail: '',
      Organization: '',
      Occupation: '',
      VocationalEffort: '',
      /** Contacts Tab */
      Contacts: new UntypedFormArray([]),
      /** Insurance Tab */
      Payer: new UntypedFormArray([]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have correct default property values', () => {
      expect(component.invalidEmail).toEqual(false);
      expect(component.invalidZip).toEqual(false);
      expect(component.utils).toBeDefined();
      expect(component.utils instanceof Utilities).toBeTrue();
    });

    it('should have @Input bindings initialized', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theModel).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should call checkForValidEmail and checkForValidZip', () => {
      const emailSpy = spyOn(component, 'checkForValidEmail');
      const zipSpy = spyOn(component, 'checkForValidZip');

      component.ngOnInit();

      expect(emailSpy).toHaveBeenCalled();
      expect(zipSpy).toHaveBeenCalled();
    });
  });

  describe('checkForValidEmail', () => {
    it('should set invalidEmail to false when HomeEmail is valid', () => {
      component.theForm.get('HomeEmail').setValue('');
      component.theForm.get('HomeEmail').setErrors(null);

      component.checkForValidEmail();

      expect(component.invalidEmail).toEqual(false);
    });

    it('should set invalidEmail to true when HomeEmail is invalid', () => {
      component.theForm.get('HomeEmail').setErrors({ email: true });

      component.checkForValidEmail();

      expect(component.invalidEmail).toEqual(true);
    });
  });

  describe('checkForValidZip', () => {
    it('should set invalidZip to false when ZIP is valid', () => {
      component.theForm.get('ZIP').setValue('');
      component.theForm.get('ZIP').setErrors(null);

      component.checkForValidZip();

      expect(component.invalidZip).toEqual(false);
    });

    it('should set invalidZip to true when ZIP is invalid', () => {
      component.theForm.get('ZIP').setErrors({ pattern: true });

      component.checkForValidZip();

      expect(component.invalidZip).toEqual(true);
    });
  });

  describe('stateChanged', () => {
    it('should return early when Code equals Name', () => {
      const stateControl = component.theForm.get('State');
      stateControl.setValue({ OID: 1, Code: 'CA', Name: 'CA' });
      const setValueSpy = spyOn(stateControl, 'setValue');

      component.stateChanged();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should set State value with Name replaced by Code when Code differs from Name', () => {
      component.theForm.get('State').setValue({ OID: 5, Code: 'CA', Name: 'California' });

      component.stateChanged();

      const result = component.theForm.get('State').value;
      expect(result).toEqual({ OID: 5, Code: 'CA', Name: 'CA' });
    });
  });
});
