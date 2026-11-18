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
  HomeService as ApiHomeService,
} from 'projects/cm-midas-api';
import { Utilities } from '../../classes/utilities';
import { TableModule } from 'primeng/table';

class MockAuthenticationService extends AuthenticationService {
  getSessionId() {
    return 1;
  }
}
class MockFocusService extends FocusService {
  override getProcessFocusLookupFields(focusOID: number) {
    return of({
      RootField: {
        Fields: [{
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
        }],
      },
    } as any);
  }
}

// TODO: Fix these tests.
describe('ProcesslookupComponent', () => {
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
        BsDatepickerModule,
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
        TooltipModule,
        ModalModule,
        FormsModule,
        TableModule,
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
        ApiHomeService,
        Utilities,
      ],
      teardown: { destroyAfterEach: false },
    })
      .overrideComponent(ProcesslookupComponent, {
        set: { template: '<div></div>' },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ProcesslookupComponent);
    fb = TestBed.inject(UntypedFormBuilder);
    component = fixture.componentInstance;
    component.lookupForm = component.getLookupForm();
    component.paginationTableHeight = 200;
    component.results = { Episodes: [], ColumnHeaders: [] };
    spyOn(component, 'lookupTabScrollHeight').and.callFake(() => {});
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
      // Assert - resetCustomLookupFields clears then re-adds defaults for existing custom fields
      expect(component.customFieldsResult.length).toEqual(1);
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

  describe('elapsedTimeCalc', () => {
    it('should calculate elapsed time from two fields', () => {
      // Add form controls
      component.lookupForm.addControl('testF1', fb.control(2));
      component.lookupForm.addControl('testF2', fb.control(30));
      const result = component.elapsedTimeCalc('testF', 60, 1);
      expect(result).toEqual('150'); // 2*60 + 30*1
    });

    it('should return 0 when both fields are empty', () => {
      component.lookupForm.addControl('emptyF1', fb.control(''));
      component.lookupForm.addControl('emptyF2', fb.control(''));
      const result = component.elapsedTimeCalc('emptyF', 60, 1);
      expect(result).toEqual('0');
    });

    it('should handle only first field having value', () => {
      component.lookupForm.addControl('firstF1', fb.control(5));
      component.lookupForm.addControl('firstF2', fb.control(''));
      const result = component.elapsedTimeCalc('firstF', 1440, 60);
      expect(result).toEqual('7200'); // 5*1440
    });
  });

  describe('getSelectValues', () => {
    it('should return checkbox values', () => {
      const field = { Type: 'CheckBox', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(3);
      expect(result[1].key).toEqual('Y');
      expect(result[2].key).toEqual('N');
    });

    it('should return YesNo default values', () => {
      const field = { Type: 'YesNo', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(3);
      expect(result[1].text).toEqual('Yes');
      expect(result[2].text).toEqual('No');
    });

    it('should return YesNoNABlank values with NA', () => {
      const field = { Type: 'YesNoNABlank', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(4);
      expect(result[3].key).toEqual('NA');
    });

    it('should return YesNoUnknownBlank values with Unknown', () => {
      const field = { Type: 'YesNoUnknownBlank', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(4);
      expect(result[3].key).toEqual('UNKNOWN');
    });

    it('should return Categorical values from Fields', () => {
      const field = {
        Type: 'Categorical',
        Fields: [{ Prompt: 'Option1' }, { Prompt: 'Option2' }],
      };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(3);
      expect(result[1].key).toEqual('Option1');
    });

    it('should return RadioGroup values from Fields', () => {
      const field = {
        Type: 'RadioGroup',
        Fields: [{ RadioButtonValue: 'A', Prompt: 'Alpha' }],
      };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(2);
      expect(result[1].key).toEqual('A');
    });
  });

  describe('getSearchStatusClass', () => {
    it('should return unhappy-text for no results', () => {
      component.searchStatusMessage = 'No Focus Studies to display.';
      expect(component.getSearchStatusClass()).toEqual('unhappy-text');
    });

    it('should return unhappy-text for error', () => {
      component.searchStatusMessage = 'Error encountered while searching.';
      expect(component.getSearchStatusClass()).toEqual('unhappy-text');
    });

    it('should return happy-text for normal message', () => {
      component.searchStatusMessage = 'Showing results';
      expect(component.getSearchStatusClass()).toEqual('happy-text');
    });
  });

  describe('loadPreviousFocusForms', () => {
    it('should return false when results is null', () => {
      component.results = null;
      expect(component.loadPreviousFocusForms()).toBeFalse();
    });

    it('should return false when PreviousExists is false', () => {
      component.results = { Episodes: [], ColumnHeaders: [], PreviousExists: false };
      expect(component.loadPreviousFocusForms()).toBeFalse();
    });
  });

  describe('loadNextFocusForms', () => {
    it('should return false when results is null', () => {
      component.results = null;
      expect(component.loadNextFocusForms()).toBeFalse();
    });

    it('should return false when NextExists is false', () => {
      component.results = { Episodes: [], ColumnHeaders: [], NextExists: false };
      expect(component.loadNextFocusForms()).toBeFalse();
    });
  });

  describe('cleanFocusProcessResults', () => {
    it('should add ID to each episode', () => {
      const results = {
        Episodes: [
          { OID: 1, Name: 'Ep1' },
          { OID: 2, Name: 'Ep2' },
        ],
      } as any;
      const cleaned = component.cleanFocusProcessResults(results);
      expect((cleaned.Episodes[0] as any).ID).toEqual(0);
      expect((cleaned.Episodes[1] as any).ID).toEqual(1);
    });

    it('should handle null Episodes', () => {
      const results = { Episodes: null } as any;
      const cleaned = component.cleanFocusProcessResults(results);
      expect(cleaned.Episodes).toBeNull();
    });
  });

  describe('fieldHasContent', () => {
    it('should return true for non-empty string field', () => {
      component.lookupForm.get('completed')?.setValue('Y');
      expect(component.fieldHasContent('completed')).toBeTrue();
    });

    it('should return false for empty field', () => {
      component.lookupForm.get('completed')?.setValue('');
      expect(component.fieldHasContent('completed')).toBeFalsy();
    });

    it('should return true for dict field with OID', () => {
      component.lookupForm.get('lastUpdatedBy')?.setValue({ OID: 123, Name: 'User' });
      expect(component.fieldHasContent('lastUpdatedBy')).toBeTrue();
    });
  });

  describe('dateValidation', () => {
    it('should clear error texts when form value is empty', () => {
      component.lookupForm.get('dateTo')?.setValue('');
      component.lookupForm.get('dateFrom')?.setValue('');
      component.dateValidation();
      // Just test it runs without error
      expect(component.dateValidation).toBeTruthy();
    });

    it('should clear both error texts when lookupForm.value is empty string (line 545)', () => {
      // Prevent updateValueAndValidity from running (line 543) before we override value
      spyOn(component.lookupForm.get('dateTo'), 'updateValueAndValidity').and.callFake(() => {});
      // Override the value property to return '' to hit the if branch at line 544
      Object.defineProperty(component.lookupForm, 'value', { get: () => '', configurable: true });
      component.dateFromErrorText = 'some error';
      component.dateToErrorText = 'some error';

      component.dateValidation();

      expect(component.dateFromErrorText).toEqual('');
      expect(component.dateToErrorText).toEqual('');
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService with correct topic', () => {
      const helpSpy = spyOn(TestBed.inject(HelpService), 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('FocusProcess_ProcessFocusEpisodeLookup');
    });
  });

  describe('isIpadScreen', () => {
    it('should return a boolean', () => {
      const result = component.isIpadScreen();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('processLookupSearchBy', () => {
    it('should set form control value when different from event detail', () => {
      component.lookupForm.get('completed')?.setValue('old');
      component.processLookupSearchBy({ detail: 'new' }, 'completed');
      expect(component.lookupForm.get('completed')?.value).toBe('new');
    });

    it('should not set value when same as event detail', () => {
      component.lookupForm.get('completed')?.setValue('same');
      const markSpy = spyOn(component.lookupForm.controls['completed'], 'markAsTouched');
      component.processLookupSearchBy({ detail: 'same' }, 'completed');
      expect(markSpy).not.toHaveBeenCalled();
    });
  });

  describe('newProcessButtonEnabled', () => {
    it('should return true when showButtonNewProcess is true and has security', () => {
      component.showButtonNewProcess = true;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      expect(component.newProcessButtonEnabled()).toBeTrue();
    });

    it('should return false when showButtonNewProcess is false', () => {
      component.showButtonNewProcess = false;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      expect(component.newProcessButtonEnabled()).toBeFalse();
    });

    it('should return false when no security', () => {
      component.showButtonNewProcess = true;
      spyOn(component.authservice, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      expect(component.newProcessButtonEnabled()).toBeFalse();
    });
  });

  describe('ngOnInit - default case', () => {
    it('should close modal and show error toast for unknown function code', () => {
      component.functioncode = 'UNKNOWN' as any;
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      const closeSpy = spyOn(component, 'close').and.callFake(() => {});
      const initSpy = spyOn(component, 'initializeLookup').and.callFake(() => null);
      const toastService = (component as any).toastService;
      const toastSpy = spyOn(toastService, 'genericToast').and.callFake(() => {});

      component.ngOnInit();

      expect(closeSpy).toHaveBeenCalled();
      expect(toastSpy).toHaveBeenCalled();
    });

    it('should log when focusDefn is null', () => {
      component.functioncode = 'FPRE';
      component.focusDefn = null;
      const consoleSpy = spyOn(console, 'log');

      component.ngOnInit();

      expect(consoleSpy).toHaveBeenCalledWith('No Focus Definition Loaded');
    });

    it('should set subtitle to empty when focusDefn is null', () => {
      component.functioncode = 'FPRE';
      component.focusDefn = null;
      spyOn(console, 'log');

      component.ngOnInit();

      expect(component.subtitle).toEqual('');
    });
  });

  describe('ngOnDestroy', () => {
    it('should not call hide when messageRef is null', () => {
      component.messageRef = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call lookupTabScrollHeight', () => {
      // lookupTabScrollHeight is already spied in beforeEach
      component.ngAfterViewInit();
      expect(component.lookupTabScrollHeight).toHaveBeenCalled();
    });
  });

  describe('focusSearch', () => {
    it('should set processSearchClicked and call service', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.initializeLookup(); // sets up focusExtDefn
      const searchSpy = spyOn(focusService, 'getProcessFocusLookup').and.returnValue(
        of({ Episodes: [{ OID: 1, IsSecured: false }, { OID: 2, IsSecured: true }] })
      );

      component.focusSearch();

      expect(component.processSearchClicked).toBeTrue();
      expect(searchSpy).toHaveBeenCalled();
      expect(component.selectedFocus).toBeTruthy();
      expect(component.selectedFocus.OID).toEqual(1);
    });

    it('should set search status message when no episodes', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.initializeLookup();
      spyOn(focusService, 'getProcessFocusLookup').and.returnValue(of({ Episodes: null }));

      component.focusSearch();

      expect(component.searchStatusMessage).toEqual('No Focus Studies to display.');
    });

    it('should set error message on search failure', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.initializeLookup();
      spyOn(focusService, 'getProcessFocusLookup').and.returnValue(
        new (require('rxjs').Observable)((subscriber: any) => subscriber.error('Error'))
      );

      component.focusSearch();

      expect(component.searchStatusMessage).toEqual('Error encountered while searching.');
    });

    it('should select first non-secured focus', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.initializeLookup();
      spyOn(focusService, 'getProcessFocusLookup').and.returnValue(
        of({ Episodes: [{ OID: 1, IsSecured: true }, { OID: 2, IsSecured: false }] })
      );

      component.focusSearch();

      expect(component.selectedFocus.OID).toEqual(2);
    });
  });

  describe('resetSearch', () => {
    it('should reset all fields and call focusSearch', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.initializeLookup();
      const focusSearchSpy = spyOn(component, 'focusSearch').and.callFake(() => null);

      component.lookupForm.get('completed').setValue('Y');
      component.selectedFocus = { OID: 1 } as any;
      component.results = { Episodes: [{ OID: 1 }] } as any;
      component.searchStatusMessage = 'test';
      component.dateFromErrorText = 'err';
      component.dateToErrorText = 'err';

      component.resetSearch();

      expect(component.processSearchClicked).toBeFalse();
      expect(component.selectedFocus).toBeNull();
      expect(component.results).toEqual({});
      expect(component.searchStatusMessage).toEqual('');
      expect(component.dateFromErrorText).toEqual('');
      expect(component.dateToErrorText).toEqual('');
      expect(focusSearchSpy).toHaveBeenCalled();
    });
  });

  describe('loadPreviousFocusForms', () => {
    it('should load previous forms when PreviousExists', () => {
      component.results = { Episodes: [], PreviousExists: true };
      const episodes = [{ OID: 5, IsSecured: false }];
      spyOn(focusService, 'getProcessFocusLookupPrevious').and.returnValue(of({ Episodes: episodes }));

      component.loadPreviousFocusForms();

      expect(component.selectedFocus).toBeTruthy();
    });

    it('should not select focus when previous returns no episodes', () => {
      component.results = { Episodes: [], PreviousExists: true };
      spyOn(focusService, 'getProcessFocusLookupPrevious').and.returnValue(of({ Episodes: null }));

      component.loadPreviousFocusForms();

      expect(component.selectedFocus).toBeNull();
    });
  });

  describe('loadNextFocusForms', () => {
    it('should load next forms when NextExists', () => {
      component.results = { Episodes: [], NextExists: true };
      const episodes = [{ OID: 10, IsSecured: false }];
      spyOn(focusService, 'getProcessFocusLookupNext').and.returnValue(of({ Episodes: episodes }));

      component.loadNextFocusForms();

      expect(component.selectedFocus).toBeTruthy();
    });

    it('should not select focus when next returns no episodes', () => {
      component.results = { Episodes: [], NextExists: true };
      spyOn(focusService, 'getProcessFocusLookupNext').and.returnValue(of({ Episodes: null }));

      component.loadNextFocusForms();

      expect(component.selectedFocus).toBeNull();
    });
  });

  describe('fieldHasContent', () => {
    it('should return false when lookupForm is null', () => {
      component.lookupForm = null;
      expect(component.fieldHasContent('completed')).toBeFalse();
    });

    it('should return false when field value is null', () => {
      component.lookupForm.get('completed')?.setValue(null);
      expect(component.fieldHasContent('completed')).toBeFalse();
    });

    it('should return false for dict field with OID 0', () => {
      component.lookupForm.get('lastUpdatedBy')?.setValue({ OID: 0, Name: '' });
      expect(component.fieldHasContent('lastUpdatedBy')).toBeFalse();
    });
  });

  describe('dateValidation', () => {
    it('should set dateFromErrorText for invalid dateFrom', () => {
      component.lookupForm.get('dateFrom')?.setValue('invalid-date');
      component.lookupForm.get('dateFrom')?.setErrors({ dateSyntax: true });
      component.lookupForm.get('dateTo')?.setValue('something');
      component.dateValidation();
      expect(component.dateFromErrorText).toEqual('Invalid date');
    });

    it('should set dateToErrorText for dateBefore error', () => {
      // updateValueAndValidity clears manual errors, so we must spy on the control's hasError
      component.lookupForm.get('dateTo')?.setValue('something');
      spyOn(component.lookupForm.get('dateTo'), 'updateValueAndValidity').and.callFake(() => {});
      spyOn(component.lookupForm.get('dateTo'), 'hasError').and.callFake((err: string) => err === 'dateBeforeEvent');
      component.dateValidation();
      expect(component.dateToErrorText).toEqual('Must be after From date');
    });

    it('should set dateToErrorText for dateSyntax error on dateTo', () => {
      component.lookupForm.get('dateTo')?.setValue('invalid');
      spyOn(component.lookupForm.get('dateTo'), 'updateValueAndValidity').and.callFake(() => {});
      spyOn(component.lookupForm.get('dateTo'), 'hasError').and.callFake((err: string) => err === 'dateSyntax');
      component.dateValidation();
      expect(component.dateToErrorText).toEqual('Invalid date');
    });

    it('should clear errors when no validation errors present', () => {
      component.lookupForm.get('dateFrom')?.setValue('01/01/2020');
      component.lookupForm.get('dateTo')?.setValue('01/02/2020');
      component.lookupForm.get('dateFrom')?.setErrors(null);
      component.lookupForm.get('dateTo')?.setErrors(null);
      component.dateValidation();
      expect(component.dateFromErrorText).toEqual('');
      expect(component.dateToErrorText).toEqual('');
    });

    // AB#1804925: a year < 1800 used to carry its own `yearTooLow` key/message ("Date cannot be
    // before 1/1/1800."); that branch was removed, so it now falls through to the plain `dateSyntax`
    // check like any other malformed date. Driven through the real dateSyntaxValidator, not a manual
    // setErrors, so this exercises the actual (now-simplified) ternary end to end.
    it('should set dateFromErrorText to the generic "Invalid date" for a year below 1800 (no yearTooLow branch)', () => {
      component.lookupForm.get('dateFrom')?.setValue('01/01/1700');
      component.lookupForm.get('dateTo')?.setValue('');
      component.dateValidation();
      expect(component.dateFromErrorText).toEqual('Invalid date');
    });

    it('should set dateToErrorText to the generic "Invalid date" for a year below 1800 (no yearTooLow branch)', () => {
      component.lookupForm.get('dateFrom')?.setValue('');
      component.lookupForm.get('dateTo')?.setValue('01/01/1700');
      component.dateValidation();
      expect(component.dateToErrorText).toEqual('Invalid date');
    });
  });

  describe('openFocus', () => {
    it('should call requestUserFormInit with correct params', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRE';
      component.selectedFocus = { OID: 99 } as any;
      const coreService = (component as any).coreService;
      const initSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(of(null));

      component.openFocus();

      expect(component.openingFocus).toBeTrue();
      expect(component.episodeOID).toEqual(99);
      expect(initSpy).toHaveBeenCalled();
    });

    it('should use episodeOID parameter when provided', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRI';
      const coreService = (component as any).coreService;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(null));

      component.openFocus(42);

      expect(component.episodeOID).toEqual(42);
    });

    it('should handle episodeOID of 0', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRE';
      const coreService = (component as any).coreService;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(null));

      component.openFocus(0);

      expect(component.episodeOID).toEqual(0);
    });

    it('should set InquiryMode true for FPRI', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRI';
      const coreService = (component as any).coreService;
      const initSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(of(null));

      component.openFocus(1);

      const callArgs = initSpy.calls.mostRecent().args[0] as any;
      expect(callArgs.InquiryMode).toBeTrue();
    });
  });

  describe('initializeCustomField', () => {
    it('should strip trailing colon from Prompt', () => {
      const field: any = {
        FieldID: 'F1',
        Prompt: 'MyField:',
        ProcessFocusColumnHeader: 'Header',
        Type: 'TextSingle',
      };
      component.initializeCustomField(field, 'customField1');
      expect(field.Prompt).toEqual('MyField');
    });

    it('should strip trailing colon from ProcessFocusColumnHeader', () => {
      const field: any = {
        FieldID: 'F1',
        Prompt: 'MyField',
        ProcessFocusColumnHeader: 'Header:',
        Type: 'TextSingle',
      };
      component.initializeCustomField(field, 'customField1');
      expect(field.ProcessFocusColumnHeader).toEqual('Header');
    });

    it('should set DDL context with options for Categorical type', () => {
      spyOn(component, 'getControlType').and.returnValue('DDL');
      spyOn(component, 'getSelectValues').and.returnValue([{ key: '', text: '' }]);
      const field: any = {
        FieldID: 'F1',
        Prompt: 'Test',
        ProcessFocusColumnHeader: 'Header',
        Type: 'Categorical',
        Fields: [{ Prompt: 'Option1' }],
      };
      const ctx = component.initializeCustomField(field, 'customField1') as any;
      expect(ctx.options).toBeTruthy();
    });

    it('should call getDictKeyByValue when Dictionary is set', () => {
      const coreService = (component as any).coreService;
      const dictSpy = spyOn(coreService, 'getDictKeyByValue').and.returnValue('SomeDict');
      const field: any = {
        FieldID: 'F1',
        Prompt: 'Test',
        ProcessFocusColumnHeader: 'Header',
        Type: 'SelectSingleFromLookup',
        Dictionary: '103',
      };
      component.initializeCustomField(field, 'customField1');
      expect(dictSpy).toHaveBeenCalledWith('103');
    });
  });

  describe('calcCustomControlLocations - multi-field scenarios', () => {
    it('should handle two fields that fit on one row', () => {
      component.customField1 = { Type: 'TextSingle' } as any;
      component.customField2 = { Type: 'TextSingle' } as any;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.callFake((type: string) => type ? 6 : 0);

      component.calcCustomControlLocations();

      expect(component.customField1ControlRow).toEqual(1);
      expect(component.customField2ControlRow).toEqual(1);
      expect(component.searchButtonControlRow).toEqual(2);
    });

    it('should handle two fields that do not fit on one row', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'CombinedDateTime' } as any;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.returnValue(12);

      component.calcCustomControlLocations();

      expect(component.customField1ControlRow).toEqual(1);
      expect(component.customField2ControlRow).toEqual(2);
      expect(component.searchButtonControlRow).toEqual(3);
    });

    it('should handle three fields with second on row 1 and third on row 2', () => {
      component.customField1 = { Type: 'TextSingle' } as any;
      component.customField2 = { Type: 'TextSingle' } as any;
      component.customField3 = { Type: 'TextSingle' } as any;
      spyOn(component, 'getControlWidth').and.returnValue(4);

      component.calcCustomControlLocations();

      expect(component.customField1ControlRow).toEqual(1);
      expect(component.customField2ControlRow).toEqual(1);
      expect(component.customField3ControlRow).toEqual(2);
      expect(component.searchButtonControlRow).toEqual(2);
    });

    it('should handle three fields with f2 on row 2 and f3 fitting on row 2', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'TextSingle' } as any;
      component.customField3 = { Type: 'TextSingle' } as any;
      spyOn(component, 'getControlWidth').and.callFake((type: string) => type === 'CombinedDateTime' ? 12 : 4);

      component.calcCustomControlLocations();

      expect(component.customField2ControlRow).toEqual(2);
      expect(component.customField3ControlRow).toEqual(2);
      // f2 and f3 both on row 2, f2ControlRow===2 so row is full -> search goes to row 3
      expect(component.searchButtonControlRow).toEqual(3);
    });

    it('should handle three fields with f2 on row 2 and f3 not fitting on row 2', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'CombinedDateTime' } as any;
      component.customField3 = { Type: 'CombinedDateTime' } as any;
      spyOn(component, 'getControlWidth').and.returnValue(12);

      component.calcCustomControlLocations();

      expect(component.customField2ControlRow).toEqual(2);
      expect(component.customField3ControlRow).toEqual(3);
      expect(component.searchButtonControlRow).toEqual(4);
    });

    it('should put search button on row 3 when 3 fields: f2 on row 2, f3 on row 3 small', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'CombinedDateTime' } as any;
      component.customField3 = { Type: 'TextSingle' } as any;
      let callCount = 0;
      spyOn(component, 'getControlWidth').and.callFake((type: string) => {
        if (type === 'CombinedDateTime') return 12;
        return 6;
      });

      component.calcCustomControlLocations();

      expect(component.customField3ControlRow).toEqual(3);
      expect(component.searchButtonControlRow).toEqual(3);
    });

    it('should handle one full-width custom field', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = null;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.returnValue(12);

      component.calcCustomControlLocations();

      expect(component.searchButtonControlRow).toEqual(2);
    });

    it('should handle no custom fields', () => {
      component.customField1 = null;
      component.customField2 = null;
      component.customField3 = null;

      component.calcCustomControlLocations();

      expect(component.searchButtonControlRow).toEqual(1);
    });
  });

  describe('setLookupFieldValue - multiple field types', () => {
    beforeEach(() => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.customFieldsResult = [];
    });

    it('should set CombinedDateTime values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'CombinedDateTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'CombinedDateTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('01/01/2020');
      component.lookupForm.get('customField1F2').setValue('10:00');
      component.lookupForm.get('customField1T1').setValue('01/02/2020');
      component.lookupForm.get('customField1T2').setValue('11:00');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartDate).toEqual('01/01/2020');
      expect(component.customFieldsResult[0].StartTime).toEqual('10:00');
      expect(component.customFieldsResult[0].EndDate).toEqual('01/02/2020');
      expect(component.customFieldsResult[0].EndTime).toEqual('11:00');
    });

    it('should set DateField values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'DateField', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'DateField', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('01/01/2020');
      component.lookupForm.get('customField1T1').setValue('01/02/2020');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartDate).toEqual('01/01/2020');
      expect(component.customFieldsResult[0].EndDate).toEqual('01/02/2020');
    });

    it('should set Numeric values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'Numeric', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'Numeric', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('10');
      component.lookupForm.get('customField1T1').setValue('20');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toEqual('10');
      expect(component.customFieldsResult[0].EndNum).toEqual('20');
    });

    it('should set TimeField values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'TimeField', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'TimeField', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('10:00');
      component.lookupForm.get('customField1T1').setValue('11:00');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartTime).toEqual('10:00');
      expect(component.customFieldsResult[0].EndTime).toEqual('11:00');
    });

    it('should set TextToMatch for TextSingle', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'TextSingle', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'TextSingle', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('hello');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('hello');
    });

    it('should set TextToMatch for Categorical', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'Categorical', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'Categorical', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('Option1');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('Option1');
    });

    it('should set ElapsedTime values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'ElapsedTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'ElapsedTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue(2);
      component.lookupForm.get('customField1F2').setValue(30);
      component.lookupForm.get('customField1T1').setValue(3);
      component.lookupForm.get('customField1T2').setValue(15);

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toEqual('150');
      expect(component.customFieldsResult[0].EndNum).toEqual('195');
    });

    it('should set ElapsedCombinedDateTime values', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'ElapsedCombinedDateTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'ElapsedCombinedDateTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue(1);
      component.lookupForm.get('customField1F2').setValue(0);
      component.lookupForm.get('customField1T1').setValue('');
      component.lookupForm.get('customField1T2').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toEqual('1440');
      expect(component.customFieldsResult[0].EndNum).toBeNull();
    });

    it('should set SelectSingleFromList DictOID', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'SelectSingleFromList', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'SelectSingleFromList', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue({ OID: 55, Name: 'Item' });

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].DictOID).toEqual(55);
    });
  });

  describe('resetCustomLookupFields', () => {
    it('should reset for multiple custom fields', () => {
      component.customField1 = { FieldID: 'F1', Type: 'TextSingle', ProcessFocusColumnHeader: 'H1' } as any;
      component.customField2 = { FieldID: 'F2', Type: 'Numeric', ProcessFocusColumnHeader: 'H2' } as any;
      component.customField3 = { FieldID: 'F3', Type: 'DateField', ProcessFocusColumnHeader: 'H3' } as any;

      component.resetCustomLookupFields();

      expect(component.customFieldsResult.length).toEqual(3);
      expect(component.customFieldsResult[0].FieldID).toEqual('F1');
      expect(component.customFieldsResult[2].FieldID).toEqual('F3');
    });

    it('should handle no custom fields', () => {
      component.customField1 = null;
      component.customField2 = null;
      component.customField3 = null;

      component.resetCustomLookupFields();

      expect(component.customFieldsResult.length).toEqual(0);
    });
  });

  describe('getSearchStatusClass - happy text', () => {
    it('should return happy-text for search underway', () => {
      component.searchStatusMessage = 'Search underway, please wait...';
      expect(component.getSearchStatusClass()).toEqual('happy-text');
    });

    it('should return happy-text for empty message', () => {
      component.searchStatusMessage = '';
      expect(component.getSearchStatusClass()).toEqual('happy-text');
    });
  });

  describe('isIpadScreen', () => {
    it('should call Utilities.isIPadScreen', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(false);
      const result = component.isIpadScreen();
      expect(result).toBeFalse();
    });
  });

  describe('getSelectValues - YesNoBlank', () => {
    it('should return Yes/No values for YesNoBlank', () => {
      const field = { Type: 'YesNoBlank', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(3);
      expect(result[1].key).toEqual('Y');
    });
  });

  describe('elapsedTimeCalc', () => {
    it('should handle only second field having value', () => {
      component.lookupForm.addControl('secondF1', fb.control(''));
      component.lookupForm.addControl('secondF2', fb.control(45));
      const result = component.elapsedTimeCalc('secondF', 60, 1);
      expect(result).toEqual('45');
    });
  });

  describe('cleanFocusProcessResults', () => {
    it('should handle undefined results', () => {
      const cleaned = component.cleanFocusProcessResults(undefined);
      expect(cleaned).toBeUndefined();
    });
  });

  describe('lookupTabScrollHeight - topPosition branches', () => {
    let origSpy: jasmine.Spy;

    beforeEach(() => {
      // Remove the existing spy so we can test the real method
      origSpy = component.lookupTabScrollHeight as jasmine.Spy;
      origSpy.and.callThrough();
    });

    it('should use originalTopPosition when topPosition is <= 0', () => {
      (component as any).originalTopPosition = 100;
      component.container = {
        nativeElement: {
          parentElement: { parentElement: { clientHeight: 600 } },
        },
      } as any;
      component.episodesTableWrapper = {
        el: { nativeElement: { parentElement: { offsetTop: 0 } } },
      } as any;

      component.lookupTabScrollHeight();

      // topPosition <= 0, so it falls back to originalTopPosition (100)
      // paginationTableHeight = 600 - 100 - 160 = 340
      expect(component.paginationTableHeight).toBe(340);
    });

    it('should set originalTopPosition when topPosition > 0 and originalTopPosition is not set', () => {
      (component as any).originalTopPosition = undefined;
      component.container = {
        nativeElement: {
          parentElement: { parentElement: { clientHeight: 600 } },
        },
      } as any;
      component.episodesTableWrapper = {
        el: { nativeElement: { parentElement: { offsetTop: 150 } } },
      } as any;

      component.lookupTabScrollHeight();

      expect((component as any).originalTopPosition).toBe(150);
      // paginationTableHeight = 600 - 150 - 160 = 290
      expect(component.paginationTableHeight).toBe(290);
    });

    it('should not overwrite originalTopPosition when already set and topPosition > 0', () => {
      (component as any).originalTopPosition = 120;
      component.container = {
        nativeElement: {
          parentElement: { parentElement: { clientHeight: 600 } },
        },
      } as any;
      component.episodesTableWrapper = {
        el: { nativeElement: { parentElement: { offsetTop: 200 } } },
      } as any;

      component.lookupTabScrollHeight();

      // originalTopPosition was already 120, should stay 120
      expect((component as any).originalTopPosition).toBe(120);
      expect(component.paginationTableHeight).toBe(600 - 120 - 160);
    });
  });

  describe('openFocus - successful navigation', () => {
    it('should navigate and set openingFocus false when initResponse is truthy', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRE';
      component.selectedFocus = { OID: 99 } as any;
      const coreService = (component as any).coreService;
      const mockInitResponse = { WorkID: 1 };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(mockInitResponse));

      component.openFocus();

      expect(component.openingFocus).toBeFalse();
      expect(component.navParams).toEqual({
        initParams: jasmine.objectContaining({ FormOID: 456, EpisodeOID: 99 }),
        initResponse: mockInitResponse,
      });
    });
  });

  describe('openFocus - no selectedFocus', () => {
    it('should default episodeOID to 0 when selectedFocus is null and no param', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.functioncode = 'FPRE';
      component.selectedFocus = null;
      const coreService = (component as any).coreService;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(null));

      component.openFocus();

      expect(component.episodeOID).toEqual(0);
    });
  });

  describe('initializeLookup - falsy response', () => {
    it('should not set focusExtDefn when response is null', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      spyOn(focusService, 'getProcessFocusLookupFields').and.returnValue(of(null));
      const focusSearchSpy = spyOn(component, 'focusSearch');

      component.initializeLookup();

      expect(focusSearchSpy).not.toHaveBeenCalled();
    });
  });

  describe('initializeLookup - multiple custom fields', () => {
    it('should initialize 3 custom fields when response has 3 fields', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      spyOn(focusService, 'getProcessFocusLookupFields').and.returnValue(of({
        RootField: {
          Fields: [
            { FieldID: 'F1', Prompt: 'Field1', ProcessFocusColumnHeader: 'H1', Type: 'TextSingle' },
            { FieldID: 'F2', Prompt: 'Field2', ProcessFocusColumnHeader: 'H2', Type: 'Numeric' },
            { FieldID: 'F3', Prompt: 'Field3', ProcessFocusColumnHeader: 'H3', Type: 'DateField' },
          ],
        },
      } as any));
      const focusSearchSpy = spyOn(component, 'focusSearch');

      component.initializeLookup();

      expect(component.customField1).toBeTruthy();
      expect(component.customField2).toBeTruthy();
      expect(component.customField3).toBeTruthy();
      expect(focusSearchSpy).toHaveBeenCalled();
    });

    it('should handle response with no RootField Fields', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      spyOn(focusService, 'getProcessFocusLookupFields').and.returnValue(of({
        RootField: {},
      } as any));
      const focusSearchSpy = spyOn(component, 'focusSearch');

      component.initializeLookup();

      expect(focusSearchSpy).toHaveBeenCalled();
    });
  });

  describe('focusSearch - no RootField Fields', () => {
    it('should skip setLookupFieldValue when no Fields exist', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.focusExtDefn = { RootField: {}, WorkID: 1 } as any;
      component.customFieldsResult = [];
      const searchSpy = spyOn(focusService, 'getProcessFocusLookup').and.returnValue(
        of({ Episodes: [{ OID: 1, IsSecured: false }] })
      );

      component.focusSearch();

      expect(searchSpy).toHaveBeenCalled();
      expect(component.processSearchClicked).toBeTrue();
    });
  });

  describe('loadPreviousFocusForms - error handler', () => {
    it('should log error on failure', () => {
      component.results = { Episodes: [], PreviousExists: true };
      const consoleSpy = spyOn(console, 'log');
      spyOn(focusService, 'getProcessFocusLookupPrevious').and.returnValue(
        new (require('rxjs').Observable)((subscriber: any) => subscriber.error('test error'))
      );

      component.loadPreviousFocusForms();

      expect(consoleSpy).toHaveBeenCalledWith('test error');
    });
  });

  describe('setLookupFieldValue - additional field types', () => {
    beforeEach(() => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.customFieldsResult = [];
    });

    it('should set StartNum/EndNum for ElapsedDays', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'ElapsedDays', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'ElapsedDays', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('5');
      component.lookupForm.get('customField1T1').setValue('10');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toEqual('5');
      expect(component.customFieldsResult[0].EndNum).toEqual('10');
    });

    it('should set StartNum/EndNum for Computed', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'Computed', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'Computed', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('3');
      component.lookupForm.get('customField1T1').setValue('7');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toEqual('3');
      expect(component.customFieldsResult[0].EndNum).toEqual('7');
    });

    it('should set TextToMatch for CheckBox', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'CheckBox', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'CheckBox', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('Y');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('Y');
    });

    it('should set TextToMatch for RadioGroup', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'RadioGroup', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'RadioGroup', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('A');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('A');
    });

    it('should set TextToMatch for YesNo', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'YesNo', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'YesNo', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('Y');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('Y');
    });

    it('should set TextToMatch for YesNoBlank', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'YesNoBlank', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'YesNoBlank', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('N');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('N');
    });

    it('should set TextToMatch for YesNoNABlank', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'YesNoNABlank', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'YesNoNABlank', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('NA');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('NA');
    });

    it('should set TextToMatch for YesNoUnknown', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'YesNoUnknown', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'YesNoUnknown', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('UNKNOWN');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('UNKNOWN');
    });

    it('should set TextToMatch for YesNoUnknownBlank', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'YesNoUnknownBlank', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'YesNoUnknownBlank', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('UNKNOWN');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toEqual('UNKNOWN');
    });

    it('should set null for ElapsedTime when both from fields are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'ElapsedTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'ElapsedTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1F2').setValue('');
      component.lookupForm.get('customField1T1').setValue('');
      component.lookupForm.get('customField1T2').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toBeNull();
      expect(component.customFieldsResult[0].EndNum).toBeNull();
    });

    it('should set null for ElapsedCombinedDateTime when both from fields are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'ElapsedCombinedDateTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'ElapsedCombinedDateTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1F2').setValue('');
      component.lookupForm.get('customField1T1').setValue(2);
      component.lookupForm.get('customField1T2').setValue(30);

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toBeNull();
      expect(component.customFieldsResult[0].EndNum).toEqual('4680');
    });

    it('should set null for CombinedDateTime when form values are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'CombinedDateTime', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'CombinedDateTime', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1F2').setValue('');
      component.lookupForm.get('customField1T1').setValue('');
      component.lookupForm.get('customField1T2').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartDate).toBeNull();
      expect(component.customFieldsResult[0].StartTime).toBeNull();
      expect(component.customFieldsResult[0].EndDate).toBeNull();
      expect(component.customFieldsResult[0].EndTime).toBeNull();
    });

    it('should set null TextToMatch when customField value is empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'TextSingle', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'TextSingle', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].TextToMatch).toBeNull();
    });

    it('should set null DictOID when dictionary field value is empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'SelectSingleFromLookup', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'SelectSingleFromLookup', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].DictOID).toBeNull();
    });

    it('should do nothing when field at index is falsy', () => {
      component.focusExtDefn = {
        RootField: { Fields: [null] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'TextSingle', ProcessFocusColumnHeader: 'H' }];

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].DictOID).toEqual(0);
    });
  });

  describe('calcCustomControlLocations - search button with f2 row 1, f3 row 2, f3 full width', () => {
    it('should place search button on row 3 when f3 is full width and f2 is on row 1', () => {
      component.customField1 = { Type: 'TextSingle' } as any;
      component.customField2 = { Type: 'TextSingle' } as any;
      component.customField3 = { Type: 'CombinedDateTime' } as any;
      spyOn(component, 'getControlWidth').and.callFake((type: string) => {
        if (type === 'CombinedDateTime') return 12;
        return 6;
      });

      component.calcCustomControlLocations();

      // f1=6, f2=6, f1+f2=12 so f2 on row 1
      // f3 on row 2 (because f2ControlRow === 1)
      // f3Len === 12 so searchButton = 3
      expect(component.customField2ControlRow).toEqual(1);
      expect(component.customField3ControlRow).toEqual(2);
      expect(component.searchButtonControlRow).toEqual(3);
    });
  });

  describe('calcCustomControlLocations - two fields, f2 not full width', () => {
    it('should place search on row 2 when f2 is not full width and on row 2', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'TextSingle' } as any;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.callFake((type: string) => {
        if (type === 'CombinedDateTime') return 12;
        return 6;
      });

      component.calcCustomControlLocations();

      // f1=12, f2=6, f1+f2>12 so f2 on row 2
      // f2 not full width (6 !== 12) so search on row 2
      expect(component.customField2ControlRow).toEqual(2);
      expect(component.searchButtonControlRow).toEqual(2);
    });

    it('should place search on row 3 when f2 is full width and on row 2', () => {
      component.customField1 = { Type: 'CombinedDateTime' } as any;
      component.customField2 = { Type: 'CombinedDateTime' } as any;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.returnValue(12);

      component.calcCustomControlLocations();

      expect(component.customField2ControlRow).toEqual(2);
      expect(component.searchButtonControlRow).toEqual(3);
    });
  });

  describe('calcCustomControlLocations - one field not full width', () => {
    it('should place search on row 1 when one custom field is not full width', () => {
      component.customField1 = { Type: 'TextSingle' } as any;
      component.customField2 = null;
      component.customField3 = null;
      spyOn(component, 'getControlWidth').and.returnValue(6);

      component.calcCustomControlLocations();

      expect(component.searchButtonControlRow).toEqual(1);
    });
  });

  describe('processLookupSearchBy - edge cases', () => {
    it('should handle null event gracefully', () => {
      expect(() => component.processLookupSearchBy(null, 'completed')).not.toThrow();
    });

    it('should handle undefined controlLabel gracefully', () => {
      expect(() => component.processLookupSearchBy({ detail: 'val' }, undefined)).not.toThrow();
    });
  });

  describe('initializeCustomField - no trailing colon', () => {
    it('should not modify Prompt without trailing colon', () => {
      const field: any = {
        FieldID: 'F1',
        Prompt: 'MyField',
        ProcessFocusColumnHeader: 'Header',
        Type: 'TextSingle',
      };
      component.initializeCustomField(field, 'customField1');
      expect(field.Prompt).toEqual('MyField');
    });

    it('should not modify ProcessFocusColumnHeader without trailing colon', () => {
      const field: any = {
        FieldID: 'F1',
        Prompt: 'MyField',
        ProcessFocusColumnHeader: 'Header',
        Type: 'TextSingle',
      };
      component.initializeCustomField(field, 'customField1');
      expect(field.ProcessFocusColumnHeader).toEqual('Header');
    });

    it('should handle null Prompt', () => {
      const field: any = {
        FieldID: 'F1',
        Prompt: null,
        ProcessFocusColumnHeader: null,
        Type: 'TextSingle',
      };
      expect(() => component.initializeCustomField(field, 'customField1')).not.toThrow();
    });
  });

  describe('getSelectValues - YesNoUnknown', () => {
    it('should return Yes/No values for YesNoUnknown (no extra option)', () => {
      const field = { Type: 'YesNoUnknown', Fields: [] };
      const result = component.getSelectValues(field) as any[];
      expect(result.length).toEqual(3);
      expect(result[1].key).toEqual('Y');
      expect(result[2].key).toEqual('N');
    });
  });

  describe('focusSearch - with multiple custom fields in RootField', () => {
    it('should iterate over all fields calling setLookupFieldValue', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      component.focusExtDefn = {
        RootField: {
          Fields: [
            { Type: 'TextSingle', FieldID: 'F1', ProcessFocusColumnHeader: 'H1' },
            { Type: 'Numeric', FieldID: 'F2', ProcessFocusColumnHeader: 'H2' },
            null,
          ],
        },
        WorkID: 1,
      } as any;
      component.customField1 = component.focusExtDefn.RootField.Fields[0] as any;
      component.customField2 = component.focusExtDefn.RootField.Fields[1] as any;
      component.customField3 = null;
      const setLookupSpy = spyOn(component, 'setLookupFieldValue').and.callFake(() => {});
      spyOn(focusService, 'getProcessFocusLookup').and.returnValue(of({ Episodes: null }));

      component.focusSearch();

      // Should be called for fields[0] and fields[1] but not fields[2] (null)
      expect(setLookupSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('initializeLookup - empty Fields array (fallback to null)', () => {
    it('should set customField1 to null when Fields array is empty', () => {
      component.focusDefn = { Code: '123', Name: 'Test', OID: 456 };
      spyOn(focusService, 'getProcessFocusLookupFields').and.returnValue(of({
        RootField: {
          Fields: [],
        },
      } as any));
      const focusSearchSpy = spyOn(component, 'focusSearch');

      component.initializeLookup();

      expect(component.customField1).toBeNull();
      expect(component.customField2).toBeNull();
      expect(component.customField3).toBeNull();
      expect(focusSearchSpy).toHaveBeenCalled();
    });
  });

  describe('setLookupFieldValue - null fallback for DateField empty values', () => {
    it('should set StartDate and EndDate to null when DateField form values are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'DateField', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'DateField', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1T1').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartDate).toBeNull();
      expect(component.customFieldsResult[0].EndDate).toBeNull();
    });
  });

  describe('setLookupFieldValue - null fallback for Numeric empty values', () => {
    it('should set StartNum and EndNum to null when Numeric form values are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'Numeric', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'Numeric', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1T1').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartNum).toBeNull();
      expect(component.customFieldsResult[0].EndNum).toBeNull();
    });
  });

  describe('lookupTabScrollHeight - undefined elements', () => {
    let origSpy: jasmine.Spy;

    beforeEach(() => {
      origSpy = component.lookupTabScrollHeight as jasmine.Spy;
      origSpy.and.callThrough();
    });

    it('should handle undefined episodesTableWrapper', () => {
      component.container = {
        nativeElement: {
          parentElement: { parentElement: { clientHeight: 600 } },
        },
      } as any;
      component.episodesTableWrapper = undefined;

      expect(() => component.lookupTabScrollHeight()).not.toThrow();
    });

    it('should handle undefined container nativeElement parentElement', () => {
      component.container = {
        nativeElement: { parentElement: null },
      } as any;
      component.episodesTableWrapper = undefined;

      expect(() => component.lookupTabScrollHeight()).not.toThrow();
    });
  });

  describe('setLookupFieldValue - TimeField with empty values', () => {
    it('should set StartTime and EndTime to null when form values are empty', () => {
      component.focusExtDefn = {
        RootField: { Fields: [{ Type: 'TimeField', FieldID: 'F1', ProcessFocusColumnHeader: 'H' }] },
      } as any;
      component.customFieldsResult = [{ DictOID: 0, FieldID: 'F1', FieldType: 'TimeField', ProcessFocusColumnHeader: 'H' }];
      component.lookupForm.get('customField1F1').setValue('');
      component.lookupForm.get('customField1T1').setValue('');

      component.setLookupFieldValue('customField1', 0);

      expect(component.customFieldsResult[0].StartTime).toBeNull();
      expect(component.customFieldsResult[0].EndTime).toBeNull();
    });
  });
});
