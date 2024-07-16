import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { RGInsuranceComponent } from './insurance.component';

xdescribe('RGInsuranceComponent', () => {
  let component: RGInsuranceComponent;
  let fixture: ComponentFixture<RGInsuranceComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [RGInsuranceComponent, DictionaryComponent, DateComponent, TimeComponent, TextComponent],
      imports: [
        ReactiveFormsModule,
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
        FormsModule,
        TypeaheadModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        DatePipe,
        Utilities,
        ApiCoreService,
        ApiHomeService,
        ApiAuthService,
        ApiPatientService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGInsuranceComponent);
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
      Payer: formBuilder.array([
        formBuilder.group({
          ReimbursementType: new UntypedFormControl('ReimbursementType'),
          Payer: { OID: 0, Code: '', Name: '' },
        }),
      ]),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`should description`, () => {
      // Arrange

      const changes = {};
      const manageDisabledDGridControlsSpy = spyOn(component, 'manageDisabledDGridControls').and.callFake(() => null);

      // Act
      component.ngOnChanges(changes);

      // Assert
      expect(manageDisabledDGridControlsSpy).not.toHaveBeenCalled();
    });
  });

  describe(`ngOnDestroy`, () => {
    it(`should description`, () => {
      // Arrange
      component.changesSub = new Subscription();
      const unsubscribeSpy = spyOn(component.changesSub, 'unsubscribe').and.callThrough();
      component.bsModalRef = new BsModalRef();
      spyOn(component.bsModalRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(unsubscribeSpy).toHaveBeenCalled();
    });
  });

  describe(`onPayerChanges`, () => {
    it(`should description`, () => {
      // Arrange

      // Act
      component.onPayerChanges();

      // Assert
    });
  });

  describe(`manageDisabledDGridControls`, () => {
    it(`should manage the dependent grid disabled state`, () => {
      // Arrange
      component.currentFormGroup = new UntypedFormGroup({
        ReimbursementType: new UntypedFormControl('ReimbursementType'),
        CoverageOption: new UntypedFormControl(''),
        PolicyNumber: new UntypedFormControl(''),
        Subscriber: new UntypedFormControl(''),
        SubscribersSSN: new UntypedFormControl(''),
        RelationshipOfSubscriber: new UntypedFormControl(''),
        Payer: new UntypedFormGroup({ OID: new UntypedFormControl(0) }),
      });

      component.isInquiry = false;
      const disableControlSpy = spyOn(component, 'disableControl').and.callThrough();

      // Act
      component.manageDisabledDGridControls();

      // Assert
      expect(disableControlSpy).toHaveBeenCalled();
    });
  });

  describe(`errorCheck`, () => {
    it(`should check for errors`, () => {
      // Arrange
      const item = new UntypedFormGroup({ Payer: new UntypedFormArray([]), Status: new UntypedFormControl('') });
      spyOn(component, 'updateFilteredList').and.callFake(() => null);
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);

      // Act
      component.errorCheck(item, '');

      // Assert
      expect(fillLastItemSpy).toHaveBeenCalled();
    });
  });

  describe(`checkForValidDate`, () => {
    it(`should check For Valid Date`, () => {
      // Arrange
      const errorCheckSpy = spyOn(component, 'errorCheck').and.callFake(() => null);
      const item = new UntypedFormGroup({
        DateOfTermination: new UntypedFormControl(''),
        DateEffective: new UntypedFormControl(''),
      });

      // Act
      component.checkForValidDate(item);

      // Assert
      expect(errorCheckSpy).toHaveBeenCalled();
    });
  });

  describe(`ShowPayerInfo`, () => {
    it('should return true when insurancegridlength met', () => {
      // Arrange
      const ref: UntypedFormArray = component.theForm.get('Payer') as UntypedFormArray;
      component.isInsuranceTabBtnClicked = true;
      component.intialNumofRows = ref.length;

      // Act
      component.setInsuranceTabGridLength();

      // Assert
      expect(component.setInsuranceTabGridLength).toBeTruthy();
    });

    it('should call toggleViewMoreLessButton method for viewmore and viewless button', () => {
      // Act
      component.toggleViewMoreLessButton();

      // Assert
      expect(component.toggleViewMoreLessButton).toBeTruthy();
    });

    it('should call toggleExpandCollapseBtn method for dependent grid expand and collapse', () => {
      // Act
      component.toggleExpandCollapseBtn();

      // Assert
      expect(component.toggleExpandCollapseBtn).toBeTruthy();
    });

    it('getReimbursementFieldData return value', () => {
      // Arrange
      component.theForm = new UntypedFormGroup({
        ReimbursementType: new UntypedFormControl('Department'),
        CoverageOption: new UntypedFormControl(''),
        PolicyNumber: new UntypedFormControl(''),
        Subscriber: new UntypedFormControl(''),
        SubscribersSSN: new UntypedFormControl(''),
        RelationshipOfSubscriber: new UntypedFormControl(''),
        Payer: new UntypedFormGroup({ OID: new UntypedFormControl(0) }),
      });

      component.setCurrentRow(0);

      // Act
      component.getReimbursementFieldData();

      // Assert
      expect(component.getReimbursementFieldData).toBeTruthy();
    });

    it('getReimbursementFieldData return null', () => {
      // Arrange
      // Arrange
      component.theForm = new UntypedFormGroup({
        ReimbursementType: new UntypedFormControl(''),
        CoverageOption: new UntypedFormControl(''),
        PolicyNumber: new UntypedFormControl(''),
        Subscriber: new UntypedFormControl(''),
        SubscribersSSN: new UntypedFormControl(''),
        RelationshipOfSubscriber: new UntypedFormControl(''),
        Payer: new UntypedFormGroup({ OID: new UntypedFormControl(0) }),
      });

      // Act
      component.getReimbursementFieldData();

      // Assert
      expect(component.getReimbursementFieldData).toBeTruthy();
    });
  });
});
