import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { ProcesslookupComponent } from './processlookup.component';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMValidators } from '../../classes/validators';
/* unreviewed */
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ModalModule } from 'ngx-bootstrap/modal';
import { FormsModule } from '@angular/forms';
import { DateComponent } from '../../controls/date/date.component';
import { DictionaryComponent } from '../../controls/dictionary/dictionary.component';
import { of } from 'rxjs';
import { FocusService } from 'src/cm-services/core/focus.service';
import { AuthenticationService } from 'src/cm-services/public-api';
/* end unreviewed */

import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';

class MockAuthenticationService extends AuthenticationService {
  getSessionId() {
    return 1;
  }
}
class MockFocusService extends FocusService {
  getProcessFocusLookupFields() {
    return of({});
  }
}

// TODO: Fix these tests.
xdescribe('ProcesslookupComponent', () => {
  let component: ProcesslookupComponent;
  let fixture: ComponentFixture<ProcesslookupComponent>;
  let fb: UntypedFormBuilder;
  let focusService: FocusService;
  let modalRef: BsModalRef;
  let spy: any;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ProcesslookupComponent, DateComponent, DictionaryComponent],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        BsDatepickerModule.forRoot(),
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
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: FocusService,
          useClass: MockFocusService,
        },
        BsModalRef,
        BsModalService,
        CMValidators,
        DatePipe,
        UntypedFormBuilder,
        HelpService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiFocusService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProcesslookupComponent);
    fb = TestBed.inject(UntypedFormBuilder);
    component = fixture.componentInstance;
    component.lookupForm = component.getLookupForm();
    focusService = TestBed.inject(FocusService);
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

  describe(`ngOnInit`, () => {
    it(`Process Focus Entry`, () => {
      // Arrange
      component.functioncode = 'FPRE';
      component.focusDefn = { Code: '123', Name: 'Sample Form1', OID: 456 };
      const initializeLookupSpy = spyOn(component, 'initializeLookup').and.callFake(() => null);
      const closeSpy = spyOn(component, 'close').and.callThrough();

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();
      expect(component.title).toEqual('Focus Process Lookup');
      expect(component.showButtonNewProcess).toEqual(true);
      expect(component.subtitle).toEqual('Sample Form1');
      expect(closeSpy).not.toHaveBeenCalled();
      expect(initializeLookupSpy).toHaveBeenCalled();
    });

    it(`Process Focus Inquiry`, () => {
      // Arrange
      component.functioncode = 'FPRI';
      component.focusDefn = { Code: '123', Name: 'Sample Form2', OID: 456 };
      const closeSpy = spyOn(component, 'close').and.callThrough();
      const initializeLookupSpy = spyOn(component, 'initializeLookup').and.callFake(() => null);

      // Act
      component.ngOnInit();

      // Assert
      expect(component).toBeTruthy();

      expect(component.title).toEqual('Focus Process Lookup');
      expect(component.showButtonNewProcess).toEqual(false);
      expect(component.subtitle).toEqual('Sample Form2');
      expect(closeSpy).not.toHaveBeenCalled();
      expect(initializeLookupSpy).toHaveBeenCalled();
    });
  });

  describe(`ngOnDestroy`, () => {
    it('Should close modal', () => {
      // Arrange
      component.messageRef = modalRef;
      const hideSpy = spyOn(component.messageRef, 'hide').and.callThrough();

      // Act
      component.ngOnDestroy();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`close`, () => {
    it('should call close', () => {
      // Arrange
      spy = spyOn(component.modalRef, 'hide');

      // Act
      component.close();

      // Asserts
      expect(spy).toHaveBeenCalled();
    });
  });

  describe(`initializeLookup`, () => {
    it('should call processFocusLookupFields, focusSearch', () => {
      // Arrange
      component.focusDefn = { Code: '123', Name: 'Sample Form', OID: 456 };
      const processFocusLookupSpy = spyOn(focusService, 'getProcessFocusLookupFields').and.callThrough();
      const focusSearchSpy = spyOn(component, 'focusSearch').and.callFake(() => null);
      const initializeCustomFieldSpy = spyOn(component, 'initializeCustomField').and.callThrough();
      const calcCustomControlLocationsSpy = spyOn(component, 'calcCustomControlLocations').and.callThrough();

      // Act
      component.initializeLookup();

      // Asserts
      expect(processFocusLookupSpy).toHaveBeenCalled();
      expect(focusSearchSpy).toHaveBeenCalled();
      expect(component.focusExtDefn).toBeTruthy();
      // expect(component.customField1).toBeTruthy();
      // expect(component.customField1Context).toBeTruthy();
      expect(initializeCustomFieldSpy).toHaveBeenCalled();
      expect(calcCustomControlLocationsSpy).toHaveBeenCalled();
    });
  });

  describe(`calcCustomControlLocationsSpy`, () => {
    it('should calculate customField1ControlRow, searchButtonControlRow', () => {
      // Arrange
      /*    Fields: [{
              Dictionary: '103',
              DictLookupID: '102615',
              FieldID: 'F2',
              FieldWidth: 210,
              FieldHeight: 20,
              Mandatory: 'N',
              Name: 'Process2',
              ProcessFocusColumnHeader: 'Admit Status',
              Prompt: 'Process2:',
              PromptWidth: 120,
              RuleDisplayName: 'Process2',
              Type: 'SelectSingleFromLookup',
            },],     */
      component.focusDefn = { Code: '123', Name: 'Sample Form1', OID: 456 };
      const getControlWidthSpy = spyOn(component, 'getControlWidth').and.callThrough();
      const getProcessFocusLookupControlWidthSpy = spyOn(
        focusService,
        'getProcessFocusLookupControlWidth'
      ).and.callThrough();

      // Act
      component.initializeLookup();

      // Asserts
      expect(getControlWidthSpy).toHaveBeenCalled();
      expect(getProcessFocusLookupControlWidthSpy).toHaveBeenCalled();
      expect(component.customField1).toBeTruthy();
      expect(component.customField1ControlRow).toEqual(1);
      expect(component.customField2ControlRow).toBeFalsy();
      expect(component.customField3ControlRow).toBeFalsy();
      expect(component.searchButtonControlRow).toEqual(1);
    });
  });

  describe(`searchOnEnter`, () => {
    it(`Should do nothing`, () => {
      // Arrange
      const getfocusSearchSpy = spyOn(component, 'focusSearch').and.callThrough();
      const event: any = {};
      event.key = '';
      // Act
      component.searchOnEnter(event);

      // Assert
      expect(getfocusSearchSpy).not.toHaveBeenCalled();
    });

    it(`Should execute a Focus search`, () => {
      // Arrange
      const getfocusSearchSpy = spyOn(component, 'focusSearch').and.callFake(() => null);
      const event: any = {};
      event.key = 'Enter';
      // Act
      component.searchOnEnter(event);

      // Assert
      expect(getfocusSearchSpy).toHaveBeenCalled();
    });
  });

  describe(`getControlType`, () => {
    it(`Should return an empty string`, () => {
      // Arrange
      const dbControlType = '';
      const getProcessFocusLookupControlTypeSpy = spyOn(
        focusService,
        'getProcessFocusLookupControlType'
      ).and.callThrough();
      // Act
      component.getControlType(dbControlType);
      // Assert
      expect(getProcessFocusLookupControlTypeSpy).toHaveBeenCalled();
    });
  });

  describe(`getControlWidth`, () => {
    it(`Should return 0 (1)`, () => {
      // Arrange
      const dbControlType = null;
      const getProcessFocusLookupControlWidthSpy = spyOn(
        focusService,
        'getProcessFocusLookupControlWidth'
      ).and.callThrough();
      // Act
      const controlWidth = component.getControlWidth(dbControlType);
      // Assert
      expect(getProcessFocusLookupControlWidthSpy).not.toHaveBeenCalled();
      expect(controlWidth).toEqual(0);
    });

    it(`Should return 0 (2)`, () => {
      // Arrange
      const dbControlType = '';
      const getProcessFocusLookupControlWidthSpy = spyOn(
        focusService,
        'getProcessFocusLookupControlWidth'
      ).and.callThrough();
      // Act
      const controlWidth = component.getControlWidth(dbControlType);
      // Assert
      expect(getProcessFocusLookupControlWidthSpy).not.toHaveBeenCalled();
      expect(controlWidth).toEqual(0);
    });

    it(`Should return 12 (2)`, () => {
      // Arrange
      const dbControlType = 'CombinedDateTime';
      const getProcessFocusLookupControlWidthSpy = spyOn(
        focusService,
        'getProcessFocusLookupControlWidth'
      ).and.callThrough();
      // Act
      const controlWidth = component.getControlWidth(dbControlType);
      // Assert
      expect(getProcessFocusLookupControlWidthSpy).toHaveBeenCalled();
      expect(controlWidth).toEqual(12);
    });
  });

  describe(`setLookupFieldValue`, () => {
    it(`Should set DictOID for dictionary field`, () => {
      // Arrange
      component.focusDefn = { Code: '123', Name: 'Sample Form1', OID: 456 };
      component.lookupForm = component.getLookupForm();
      component.customFieldsResult = [];
      component.initializeLookup();
      /*    Fields: [{
              Dictionary: '103',
              DictLookupID: '102615',
              FieldID: 'F2',
              FieldWidth: 210,
              FieldHeight: 20,
              Mandatory: 'N',
              Name: 'Process2',
              ProcessFocusColumnHeader: 'Admit Status',
              Prompt: 'Process2:',
              PromptWidth: 120,
              RuleDisplayName: 'Process2',
              Type: 'SelectSingleFromLookup',
            },],     */

      const fieldName = 'customField1';
      const fieldIndex = 0;
      component.lookupForm.get(fieldName).setValue({ Code: '456', Name: 'Sample Field', OID: 123 });
      // Act
      component.setLookupFieldValue(fieldName, fieldIndex);
      // Assert

      expect(component.customFieldsResult[fieldIndex].DictOID).toEqual(123);
    });
  });

  describe(`resetCustomLookupFields`, () => {
    it(`Should set customField1 to default`, () => {
      // Arrange
      component.focusDefn = { Code: '123', Name: 'Sample Form1', OID: 456 };
      component.initializeLookup();
      // Act
      component.resetCustomLookupFields();
      // Assert
      expect(component.customFieldsResult.length).toEqual(0);
    });
  });

  describe(`initializeCustomField`, () => {
    it(`Should set customField1 to default with no field context options`, () => {
      // Arrange
      component.customField1 = {
        DictLookupID: '102615',
        FieldID: 'F2',
        FieldWidth: 210,
        FieldHeight: 20,
        Name: 'Process2',
        ProcessFocusColumnHeader: 'Admit Status',
        Prompt: 'Process2:',
        PromptWidth: 120,
        RuleDisplayName: 'Process2',
        Type: 'SelectSingleFromLookup',
      };
      // Act
      const customFieldResultsWithContext = component.initializeCustomField(component.customField1, 'customField1');

      expect(component.customFieldsResult.length).toEqual(1);
    });
  });
});
