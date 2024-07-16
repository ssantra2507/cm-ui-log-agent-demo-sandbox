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
import { BsModalService } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { DateComponent } from 'src/app/cm-core/controls/date/date.component';
import { DictionaryComponent } from 'src/app/cm-core/controls/dictionary/dictionary.component';
import { TextComponent } from 'src/app/cm-core/controls/text/text.component';
import { TimeComponent } from 'src/app/cm-core/controls/time/time.component';
import { RGPhysiciansDirectivesComponent } from './physicians-directives.component';

describe('RGPhysiciansDirectivesComponent', () => {
  let fb: UntypedFormBuilder;
  let component: RGPhysiciansDirectivesComponent;
  let fixture: ComponentFixture<RGPhysiciansDirectivesComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [RGPhysiciansDirectivesComponent, DictionaryComponent, DateComponent, TimeComponent, TextComponent],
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
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, BsModalService, DatePipe],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGPhysiciansDirectivesComponent);
    component = fixture.componentInstance;
    fb = TestBed.get(UntypedFormBuilder);
    component.theModel = {};
    component.theForm = formBuilder.group({
      /** Demographic Tab */
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumber: new UntypedFormArray([]),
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

  describe(`advanceDirectiveErrorCheck`, () => {
    it(`should do error Check for Physicians/Adcance directive Data`, () => {
      // Arrange
      const item = new UntypedFormGroup({
        AdvanceDirective: new UntypedFormControl({ OID: 0, Name: '', Code: '' }),
        DocumentLocation: new UntypedFormControl(''),
        Designee: new UntypedFormControl(''),
      });
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);

      // Act
      component.advanceDirectiveErrorCheck(item, 'test');

      // Assert
      expect(fillLastItemSpy).toHaveBeenCalled();
    });
  });

  describe(`errorCheck`, () => {
    it(`should check for errors`, () => {
      // Arrange
      component.functionCode = 'AUR';
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);
      const item = new UntypedFormGroup({
        Physicians: new UntypedFormControl({ OID: 0, Name: '', Code: '' }),
      });

      // Act
      component.errorCheck(item, 0, 'test');

      // Assert
      expect(fillLastItemSpy).toHaveBeenCalled();
    });
  });

  describe(`primaryClick`, () => {
    it(`should description`, () => {
      // Arrange
      const fillLastItemSpy = spyOn(component, 'fillLastItem').and.callFake(() => null);
      const getSpy = spyOn(component.theForm, 'get').and.callThrough();
      const item = new UntypedFormGroup({
        firstName: new UntypedFormControl(''),
        lastName: new UntypedFormControl(''),
      });

      // Act
      component.primaryClick(item, 0);

      // Assert
      expect(getSpy).toHaveBeenCalled();
    });
  });

  describe(`setCurrentRow2`, () => {
    it(`should set the current row`, () => {
      // Arrange
      component.currentRow2 = 0;

      // Act
      component.setCurrentRow2(1);

      // Assert
      expect(component.currentRow2).toEqual(1);
    });
  });

  describe(`pastePhysician`, () => {
    it(`should paste physician`, () => {
      // Arrange
      const pasteItemSpy = spyOn(component, 'pasteItem').and.callThrough();

      // Act
      component.pastePhysician(0, 'test', 'test', 'test');

      // Assert
      expect(pasteItemSpy).toHaveBeenCalled();
    });
  });

  it('should toggle the physician grid button to false when true', () => {
    //Arrange
    component.isPhysiciansTabBtnClicked = true;

    //Act
    component.toggleViewMoreLessPhysicianButton();

    //Assert
    expect(component.isPhysiciansTabBtnClicked).toBeFalsy();
  });

  it('should toggle the physician grid button to true when false', () => {
    //Arrange
    component.isPhysiciansTabBtnClicked = false;

    //Act
    component.toggleViewMoreLessPhysicianButton();

    //Assert
    expect(component.isPhysiciansTabBtnClicked).toBeTruthy();
  });

  it('should toggle the directives grid button to false when true', () => {
    //Arrange
    component.isDirectivesTabBtnClicked = true;

    //Act
    component.toggleViewMoreLessDirectivesButton();

    //Assert
    expect(component.isDirectivesTabBtnClicked).toBeFalsy();
  });

  it('should toggle the directives grid button to true when false', () => {
    //Arrange
    component.isDirectivesTabBtnClicked = false;

    //Act
    component.toggleViewMoreLessDirectivesButton();

    //Assert
    expect(component.isDirectivesTabBtnClicked).toBeTruthy();
  });

  it('should isPhysiciansTabBtnClicked return false when intialNumOfRows not zero and isPhysiciansTabBtnClicked is true', () => {
    // Arrange
    const ref: UntypedFormArray = component.theForm.get('Physicians') as UntypedFormArray;
    component.isPhysiciansTabBtnClicked = true;
    component.intialNumofRows = ref.length;

    // Act
    component.setPhysicianTabGridLength();

    // Assert
    expect(component.isPhysiciansTabBtnClicked).toBeFalsy();
  });

  it('should isDirectivesTabBtnClicked return false when intialNumOfRows not zero and isDirectivesTabBtnClicked is true', () => {
    // Arrange
    const ref: UntypedFormArray = component.theForm.get('AdvanceDirective') as UntypedFormArray;
    component.isDirectivesTabBtnClicked = true;
    component.intialNumofRows = ref.length;

    // Act
    component.setDirectivesTabGridLength();

    // Assert
    expect(component.isDirectivesTabBtnClicked).toBeFalsy();
  });
});
