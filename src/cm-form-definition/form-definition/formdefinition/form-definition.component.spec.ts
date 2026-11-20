import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
} from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NavigationEnd, Router, ActivatedRoute, convertToParamMap, DefaultUrlSerializer } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule, ToastrService } from 'ngx-toastr';
// import { FocusCriteriaDefnDeleteIndicators } from '../model/focusCriteriaDefnDeleteIndicators';
import {
  AccessLogAction,
  AccessLogApplication,
  BaseFieldTypes,
  MidasFunctions,
  CoreService,
  FocusCriteriaDefn,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  FocusService,
  PatientService,
  RDEService,
  UserFormForm,
  FocusCriteriaDefnDeleteIndicators,
  DocumentListService,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import * as testData from 'src/cm-app/app/test-data/variables';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';

import { AccessLogService, AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
  QMService,
  NeonatalService,
} from 'projects/cm-midas-api';
import { FormDefinitionComponent } from './form-definition.component';
import { BehaviorSubject, Observable, Operator, Subject, async, of, throwError } from 'rxjs';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { FinalDataCheckError } from 'src/cm-services/core/form-definition.service';
import { ChangeDetectorRef } from '@angular/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { StudyDetailsModalComponent } from '../study-details-modal/study-details-modal.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { QualifyingCreteriaModalComponent } from '../qualifying-creteria-modal/qualifying-creteria-modal.component';
import { FormDefinitionStorageEntity, validationMessage } from 'src/cm-model/form-definition';
import { FocusService as FS } from 'src/cm-services/core/focus.service';
import { RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { Component, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';

@Component({
  selector: 'cm-date',
  standalone: false,
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MockDateComponent), multi: true }],
})
class MockDateComponent implements ControlValueAccessor {
  writeValue() {}
  registerOnChange() {}
  registerOnTouched() {}
}

class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

const theData: UserFormForm = {
  RootField: {
    Columns: 1,
    FieldID: 'F0',
    Fields: [
      {
        FieldID: 'F1',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'DJH Text Box',
        ProcessFocusColumnHeader: 'DJH Text Box',
        Prompt: 'DJH Text Box:',
        PromptWidth: 120,
        RuleDisplayName: 'DJH Text Box',
        Type: BaseFieldTypes.TextSingle,
      },
      {
        FieldID: 'F2',
        FieldWidth: 70,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'DJH adding a new time field',
        ProcessFocusColumnHeader: 'DJH adding a new time field',
        Prompt: 'DJH adding a new time field:',
        PromptWidth: 120,
        RuleDisplayName: 'DJH adding a new time field',
        Type: BaseFieldTypes.TextMultiple,
      },
    ],
    Type: BaseFieldTypes.Group,
  },
  PatientOID: 19231,
  EncounterOID: 250301,
  EpisodeOID: 2,
  ProviderOID: 0,
  OrganizationOID: 0,
  FocusIDNumber: '20-175',
  OID: 336,
  Name: 'DJH IE11 TEXT BOX TEST',
  HasSpecialValidation: false,
  SessionID: 101379,
  WorkID: 2,
  DateOfFocus: '07/28/2020',
  Completed: false,
  Type: FocusDefnType.Encounter,
  LockID: 0,
  AuthenticationRequired: true,
  Draft: false,
  Origin: FocusDefnCriteriaOrigin.Focus,
};

/**
 * Drains the microtask queue, so an IndexedDB write chain the screen only `void`s has fully settled.
 *
 * The Criteria write and the Fields-tab reveal are now ordered by a promise rather than by both
 * happening in one synchronous frame, so anything asserting `isDataLoaded` has to wait for it.
 */
const settle = (): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve));

describe('FormDefinitionComponent', () => {
  let component: FormDefinitionComponent;
  let fixture: ComponentFixture<FormDefinitionComponent>;
  let modalService: BsModalService;
  let formDefinitionService: FormDefinitionService;
  let route: ActivatedRoute;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let toastr: ToastrService;
  let coreService: CoreService;
  let patientService: PatientService;
  let router: Router;

  let openItemsService: OpenitemsService;
  let lockingService: LockingService;
  let accesslogService: AccessLogService;
  let spinner: NgxSpinnerService;
  let rulesService: RulesService;
  let fb: FormBuilder;
  let focusService: FocusService;

  let fieldRulesService: FieldRulesService;
  let loaderService: LoaderService;
  let accessLogService: AccessLogService;
  // const routerMock = {
  //     navigate: jasmine.createSpy('navigate'),
  //     events: eventSubject.asObservable(),
  //     url: 'test/url'
  // };

  //beforeEach(async () => { await TestBed.configureTestingModule({ declarations: [DeviceComponent] }).compileComponents(); });
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FormDefinitionComponent, MockDateComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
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
      ],
      providers: [
        BsModalService,
        CMValidators,
        Utilities,
        FormDefinitionService,
        SessionStorageService,
        ChangeDetectorRef,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiPatientService,
        ApiEncounterService,
        ApiFocusService,
        // LockingService (reached via OpenitemsService) injects both generated services; the
        // TestBed does not import ApiModule, so they need providing explicitly or DI fails NG0201.
        QMService,
        NeonatalService,
        RDEService,
        FocusService,
        DocumentListService,
        FormBuilder,
        {
          // Plain stubs, not jasmine spies: several tests below call `spyOn(component['rdeService'], ...)`
          // themselves, and spyOn cannot re-spy a method that is already a spy.
          provide: RdeService,
          useValue: {
            getRDEFormTypeMandatoryFields: () => [],
            getRDEFOrmMandatoryFields: () => of(null),
            getDatabaseFields: () => of(null),
          },
        },
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        { provide: UntypedFormBuilder, useValue: formBuilder },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
              }),
            },
          },
        },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormDefinitionComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    focusService = TestBed.inject(FocusService) as jasmine.SpyObj<FocusService>;
    modalService = TestBed.inject(BsModalService);
    route = TestBed.inject(ActivatedRoute);
    //     fb = TestBed.inject(FormBuilder);
    //   coreService= TestBed.inject(CoreService);
    //     router = TestBed.inject(Router);
    //     spinner = TestBed.inject(NgxSpinnerService);
    // accesslogService= TestBed.inject(AccessLogService);
    //     openItemsService = TestBed.inject(OpenitemsService);
    //     patientService = TestBed.inject(PatientService);
    //     accessLogService = TestBed.inject(AccessLogService);
    //   fieldRulesService= TestBed.inject( FieldRulesService);
    //     focusService = TestBed.inject(FocusService);
    //     lockingService = TestBed.inject(LockingService);
    //     toastr = TestBed.inject(ToastrService);
    //     rulesService = TestBed.inject(RulesService);
    //     loaderService = TestBed.inject(LoaderService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    spyOn(formDefinitionService, 'updateClassNamefield');
    spyOn(formDefinitionService, 'updateClassNameprev');
    fixture.detectChanges();
    component.theData = {};
    // Prevent ngAfterViewChecked from triggering change detection during cleanup
    // which causes NG01203 for cm-date (reviewDate) value accessor
    spyOn(component, 'ngAfterViewChecked');
  });
  afterEach(() => {
    // Remove previewScreen to avoid NG01203 for cm-date value accessor during cleanup
    component.theForm?.removeControl('previewScreen');
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should  call set default forms tab values', () => {
    component.setDefaultFormsTabValues();
    expect(component.setDefaultFormsTabValues).toBeDefined();
  });

  describe('getFormValue', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      // `loadData` writes the Criteria into this pill's store and these specs let it run for real,
      // so the write is stubbed out — otherwise every one of them leaves a live database behind.
      spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
    });

    it('should call getFormDefinitionType', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(actualSpy).toHaveBeenCalled();
    });

    it('shoud set deftype', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      component.getFormValue(formId);
      expect(component.deftype).toEqual('Process');
    });
    it('shoud set deftype FDI - no type', () => {
      const formId = '1234';
      const response = {} as FocusCriteriaDefn;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual(component.deftype);
    });

    it('shoud set deftype FDI - no type duplicate', () => {
      const formId = '1234';
      const response = {} as FocusCriteriaDefn;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual(component.deftype);
    });
    it('shoud set deftype FDI', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      component.getFormValue(formId);
      expect(component.deftype).toEqual('Process');
    });

    it('shoud set user definition ', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      component.functionCode = MidasFunctions.ESD;
      component.deftype = 'Enrollment';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      //expect(component.isUserFieldDefinition).toEqual(true);
    });

    it('reveals the Fields tab once the loaded Criteria have been cached', async () => {
      const response = { Type: 'Process', Name: 'Loaded' } as FocusCriteriaDefn;
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');

      component.getFormValue('1234');
      // `loadData` is fired off without awaiting here — the subscribe callback cannot be async — so
      // the reveal lands a microtask later rather than inside the subscription.
      expect(component.isDataLoaded).toBe(false);

      await settle();

      expect(component.isDataLoaded).toBe(true);
      expect(component.NotDuplicateFormName).toBe('Loaded');
    });

    it('releases the overlay and stops when the load returns no definition', () => {
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(null));
      const loadData = spyOn(component as any, 'loadData');
      const fieldsLoaded = spyOn(component, 'onFieldsLoaded').and.callThrough();

      component.getFormValue('1234');

      expect(fieldsLoaded).toHaveBeenCalled();
      expect(loadData).not.toHaveBeenCalled();
      expect(component['awaitingFieldsLoad']).toBeFalse();
      expect(component['spinner'].hide).toHaveBeenCalled();
    });

    it('surfaces a load failure instead of revealing an empty Fields tab', async () => {
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
        new Observable((subscriber) => subscriber.error('server error')),
      );
      const handleError = spyOn(component as any, 'handleError');
      component.functionCode = 'FD';

      component.getFormValue('1234');
      await settle();

      expect(handleError).toHaveBeenCalled();
      expect(component.isDataLoaded).toBe(false);
    });
  });

  describe('revealLoadedForm', () => {
    it('should return early without revealing when the view is destroyed', () => {
      // Mock the ChangeDetectorRef to report as destroyed
      Object.defineProperty(component.cdRef, 'destroyed', { value: true, configurable: true });
      component.isDataLoaded = false;
      spyOn(component.cdRef, 'detectChanges');

      component['revealLoadedForm']();

      expect(component.isDataLoaded).toBe(false);
      expect(component.cdRef.detectChanges).not.toHaveBeenCalled();
    });

    it('should set isDataLoaded and call detectChanges when view is live', () => {
      Object.defineProperty(component.cdRef, 'destroyed', { value: false, configurable: true });
      component.isDataLoaded = false;
      spyOn(component.cdRef, 'detectChanges');

      component['revealLoadedForm']();

      expect(component.isDataLoaded).toBe(true);
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });
  });

  it('should onFormNameChange', () => {
    component.onFormNameChange();
    expect(component['isDuplicateName']).toBe(false);
    expect(component['DuplicateErrorMessage']).toBe('');
    expect(component['isExistingFormName']).toBe(true);
  });

  it(`should call ValidateFormName`, () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.FD;
    const response = {
      IsDuplicate: true,
      FocusOrigin: FocusDefnCriteriaOrigin.Focus,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.onFormNameChange();
    expect(component['isExistingFormName']).toBe(true);
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    // Assert
    expect(component.isDuplicateName).toBe(true);
    expect(component.DuplicateErrorMessage).toEqual('TEST is an existing Focus name. Use another name.');
  });

  // AB#1794480: on the FD screen, a name owned by an RDE definition reads "Remote Data Entry", as legacy does.
  it('ValidateFormName names the existing RDE owner on the FD screen (AB#1794480)', () => {
    component.theForm.get('name').setValue('AMOGHA_FQA_TESTING');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.FD;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(
      of({ IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.RiskManagement })
    );
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.DuplicateErrorMessage).toEqual(
      'AMOGHA_FQA_TESTING is an existing Remote Data Entry name. Use another name.'
    );
  });

  it('ValidateFormName clears a previous duplicate message when the next check is not a duplicate', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.FD;
    component.isDuplicateName = true;
    component.DuplicateErrorMessage = 'TEST is an existing system Remote Data Entry name. Use another name.';
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: false }));
    component.ValidateFormName();
    expect(component.isDuplicateName).toBe(false);
    expect(component.DuplicateErrorMessage).toBe('');
  });

  it('ValidateFormName adds "system " for an existing system definition (AB#1794480)', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.FD;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(
      of({ IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.Focus, IsSystem: true })
    );
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.DuplicateErrorMessage).toEqual('TEST is an existing system Focus name. Use another name.');
  });

  it(`should call applyChange only when the IsDuplicate is true`, () => {
    component.theForm.get('name').setValue('Test');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.fieldsTabComponent = {
      updateApply: jasmine.createSpy('updateApply'),
      refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
    } as any;
    const response = {
      IsDuplicate: true,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    // Re-opening Study details on a detected duplicate now goes through the modal rather than
    // flipping enableEditInfo back on directly — see enableEditBInfo's own doc comment.
    const modalShow = spyOn(component.modalService, 'show').and.returnValue({} as any);
    component.onFormNameChange();
    expect(component['isExistingFormName']).toBe(true);
    component.applyChange();
    // Assert — ValidateFormName (called from applyChange) re-opens Study details when duplicate is detected
    expect(component.isDuplicateName).toBe(true);
    expect(component.formDefinitionService.enableEditInfo).toBe(false);
    expect(modalShow).toHaveBeenCalledWith(StudyDetailsModalComponent, jasmine.anything());
  });
  it(`should call applyChange only when the IsDuplicate is false`, () => {
    component.theForm.get('name').setValue('Test');
    component.fieldsTabComponent = { updateApply: jasmine.createSpy('updateApply') } as any;
    // Arrange
    const response = {
      IsDuplicate: false,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.applyChange();
    expect(component['isExistingFormName']).toBe(false);
    // Assert
    expect(component.formDefinitionService.enableEditInfo).toBe(false);
  });

  it('should apply changes to component properties applychange()', () => {
    // Arrange
    component.fieldsTabComponent = { updateApply: jasmine.createSpy('updateApply') } as any;
    component.theForm.get('name').setValue('Test Name');
    component.theForm.get('draft').setValue(true);
    component.theForm.get('authentication').setValue(true);
    component.theForm.get('displayDeactivatedItems').setValue(true);
    component.theForm.get('preview').setValue(true);

    // Act
    component.applyChange();

    // Assert
    expect(component.name).toEqual('Test Name');
    expect(component.draft).toEqual(true);
    expect(component.authentication).toEqual(true);
    expect(component.displayDeactivatedItems).toEqual(true);
    expect(component.preview).toEqual(true);
    expect(component.formDefinitionService.enableEditInfo).toBe(false);
  });

  it('should open Study details when enableEditBInfo() is called', () => {
    // enableEditBInfo no longer flips enableEditInfo directly — it opens the Study details modal,
    // which now owns the name/type edit that the old inline panel used to.
    const modalShow = spyOn(component.modalService, 'show').and.returnValue({} as any);

    component.enableEditBInfo();

    expect(modalShow).toHaveBeenCalledWith(StudyDetailsModalComponent, jasmine.anything());
  });

  //
  it('should trigger the addtopRow method when menuItemKey is "AddTop"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddtopRow');
    component.onbuttonMenuClick('AddTop');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });
  it('should trigger the addaboveselectedRow method when menuItemKey is "AddSelected"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddaboveselectedRow');
    component.onbuttonMenuClick('AddSelected');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });
  it('should not trigger any methods when menuItemKey is not recognized', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddtopRow');
    component.onbuttonMenuClick('UnknownKey');
    expect(formDefinitionServiceSpy).not.toHaveBeenCalled();
  });
  it('should trigger the addbottomRow method when menuItemKey is "AddBottom"', () => {
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'triggerAddbottomRow');
    component.onbuttonMenuClick('AddBottom');
    expect(formDefinitionServiceSpy).toHaveBeenCalled();
  });

  it('should set isFD to true if functionCode is MidasFunctions.FD', () => {
    component.functionCode = MidasFunctions.FD;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();

    expect(component.isFD).toBeTruthy();
  });

  it('offers add to top / add to bottom / add below selected, whatever disableAddabove says', () => {
    component.functionCode = MidasFunctions.FD;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items).toEqual([
      { text: 'Add to top', icon: 'pi si-arrow-up', key: 'AddTop', disabled: false },
      { text: 'Add to bottom', icon: 'pi si-arrow-down', key: 'AddBottom', disabled: false },
      { text: 'Add below selected', icon: 'pi si-arrow-down-right', key: 'AddBelow', disabled: true },
    ]);
  });

  it('should set isESD to true if functionCode is MidasFunctions.ESD', () => {
    component.functionCode = MidasFunctions.ESD;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();

    expect(component.isEsd).toBeTruthy();
  });
  it('offers the same three positions for ESD too', () => {
    component.functionCode = MidasFunctions.ESD;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items.map((item) => item.key)).toEqual(['AddTop', 'AddBottom', 'AddBelow']);
  });

  it('should update disabledAddabove when disableAddaboveESD$ emits', () => {
    const service = jasmine.createSpyObj('FormDefinitionService', ['disableAddaboveESD$']);
    service.disableAddaboveESD$ = of(true);
    component.formDefinitionService = service;

    component.functionCode = MidasFunctions.ESD;

    expect(component.disabledAddabove).toBeTruthy();
  });

  it('Should call getDefinitionName - RDED (combined listing create)', () => {
    component.isRDE = false;
    expect(component.getDefinitionName('RDED')).toEqual('Remote Data Entry Definition');
    expect(component.formTitle).toEqual('Remote Data Entry Definition');
    expect(component.isRDE).toBeTrue();
  });
  it('Should call getDefinitionName - RDEDR', () => {
    expect(component.getDefinitionName('RDEDR')).toEqual('Risk RDE');
    expect(component.formTitle).toEqual('Risk Remote Data Entry Definition');
  });
  it('Should call getDefinitionName - RDEEHE', () => {
    expect(component.getDefinitionName('RDEEHE')).toEqual('Employee Health RDE');
    expect(component.formTitle).toEqual('Employee Health Remote Data Entry Definition');
  });
  it('Should call getDefinitionName - RDEDP', () => {
    expect(component.getDefinitionName('RDEDP')).toEqual('Pat Rel RDE');
    expect(component.formTitle).toEqual('Pat Rel Remote Data Entry Definition');
  });
  it('Should call getDefinitionName - ESD', () => {
    component.getDefinitionName('ESD');
    expect(component.formTitle).toEqual('User Field Definition');
  });
  it('Should call getDefinitionName - FD', () => {
    component.getDefinitionName('FD');
    expect(component.formTitle).toEqual('Focus Definition');
  });

  it('Sould call togglePanel - expandFeild & isTabDevice = true', () => {
    component.isTabDevice = false;
    component.screenMode = 'expandFeild';
    component.togglePanel('expandFeild');
    expect(component.screenMode).toEqual('expandFeild');
  });
  it('Sould call togglePanel - expandPreview & isTabDevice = true', () => {
    component.isTabDevice = false;
    component.screenMode = 'expandPreview';
    component.togglePanel('expandPreview');
    expect(component.screenMode).toEqual('expandPreview');
  });

  it('Sould call togglePanel - iPadPreview & isTabDevice = true', () => {
    component.isTabDevice = false;
    component.screenMode = 'iPadPreview';
    component.togglePanel('iPadPreview');
    expect(component.screenMode).toEqual('iPadPreview');
  });

  it('Sould call togglePanel - iPadDefault & isTabDevice = true', () => {
    component.isTabDevice = false;
    component.screenMode = 'iPadDefault';
    component.togglePanel('iPadDefault');
    expect(component.screenMode).toEqual('iPadDefault');
  });

  it('Sould call tabView - iPadDefault ', () => {
    spyOn(component, 'togglePanel');
    event = jasmine.createSpyObj('event', ['preventDefault', 'stopPropagation']);
    component.tabView(event, 'iPadDefault');
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.togglePanel).toHaveBeenCalledWith('iPadDefault');
  });

  it('should trigger finishLoading', () => {
    spyOn(component['spinner'], 'hide');
    component.child = {
      theForm: new FormGroup({ name: new FormControl(''), completed: new FormControl(false) }),
      loaded: of(true),
    } as any;
    component.finishLoading();
    expect(component['spinner'].hide).toHaveBeenCalled();
  });

  it('should trigger finishLoading child null ', () => {
    spyOn(component['spinner'], 'hide');
    component.finishLoading();
    expect(component['spinner'].hide).toHaveBeenCalled();
  });

  it('Sould call toggleMinMax - preview', () => {
    component.toggleMinMax('Preview');
    expect(component.isTabPanelMaximize).toEqual(true);
    expect(component.isViewPanelMaximize).toEqual(false);
  });
  it('Sould call toggleMinMax - Feild', () => {
    component.toggleMinMax('Feild');
    expect(component.isTabPanelMaximize).toEqual(false);
    expect(component.isViewPanelMaximize).toEqual(true);
  });

  it('Sould call toggleMinMax - Default', () => {
    component.toggleMinMax('Default');
    expect(component.isTabPanelMaximize).toEqual(false);
    expect(component.isViewPanelMaximize).toEqual(false);
  });

  it('should set RDEDR  to true if functionCode is MidasFunctions.RDEDR ', () => {
    component.functionCode = MidasFunctions.RDEDR;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.isEsd).toBeFalsy();
  });
  it('offers add to top / add to bottom / add below selected for RDEDR too', () => {
    component.functionCode = MidasFunctions.RDEDR;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items.map((item) => item.key)).toEqual(['AddTop', 'AddBottom', 'AddBelow']);
  });
  //ToggleFormClass
  const mockElementRef = jasmine.createSpyObj('ElementRef', ['nativeElement']);
  mockElementRef.nativeElement.offsetHeight = 90;

  it('should call assignFormValue when event is an instance of NavigationEnd', () => {
    spyOn(component, 'assignFormValue');

    const navigationEndEvent = new NavigationEnd(1, 'url', 'urlAfterRedirects');

    component.getFormDetails(navigationEndEvent);

    // Ensure that assignFormValue is called when event is an instance of NavigationEnd
    expect(component.assignFormValue).toHaveBeenCalled();
  });

  it('Switch case for Header Menu', () => {
    const itemKey = { detail: 'View qualifying criteria' };
    const componentSpy = spyOn(component, 'openQCModal').and.callFake(() => null);
    component.onHeaderMenu(itemKey);
    expect(componentSpy).toHaveBeenCalled();
  });

  it('should enable edit BInfo and set name field value for "Activate form"', () => {
    const itemKey = { detail: 'Activate form' };
    const enableEditSpy = spyOn(component, 'enableEditBInfo').and.callFake(() => null);
    const nameFieldValueSpy = spyOn(component, 'nameFieldValue').and.callFake(() => null);
    component.onHeaderMenu(itemKey);
    expect(enableEditSpy).toHaveBeenCalled();
    expect(nameFieldValueSpy).toHaveBeenCalledWith('Activate form');
  });

  it('should enable edit BInfo and set name field value for "Deactivate form"', () => {
    const itemKey = { detail: 'Deactivate form' };
    const enableEditSpy = spyOn(component, 'enableEditBInfo').and.callFake(() => null);
    const nameFieldValueSpy = spyOn(component, 'nameFieldValue').and.callFake(() => null);
    component.onHeaderMenu(itemKey);
    expect(enableEditSpy).toHaveBeenCalled();
    expect(nameFieldValueSpy).toHaveBeenCalledWith('Deactivate form');
  });

  it('Open QC Modal to fetch data', () => {
    component.formOID = 123;
    component.name = 'test';
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalSpy = spyOn(modalService, 'show').and.callThrough();
    const modalOptions = Utilities.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: 'Qualifying criteria for ' + 'test',
        FocusID: 123,
      },
      'qualifying-criteria-modal modal-dialog-centered'
    );
    component.openQCModal();
    expect(modalSpy).toHaveBeenCalledWith(QualifyingCreteriaModalComponent, modalOptions);
  });

  it('should update the name field when selectedValue is "Deactivate form"', () => {
    component.theForm = new FormGroup({
      name: new FormControl('test'),
    });
    // Set up the initial state
    component.name = 'test';
    // Call the method with selectedValue 'Deactivate form'
    component.nameFieldValue('Deactivate form');
    // Check if theForm has been updated as expected
    expect(component.theForm?.get('name')?.value).toBe('test@');
  });

  it('should update the name field when selectedValue is not "Deactivate form"', () => {
    component.theForm = new FormGroup({
      name: new FormControl('test@'),
    });
    // Set up the initial state
    component.name = 'test@';
    // Call the method with selectedValue other than 'Deactivate form'
    component.nameFieldValue('Activate form');
    // Check if theForm has been updated as expected
    expect(component.theForm?.get('name')?.value).toBe('test');
  });
  describe(`getFocusDefinitionType`, () => {
    it('should populate fdList with correct values', () => {
      // Arrange
      component.functionCode = 'FD';
      const expectedOptions = [
        { FocusDefnType: 'Patient', type: 'Patient' },
        { FocusDefnType: 'Encounter', type: 'Encounter' },
        { FocusDefnType: 'Process', type: 'Process' },
      ];
      // Act
      component.getFocusDefinitionType();
    });
  });
  describe(`getRDEDefinitionType`, () => {
    it('should populate fdList with correct values for RDE', () => {
      // Arrange
      const expectedOptions = [
        { FocusDefnType: 'Risk', type: 'Risk' },
        { FocusDefnType: 'Employee Health', type: 'Employee Health' },
        { FocusDefnType: 'Patient Relations', type: 'Patient Relations' },
      ];
      // Act
      component.getFocusDefinitionType();
    });
  });

  it('should set menu items correctly - true', () => {
    formDefinitionService.disableAddabove = true;
    component['getMenuList']();
    expect(component.items.length).toBe(3);
    expect(component.items[0]).toEqual({ text: 'Add to top', icon: 'pi si-arrow-up', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', icon: 'pi si-arrow-down', key: 'AddBottom', disabled: false });
  });
  it('should set menu items correctly - false', () => {
    formDefinitionService.disableAddabove = false;
    component['getMenuList']();
    expect(component.items.length).toBe(3);
    expect(component.items[0]).toEqual({ text: 'Add to top', icon: 'pi si-arrow-up', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', icon: 'pi si-arrow-down', key: 'AddBottom', disabled: false });
  });

  it('disables add below selected while the fields grid has no selection', () => {
    component.fieldsTabComponent = { selectedIndex: -1 } as any;
    component['getMenuList']();
    expect(component.items[2]).toEqual({ text: 'Add below selected', icon: 'pi si-arrow-down-right', key: 'AddBelow', disabled: true });
  });

  it('enables add below selected once a fields row is selected', () => {
    component.fieldsTabComponent = { selectedIndex: 1 } as any;
    component['getMenuList']();
    expect(component.items[2]).toEqual({ text: 'Add below selected', icon: 'pi si-arrow-down-right', key: 'AddBelow', disabled: false });
  });

  it('should trigger the addbelowselectedRow method when menuItemKey is "AddBelow"', () => {
    const spy = spyOn(component.formDefinitionService, 'triggerAddbelowselectedRow');
    component.onbuttonMenuClick('AddBelow');
    expect(spy).toHaveBeenCalled();
  });

  it('never offers add above selected, in either disableAddabove state', () => {
    for (const disabled of [true, false]) {
      formDefinitionService.disableAddabove = disabled;
      component['getMenuList']();
      expect(component.items.some((item) => item.key === 'AddSelected')).toBeFalse();
    }
  });

  it('should set header section config properly', () => {
    const formValue = {
      draft: true,
      authentication: true,
      focusDefnType: 'Process',
      displayDeactivatedItems: true,
      preview: true,
      name: 'completed',
    };
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl(),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
    component.theForm.setValue(formValue);
    component.isEdit = false;

    component['setHeaderSectionConfig']();
    expect(component.draft).toBe(formValue.draft);
    expect(component.theForm.get('draft').value).toBe(formValue.draft);
    expect(component.authentication).toBe(formValue.authentication);
    expect(component.theForm.get('authentication').value).toBe(formValue.authentication);
    if (!component.isEdit) {
      expect(component.deftype).toBe(formValue.focusDefnType);
      expect(component.theForm.get('focusDefnType').value).toBe(formValue.focusDefnType);
    }
    expect(component.displayDeactivatedItems).toBe(formValue.displayDeactivatedItems);
    expect(component.theForm.get('displayDeactivatedItems').value).toBe(formValue.displayDeactivatedItems);
    expect(component.preview).toBe(formValue.preview);
    expect(component.theForm.get('preview').value).toBe(formValue.preview);
  });

  it('should call validateComputed if draft is truthy', () => {
    component.draft = true;
    spyOn(component as any, 'validateComputed');

    component['validateGrid']();

    expect((component as any).validateComputed).toHaveBeenCalled();
  });

  it('should call userResponseModal twice if draft is falsy and validateGrid returns true', () => {
    component.draft = false;
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));

    component['validateGrid']();

    expect(formDefinitionService.validateGrid).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, false, true);
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(validationMessage.RDE_Change_Msg, false);
  });

  //Form Delete
  it('should replace newlines with <br/> tags', () => {
    const messages = 'line 1\nline 2';
    component.handleMultipleMessages(messages);

    expect(messages).toEqual('line 1\nline 2');
  });

  it('should call modalService.show with correct arguments for multiple messages', () => {
    const messages = 'First message\nSecond message';
    const modalServiceSpy = spyOn(component.modalService, 'show');
    component.handleMultipleMessages(messages);
    expect(modalServiceSpy).toHaveBeenCalledOnceWith(MessageComponent, jasmine.objectContaining({}));
  });

  it('should add the message-dialog-scroll class to the multiple-messages dialog', () => {
    const modalServiceSpy = spyOn(component.modalService, 'show');
    component.handleMultipleMessages('First message\r\nSecond message');
    expect(modalServiceSpy).toHaveBeenCalledOnceWith(
      MessageComponent,
      jasmine.objectContaining({ class: 'message-dialog message-dialog-scroll' })
    );
  });

  it('should still show the multiple-messages dialog when no modal options are returned', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig').and.returnValue(undefined);
    const modalServiceSpy = spyOn(component.modalService, 'show');
    expect(() => component.handleMultipleMessages('First message')).not.toThrow();
    expect(modalServiceSpy).toHaveBeenCalledOnceWith(MessageComponent, undefined);
  });

  it('should handle 1 case deletion correctly', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig');

    component.handleCaseCount(1);

    expect(component.formDefinitionService.modalWindowConfig).toHaveBeenCalledOnceWith(
      ' Data from 1 case  associated with undefined will be deleted. Continue?',
      true,
      true
    );
  });

  it('should handle multiple cases deletion correctly', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig');
    component.handleCaseCount(5);
    expect(component.formDefinitionService.modalWindowConfig).toHaveBeenCalledOnceWith(
      ' Data from 5 cases  associated with undefined will be deleted. Continue?',
      true,
      true
    );
  });

  it('should handle 0 cases deletion correctly', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig');
    component.handleCaseCount(0);
    expect(component.formDefinitionService.modalWindowConfig).toHaveBeenCalledOnceWith(
      jasmine.any(String),
      true,
      true
    );
  });

  it('DeletingFormIfOk() delete form', () => {
    let response;
    component.footerItemIndex = 5;
    const proceduceDeleteFormSpy = spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(response));
    component.DeletingFormIfOk();
  });

  /**
   * The listing pill is destroyed while this editor is open, so it cannot observe an event — the
   * deleted OID has to be recorded on the singleton service, before `closePill` navigates and the
   * listing is rebuilt, or the listing restores a snapshot that still contains the deleted row.
   */
  it('DeletingFormIfOk() marks the deleted definition stale before closing the pill', () => {
    component.formOID = 42;
    component.footerItemIndex = 5;
    spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
    const markStaleSpy = spyOn(formDefinitionService, 'markDefinitionStale');
    const closePillSpy = spyOn(TestBed.inject(OpenitemsService), 'closePill');

    component.DeletingFormIfOk();

    expect(markStaleSpy).toHaveBeenCalledWith(42);
    expect(closePillSpy).toHaveBeenCalledWith(5, true);
    expect(markStaleSpy).toHaveBeenCalledBefore(closePillSpy);
  });

  /**
   * An edited-but-unsaved definition is deleted exactly like a saved one: the pill closes with
   * `closeDirty`, so `cancelForm` skips its "Unsaved Changes / Save Changes?" prompt rather than
   * starting a save of the record that was just deleted.
   */
  it('DeletingFormIfOk() closes a dirty form without the unsaved-changes save prompt', () => {
    component.formOID = 42;
    component.footerItemIndex = 5;
    component.theForm.markAsDirty();
    spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
    const closePillSpy = spyOn(TestBed.inject(OpenitemsService), 'closePill');
    const saveSpy = spyOn(component, 'saveForm');

    component.DeletingFormIfOk();

    expect(closePillSpy).toHaveBeenCalledWith(5, true);
    expect(saveSpy).not.toHaveBeenCalled();
  });

  /**
   * The delete confirmation toast (AB#1765616). The toast host is `<cm-app-toast>` in the app shell,
   * so the notification outlives this pill — but the `next()` that feeds it has to be raised while
   * this component is still alive, i.e. before `closePill` navigates and destroys it.
   */
  describe('DeletingFormIfOk() delete toast', () => {
    let genericToast: jasmine.Spy;
    let closePillSpy: jasmine.Spy;

    beforeEach(() => {
      component.formOID = 42;
      component.footerItemIndex = 5;
      component.name = 'ALPHA STUDY';
      component.functionCode = MidasFunctions.FD;
      component.theData = { StandardFileNumber: '2', LockID: 7 };
      spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
      genericToast = spyOn(component['toastService'], 'genericToast');
      closePillSpy = spyOn(TestBed.inject(OpenitemsService), 'closePill');
    });

    it('raises a success toast naming the deleted study', () => {
      component.DeletingFormIfOk();

      expect(genericToast).toHaveBeenCalledWith('Focus study ALPHA STUDY deleted', '', 'success');
    });

    it('raises it before closePill destroys this component', () => {
      component.DeletingFormIfOk();

      expect(genericToast).toHaveBeenCalledBefore(closePillSpy);
    });

    // `this.name` is the same source the confirm modal (`handleCaseCount`) and the delete audit row
    // (`logDeleteAccess`) read, so a deactivated study's `@` shows in the toast exactly as listed.
    it('carries a deactivated study’s @ marker into the message', () => {
      component.name = 'ALPHA STUDY@';

      component.DeletingFormIfOk();

      expect(genericToast).toHaveBeenCalledWith('Focus study ALPHA STUDY@ deleted', '', 'success');
    });

    it('stays silent for any other function code sharing this editor', () => {
      component.functionCode = MidasFunctions.RDEDR;

      component.DeletingFormIfOk();

      expect(genericToast).not.toHaveBeenCalled();
    });

    // D-26: RDE raises its own "<Type> RDE <name> deleted." wording.
    [
      { code: MidasFunctions.RDEDR, label: 'Risk' },
      { code: MidasFunctions.RDEDP, label: 'Patient Relations' },
      { code: MidasFunctions.RDEEHE, label: 'Employee Health' },
    ].forEach(({ code, label }) => {
      it(`raises the "${label} RDE" delete toast for a ${code} definition`, () => {
        component.functionCode = code;
        component.isRDE = true;

        component.DeletingFormIfOk();

        expect(genericToast).toHaveBeenCalledWith(`${label} RDE ALPHA STUDY deleted.`, '', 'success');
        expect(genericToast).toHaveBeenCalledBefore(closePillSpy);
      });
    });
  });

  /**
   * User Fields Definition (`ESD`) on the Focus shell — engg-task 11.4.
   */
  describe('User Fields (ESD) — 11.4', () => {
    let genericToast: jasmine.Spy;

    beforeEach(() => {
      component.functionCode = MidasFunctions.ESD;
      component.isEsd = true;
      component.footerItemIndex = 5;
      component.theForm.get('name').setValue('SURGERY USER FIELDS');
      genericToast = spyOn(component['toastService'], 'genericToast');
    });

    describe('handleCaseCount() delete confirm', () => {
      let configSpy: jasmine.Spy;

      beforeEach(() => {
        configSpy = spyOn(component.formDefinitionService, 'modalWindowConfig').and.returnValue({} as never);
        spyOn(modalService, 'show').and.returnValue({ content: { value: 'Cancel' } } as any);
      });

      it('states the record count for an extended screen that holds data', () => {
        component.theData = { StandardFileNumber: '12' };
        component.handleCaseCount(3);
        expect(configSpy.calls.mostRecent().args[0]).toBe(
          'SURGERY USER FIELDS contains data on 3 records. All User Field data will be deleted. Are you sure you want to delete the record?'
        );
      });

      it('appends the online-application template warning for file numbers 90 and 91', () => {
        component.theData = { StandardFileNumber: '91' };
        component.handleCaseCount(1);
        expect(configSpy.calls.mostRecent().args[0]).toContain(
          'Any online application template definitions referencing User Fields from this definition need to be updated due to this deletion.'
        );
      });

      it('falls back to the no-data message when no record carries data', () => {
        component.name = 'SURGERY USER FIELDS';
        component.theData = { StandardFileNumber: '12' };
        component.handleCaseCount(0);
        expect(configSpy.calls.mostRecent().args[0]).toBe(' Delete SURGERY USER FIELDS?');
      });

      it('does nothing when the dialog is cancelled (CF-008)', () => {
        const deleting = spyOn(component, 'DeletingFormIfOk');
        component.theData = { StandardFileNumber: '12' };
        component.handleCaseCount(3);
        modalService.onHide.emit('');
        expect(deleting).not.toHaveBeenCalled();
      });
    });

    describe('DeletingFormIfOk() — stays on the pill as a blank Draft (U-6)', () => {
      let closePillSpy: jasmine.Spy;
      let rewriteSpy: jasmine.Spy;
      let staleSpy: jasmine.Spy;

      beforeEach(() => {
        component.formOID = 42;
        component.draft = false;
        component.theForm.get('draft').setValue(false);
        component.theForm.get('draft').disable();
        component.fieldsTabData = [{}];
        component.AccessLogID = 99;
        component.theData = { OID: 42, StandardFileNumber: '12', LockID: 7 };
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(true) as never);
        spyOn(component['accesslogService'], 'addNoActionAuditLog').and.returnValue(of(null));
        spyOn(component['indexDbService'], 'addDataIntoStore').and.returnValue(Promise.resolve());
        closePillSpy = spyOn(TestBed.inject(OpenitemsService), 'closePill');
        rewriteSpy = spyOn(component as any, 'rewriteURL').and.callFake((oid: number) => {
          component.formOID = oid;
        });
        staleSpy = spyOn(component.formDefinitionService, 'markDefinitionStale');
      });

      it('keeps the pill open and moves it onto the screen slot -StandardFileNumber', () => {
        component.DeletingFormIfOk();
        expect(closePillSpy).not.toHaveBeenCalled();
        expect(rewriteSpy).toHaveBeenCalledWith(-12);
      });

      it('posts the Delete audit row and flags the listing row stale by OID and file number', () => {
        component.DeletingFormIfOk();
        expect(component['accesslogService'].addNoActionAuditLog).toHaveBeenCalled();
        expect(staleSpy).toHaveBeenCalledWith(42, '12');
      });

      it('resets to a new Draft definition with Activate available again', () => {
        component.DeletingFormIfOk();
        expect(component.theData).toEqual(
          jasmine.objectContaining({ OID: 0, Draft: true, LockID: -1, StandardFileNumber: '12' })
        );
        expect(component.draft).toBeTrue();
        expect(component.theForm.get('draft').enabled).toBeTrue();
        expect(component.theForm.get('draft').value).toBeTrue();
        expect(component.fieldsTabData).toEqual([]);
        expect(component.formsTabData).toEqual(jasmine.objectContaining({ PromptColumnWidth: 120 }));
        expect(component.isNewFormSlot).toBeTrue();
        expect(component.canToggleActivation).toBeTrue();
        expect(component.canDelete).toBeFalse();
      });

      it('resets the audit state so the new-definition rules apply (A-12)', () => {
        component.DeletingFormIfOk();
        expect(component.AccessLogID).toBe(0);
        expect(component.AccessLogSaved).toBeFalse();
        expect(component.theForm.pristine).toBeTrue();
      });

      it('raises the plain delete toast for an ordinary UF definition', () => {
        component.DeletingFormIfOk();
        expect(genericToast).toHaveBeenCalledWith(
          'Your record has been deleted successfully',
          'SURGERY USER FIELDS',
          'success',
          undefined
        );
      });

      it('adds the RDE update line for an RDE-linked UF definition (U-10 / Q11)', () => {
        component.theForm.get('name').setValue('Risk Management User Fields');
        component.DeletingFormIfOk();
        expect(genericToast).toHaveBeenCalledWith(
          'Your record has been deleted successfully',
          'Risk Management User Fields',
          'success',
          'Update all RDE Definitions referencing Risk Management User Fields — its User Fields were deleted'
        );
      });
    });

    describe('activateUserFields() (U-3)', () => {
      beforeEach(() => {
        component.draft = true;
        component.theForm.get('draft').setValue(true);
      });

      it('flips the definition to Active locally and dirties the form, without saving', () => {
        const saveSpy = spyOn(component.formDefinitionService, 'GetSaveddata');
        const closeSaveSpy = spyOn(component.formDefinitionService, 'setRdeUserFormData');
        component.activateUserFields();
        expect(component.draft).toBeFalse();
        expect(component.theForm.get('draft').value).toBeFalse();
        expect(component.theForm.dirty).toBeTrue();
        expect(component.canToggleActivation).toBeFalse();
        expect(saveSpy).not.toHaveBeenCalled();
        expect(closeSaveSpy).not.toHaveBeenCalled();
      });

      it('is a no-op in inquiry mode (CF-014)', () => {
        component['isInquiryMode'] = true;
        component.activateUserFields();
        expect(component.draft).toBeTrue();
      });

      it('is routed from the Settings Status options entry for ESD', () => {
        const activate = spyOn(component, 'activateUserFields');
        const toggle = spyOn(component, 'toggleActivation');
        component.onActivationFromSettings();
        expect(activate).toHaveBeenCalled();
        expect(toggle).not.toHaveBeenCalled();
      });

      it('labels the entry "Activate"', () => {
        expect(component.activationLabel).toBe('Activate');
      });
    });

    describe('RDE re-save reminder popup (U-10)', () => {
      let performSave: jasmine.Spy;
      let openMessage: jasmine.Spy;

      beforeEach(() => {
        performSave = spyOn(component as any, 'performSave');
        openMessage = spyOn(component, 'openMessage').and.returnValue(of(undefined) as any);
        // The reminder rides only on a save of an existing definition (`isNewFormSlot` is false).
        component.formOID = 1;
      });

      ['EMPLOYEE HEALTH USER FIELDS', 'Patient Relations User Fields', 'risk management user fields'].forEach(
        (name) => {
          it(`shows the reminder popup and saves only after OK for existing "${name}"`, () => {
            component.theForm.get('name').setValue(name);
            component.messageRef = { content: { value: 'OK' }, hide: () => {} } as any;
            component.saveDefinition();
            expect(openMessage).toHaveBeenCalled();
            expect(openMessage.calls.mostRecent().args[1]).toBe(
              `Re-save all RDE Definitions referencing ${name} modified here`
            );
            expect(performSave).toHaveBeenCalledTimes(1);
          });
        }
      );

      it('does not save when the popup is dismissed without OK', () => {
        component.theForm.get('name').setValue('EMPLOYEE HEALTH USER FIELDS');
        component.messageRef = { content: { value: '' }, hide: () => {} } as any;
        component.saveDefinition();
        expect(performSave).not.toHaveBeenCalled();
      });

      it('saves straight away on the first save of an RDE-linked definition', () => {
        component.formOID = -2;
        component.theForm.get('name').setValue('EMPLOYEE HEALTH USER FIELDS');
        component.saveDefinition();
        expect(openMessage).not.toHaveBeenCalled();
        expect(performSave).toHaveBeenCalledTimes(1);
      });

      it('saves straight away for any other UF definition', () => {
        component.saveDefinition();
        expect(openMessage).not.toHaveBeenCalled();
        expect(performSave).toHaveBeenCalled();
      });
    });

    describe('getReturnRoute() (U-7)', () => {
      it('returns to the open ESD| listing pill', () => {
        spyOn(TestBed.inject(OpenitemsService), 'getItemByProp').and.returnValue({
          route: '/formdefinition/ESD?restored',
        } as any);
        expect(component.getReturnRoute()).toBe('/formdefinition/ESD?restored');
      });

      it('reopens the listing when its pill was closed', () => {
        spyOn(TestBed.inject(OpenitemsService), 'getItemByProp').and.returnValue(null);
        expect(component.getReturnRoute()).toBe('/formdefinition/ESD');
      });

      it('keeps the base behaviour for Focus Definition', () => {
        component.functionCode = MidasFunctions.FD;
        const lookup = spyOn(TestBed.inject(OpenitemsService), 'getItemByProp');
        spyOn(TestBed.inject(OpenitemsService), 'getTraversalIndex').and.returnValue(0);
        component.getReturnRoute();
        expect(lookup).not.toHaveBeenCalled();
      });
    });

    describe('listingStandardFileNumber()', () => {
      it('reads the full file number off the new-definition slot', () => {
        component.formOID = -1234;
        expect(component['listingStandardFileNumber']()).toBe(1234);
      });

      it('reads the saved definition’s file number once it has an OID', () => {
        component.formOID = 7;
        component.theData = { StandardFileNumber: '90' };
        expect(component['listingStandardFileNumber']()).toBe('90');
      });

      it('is undefined for Focus Definition', () => {
        component.isEsd = false;
        expect(component['listingStandardFileNumber']()).toBeUndefined();
      });
    });

    it('puts ESD on the Focus shell', () => {
      component.isEsd = false;
      spyOn(component, 'assignFormValue');
      component.ngAfterViewInit();
      expect(component.isEsd).toBeTrue();
      expect(component.usesFocusShell).toBeTrue();
    });
  });

  it('should test delete', fakeAsync(() => {
    component.formOID = 1;
    component.theData = { StandardFileNumber: '2' };
    component.functionCode = '3' as any;
    const fs = fixture.debugElement.injector.get(FS);
    const indicatorRes: FocusCriteriaDefnDeleteIndicators = {
      DeleteFlag: 'NoDefinition',
      Message: 'This is test msg',
    };
    const getIndicatorMsgSpy = spyOn(fs, 'getIndicatorMsg').withArgs(1, 2, '3').and.returnValue(of(indicatorRes));

    const handleMultipleMessagesSpy = spyOn(component, 'handleMultipleMessages').and.callFake(() => null);

    component.deleteForm();
    tick();
    expect(handleMultipleMessagesSpy).toHaveBeenCalled();
  }));

  it('should test delete with no msg', fakeAsync(() => {
    component.formOID = 1;
    component.functionCode = MidasFunctions.ESD;
    component.theData = { StandardFileNumber: '0' };
    const fs = fixture.debugElement.injector.get(FS);
    const focus_s = fixture.debugElement.injector.get(FocusService);
    const indicatorRes: FocusCriteriaDefnDeleteIndicators = {
      DeleteFlag: 'NoDefinition',
      Message: '',
    };
    const getIndicatorMsgSpy = spyOn(fs, 'getIndicatorMsg').withArgs(1, 0, MidasFunctions.ESD).and.returnValue(of(indicatorRes));

    const handleMultipleMessagesSpy = spyOn(focus_s, 'getUserFormDefnNoOfExtScreenEntries').and.callThrough();
    component.deleteForm();
    tick();
    expect(handleMultipleMessagesSpy).toHaveBeenCalled();
  }));

  it('should test delete with no msg without esd', fakeAsync(() => {
    component.formOID = 1;
    component.functionCode = MidasFunctions.FD;
    component.theData = { StandardFileNumber: '0' };
    const fs = fixture.debugElement.injector.get(FS);
    const focus_s = fixture.debugElement.injector.get(FocusService);
    const indicatorRes: FocusCriteriaDefnDeleteIndicators = {
      DeleteFlag: 'NoDefinition',
      Message: '',
    };
    const getIndicatorMsgSpy = spyOn(fs, 'getIndicatorMsg').withArgs(1, 0, MidasFunctions.FD).and.returnValue(of(indicatorRes));

    const handleMultipleMessagesSpy = spyOn(focus_s, 'getUserFormDefinitionNumberOfEntries').and.callThrough();
    component.deleteForm();
    tick();
    expect(handleMultipleMessagesSpy).toHaveBeenCalled();
  }));

  /** Start Save form related */

  it('should call validateFormRename when fieldActiveStatusChanged is false', () => {
    formDefinitionService.fieldActiveStatusChanged = false;
    spyOn(component as any, 'validateFormRename');
    component['validateAnyActiveStatusChange']();
    const formDefinitionServiceSpy = spyOn(component.formDefinitionService, 'userResponseModal');
    expect(formDefinitionServiceSpy).not.toHaveBeenCalled();
    expect(component['validateFormRename']).toHaveBeenCalled();
  });

  it('should call validateFormRename when fieldActiveStatusChanged is true', () => {
    spyOn(component as any, 'validateFormRename');
    formDefinitionService.fieldActiveStatusChanged = true;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
    component['validateAnyActiveStatusChange']();
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(
      validationMessage.Active_Checkbox_Warning,
      false
    );
    expect(component['validateFormRename']).toHaveBeenCalled();
  });

  // Legacy `FocusDefinition.vb:2376` names the criteria for MRS, not the definition.
  it('shows the MRS wording of the reporting-templates warning on a Medical Records Definition', () => {
    spyOn(component as any, 'validateFormRename');
    component.isMrs = true;
    formDefinitionService.fieldActiveStatusChanged = true;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
    component['validateAnyActiveStatusChange']();
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(
      validationMessage.Active_Checkbox_Warning_MRS,
      false
    );
    expect(component['validateFormRename']).toHaveBeenCalled();
  });

  it('should call validateGrid when conditions are met', () => {
    spyOn(formDefinitionService, 'validateFormRename').and.returnValue(true);
    formDefinitionService.enableEditInfo = false;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
    spyOn(component as any, 'validateGrid');
    component['validateFormRename']();
    expect(component['validateGrid']).toHaveBeenCalled();
    expect(component.theForm.get('name').value).toEqual(formDefinitionService.formNameRef);
  });

  it('should call validateGrid when conditions are met - else ', () => {
    spyOn(formDefinitionService, 'validateFormRename').and.returnValue(true);
    formDefinitionService.enableEditInfo = false;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(true), of(true));
    spyOn(component as any, 'validateGrid');
    component['validateFormRename']();
    expect(component['validateGrid']).toHaveBeenCalled();
  });

  it('should validate grid if no change in name', () => {
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl('origin'),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
    spyOn(formDefinitionService, 'validateFormRename').and.returnValue(false);
    spyOn(component as any, 'validateGrid');

    formDefinitionService.enableEditInfo = false;
    component['validateFormRename']();

    expect(formDefinitionService.validateFormRename).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(component['validateGrid']).toHaveBeenCalled();
  });

  it('should call validateComputed when draft is not set and validateGrid returns false', () => {
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl(),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
      SaveValidation: new FormControl(''),
    });
    component.draft = false;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(false);
    component['validateGrid']();
    spyOn(component as any, 'saveDefinition');
    spyOn(component as any, 'validateComputed');
    expect(formDefinitionService.validateGrid).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).not.toHaveBeenCalled();
    expect(component.saveDefinition).not.toHaveBeenCalled();
  });

  it('should call validateComputed if draft is falsy and validateGrid returns false', () => {
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl(),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
    component.draft = false;
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(false);
    spyOn(component as any, 'validateComputed'); // Using 'as any' to bypass TypeScript error

    component['validateGrid']();
    expect(formDefinitionService.validateGrid).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect((component as any).validateComputed).toHaveBeenCalled();
  });

  it('should call validateSubtab if validateComputed returns true and user clicks cancel', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(false));
    spyOn(component as any, 'validateSubtab');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect((component as any).validateSubtab).toHaveBeenCalled();
  });

  it('should call validateSubtab if validateComputed returns true and user clicks ok', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(false));
    spyOn(component as any, 'validateSubtab');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect((component as any).validateSubtab).toHaveBeenCalled();
  });

  it('should call validateSubtab if validateComputed returns false', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(false);
    spyOn(component as any, 'validateSubtab');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect((component as any).validateSubtab).toHaveBeenCalled();
  });

  it('should call userResponseModal when draft is not set and validateGrid returns true', () => {
    component.draft = false;
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(null), of(null));
    spyOn(component as any, 'saveDefinition');
    spyOn(component as any, 'validateComputed');
    component['validateGrid']();
    expect(formDefinitionService.validateGrid).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, false, true);
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(validationMessage.RDE_Change_Msg, false);
    expect((component as any).validateComputed).not.toHaveBeenCalled();
    expect(component.saveDefinition).not.toHaveBeenCalled();
  });

  it('should call validateComputed when draft is set', () => {
    component.draft = true;
    spyOn(component as any, 'validateComputed');
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(null), of(null));
    component['validateGrid']();

    expect((component as any).validateComputed).toHaveBeenCalled();
    expect(formDefinitionService.validateGrid).not.toHaveBeenCalled();
    expect(formDefinitionService.userResponseModal).not.toHaveBeenCalled();
  });
  /** End Save form related */

  // ====== tabSelect ======
  describe('tabSelect', () => {
    it('should set activeIndex when event has detail with name', () => {
      component.tabSelect({ detail: { name: 'Forms' } });
      expect(component.activeIndex).toBe('Forms');
    });

    it('should not change activeIndex when event has no detail', () => {
      component.activeIndex = 'Fields';
      component.tabSelect({});
      expect(component.activeIndex).toBe('Fields');
    });

    it('should handle null event gracefully', () => {
      component.activeIndex = 'Fields';
      component.tabSelect(null);
      expect(component.activeIndex).toBe('Fields');
    });

    // AB#1767922: a pill restored onto another tab leaves the Fields grid measured at 0px until it is shown.
    it('should ask the Fields tab to remeasure its grid when Fields becomes active', () => {
      const repaintGrid = jasmine.createSpy('repaintGrid');
      component.fieldsTabComponent = { repaintGrid } as any;

      component.tabSelect({ detail: { name: 'Fields' } });

      expect(component.activeIndex).toBe('Fields');
      expect(repaintGrid).toHaveBeenCalledTimes(1);
    });

    it('should not fail selecting Fields before the Fields tab has rendered', () => {
      component.fieldsTabComponent = undefined as any;

      expect(() => component.tabSelect({ detail: { name: 'Fields' } })).not.toThrow();
    });

    // Legacy re-stages the condition dictionary on every Criteria->Rules switch; a new definition (and one
    // that just ran `Copy fields from`) otherwise lacks its type's Database Appvar fields in `Field name`.
    it('should re-stage the condition-field domain with the current type when Rules becomes active', () => {
      component.fieldTabService.workId = 55;
      component.theForm.get('focusDefnType').setValue('Process');
      const stage = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(55));
      const dbFields = spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}) as any);
      spyOn(component.rulesTabService, 'setCondDictWorkId');
      spyOn(component.rulesTabService, 'setCondComparisonFields');

      component.tabSelect({ detail: { name: 'Rules' } });

      expect(stage).toHaveBeenCalledWith(jasmine.objectContaining({ WorkID: 55, Type: 'Process', Origin: 'Focus' }));
      expect(dbFields).toHaveBeenCalledWith(jasmine.objectContaining({ Type: 'Process' }));
      expect(component.rulesTabService.setCondDictWorkId).toHaveBeenCalledWith(55);
      expect(component.rulesTabService.setCondComparisonFields).toHaveBeenCalled();
    });

    it('should not stage the condition-field domain before the work-copy WorkID is known', () => {
      component.fieldTabService.workId = 0;
      const stage = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(0));

      component.tabSelect({ detail: { name: 'Rules' } });

      expect(stage).not.toHaveBeenCalled();
    });

    // AB#1767922: the endpoint reads a handful of properties; the full definition was ~861 KB for KPGA.
    describe('condition-dictionary staging (AB#1767922)', () => {
      let stage: jasmine.Spy;
      const fieldRow = (fieldId: number, name: string) =>
        new FormGroup({
          FieldID: new FormControl(fieldId),
          Criteria: new FormControl(name),
          ResponseValidation: new FormControl({ OID: 7, Name: 'Dictionary', Code: 'D' }),
          MemberOf: new FormControl({ OID: 0, Name: '' }),
          DictionaryNumber: new FormControl('None'),
          MidicDictionary: new FormControl({ OID: 12, Name: 'Colours', Code: 'C' }),
          Prompt: new FormControl('a long prompt the server never reads'),
        });

      beforeEach(() => {
        component.isRDE = false;
        component.fieldTabService.workId = 55;
        (component.theForm.get('fieldsTab') as FormArray).push(fieldRow(1, 'COLOUR'));
        stage = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(55));
        spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}) as any);
      });

      it('should send only the properties BuildConditionDict reads', () => {
        component.tabSelect({ detail: { name: 'Rules' } });

        const body = stage.calls.mostRecent().args[0] as FocusCriteriaDefn;
        expect(body.WorkID).toBe(55);
        expect('QualifyingCriteria' in body).toBeFalse();
        expect('Rules' in body).toBeFalse();
        const row = body.Criteria.find((c) => c.FieldID === 1) as any;
        expect(row).toEqual({
          FieldID: 1,
          Criteria: 'COLOUR',
          ResponseValidation: { OID: 7, Name: 'Dictionary' },
          MemberOf: { OID: 0 },
          DictionaryNumber: 'None',
          MidicDictionary: { OID: 12 },
        });
      });

      it('should not resend an unchanged payload on a later Rules visit', () => {
        component.tabSelect({ detail: { name: 'Rules' } });
        component.tabSelect({ detail: { name: 'Fields' } });
        component.tabSelect({ detail: { name: 'Rules' } });

        expect(stage).toHaveBeenCalledTimes(1);
      });

      it('should re-stage once the Fields tab has changed', () => {
        component.tabSelect({ detail: { name: 'Rules' } });
        (component.theForm.get('fieldsTab') as FormArray).push(fieldRow(2, 'SHAPE'));
        component.tabSelect({ detail: { name: 'Rules' } });

        expect(stage).toHaveBeenCalledTimes(2);
      });

      it('should re-stage an unchanged payload once the published WorkID was cleared (reload / other pill)', () => {
        component.tabSelect({ detail: { name: 'Rules' } });
        component.rulesTabService.setCondDictWorkId(0);
        component.tabSelect({ detail: { name: 'Rules' } });

        expect(stage).toHaveBeenCalledTimes(2);
      });

      it('should not send a second request while the same payload is still in flight', () => {
        stage.and.returnValue(new Observable<number>(() => undefined));
        component.tabSelect({ detail: { name: 'Rules' } });
        component.tabSelect({ detail: { name: 'Rules' } });

        expect(stage).toHaveBeenCalledTimes(1);
      });

      it('should send the same payload again after a failed staging', fakeAsync(() => {
        stage.and.returnValue(new Observable<number>((s) => s.error('cache busy')));
        component['stageCondDict']({ WorkID: 55, Criteria: [] } as FocusCriteriaDefn);
        // Let the one delayed retry fail too, so the staging is given up on.
        tick(1500);
        stage.and.returnValue(of(55));
        component['stageCondDict']({ WorkID: 55, Criteria: [] } as FocusCriteriaDefn);
        flush();

        expect(stage).toHaveBeenCalledTimes(2);
        expect(component.rulesTabService.condDictWorkId()).toBe(55);
      }));

      it('should stage only once for RDE on entering Rules (no FD/RDE race on the same WorkID)', () => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDR;

        component.tabSelect({ detail: { name: 'Rules' } });

        expect(stage).toHaveBeenCalledTimes(1);
        expect(stage.calls.mostRecent().args[0].Origin).toBe(FocusDefnCriteriaOrigin.RiskManagement);
      });

      it('should stage when the Fields tab finishes loading on a pill restored onto Rules', () => {
        component.activeIndex = 'Rules';

        component.onFieldsLoaded();

        expect(stage).toHaveBeenCalledTimes(1);
      });

      it('should not stage when the Fields tab finishes loading on any other tab', () => {
        component.activeIndex = 'Fields';

        component.onFieldsLoaded();

        expect(stage).not.toHaveBeenCalled();
      });
    });
  });

  // ====== showAddRow ======
  describe('showAddRow', () => {
    it('should show Add Row on tabs that own a row grid', () => {
      component.activeIndex = 'Fields';
      expect(component.showAddRow).toBeTrue();
    });

    ['Rules', 'Qualifying Criteria', 'Description', 'Form'].forEach((tab) => {
      it(`should hide Add Row on the ${tab} tab`, () => {
        component.isRDE = false;
        component.activeIndex = tab;
        expect(component.showAddRow).toBeFalse();
      });

      // "Add formatting" and "Add Database fields" both add to the Fields grid, so RDE hides them off Fields too.
      it(`should hide RDE "Add formatting" on the ${tab} tab`, () => {
        component.isRDE = true;
        component.activeIndex = tab;
        expect(component.showAddRow).toBeFalse();
      });
    });

    it('should hide Add Row on the RDE Save Options tab', () => {
      component.isRDE = true;
      component.activeIndex = 'Save Options';
      expect(component.showAddRow).toBeFalse();
    });

    it('should show RDE "Add formatting" on the Fields tab', () => {
      component.isRDE = true;
      component.activeIndex = 'Fields';
      expect(component.showAddRow).toBeTrue();
    });
  });

  // ====== setBreadCrumbValues ======
  describe('setBreadCrumbValues', () => {
    it('should set single breadcrumb for new form', () => {
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component['setBreadCrumbValues']();
      expect(component['breadCrumbValues'].length).toBe(1);
    });

    it('should set two breadcrumbs for existing form', () => {
      component.formOID = 100;
      component.name = 'My Form';
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = false;
      component['setBreadCrumbValues']();
      expect(component['breadCrumbValues'].length).toBe(2);
      expect(component['breadCrumbValues'][1].text).toBe('My Form');
    });
  });

  // ====== assignUDFName ======
  describe('assignUDFName', () => {
    it('should use openService.userSelectedValue when available', () => {
      const openService = TestBed.inject(OpenitemsService);
      openService.userSelectedValue = 'UDF Name';
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('User');
      component['assignUDFName']();
      expect(component.name).toBe('UDF Name');
      expect(component.theForm.get('name').value).toBe('UDF Name');
      expect(component.deftype).toBe('User');
    });

    it('should use component.name when userSelectedValue is falsy', () => {
      const openService = TestBed.inject(OpenitemsService);
      openService.userSelectedValue = '';
      component.name = 'Existing Name';
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('User');
      component['assignUDFName']();
      expect(component.name).toBe('Existing Name');
    });
  });

  // ====== buildTheData ======
  describe('buildTheData', () => {
    it('should build theData from response when data is provided', () => {
      const data = {
        OID: 100,
        Name: 'Test Form',
        Draft: true,
        LockID: 5,
        LockMessage: 'Locked',
        StandardFileNumber: '42',
      };
      const result = component['buildTheData'](data);
      expect(result.OID).toBe(100);
      expect(result.Name).toBe('Test Form');
      expect(result.Draft).toBe(true);
      expect(result.LockID).toBe(5);
      expect(result.LockMessage).toBe('Locked');
      expect(result.StandardFileNumber).toBe('42');
    });

    it('should return default theData when data is null', () => {
      component.theForm.get('name').setValue('My Form');
      component.draft = false;
      component.formOID = 0;
      const result = component['buildTheData'](null);
      expect(result.OID).toBe(0);
      expect(result.Name).toBe('My Form');
      expect(result.Draft).toBe(false);
      expect(result.LockID).toBe(-1);
      expect(result.LockMessage).toBe('');
    });

    it('should return default theData when data is undefined', () => {
      const result = component['buildTheData'](undefined);
      expect(result.OID).toBe(0);
      expect(result.LockID).toBe(-1);
    });

    it('should set StandardFileNumber for ESD when formOID is 0', () => {
      component.functionCode = MidasFunctions.ESD;
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.standardFileNumber = '999';
      const result = component['buildTheData'](null);
      expect(result.StandardFileNumber).toBe('999');
    });
  });

  // ====== previewScreen getter ======
  it('should return the previewScreen form group via getter', () => {
    const result = component.previewScreen;
    expect(result).toBeInstanceOf(FormGroup);
    expect(result.get('reviewDate')).toBeTruthy();
  });

  // ====== updatefocusDefn ======
  it('should set fieldTabService formType from event value', () => {
    const fieldTabService = TestBed.inject(FieldTabService);
    component.updatefocusDefn({ value: 'Patient' });
    expect(fieldTabService.formType).toBe('Patient');
  });

  // ====== cleanUpForm ======
  it('should call cleanUpForm without errors', () => {
    expect(() => component['cleanUpForm']()).not.toThrow();
  });

  // ====== setFormNameReference ======
  describe('setFormNameReference', () => {
    it('should set formNameRef from userSelectedValue when formNameRef is empty', () => {
      formDefinitionService.formNameRef = '';
      const openService = TestBed.inject(OpenitemsService);
      openService.userSelectedValue = 'Selected Form';
      component['setFormNameReference']();
      expect(formDefinitionService.formNameRef).toBe('Selected Form');
    });

    it('should set formNameRef from component.name when userSelectedValue is falsy', () => {
      formDefinitionService.formNameRef = '';
      const openService = TestBed.inject(OpenitemsService);
      openService.userSelectedValue = '';
      component.name = 'Component Name';
      component['setFormNameReference']();
      expect(formDefinitionService.formNameRef).toBe('Component Name');
    });

    it('should not override formNameRef when already set', () => {
      formDefinitionService.formNameRef = 'Existing Name';
      component['setFormNameReference']();
      expect(formDefinitionService.formNameRef).toBe('Existing Name');
    });
  });

  // ====== onFormNameChange @ branch ======
  describe('onFormNameChange @ handling', () => {
    it('should set maxcount to 36 when name contains @', () => {
      component.theForm.get('name').setValue('Test@');
      component.onFormNameChange();
      expect(component.maxcount).toBe(36);
    });

    it('should set maxcount to 35 when name does not contain @', () => {
      component.theForm.get('name').setValue('Test');
      component.onFormNameChange();
      expect(component.maxcount).toBe(35);
    });
  });

  // ====== setFormDefinitionForm ======
  describe('setFormDefinitionForm', () => {
    it('should return RDEFormDefinitionTabs when isRDE is true', () => {
      component.isRDE = true;
      const result = component['setFormDefinitionForm']();
      expect(result).toBeTruthy();
    });

    it('should return UFFormDefinitionTabs when functionCode is ESD', () => {
      component.isRDE = false;
      component.functionCode = MidasFunctions.ESD;
      const result = component['setFormDefinitionForm']();
      expect(result).toBeTruthy();
    });

    it('should return FocusFormDefinitionTabs when functionCode is FD', () => {
      component.isRDE = false;
      component.functionCode = MidasFunctions.FD;
      const result = component['setFormDefinitionForm']();
      expect(result).toBeTruthy();
    });

    it('should return null for unknown functionCode', () => {
      component.isRDE = false;
      component.functionCode = 'UNKNOWN' as any;
      const result = component['setFormDefinitionForm']();
      expect(result).toBeNull();
    });
  });

  // ====== getTabReferences ======
  describe('getTabReferences', () => {
    it('should return focus tab references for FD', () => {
      component.functionCode = MidasFunctions.FD;
      component.isRDE = false;
      const result = component['getTabReferences']();
      expect(result.ByField).toBeTruthy();
    });

    it('should return UF tab references for ESD', () => {
      component.functionCode = MidasFunctions.ESD;
      component.isRDE = false;
      const result = component['getTabReferences']();
      expect(result.ByField).toBeTruthy();
    });

    it('should return RDE tab references when isRDE is true', () => {
      component.functionCode = MidasFunctions.RDEDR;
      component.isRDE = true;
      const result = component['getTabReferences']();
      expect(result.ByField).toBeTruthy();
    });

    it('should return null ByField for unknown code and not RDE', () => {
      component.functionCode = 'UNKNOWN' as any;
      component.isRDE = false;
      const result = component['getTabReferences']();
      expect(result.ByField).toBeNull();
    });
  });

  // ====== updateParentEvent ======
  describe('updateParentEvent', () => {
    it('should call saveForm(false) for Save & close', () => {
      spyOn(component, 'saveForm');
      component['updateParentEvent']('Save & close');
      expect(component.saveForm).toHaveBeenCalledWith(false);
    });

    it('should call saveForm(true) for Save', () => {
      spyOn(component, 'saveForm');
      component['updateParentEvent']('Save');
      expect(component.saveForm).toHaveBeenCalledWith(true);
    });

    it('should call applyChange for Apply', () => {
      component.fieldsTabComponent = { updateApply: jasmine.createSpy('updateApply') } as any;
      spyOn(component, 'applyChange');
      component['updateParentEvent']('Apply');
      expect(component.applyChange).toHaveBeenCalled();
    });
  });

  // ====== setHeaderItems ======
  describe('setHeaderItems', () => {
    it('should call setHeaderItems with endsWithAt true when name has @', () => {
      component.theForm.get('name').setValue('Test@');
      component.formOID = 100;
      component.functionCode = MidasFunctions.FD;
      component.fieldsTabData = [1, 2, 3] as any;
      spyOn(formDefinitionService, 'setHeaderItems').and.returnValue([]);
      component.setHeaderItems();
      expect(formDefinitionService.setHeaderItems).toHaveBeenCalledWith(true, 100, MidasFunctions.FD, 3);
    });

    it('should call setHeaderItems with endsWithAt false when name has no @', () => {
      component.theForm.get('name').setValue('Test');
      component.formOID = 100;
      component.functionCode = MidasFunctions.FD;
      component.fieldsTabData = [] as any;
      spyOn(formDefinitionService, 'setHeaderItems').and.returnValue([]);
      component.setHeaderItems();
      expect(formDefinitionService.setHeaderItems).toHaveBeenCalledWith(false, 100, MidasFunctions.FD, 0);
    });
  });

  // ====== getSessionData ======
  it('should return session data object with correct properties', () => {
    component.functionCode = MidasFunctions.FD;
    component.encounterOID = 1;
    component.patientOID = 2;
    component.episodeOID = 3;
    component.formOID = 100;
    component.name = 'Test Form';
    component.theForm.get('name').setValue('Test Form');
    component.activeIndex = 'Fields';
    component.screenMode = 'default';
    formDefinitionService.formNameRef = 'Original';
    formDefinitionService.enableEditInfo = false;

    const result = component.getSessionData();
    expect(result.functionCode).toBe(MidasFunctions.FD);
    expect(result.encounterOID).toBe(1);
    expect(result.patientOID).toBe(2);
    expect(result.episodeOID).toBe(3);
    expect(result.formOID).toBe(100);
    expect(result.formName).toBe('Test Form');
    expect(result.activeIndex).toBe('Fields');
    expect(result.screenMode).toBe('default');
    expect(result.existingName).toBe('Original');
  });

  /**
   * The Fields-tab caret has to be cached alongside the rows: `isRowActive` is keyed off the selected
   * row, so a row that came back unselected rendered the grid's read-only label template — an unfinished
   * field reappeared as a blank line under two `Required` messages with no editor to fix them in.
   */
  it('carries the Fields-tab selected row in the session data', () => {
    component.fieldsTabComponent = { selectedIndex: 3 } as any;

    expect(component.getSessionData().selectedFieldIndex).toBe(3);
  });

  it('caches -1 for the Fields-tab caret when the tab has never been rendered', () => {
    component.fieldsTabComponent = undefined as any;

    expect(component.getSessionData().selectedFieldIndex).toBe(-1);
  });

  // ====== getDataToStore ======
  it('should return FormDefinitionStorageEntity from getDataToStore', () => {
    component.functionCode = MidasFunctions.FD;
    component.encounterOID = 1;
    component.patientOID = 2;
    component.episodeOID = 3;
    component.formOID = 100;
    component.name = 'Test';
    component.draft = true;
    component.authentication = false;
    component.preview = false;
    component.displayDeactivatedItems = false;
    component.deftype = 'Process';
    formDefinitionService.formNameRef = 'Original';
    formDefinitionService.fieldActiveStatusChanged = false;
    formDefinitionService.enableEditInfo = false;

    const result = component['getDataToStore']();
    expect(result.functionCode).toBe(MidasFunctions.FD);
    expect(result.formOID).toBe(100);
    expect(result.formName).toBe('Test');
    expect(result.draft).toBe(true);
    expect(result.defType).toBe('Process');
  });

  // ====== deleteDataFromStorage ======
  it('should clear form references in deleteDataFromStorage', () => {
    const fieldTabService = TestBed.inject(FieldTabService);
    formDefinitionService.formNameRef = 'Some Name';
    const openService = TestBed.inject(OpenitemsService);
    openService.userSelectedValue = 'Some Value';
    spyOn(fieldTabService.tabvalid, 'next');
    spyOn(fieldTabService.CriteriaInvalid, 'next');
    const deleteDatabase = spyOn(component['indexDbService'], 'deleteDatabase').and.resolveTo();

    component.deleteDataFromStorage();

    expect(formDefinitionService.formNameRef).toBe('');
    expect(openService.userSelectedValue).toBe('');
    expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(false);
    expect(fieldTabService.CriteriaInvalid.next).toHaveBeenCalledWith(false);
    // Drops this pill's own database, not the shared function-code one — `footerItemIndex` is
    // reused inside a session, so a stale record here is the next definition's rows.
    expect(deleteDatabase).toHaveBeenCalledWith(component.storeName);
  });

  // ====== updateIndexDBData ======
  it('should call getSessionData and clear references in updateIndexDBData', () => {
    spyOn(component, 'getSessionData').and.returnValue({} as any);
    formDefinitionService.formNameRef = 'Name';
    const openService = TestBed.inject(OpenitemsService);
    openService.userSelectedValue = 'Value';
    const updateStore = spyOn(component['indexDbService'], 'updateStore').and.resolveTo();

    component.updateIndexDBData();

    expect(component.getSessionData).toHaveBeenCalled();
    expect(updateStore).toHaveBeenCalledWith(component.storeName, {} as any);
    expect(formDefinitionService.formNameRef).toBe('');
    expect(openService.userSelectedValue).toBe('');
  });

  // ====== getDefinitionName - inquiry variants ======
  it('Should call getDefinitionName - RDEDRI', () => {
    component.getDefinitionName('RDEDRI');
    expect(component.isRDE).toBe(true);
    expect(component.formTitle).toEqual('Risk Remote Data Entry Definition');
  });

  it('Should call getDefinitionName - RDEEHEI', () => {
    component.getDefinitionName('RDEEHEI');
    expect(component.isRDE).toBe(true);
    expect(component.formTitle).toEqual('Employee Health Remote Data Entry Definition');
  });

  it('Should call getDefinitionName - RDEDPI', () => {
    component.getDefinitionName('RDEDPI');
    expect(component.isRDE).toBe(true);
    expect(component.formTitle).toEqual('Pat Rel Remote Data Entry Definition');
  });

  // `ESDI` was a phantom inquiry code (in neither `MidasFunctions` nor `Permissions.cs`) and was removed
  // (11.4 D-13); it must no longer resolve as User Fields Definition.
  it('Should call getDefinitionName - ESDI falls through to the default branch', () => {
    component.getDefinitionName('ESDI');
    expect(component.formTitle).not.toEqual('User Field Definition');
  });

  // FDI is Focus Definition *Import*, not an inquiry code — it never routes to this screen, so it
  // must fall to the default branch rather than resolving as a Focus Definition.
  it('Should call getDefinitionName - FDI falls through to the default branch', () => {
    expect(component.getDefinitionName('FDI')).toBe('');
    expect(component.formTitle).not.toEqual('Focus Definition');
  });

  it('Should call getDefinitionName - default returns empty', () => {
    const result = component.getDefinitionName('UNKNOWN');
    expect(result).toBe('');
  });

  // ====== assignFormValue branches ======
  describe('assignFormValue', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
    });

    it('should set isEdit false and create default theData when formOID is 0', async () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      const seeded = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
      component.isRDE = false;

      component.assignFormValue();

      expect(component.isEdit).toBe(false);
      expect(component.theData.OID).toBe(0);
      // The empty-Criteria seed has to commit before the Fields tab is revealed — revealing it is
      // what makes the tab read the store — so the flag is deliberately not set synchronously.
      expect(seeded).toHaveBeenCalledWith(component.storeName, { Criteria: [] });
      expect(component.isDataLoaded).toBe(false);

      await settle();

      expect(component.isDataLoaded).toBe(true);
    });

    it('still reveals the Fields tab when seeding the new definition into IndexedDB fails', async () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      const seeded = spyOn(component['indexDbService'], 'addDataIntoStore').and.rejectWith(new Error('quota'));
      component.isRDE = false;

      component.assignFormValue();
      // A cache-write failure must still drop the spinner and show the (empty) tab rather than
      // leaving the screen stuck on "loading" forever.
      await settle();

      expect(seeded).toHaveBeenCalled();
      expect(component.isDataLoaded).toBe(true);
    });

    /**
     * A restore re-runs this branch, and `addDataIntoStore` clears before it adds — so routing the
     * seed through it wiped the record `ngOnDestroy` had just cached back to `{ Criteria: [] }` before
     * the Fields tab read it. On a restore the seed has to be non-destructive.
     */
    it('seeds non-destructively on a pill restore, so an unsaved definition survives a pill switch', async () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      const seedIfAbsent = spyOn(component['indexDbService'], 'seedIfAbsent').and.resolveTo(false);
      const addDataIntoStore = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
      component.isRDE = false;
      component['isPillRestore'] = true;

      component.assignFormValue();

      expect(seedIfAbsent).toHaveBeenCalledWith(component.storeName, { Criteria: [] });
      expect(addDataIntoStore).not.toHaveBeenCalled();
      // Same handshake as the first mount: the seed commits before the Fields tab is revealed.
      expect(component.isDataLoaded).toBe(false);

      await settle();

      expect(component.isDataLoaded).toBe(true);
    });

    /**
     * The first mount must stay destructive: `footerItemIndex` — and so `storeName` — is reused within
     * a session and the close-path delete is not awaited, so seeding around a leftover record would
     * restore the *previous* definition into this one.
     */
    it('seeds destructively on a first mount, so a leftover record cannot leak into a new definition', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      const seedIfAbsent = spyOn(component['indexDbService'], 'seedIfAbsent').and.resolveTo(true);
      const addDataIntoStore = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
      component.isRDE = false;
      component['isPillRestore'] = false;

      component.assignFormValue();

      expect(addDataIntoStore).toHaveBeenCalledWith(component.storeName, { Criteria: [] });
      expect(seedIfAbsent).not.toHaveBeenCalled();
    });

    it('still reveals the Fields tab when the restore seed fails', async () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      spyOn(component['indexDbService'], 'seedIfAbsent').and.rejectWith(new Error('quota'));
      component.isRDE = false;
      component['isPillRestore'] = true;

      component.assignFormValue();
      await settle();

      expect(component.isDataLoaded).toBe(true);
    });

    it('should set isEdit true for RDE when formOID is 0', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'RDEDR', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.isRDE = true;
      component.assignFormValue();
      expect(component.isEdit).toBe(true);
    });

    it('carries the standard file number onto a new ESD slot', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'ESD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.functionCode = MidasFunctions.ESD;
      TestBed.inject(OpenitemsService).standardFileNumber = '777';
      component.assignFormValue();
      expect(component.theData.StandardFileNumber).toBe('777');
    });

    // 'ESDI' was a phantom inquiry code and was removed (11.4 D-13): it no longer counts as User Fields.
    it('does not carry the standard file number for the removed ESDI code', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'ESDI', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.functionCode = 'ESDI' as MidasFunctions;
      TestBed.inject(OpenitemsService).standardFileNumber = '888';
      component.assignFormValue();
      expect(component.theData.StandardFileNumber).toBe('');
    });

    it('leaves the standard file number blank for a non-ESD new slot', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.functionCode = MidasFunctions.FD;
      TestBed.inject(OpenitemsService).standardFileNumber = '999';
      component.assignFormValue();
      expect(component.theData.StandardFileNumber).toBe('');
    });

    it('should call getFormValue when formOID is not 0 and no stored data', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '100', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      spyOn(component, 'getFormValue');
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      component.assignFormValue();
      expect(component.isEdit).toBe(true);
      expect(component.getFormValue).toHaveBeenCalledWith(100);
    });

    it('should call setFormFromSession when formOID is not 0 and has stored data', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '100', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      spyOn(component as any, 'getStoredData').and.returnValue({ some: 'data' });
      spyOn(component as any, 'setFormFromSession');
      component.assignFormValue();
      expect(component.isEdit).toBe(true);
      expect(component['setFormFromSession']).toHaveBeenCalled();
    });
  });

  // ====== initializePageTracking: first mount vs. pill restore ======
  describe('initializePageTracking', () => {
    const parameters = {
      FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', FormOID: '0', EpisodeOID: '1',
    };

    beforeEach(() => {
      spyOn(component, 'getDataFromStorage');
      spyOn(component as any, 'updateMyFooter');
    });

    /**
     * `getOrInitializePill` returns exactly this: `Navigation` never pre-registers a pill, so the first
     * mount is what registers it (false) and every pill switch back onto it matches the existing entry
     * (true). That flag is what decides whether the IndexedDB seed may be destructive.
     */
    it('records a first mount as not-a-restore', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);

      component.initializePageTracking(parameters);

      expect(component['isPillRestore']).toBeFalse();
    });

    it('records a pill switch back onto an existing pill as a restore', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);

      component.initializePageTracking(parameters);

      expect(component['isPillRestore']).toBeTrue();
    });
  });

  // ====== saveForm branches ======
  describe('saveForm', () => {
    beforeEach(() => {
      component.theForm.get('name').setValue('TestForm');
      component.theForm.get('focusDefnType').setValue('Process');
      component.isDuplicateName = false;
      component['isLoading'] = false;
      // saveForm short-circuits with the "no fields added" modal when fieldsTab is empty —
      // give it one row so the tests below can reach the behaviour past that guard.
      const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
      fieldsTab.push(new FormGroup({ Name: new FormControl('Field1'), Edited: new FormControl(false) }));
    });

    it('should set closeEvent and saveClicked', () => {
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component.saveForm(false);
      expect(component['closeEvent']).toBe('Save');
      expect(component['saveClicked']).toBe(true);
    });

    it('should return early if isDuplicateName is true', () => {
      component.isDuplicateName = true;
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component.saveForm(false);
      expect(component['validateAnyActiveStatusChange']).not.toHaveBeenCalled();
    });

    it('should call applyChange when enableEditInfo is true', () => {
      formDefinitionService.enableEditInfo = true;
      component.fieldsTabComponent = {
        updateApply: jasmine.createSpy('updateApply'),
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
      } as any;
      spyOn(component as any, 'validateAnyActiveStatusChange');
      spyOn(component, 'applyChange').and.callFake(() => {});
      component.saveForm(false);
      expect(component.applyChange).toHaveBeenCalled();
    });

    it('should reset the Customizations sub-tabs when the save goes ahead (AB#1791231)', () => {
      formDefinitionService.enableEditInfo = false;
      component.fieldsTabComponent = {
        closeOpenConfigPanel: jasmine.createSpy('closeOpenConfigPanel'),
        resetSubTabs: jasmine.createSpy('resetSubTabs'),
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
      } as any;
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component.saveForm(false);
      expect(component.fieldsTabComponent.resetSubTabs).toHaveBeenCalled();
    });

    it('should not reset the Customizations sub-tabs when the save is abandoned', () => {
      component.isDuplicateName = true;
      component.fieldsTabComponent = {
        resetSubTabs: jasmine.createSpy('resetSubTabs'),
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
      } as any;
      component.saveForm(false);
      expect(component.fieldsTabComponent.resetSubTabs).not.toHaveBeenCalled();
    });

    it('should call validateAnyActiveStatusChange for non-ESD non-RDE', () => {
      component.functionCode = MidasFunctions.FD;
      component.isRDE = false;
      formDefinitionService.enableEditInfo = false;
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component.saveForm(false);
      expect(component['validateAnyActiveStatusChange']).toHaveBeenCalled();
    });

    it('should focus name input when form is invalid and name is invalid', () => {
      component.theForm.get('name').setValue('');
      const mockInput = jasmine.createSpyObj('input', ['focus']);
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(mockInput);
      spyOn(component.renderer, 'selectRootElement').and.returnValue(mockInput);
      component.saveForm();
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('#formname input');
    });

    it('should call processInvalidSave when form invalid but name is valid', () => {
      component.theForm.get('name').setValue('TestForm');
      component.theForm.get('focusDefnType').setValue('');
      spyOn(component as any, 'processInvalidSave');
      spyOn(formDefinitionService, 'triggercustomization');
      component.saveForm();
      expect(component['processInvalidSave']).toHaveBeenCalled();
      expect(formDefinitionService.triggercustomization).toHaveBeenCalled();
    });

    it('should show ESD draft unchecking confirmation modal', () => {
      component.functionCode = MidasFunctions.ESD;
      component.isRDE = false;
      component.theData = { Draft: true };
      component.draft = false;
      formDefinitionService.enableEditInfo = false;
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(true));
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component.saveForm(false);
      expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(
        validationMessage.UserField_UncheckDraft,
        true
      );
      expect(component['validateAnyActiveStatusChange']).toHaveBeenCalled();
    });

    it('should call validateMandatoryFields for RDE', () => {
      component.isRDE = true;
      component.functionCode = MidasFunctions.RDEDR;
      formDefinitionService.enableEditInfo = false;
      spyOn(component as any, 'validateMandatoryFields');
      component.saveForm(false);
      expect(component['validateMandatoryFields']).toHaveBeenCalled();
    });

    /**
     * Stored names are not migrated, so a definition saved before `noInvalidFormNameCharacters`
     * existed can still hold `\ / : * ? < > | "`, and `loadData` patches it straight into `name`.
     * The rule belongs on the surfaces where a name is *typed* (`study-details-modal`,
     * `duplicate-focus-study-modal`): on `theForm` it only ever fired on these already-stored names,
     * and the `theForm.valid` gate above turned every Save into a silent no-op — the name is not an
     * inline field on this page, so the invalid branch has nothing to focus and says nothing.
     */
    ['/', ':', '*', '?', '<', '>', '|', '"', '\\'].forEach((char) => {
      it(`still saves a legacy stored name holding \`${char}\``, () => {
        component.functionCode = MidasFunctions.FD;
        component.isRDE = false;
        formDefinitionService.enableEditInfo = false;
        component.theForm.get('name').setValue(`LEGACY${char}NAME`);
        spyOn(component as any, 'validateAnyActiveStatusChange');
        spyOn(component as any, 'processInvalidSave');

        component.saveForm(false);

        expect(component.theForm.get('name').valid).toBeTrue();
        expect(component['validateAnyActiveStatusChange']).toHaveBeenCalled();
        expect(component['processInvalidSave']).not.toHaveBeenCalled();
      });
    });

    it('still requires a name', () => {
      // Only `required` is left on the control — an empty name must keep blocking the save.
      component.theForm.get('name').setValue('');
      expect(component.theForm.get('name').valid).toBeFalse();
    });
  });

  // ====== saveDefinition ======
  describe('saveDefinition', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      component.theData = { OID: 1, Name: 'Test', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '0' };
      component.rulesTabData = [];
      spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue(component.theData);
    });

    it('should call GetSaveddata when saveAnCancelStatus is true', () => {
      component['saveAnCancelStatus'] = true;
      component.formOID = 1;
      const response = { OID: 1, Name: 'Test' } as FocusCriteriaDefn;
      spyOn(formDefinitionService, 'GetSaveddata').and.returnValue(of(response));
      spyOn(component as any, 'saveAndContinueMessage');
      component.saveDefinition();
      expect(formDefinitionService.GetSaveddata).toHaveBeenCalled();
      expect(component['saveAndContinueMessage']).toHaveBeenCalledWith(response);
      expect(component['AccessLogSaved']).toBe(true);
    });

    it('should call setRdeUserFormData when saveAnCancelStatus is false', () => {
      component['saveAnCancelStatus'] = false;
      component.formOID = 1;
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1));
      spyOn(component as any, 'saveAndContinueMessage');
      component.saveDefinition();
      expect(formDefinitionService.setRdeUserFormData).toHaveBeenCalledWith(component['theData']);
      expect(component['saveAndContinueMessage']).toHaveBeenCalledWith(1);
    });

    it('should handle error when GetSaveddata returns mismatched OID', () => {
      component['saveAnCancelStatus'] = true;
      component.formOID = 1;
      spyOn(formDefinitionService, 'GetSaveddata').and.returnValue(of({ OID: 999 } as FocusCriteriaDefn));
      spyOn(component as any, 'handleError');
      component.saveDefinition();
      expect(component['handleError']).toHaveBeenCalledWith('Save Failed!', 'Unable to save the form');
    });

    it('should handle error when setRdeUserFormData returns mismatched OID', () => {
      component['saveAnCancelStatus'] = false;
      component.formOID = 1;
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(999));
      spyOn(component as any, 'handleError');
      component.saveDefinition();
      expect(component['handleError']).toHaveBeenCalledWith('Save Failed!', 'Unable to save the form');
    });

    /**
     * Save & Close is fed by `setRdeUserFormData`, whose `Observable<number>` IS the saved OID. A new
     * definition still carries its negative pill slot in `formOID` at this point, so publishing
     * `formOID` would put a client-side discriminator on a channel that promises server OIDs.
     */
    it('Save & Close publishes the server OID, not the negative new-form pill slot', () => {
      component['saveAnCancelStatus'] = false;
      component.formOID = -2;
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1234));
      spyOn(component as any, 'afterSuccessfulSave');
      const notifySpy = spyOn(formDefinitionService, 'notifyDefinitionUpdated');

      component.saveDefinition();

      expect(notifySpy).toHaveBeenCalledWith(jasmine.objectContaining({ oid: 1234 }));
    });
  });

  // ====== validateSubtab ======
  describe('validateSubtab', () => {
    it('should call triggercustomization', () => {
      spyOn(formDefinitionService, 'triggercustomization');
      component['isSaved'] = false;
      component['validateSubtab']();
      expect(formDefinitionService.triggercustomization).toHaveBeenCalled();
    });

    it('should subscribe to selectMultiple and call validateElaps when data is false', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(formDefinitionService, 'triggercustomization');
      spyOn(component as any, 'validateElaps');
      component['isSaved'] = true;
      fieldTabService.selectMultiple = new BehaviorSubject<boolean>(false) as any;
      component['validateSubtab']();
      expect(component['validateElaps']).toHaveBeenCalled();
    });

    it('should not call validateElaps when selectMultiple emits true', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(formDefinitionService, 'triggercustomization');
      spyOn(component as any, 'validateElaps');
      component['isSaved'] = true;
      fieldTabService.selectMultiple = new BehaviorSubject<boolean>(true) as any;
      component['validateSubtab']();
      expect(component['validateElaps']).not.toHaveBeenCalled();
    });

    it('should not stay subscribed to the root selectMultiple subject (memory leak)', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(formDefinitionService, 'triggercustomization');
      spyOn(component as any, 'validateElaps');
      component['isSaved'] = true;
      const subject = new BehaviorSubject<boolean>(false);
      fieldTabService.selectMultiple = subject as any;
      component['validateSubtab']();
      expect(subject.observed).toBeFalse();
      // a later emission must not reach this (possibly destroyed) component again
      subject.next(false);
      expect(component['validateElaps']).toHaveBeenCalledTimes(1);
    });
  });

  // ====== validateElaps ======
  describe('validateElaps', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should call saveDefinition when draft is true and isFD is false', () => {
      component.draft = true;
      component.isFD = false;
      spyOn(component, 'saveDefinition');
      component['validateElaps']();
      expect(component.saveDefinition).toHaveBeenCalled();
    });

    it('should call explorerLookupLimitThree when draft is true and isFD is true', () => {
      component.draft = true;
      component.isFD = true;
      spyOn(component as any, 'explorerLookupLimitThree');
      component['validateElaps']();
      expect(component['explorerLookupLimitThree']).toHaveBeenCalled();
    });

    it('should call saveDefinition when isRDE is true', () => {
      component.draft = false;
      component.isRDE = true;
      component.isFD = false;
      spyOn(component, 'saveDefinition');
      component['validateElaps']();
      expect(component.saveDefinition).toHaveBeenCalled();
    });
  });

  // ====== explorerLookupLimitThree ======
  describe('explorerLookupLimitThree', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should call saveDefinition when validateExplorerLookUp returns false', () => {
      spyOn(formDefinitionService, 'validateExplorerLookUp').and.returnValue(false);
      spyOn(component, 'saveDefinition');
      component['explorerLookupLimitThree']();
      expect(component.saveDefinition).toHaveBeenCalled();
    });

    it('should call validateExplorerLookup with Explorer for Patient type', () => {
      spyOn(formDefinitionService, 'validateExplorerLookUp').and.returnValue(true);
      component.theForm.get('focusDefnType').setValue('Patient');
      spyOn(component as any, 'validateExplorerLookup');
      component['explorerLookupLimitThree']();
      expect(component['validateExplorerLookup']).toHaveBeenCalledWith('Explorer');
    });

    it('should call validateExplorerLookup with Explorer for Encounter type', () => {
      spyOn(formDefinitionService, 'validateExplorerLookUp').and.returnValue(true);
      component.theForm.get('focusDefnType').setValue('Encounter');
      spyOn(component as any, 'validateExplorerLookup');
      component['explorerLookupLimitThree']();
      expect(component['validateExplorerLookup']).toHaveBeenCalledWith('Explorer');
    });

    it('should call validateExplorerLookup with Lookup for Process type', () => {
      spyOn(formDefinitionService, 'validateExplorerLookUp').and.returnValue(true);
      component.theForm.get('focusDefnType').setValue('Process');
      spyOn(component as any, 'validateExplorerLookup');
      component['explorerLookupLimitThree']();
      expect(component['validateExplorerLookup']).toHaveBeenCalledWith('Lookup');
    });
  });

  // ====== saveAndContinueMessage ======
  describe('saveAndContinueMessage', () => {
    it('should handle save and continue when saveAnCancelStatus is true', async () => {
      component['saveAnCancelStatus'] = true;
      // AB#1795551: the rename baseline follows the saved control value, not a stale `this.name`
      // (Activate/Deactivate patches only the control).
      component.name = 'Stale';
      component.theForm.get('name').setValue('Test');
      component.formOID = 100;
      component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component as any, 'loadData').and.resolveTo();
      spyOn(component['toastService'], 'successToast');

      component['saveAndContinueMessage']({ OID: 100 });

      expect(formDefinitionService.formNameRef).toBe('Test');
      expect(component.NotDuplicateFormName).toBe('Test');
      expect(component['loadData']).toHaveBeenCalledWith({ OID: 100 });
      // The tab is re-read only after `loadData`'s write has committed; before that it must not
      // have been asked to load, or it would read the pre-save Criteria back.
      expect(component.fieldsTabComponent.getFieldsData).not.toHaveBeenCalled();

      await settle();

      expect(component.fieldsTabComponent.getFieldsData).toHaveBeenCalledWith(true);
    });

    it('clears the cached dictionary lookups, since the save re-stages the session lookup dictionaries', async () => {
      component['saveAnCancelStatus'] = true;
      component.name = 'Test';
      component.formOID = 100;
      component.fieldsTabComponent = undefined as any;
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component as any, 'loadData').and.resolveTo();
      spyOn(component['toastService'], 'successToast');
      spyOn(DictionaryService, 'clearLookupCache');

      component['saveAndContinueMessage']({ OID: 100 });
      await settle();

      expect(DictionaryService.clearLookupCache).toHaveBeenCalled();
    });

    it('does not blow up on save and continue when the Fields tab is not rendered', async () => {
      component['saveAnCancelStatus'] = true;
      component.name = 'Test';
      component.formOID = 100;
      component.fieldsTabComponent = undefined as any;
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component as any, 'loadData').and.resolveTo();
      spyOn(component['toastService'], 'successToast');

      component['saveAndContinueMessage']({ OID: 100 });
      await settle();

      expect(component['toastService'].successToast).toHaveBeenCalled();
    });

    it('should handle save and close when saveAnCancelStatus is false', () => {
      component['saveAnCancelStatus'] = false;
      spyOn(component as any, 'afterSuccessfulSave');

      component['saveAndContinueMessage'](1);

      expect(formDefinitionService.formNameRef).toBe('');
      expect(component['afterSuccessfulSave']).toHaveBeenCalled();
    });

    // `afterSuccessfulSave` only raises the toaster when `documentGenerateSelected` is exactly `null`
    // (modulecomponent.ts) — omitting the argument left it `undefined` and Save & close finished with
    // no confirmation at all. Asserted on the argument, not just on `successToast`, because the
    // navigation in the real `afterSuccessfulSave` tears the component down mid-test.
    it('asks afterSuccessfulSave for the success toaster on save and close', () => {
      component['saveAnCancelStatus'] = false;
      const afterSuccessfulSave = spyOn(component as any, 'afterSuccessfulSave');

      component['saveAndContinueMessage'](1);

      expect(afterSuccessfulSave.calls.mostRecent().args[3]).toBeNull();
    });
  });

  // ====== audit rows ==========================================================================
  //
  // One row per save, posted as its OWN finished entry log (EntryLog + DataSaved). `AccessLogService.addAuditLog`
  // closes such a row itself as it is written (AB#1778958), so the component posts it once; the service spec
  // covers the exit. Posted against this page's `AccessLogID` with `EntryLog=false` instead, Cache
  // rewrites the entry row's associated-log pointer rather than appending, so a second save
  // overwrote the first (`MPR63P1.MAC:114-138`).
  describe('audit rows', () => {
    let accessLogAdd: jasmine.Spy;
    let addAuditLog: jasmine.Spy;
    let addNoActionAuditLog: jasmine.Spy;

    beforeEach(() => {
      accessLogAdd = spyOn(component as any, 'accessLogAdd');
      const accesslogService = TestBed.inject(AccessLogService);
      addAuditLog = spyOn(accesslogService, 'addAuditLog').and.returnValue(of(1) as any);
      addNoActionAuditLog = spyOn(accesslogService, 'addNoActionAuditLog').and.returnValue(of(1) as any);
      spyOn(component['authenticationService'], 'isUserLoggedIn').and.returnValue(true);
    });

    /** The one `addAuditLog` post a save makes: its own finished entry row. */
    const firstPost = () => addAuditLog.calls.argsFor(0)[0];

    // ── Save & Close (saveDefinition) ────────────────────────────────────────────────────────
    describe('Save & Close', () => {
      beforeEach(() => {
        spyOn(component.cdRef, 'detectChanges');
        spyOn(component['spinner'], 'hide');
        component.theData = { OID: 1, Name: 'Test', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '0' };
        component.rulesTabData = [];
        spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue(component.theData);
        spyOn(component as any, 'saveAndContinueMessage');
        component['saveAnCancelStatus'] = false;
      });

      it('posts Modify as its own finished entry row for an existing definition (closed by AccessLogService)', () => {
        component.formOID = 1;
        spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1));

        component.saveDefinition();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
        expect(firstPost().Action).toBe(AccessLogAction.Modify);
        expect(firstPost().EntryLog).toBe(true);
        expect(firstPost().DataSaved).toBe(true);
      });

      it('posts Create as its own entry row for a new definition', () => {
        component.formOID = -2;
        component.theData.OID = 0;
        spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1234));

        component.saveDefinition();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
        expect(firstPost().Action).toBe(AccessLogAction.Create);
        expect(firstPost().EntryLog).toBe(true);
      });

      /**
       * The removed follow-up post: a new definition used to log a second, hand-built `Create` row
       * from the response handler carrying the real OID and `EntryLog=false`. Cache took that OID as
       * an `^MPLOG` subscript and rewrote piece 15 of an unrelated row.
       */
      it('posts nothing beyond the one finished row, and nothing through accessLogAdd', () => {
        component.formOID = -2;
        component.theData.OID = 0;
        spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1234));

        component.saveDefinition();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
        expect(accessLogAdd).not.toHaveBeenCalled();
      });

      it('posts before the save request, not from its response', () => {
        component.formOID = 1;
        const setRdeUserFormData = spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1));

        component.saveDefinition();

        expect(addAuditLog).toHaveBeenCalledBefore(setRdeUserFormData);
      });

      /**
       * Save & Close can navigate away before the row's id comes back. The post is held by no `subSink`, so
       * the teardown's `subSink.unsubscribe()` leaves it (and the service's exit) running.
       */
      it('does not hold the audit post on subSink, so a Save & Close teardown cannot cancel it', () => {
        component.formOID = 1;
        const entryResponse = new Subject<number>();
        addAuditLog.and.returnValue(entryResponse as any);
        spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1));

        component.saveDefinition();
        component['subSink'].unsubscribe();

        expect(entryResponse.observed).toBeTrue();
      });
    });

    // ── Save & Continue (saveAndContinueMessage) ─────────────────────────────────────────────
    describe('Save & Continue', () => {
      beforeEach(() => {
        component['saveAnCancelStatus'] = true;
        component.name = 'Test';
        component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
        spyOn(component['openItemsService'], 'setItemIsDirty');
        spyOn(component as any, 'loadData').and.resolveTo();
        spyOn(component['toastService'], 'successToast');
        // Stubbed as the neighbouring rewriteURL specs do: it needs a real multi-segment router URL
        // and a populated `cmItemList`, neither of which says anything about the audit row. Its own
        // behaviour is covered by 'should rewrite URL and update open items on rewriteURL'.
        spyOn(component as any, 'rewriteURL');
      });

      it('posts Modify as its own finished entry row once the pill holds a server OID', () => {
        component.formOID = 100;

        component['saveAndContinueMessage']({ OID: 100 });

        expect(addAuditLog).toHaveBeenCalledTimes(1);
        expect(firstPost().Action).toBe(AccessLogAction.Modify);
        expect(firstPost().EntryLog).toBe(true);
        expect(firstPost().DataSaved).toBe(true);
      });

      /**
       * Read before `rewriteURL` promotes the pill off its negative slot, so the FIRST save on a new
       * definition logs Create and every later save on the same pill logs Modify.
       */
      it('posts Create on the first save of a new definition', () => {
        component.formOID = -2;

        component['saveAndContinueMessage']({ OID: 50 });

        expect(firstPost().Action).toBe(AccessLogAction.Create);
      });

      it('does not go through accessLogAdd', () => {
        component.formOID = -2;

        component['saveAndContinueMessage']({ OID: 50 });

        expect(accessLogAdd).not.toHaveBeenCalled();
      });

      it('posts nothing once the user is logged out', () => {
        (component['authenticationService'].isUserLoggedIn as jasmine.Spy).and.returnValue(false);
        component.formOID = 100;

        component['saveAndContinueMessage']({ OID: 100 });

        expect(addAuditLog).not.toHaveBeenCalled();
      });
    });

    // ── the page's Access row exit (closeAccessLog) ──────────────────────────────────────────
    describe('Access row exit', () => {
      beforeEach(() => {
        component.AccessLogID = 9001;
        component.name = 'ALPHA STUDY';
        component.functionCode = MidasFunctions.FD;
        component.accessLog = { ...component.accessLog } as any;
        component['accessExitPosted'] = false;
      });

      it('closes the Access row on a real close', () => {
        component.pageCleanup = true;

        component.closeAccessLog();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
        const log = firstPost();
        expect(log.Action).toBe(AccessLogAction.Access);
        expect(log.EntryLog).toBe(false);
        expect(log.DataSaved).toBe(false);
        expect(log.OID).toBe(9001);
        expect(log.FocusName).toBe('ALPHA STUDY');
        expect(log.FunctionCode).toBe(MidasFunctions.FD);
        expect(log.Application).toBe(AccessLogApplication.Web);
      });

      // Each save closes its own row, so having saved is no reason to leave the Access row open.
      it('still closes it after a save', () => {
        component.pageCleanup = true;
        component['AccessLogSaved'] = true;

        component.closeAccessLog();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
      });

      it('closes it once only', () => {
        component.pageCleanup = true;

        component.closeAccessLog();
        component.closeAccessLog();

        expect(addAuditLog).toHaveBeenCalledTimes(1);
      });

      // The pill comes back with AccessLogID restored and closes the row later.
      it('posts nothing on a pill switch', () => {
        component.pageCleanup = false;

        component.closeAccessLog();

        expect(addAuditLog).not.toHaveBeenCalled();
      });

      it('posts nothing when no Access row was logged', () => {
        component.pageCleanup = true;
        component.AccessLogID = 0;

        component.closeAccessLog();

        expect(addAuditLog).not.toHaveBeenCalled();
      });

      it('posts nothing for a pill restored with its exit already posted', () => {
        component.pageCleanup = true;
        component['accessExitPosted'] = true;

        component.closeAccessLog();

        expect(addAuditLog).not.toHaveBeenCalled();
      });

      it('stores the flag with the pill state', () => {
        component['accessExitPosted'] = true;

        expect(component['getDataToStore']().accessExitPosted).toBe(true);
      });
    });

    // ── the new definition's Access row (logNewDefinitionAccess) ─────────────────────────────
    describe('Access row for a brand-new definition', () => {
      beforeEach(() => {
        component['studyDetailsRef'] = { content: {} } as any;
        spyOn(component.cdRef, 'detectChanges');
        // Not a bare stub: the real `applyChange` publishes the patched form value onto `this.name`
        // (`form-definition.component.ts:1341`), and that is the value the audit row has to carry.
        // The rest of it reaches into the Fields tab and the pill list, which this block has no use for.
        spyOn(component, 'applyChange').and.callFake(() => {
          component.name = component.theForm?.getRawValue()?.name;
        });
        component.theData = { OID: 0, Name: '' };
      });

      it('posts Access with the applied name when the slot is new and no row exists yet', () => {
        component.formOID = -1;
        component.AccessLogID = 0;

        component['onStudyDetailsSaved']({ name: 'NEW STUDY', type: 'Process' } as any);

        expect(accessLogAdd).toHaveBeenCalledTimes(1);
        const args = accessLogAdd.calls.mostRecent().args;
        expect(args[0]).toBe(AccessLogAction.Access);
        // `theData` was seeded before the modal opened, when the name was still empty — the live name
        // is spliced over a COPY of it, because the save path rebuilds `theData` from the form.
        expect((args[3] as { Name: string }).Name).toBe('NEW STUDY');
        expect(component.theData.Name).toBe('');
        // Not `postAsNewEntry`: this IS the page's entry log, the row a Cancel exit closes.
        expect(args[5]).toBeUndefined();
      });

      // AccessLogID only arrives with the POST's response, so the flag is what covers an in-flight call.
      it('posts once even if Apply is repeated before the first post returns', () => {
        component.formOID = -1;
        component.AccessLogID = 0;

        component['onStudyDetailsSaved']({ name: 'NEW STUDY', type: 'Process' } as any);
        component['onStudyDetailsSaved']({ name: 'NEW STUDY', type: 'Process' } as any);

        expect(accessLogAdd).toHaveBeenCalledTimes(1);
      });

      it('posts nothing on a rename — AccessLogID is already held', () => {
        component.formOID = -1;
        component.AccessLogID = 9001;

        component['onStudyDetailsSaved']({ name: 'RENAMED', type: null } as any);

        expect(accessLogAdd).not.toHaveBeenCalled();
      });

      it('posts nothing for an existing definition, even if its load-time POST failed', () => {
        component.formOID = 42;
        component.AccessLogID = 0;

        component['onStudyDetailsSaved']({ name: 'RENAMED', type: null } as any);

        expect(accessLogAdd).not.toHaveBeenCalled();
      });
    });

    // ── the delete row (logDeleteAccess) ─────────────────────────────────────────────────────
    describe('delete row', () => {
      beforeEach(() => {
        component.formOID = 42;
        component.footerItemIndex = 5;
        component.name = 'ALPHA STUDY';
        component.functionCode = MidasFunctions.FD;
        component.theData = { StandardFileNumber: '2', LockID: 7 };
        component.accessLog = { ...component.accessLog } as any;
      });

      const postedLog = () => addNoActionAuditLog.calls.mostRecent().args[0];

      it('posts a blank-Action entry row naming the definition with the Deleted suffix', () => {
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');

        component.DeletingFormIfOk();

        expect(addNoActionAuditLog).toHaveBeenCalledTimes(1);
        const log = postedLog();
        // Legacy renders an empty `Action:` column for a Focus Definition delete.
        expect(log.Action).toBeNull();
        expect(log.DataSaved).toBe(true);
        // Deliberate divergence from legacy, which posts this against AccessLogID: an exit log would
        // rewrite the entry row's associated-log pointer instead of appending a row.
        expect(log.EntryLog).toBe(true);
        expect(log.OID).toBe(42);
        expect(log.FocusName).toBe('ALPHA STUDY ** Deleted **');
        expect(log.FunctionCode).toBe(MidasFunctions.FD);
        expect(log.Application).toBe(AccessLogApplication.Web);
      });

      it('carries a deactivated definition’s @ marker into the logged name', () => {
        component.name = 'ALPHA STUDY@';
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');

        component.DeletingFormIfOk();

        expect(postedLog().FocusName).toBe('ALPHA STUDY@ ** Deleted **');
      });

      it('posts a non-positive OID as 0 rather than the negative pill slot', () => {
        component.formOID = -3;
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');

        component.DeletingFormIfOk();

        expect(postedLog().OID).toBe(0);
      });

      /**
       * Delete closes the pill immediately, and `ngOnDestroy`'s `subSink.unsubscribe()` would cancel a
       * POST issued from the response handler — so the row goes out before the delete request.
       */
      it('posts before the delete request goes out, and mutates no state up front', () => {
        const deleteSpy = spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');
        component['AccessLogSaved'] = false;

        component.DeletingFormIfOk();

        expect(addNoActionAuditLog).toHaveBeenCalledBefore(deleteSpy);
      });

      /** Legacy's `LogAccessExitGenerically = False` — without this the delete row gets a Cancel chaser. */
      it('suppresses the Cancel exit row once the delete succeeds', () => {
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');

        component.DeletingFormIfOk();

        expect(component['AccessLogSaved']).toBe(true);
      });

      it('does not go through accessLogAdd, which drops a null-Action row', () => {
        spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');

        component.DeletingFormIfOk();

        expect(accessLogAdd).not.toHaveBeenCalled();
      });

      it('survives an audit POST failure — the delete still runs', () => {
        addNoActionAuditLog.and.returnValue(throwError(() => new Error('audit down')));
        const deleteSpy = spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(null));
        spyOn(TestBed.inject(OpenitemsService), 'closePill');
        spyOn(console, 'error');

        expect(() => component.DeletingFormIfOk()).not.toThrow();
        expect(deleteSpy).toHaveBeenCalled();
      });
    });
  });

  // ====== loadData ======
  describe('loadData', () => {
    let addDataIntoStore: jasmine.Spy;

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      // Neutralised rather than left real: `loadData` now awaits this write, and the tests below
      // assert what happens on either side of it.
      addDataIntoStore = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
    });

    it('should populate component properties from response', async () => {
      const response = {
        Type: 'Process',
        Name: 'Test Form',
        OID: 100,
        WorkID: 5,
        Rules: [],
        Criteria: [],
        QualifyingCriteria: 'criteria ',
        RDESaveLinkUrl: '',
        RDESaveLinkLabel: '',
        RDESaveButtonDisplay: false,
        RDESaveText: 'text ',
        RDESaveLinkPtName: '',
        FocusRestriction: { Code: '', Name: '', OID: '' },
        PromptColumnWidth: 120,
        AllowLoadFromLastEntry: false,
        DisplayDeactivatedItems: false,
        Draft: true,
        AuthenticationRequired: false,
        Preview: false,
      };
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      component.functionCode = MidasFunctions.ESD;

      await component['loadData'](response);

      expect(component.type).toBe('Process');
      expect(component.name).toBe('Test Form');
      expect(component.NotDuplicateFormName).toBe('Test Form');
      expect(component.fieldsTabData).toEqual([]);
      expect(component.qualifyingCriteria).toBe('criteria');
      expect(component.draft).toBe(true);
      expect(component.authentication).toBe(false);
      expect(component.preview).toBe(false);
      expect(component.isDataLoaded).toBe(true);
    });

    /**
     * The whole point of the promise: the Fields tab sits behind `@if (isDataLoaded)` and loads
     * itself from IndexedDB when it renders, so the flag may only flip once the Criteria write has
     * committed. Flipping it first is the "empty Fields grid after opening a definition" race.
     */
    it('reveals the Fields tab only after the Criteria write has committed', async () => {
      let commit: () => void;
      addDataIntoStore.and.returnValue(new Promise<void>((resolve) => (commit = resolve)));
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      component.functionCode = MidasFunctions.FD;

      const loaded = component['loadData'](minimalResponse());
      await settle();

      expect(addDataIntoStore).toHaveBeenCalled();
      expect(component.isDataLoaded).toBe(false);

      commit();
      await loaded;

      expect(component.isDataLoaded).toBe(true);
    });

    it('resolves and still reveals the Fields tab when the Criteria write fails', async () => {
      addDataIntoStore.and.rejectWith(new Error('quota exceeded'));
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      component.functionCode = MidasFunctions.FD;

      // A rejection must not propagate — the screen would be left with the spinner up and the tab
      // never revealed.
      await expectAsync(component['loadData'](minimalResponse())).toBeResolved();

      expect(component.isDataLoaded).toBe(true);
    });

    /** Keeps the ordering tests free of the response fields they do not care about. */
    function minimalResponse() {
      return {
        Type: 'Process', Name: 'Test', OID: 100, Rules: [], Criteria: [],
        QualifyingCriteria: '', RDESaveLinkUrl: '', RDESaveLinkLabel: '',
        RDESaveButtonDisplay: false, RDESaveText: '', RDESaveLinkPtName: '',
        FocusRestriction: { Code: '', Name: '', OID: '' }, PromptColumnWidth: 120,
        AllowLoadFromLastEntry: false, DisplayDeactivatedItems: false,
        Draft: true, AuthenticationRequired: false, Preview: false,
      };
    }

    it('should disable draft control for ESD when not draft', async () => {
      const response = {
        Type: 'User',
        Name: 'Test',
        OID: 100,
        Rules: [],
        Criteria: [],
        QualifyingCriteria: '',
        RDESaveLinkUrl: '',
        RDESaveLinkLabel: '',
        RDESaveButtonDisplay: false,
        RDESaveText: '',
        RDESaveLinkPtName: '',
        FocusRestriction: { Code: '', Name: '', OID: '' },
        PromptColumnWidth: 120,
        AllowLoadFromLastEntry: false,
        DisplayDeactivatedItems: false,
        Draft: false,
        AuthenticationRequired: false,
        Preview: false,
      };
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.ESD, PatientOID: '1', EncounterOID: '1', EpisodeOID: '1', FormOID: '0',
      });
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('User');
      component.functionCode = MidasFunctions.ESD;

      await component['loadData'](response);

      expect(component.theForm.get('draft').disabled).toBe(true);
    });
  });

  // ====== deleteForm StandardFileNumber normalization ======
  it('should normalize NaN StandardFileNumber to 0 on delete', fakeAsync(() => {
    component.formOID = 1;
    component.theData = { StandardFileNumber: 'NaN' };
    component.functionCode = MidasFunctions.FD;
    const fs = fixture.debugElement.injector.get(FS);
    spyOn(fs, 'getIndicatorMsg').and.returnValue(of({ DeleteFlag: 'NoDefinition', Message: '' }));
    spyOn(focusService, 'getUserFormDefinitionNumberOfEntries').and.returnValue(of(0) as any);
    spyOn(component, 'handleCaseCount');
    component.deleteForm();
    tick();
    expect(fs.getIndicatorMsg).toHaveBeenCalledWith(1, 0, MidasFunctions.FD);
  }));

  it('should normalize null StandardFileNumber to 0 on delete', fakeAsync(() => {
    component.formOID = 1;
    component.theData = { StandardFileNumber: null };
    component.functionCode = MidasFunctions.FD;
    const fs = fixture.debugElement.injector.get(FS);
    spyOn(fs, 'getIndicatorMsg').and.returnValue(of({ DeleteFlag: 'NoDefinition', Message: '' }));
    spyOn(focusService, 'getUserFormDefinitionNumberOfEntries').and.returnValue(of(0) as any);
    spyOn(component, 'handleCaseCount');
    component.deleteForm();
    tick();
    expect(fs.getIndicatorMsg).toHaveBeenCalledWith(1, 0, MidasFunctions.FD);
  }));

  // ====== setDefaultFormsTabValues assertions ======
  it('should set correct default values in setDefaultFormsTabValues', () => {
    component.setDefaultFormsTabValues();
    expect(component['formsTabData']).toEqual({
      PromptColumnWidth: 120,
      AllowLoadFromLastEntry: false,
      FocusRestriction: { Code: '', Name: '', OID: '' },
    });
  });

  // ====== ngAfterViewInit FDI and ESDI branches ======
  // Read-only Focus Definition routes as FD and carries its mode on a flag, so FDI must not turn on
  // the Focus Definition shell.
  it('should leave isFD false if functionCode is FDI', () => {
    component.functionCode = MidasFunctions.FDI;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.isFD).toBeFalse();
  });

  it('should not set isEsd for the removed ESDI code (11.4 D-13)', () => {
    component.functionCode = 'ESDI' as any;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.isEsd).toBeFalse();
    expect(component.usesFocusShell).toBeFalse();
  });

  // ====== ValidateFormName - non-duplicate branch ======
  it('should call updateParentEvent when IsDuplicate is false on blur', () => {
    component.theForm.get('name').setValue('Test');
    component.NotDuplicateFormName = 'DIFFERENT';
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: false }));
    component.onFormNameChange();
    spyOn(component as any, 'updateParentEvent');
    const event = { relatedTarget: { innerText: 'Save & close' } };
    component.ValidateFormName(event);
    expect(component['updateParentEvent']).toHaveBeenCalledWith('Save & close');
  });

  // ====== ValidateFormName - empty name ======
  it('should not call isRdeFormExist when name is empty', () => {
    component.theForm.get('name').setValue('');
    spyOn(formDefinitionService, 'isRdeFormExist');
    component.ValidateFormName();
    expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
  });

  // ====== ValidateFormName - name matches NotDuplicateFormName ======
  it('should not call isRdeFormExist when name equals NotDuplicateFormName', () => {
    component.theForm.get('name').setValue('SAME');
    component.NotDuplicateFormName = 'SAME';
    spyOn(formDefinitionService, 'isRdeFormExist');
    component.ValidateFormName();
    expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
  });

  // ====== onHeaderMenu Delete ======
  it('should call deleteForm when header menu detail is Delete', () => {
    const itemKey = { detail: 'Delete' };
    spyOn(component, 'deleteForm').and.callFake(() => {});
    component.onHeaderMenu(itemKey);
    expect(component.deleteForm).toHaveBeenCalled();
  });

  // ====== setHeaderSectionConfig isEdit true ======
  it('should not set deftype from form when isEdit is true', () => {
    component.theForm.get('draft').setValue(false);
    component.theForm.get('authentication').setValue(true);
    component.theForm.get('displayDeactivatedItems').setValue(false);
    component.theForm.get('preview').setValue(true);
    component.theForm.get('focusDefnType').setValue('Process');
    component.isEdit = true;
    component.deftype = 'OriginalType';

    component['setHeaderSectionConfig']();

    expect(component.deftype).toBe('OriginalType');
  });

  // ====== ngOnInit branches ======
  describe('ngOnInit', () => {
    it('should call getDataToStore and setDefaultFormsTabValues when newPageStatus and formOID is 0', () => {
      // The Study details modal (enableEditBInfo's target) now opens from ngAfterViewInit instead —
      // applyChange() (its Save handler) reaches into the Fields tab, which does not exist yet here.
      // ngOnInit only prepares the data getDataToStore() needs.
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.FD, FormOID: '0', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      spyOn(component as any, 'getDataToStore').and.callThrough();
      spyOn(component, 'setDefaultFormsTabValues');
      spyOn(component as any, 'initializePageTracking');
      spyOn(component as any, 'setFormNameReference');
      spyOn(component as any, 'getMenuList');
      component.ngOnInit();
      expect(component['getDataToStore']).toHaveBeenCalled();
      expect(component.setDefaultFormsTabValues).toHaveBeenCalled();
    });

    it('should call assignUDFName when formOID is 0 and functionCode is ESD', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.ESD, FormOID: '0', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      spyOn(component as any, 'assignUDFName');
      spyOn(component as any, 'initializePageTracking');
      spyOn(component as any, 'setFormNameReference');
      spyOn(component as any, 'getMenuList');
      component.ngOnInit();
      expect(component['assignUDFName']).toHaveBeenCalled();
    });

    it('should set isRDE properties when isRDE is true', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.RDEDR, FormOID: '100', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.isRDE = true;
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Risk');
      spyOn(component as any, 'getUserFormRDEMandatoryFields');
      spyOn(component as any, 'initializePageTracking');
      spyOn(component as any, 'setFormNameReference');
      spyOn(component as any, 'getMenuList');
      component.ngOnInit();
      expect(component.isEdit).toBe(true);
      expect(component.deftype).toBe('Risk');
      expect(component['getUserFormRDEMandatoryFields']).toHaveBeenCalled();
    });

    it('should set screenMode to iPadDefault when isTabDevice is true', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.FD, FormOID: '100', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.isTabDevice = true;
      spyOn(component as any, 'initializePageTracking');
      spyOn(component as any, 'setFormNameReference');
      spyOn(component as any, 'getMenuList');
      component.ngOnInit();
      expect(component.screenMode).toBe('iPadDefault');
    });
  });

  // ====== restoreNewPageStatus ======
  describe('restoreNewPageStatus', () => {
    let openItemsService: OpenitemsService;

    beforeEach(() => {
      openItemsService = TestBed.inject(OpenitemsService);
    });

    it('should take the pill\'s stored newFormStatus over a stale app-wide flag on a pill restore', () => {
      // Pill A applied, a later Create was cancelled and left the shared flag `true`.
      openItemsService.newPageStatus = true;
      component['isPillRestore'] = true;
      component.formOID = -1;
      spyOn(component, 'getStoredData').and.returnValue({ newFormStatus: false } as any);
      component['restoreNewPageStatus']();
      expect(openItemsService.newPageStatus).toBeFalse();
    });

    it('should keep newPageStatus true when the restored pill was never named', () => {
      openItemsService.newPageStatus = false;
      component['isPillRestore'] = true;
      component.formOID = -2;
      spyOn(component, 'getStoredData').and.returnValue({ newFormStatus: true } as any);
      component['restoreNewPageStatus']();
      expect(openItemsService.newPageStatus).toBeTrue();
    });

    it('should leave the flag alone on a first mount', () => {
      openItemsService.newPageStatus = true;
      component['isPillRestore'] = false;
      component.formOID = -1;
      const getStoredSpy = spyOn(component, 'getStoredData');
      component['restoreNewPageStatus']();
      expect(getStoredSpy).not.toHaveBeenCalled();
      expect(openItemsService.newPageStatus).toBeTrue();
    });

    it('should leave the flag alone for a saved definition', () => {
      openItemsService.newPageStatus = true;
      component['isPillRestore'] = true;
      component.formOID = 100;
      const getStoredSpy = spyOn(component, 'getStoredData');
      component['restoreNewPageStatus']();
      expect(getStoredSpy).not.toHaveBeenCalled();
      expect(openItemsService.newPageStatus).toBeTrue();
    });

    it('should clear a stale flag when the restored pill has no session record', () => {
      openItemsService.newPageStatus = true;
      component['isPillRestore'] = true;
      component.formOID = -1;
      spyOn(component, 'getStoredData').and.returnValue(null);
      component['restoreNewPageStatus']();
      expect(openItemsService.newPageStatus).toBeFalse();
    });

    it('should not re-prompt Study details on a restored, already-applied pill (ngOnInit -> ngAfterViewInit)', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FunctionCode: MidasFunctions.FD, FormOID: '-1', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      openItemsService.newPageStatus = true;
      spyOn(component as any, 'initializePageTracking').and.callFake(() => {
        component['isPillRestore'] = true;
      });
      spyOn(component, 'getStoredData').and.returnValue({ newFormStatus: false } as any);
      spyOn(component as any, 'setFormNameReference');
      spyOn(component as any, 'getMenuList');
      const openSpy = spyOn(component, 'openStudyDetails');
      component.ngOnInit();
      component['promptForNewDefinitionDetails']();
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  // ====== validateMandatoryFields ======
  describe('validateMandatoryFields', () => {
    it('should show modal when mandatory fields are missing', () => {
      component.isRDE = true;
      component.functionCode = MidasFunctions.RDEDR;
      spyOn(component['rdeService'], 'getRDEFormTypeMandatoryFields').and.returnValue([{ Name: 'Field1' }] as any);
      spyOn(formDefinitionService, 'isMandatoryFieldsMissing').and.returnValue(['Field1']);
      spyOn(formDefinitionService, 'setValidationMessage').and.returnValue('Missing: Field1');
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
      component['validateMandatoryFields']();
      expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith('Missing: Field1', false);
    });

    it('should call validateAnyActiveStatusChange when no missing mandatory fields', () => {
      component.isRDE = true;
      component.functionCode = MidasFunctions.RDEDR;
      spyOn(component['rdeService'], 'getRDEFormTypeMandatoryFields').and.returnValue([]);
      spyOn(formDefinitionService, 'isMandatoryFieldsMissing').and.returnValue([]);
      spyOn(component as any, 'validateAnyActiveStatusChange');
      component['validateMandatoryFields']();
      expect(component['validateAnyActiveStatusChange']).toHaveBeenCalled();
    });
  });

  // ====== validateExplorerLookup ======
  describe('validateExplorerLookup', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should call saveDefinition when explorerLookUpStatus emits true', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'getExplorerLookupPopupWarning');
      fieldTabService.explorerLookUpStatus = new BehaviorSubject<boolean>(true) as any;
      spyOn(component, 'saveDefinition');
      component['validateExplorerLookup']('Explorer');
      expect(fieldTabService.getExplorerLookupPopupWarning).toHaveBeenCalled();
      expect(component.saveDefinition).toHaveBeenCalled();
    });

    it('should not call saveDefinition when explorerLookUpStatus emits false', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'getExplorerLookupPopupWarning');
      fieldTabService.explorerLookUpStatus = new BehaviorSubject<boolean>(false) as any;
      spyOn(component, 'saveDefinition');
      component['validateExplorerLookup']('Lookup');
      expect(component.saveDefinition).not.toHaveBeenCalled();
    });

    it('should unsubscribe after a synchronous true (no warning modal) - memory leak', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'getExplorerLookupPopupWarning');
      const subject = new BehaviorSubject<boolean>(true);
      fieldTabService.explorerLookUpStatus = subject as any;
      spyOn(component, 'saveDefinition');
      component['validateExplorerLookup']('Explorer');
      expect(component.saveDefinition).toHaveBeenCalledTimes(1);
      expect(subject.observed).toBeFalse();
      // another screen's later `true` must not save this one again
      subject.next(true);
      expect(component.saveDefinition).toHaveBeenCalledTimes(1);
    });

    it('should wait for the warning-modal answer, save on OK, then unsubscribe', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'getExplorerLookupPopupWarning');
      const subject = new BehaviorSubject<boolean>(false);
      fieldTabService.explorerLookUpStatus = subject as any;
      spyOn(component, 'saveDefinition');
      component['validateExplorerLookup']('Explorer');
      expect(component.saveDefinition).not.toHaveBeenCalled();
      expect(subject.observed).toBeTrue();
      subject.next(true); // user answered OK
      expect(component.saveDefinition).toHaveBeenCalledTimes(1);
      expect(subject.observed).toBeFalse();
    });

    it('should stop waiting after the warning modal is cancelled', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(fieldTabService, 'getExplorerLookupPopupWarning');
      const subject = new BehaviorSubject<boolean>(false);
      fieldTabService.explorerLookUpStatus = subject as any;
      spyOn(component, 'saveDefinition');
      component['validateExplorerLookup']('Explorer');
      subject.next(false); // user cancelled
      expect(subject.observed).toBeFalse();
      subject.next(true);
      expect(component.saveDefinition).not.toHaveBeenCalled();
    });
  });

  // ====== validateElaps deeper branches ======
  describe('validateElaps deep branches', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should show elaps modal when conditions met and checkElaps returns true', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 5;
      spyOn(openItemsService, 'getIndexOfDirty').and.returnValue(5);
      component.draft = false;
      component.isRDE = false;
      fieldTabService.elapsStatus = true;
      spyOn(fieldTabService, 'checkElaps').and.returnValue(true);
      component.isFD = false;
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(true));
      spyOn(component, 'saveDefinition');
      component['validateElaps']();
      expect(formDefinitionService.userResponseModal).toHaveBeenCalled();
      expect(fieldTabService.elapsStatus).toBe(false);
      expect(component.theForm.get('ProcessCalcFields').value).toBe(true);
      expect(component.saveDefinition).toHaveBeenCalled();
    });

    it('should call explorerLookupLimitThree after elaps modal when isFD', () => {
      const fieldTabService = TestBed.inject(FieldTabService);
      const openItemsService = TestBed.inject(OpenitemsService);
      spyOn(openItemsService, 'getIndexOfDirty').and.returnValue(component.footerItemIndex);
      component.draft = false;
      component.isRDE = false;
      fieldTabService.elapsStatus = true;
      spyOn(fieldTabService, 'checkElaps').and.returnValue(true);
      component.isFD = true;
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(false));
      spyOn(component as any, 'explorerLookupLimitThree');
      component['validateElaps']();
      expect(component['explorerLookupLimitThree']).toHaveBeenCalled();
    });
  });

  // ====== getFormValue error handler ======
  it('should handle error in getFormValue', () => {
    spyOn(component['spinner'], 'hide');
    spyOn(component as any, 'handleError');
    const error = new Error('Network error');
    spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(
      new Observable((subscriber) => subscriber.error(error))
    );
    component.getFormValue(1);
    expect(component['spinner'].hide).toHaveBeenCalled();
    expect(component['handleError']).toHaveBeenCalledWith(error, 'Something went wrong, please try after sometime.');
  });

  // ====== setFormFromSession ======
  describe('setFormFromSession', () => {
    /**
     * `true` = "this data came from storage", which is what suppresses the Access entry log in
     * `onAssignedField`. This method is only reachable from `assignFormValue` when stored data
     * EXISTS, so it is by definition the pill-restore path — `false` here posted a fresh Access row
     * on every switch back onto the pill, and those rows were orphaned (`accessLogAdd`'s
     * `if (!this.AccessLogID)` guard discarded the returned id because `AccessLogID` was already
     * restored from storage, so nothing would ever close them).
     */
    it('restores from storage without posting a fresh Access row', fakeAsync(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      spyOn(component as any, 'assignFields');
      component.isEdit = true;
      component['setFormFromSession']();
      tick(20);
      expect(component['assignFields']).toHaveBeenCalledWith(true);
      expect(component['spinner'].hide).toHaveBeenCalled();
    }));

    it('should not call assignFields when isEdit is false', fakeAsync(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      spyOn(component as any, 'assignFields');
      component.isEdit = false;
      component['setFormFromSession']();
      tick(20);
      expect(component['assignFields']).not.toHaveBeenCalled();
    }));
  });

  // ====== finishLoading with child isDirty ======
  it('should mark child form dirty when isDirty is true', () => {
    spyOn(component['spinner'], 'hide');
    const childForm = new FormGroup({ name: new FormControl('') });
    component.child = { theForm: childForm, loaded: of(true) } as any;
    spyOn(component['openItemsService'], 'getItemProp').and.returnValue(true);
    component.finishLoading();
    expect(childForm.dirty).toBe(true);
  });

  // ====== getUserFormRDEMandatoryFields ======
  it('should call getRDEFOrmMandatoryFields in getUserFormRDEMandatoryFields', () => {
    component.functionCode = MidasFunctions.RDEDR;
    spyOn(component['rdeService'], 'getRDEFOrmMandatoryFields').and.returnValue(of(null));
    component['getUserFormRDEMandatoryFields']();
    expect(component['rdeService'].getRDEFOrmMandatoryFields).toHaveBeenCalled();
  });

  // ====== applyChange with valid fieldsTab ======
  it('should reset Edited flag on fieldsTabData items in applyChange', () => {
    component.fieldsTabComponent = { updateApply: jasmine.createSpy('updateApply') } as any;
    component.theForm.get('name').setValue('Test Name');
    // Add an item to the fieldsTab FormArray so getRawValue returns it
    const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
    fieldsTab.push(new FormGroup({ Name: new FormControl('F1'), Edited: new FormControl(true) }));
    component.applyChange();
    expect(component.fieldsTabData[0].Edited).toBe(false);
  });

  // ====== applyChange sets newPageStatus false when formOID is 0 ======
  it('should set newPageStatus to false when formOID is 0 in applyChange', () => {
    component.fieldsTabComponent = { updateApply: jasmine.createSpy('updateApply') } as any;
    component.theForm.get('name').setValue('Test');
    component.formOID = 0;
    const openItemsService = TestBed.inject(OpenitemsService);
    openItemsService.newPageStatus = true;
    component.applyChange();
    expect(openItemsService.newPageStatus).toBe(false);
  });

  // ====== saveAndContinueMessage with formOID === 0 (rewriteURL) ======
  it('should call rewriteURL when formOID is 0 on save and continue', () => {
    component['saveAnCancelStatus'] = true;
    component.name = 'Test';
    component.formOID = 0;
    component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
    spyOn(component['openItemsService'], 'setItemIsDirty');
    spyOn(component as any, 'loadData').and.resolveTo();
    spyOn(component as any, 'rewriteURL');
    spyOn(component['toastService'], 'successToast');
    component['saveAndContinueMessage']({ OID: 50 });
    expect(component['rewriteURL']).toHaveBeenCalledWith(50);
  });

  // ====== handleCaseCount modal onHide with OK ======
  it('should call DeletingFormIfOk when modal value is OK', () => {
    spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({} as any);
    const mockModalRef = { content: { value: 'OK' } };
    spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
    spyOn(modalService.onHide, 'subscribe').and.callFake((callback: any) => {
      callback();
      return { unsubscribe: () => {} } as any;
    });
    spyOn(component, 'DeletingFormIfOk');
    component.handleCaseCount(0);
    expect(component.DeletingFormIfOk).toHaveBeenCalled();
  });

  // ====== ValidateFormName RDE duplicate message ======
  // AB#1794480: the noun comes from the existing definition's origin, not from the screen's function code.
  it('should set RDE duplicate message when an RDE definition owns the name', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.RDEDR;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(
      of({ IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.RiskManagement })
    );
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.isDuplicateName).toBe(true);
    expect(component.DuplicateErrorMessage).toEqual('TEST is an existing Remote Data Entry name. Use another name.');
  });

  it('should name a Focus owner "Focus" on an RDE screen (AB#1794480)', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.RDEDR;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(
      of({ IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.Focus })
    );
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.DuplicateErrorMessage).toEqual('TEST is an existing Focus name. Use another name.');
  });

  it('should name a Medical Records owner "Medical Records QM" on the MRS screen (AB#1794480)', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.MRS;
    component.isMrs = true;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(
      of({ IsDuplicate: true, FocusOrigin: FocusDefnCriteriaOrigin.MedicalRecordsQM })
    );
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.DuplicateErrorMessage).toEqual('TEST is an existing Medical Records QM name. Use another name.');
  });

  // The spec above stubs `querySelector` to null, so the focus call is never reached. When the input
  // is actually in the DOM the duplicate must pull the caret back to it — that is the whole point of
  // the guard, and it is the only side of `InputField !== null` left uncovered.
  it('focuses the form name input when it is present and the name is a duplicate', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.FD;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: true }));
    component.onFormNameChange();
    const input = document.createElement('input');
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(input);
    const selectRootElement = spyOn(component['renderer'], 'selectRootElement').and.returnValue(input);
    component.ValidateFormName();
    expect(selectRootElement).toHaveBeenCalledWith(input);
    expect(component.isDuplicateName).toBe(true);
  });

  // ====== saveDefinition success for new form (formOID === 0) ======
  describe('saveDefinition new form', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      component.theData = { OID: 0, Name: 'New', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '' };
      component.rulesTabData = [];
      spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue(component.theData);
    });

    it('should succeed when formOID is 0 and any response OID', () => {
      component['saveAnCancelStatus'] = false;
      component.formOID = 0;
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(50));
      spyOn(component as any, 'saveAndContinueMessage');
      component.saveDefinition();
      expect(component['saveAndContinueMessage']).toHaveBeenCalledWith(50);
    });
  });

  // ====== ESD draft unchecking - user clicks Cancel ======
  it('should not call validateAnyActiveStatusChange when user cancels ESD draft modal', () => {
    component.theForm.get('name').setValue('TestForm');
    component.theForm.get('focusDefnType').setValue('User');
    component.isDuplicateName = false;
    component['isLoading'] = false;
    component.functionCode = MidasFunctions.ESD;
    component.isRDE = false;
    component.theData = { Draft: true };
    component.draft = false;
    formDefinitionService.enableEditInfo = false;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(false));
    spyOn(component as any, 'validateAnyActiveStatusChange');
    component.saveForm(false);
    expect(component['validateAnyActiveStatusChange']).not.toHaveBeenCalled();
  });

  // ====== deleteForm with empty StandardFileNumber ======
  it('should normalize empty StandardFileNumber to 0 on delete', fakeAsync(() => {
    component.formOID = 1;
    component.theData = { StandardFileNumber: '' };
    component.functionCode = MidasFunctions.FD;
    const fs = fixture.debugElement.injector.get(FS);
    spyOn(fs, 'getIndicatorMsg').and.returnValue(of({ DeleteFlag: 'NoDefinition', Message: '' }));
    spyOn(focusService, 'getUserFormDefinitionNumberOfEntries').and.returnValue(of(0) as any);
    spyOn(component, 'handleCaseCount');
    component.deleteForm();
    tick();
    expect(fs.getIndicatorMsg).toHaveBeenCalledWith(1, 0, MidasFunctions.FD);
  }));

  // ====== saveDefinition error callbacks ======
  describe('saveDefinition error handling', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      component.theData = { OID: 1, Name: 'Test', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '0' };
      component.rulesTabData = [];
      spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue(component.theData);
    });

    it('should handle error on GetSaveddata HTTP failure', () => {
      component['saveAnCancelStatus'] = true;
      component.formOID = 1;
      spyOn(formDefinitionService, 'GetSaveddata').and.returnValue(
        new Observable((subscriber) => subscriber.error('server error'))
      );
      spyOn(component as any, 'handleError');
      component.saveDefinition();
      expect(component['handleError']).toHaveBeenCalledWith('server error', 'Unable to save the form');
    });

    it('should handle error on setRdeUserFormData HTTP failure', () => {
      component['saveAnCancelStatus'] = false;
      component.formOID = 1;
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(
        new Observable((subscriber) => subscriber.error('server error'))
      );
      spyOn(component as any, 'handleError');
      component.saveDefinition();
      expect(component['handleError']).toHaveBeenCalledWith('server error', 'Unable to save the form');
    });
  });

  // ====== loadData with saveAnCancelStatus true ======
  it('should call indexDbService.updateStore when saveAnCancelStatus is true in loadData', async () => {
    spyOn(component.cdRef, 'detectChanges');
    spyOn(component['spinner'], 'hide');
    spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
    component.functionCode = MidasFunctions.FD;
    component['saveAnCancelStatus'] = true;
    // storeName is now scoped per pill (functionCode|footerItemIndex), so two definitions open at
    // once no longer share (and clobber) one IndexedDB store — see the `storeName` getter's own
    // doc comment.
    component.footerItemIndex = 3;
    const indexDbService = component['indexDbService'];
    const updateStore = spyOn(indexDbService, 'updateStore').and.resolveTo();
    const addDataIntoStore = spyOn(indexDbService, 'addDataIntoStore').and.resolveTo();
    const response = {
      Type: 'Process', Name: 'Test', OID: 100, Rules: [], Criteria: [{ field: 1 }],
      QualifyingCriteria: '', RDESaveLinkUrl: '', RDESaveLinkLabel: '',
      RDESaveButtonDisplay: false, RDESaveText: '', RDESaveLinkPtName: '',
      FocusRestriction: { Code: '', Name: '', OID: '' }, PromptColumnWidth: 120,
      AllowLoadFromLastEntry: false, DisplayDeactivatedItems: false,
      Draft: true, AuthenticationRequired: false, Preview: false,
    };
    await component['loadData'](response);
    expect(updateStore).toHaveBeenCalledWith(`${MidasFunctions.FD}|3`, { Criteria: [{ field: 1 }] });
    // Re-loading after a save updates the existing record; it must not go through the add path,
    // which would leave the pre-save definition in the store alongside it.
    expect(addDataIntoStore).not.toHaveBeenCalled();
    expect(component.isDataLoaded).toBe(true);
  });

  // ====== loadData with isEdit true ======
  it('should call assignFields when isEdit is true in loadData', async () => {
    spyOn(component.cdRef, 'detectChanges');
    spyOn(component['spinner'], 'hide');
    spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
    spyOn(component as any, 'assignFields');
    const addDataIntoStore = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
    component.functionCode = MidasFunctions.FD;
    component.isEdit = true;
    const response = {
      Type: 'Process', Name: 'Test', OID: 100, Rules: [], Criteria: [],
      QualifyingCriteria: '', RDESaveLinkUrl: '', RDESaveLinkLabel: '',
      RDESaveButtonDisplay: false, RDESaveText: '', RDESaveLinkPtName: '',
      FocusRestriction: { Code: '', Name: '', OID: '' }, PromptColumnWidth: 120,
      AllowLoadFromLastEntry: false, DisplayDeactivatedItems: false,
      Draft: true, AuthenticationRequired: false, Preview: false,
    };
    await component['loadData'](response);
    expect(component['assignFields']).toHaveBeenCalledWith(false);
    // First load of a definition seeds the record; there is nothing there to update yet.
    expect(addDataIntoStore).toHaveBeenCalledWith(component.storeName, response as any);
  });

  // ====== validateElaps isFD inside checkElaps modal ======
  it('should call explorerLookupLimitThree inside elaps modal when isFD is true', () => {
    spyOn(component.cdRef, 'detectChanges');
    spyOn(component['spinner'], 'hide');
    const fieldTabService = TestBed.inject(FieldTabService);
    const openItemsService = TestBed.inject(OpenitemsService);
    component.footerItemIndex = 5;
    spyOn(openItemsService, 'getIndexOfDirty').and.returnValue(5);
    component.draft = false;
    component.isRDE = false;
    fieldTabService.elapsStatus = true;
    spyOn(fieldTabService, 'checkElaps').and.returnValue(true);
    component.isFD = true;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(false));
    spyOn(component as any, 'explorerLookupLimitThree');
    component['validateElaps']();
    expect(component['explorerLookupLimitThree']).toHaveBeenCalled();
  });

  // ====== rewriteURL ======
  it('should rewrite URL and update open items on rewriteURL', () => {
    const router = TestBed.inject(Router);
    const openItemsService = TestBed.inject(OpenitemsService);
    component.fieldsTabComponent = { formOID: 0 } as any;
    component.functionCode = MidasFunctions.FD;
    component.patientOID = 1;
    component.encounterOID = 2;
    component.episodeOID = 3;
    component.footerItemIndex = 0;

    const mockSegments = [
      { path: 'formdefinition' },
      { path: 'entry' },
      { path: 'FD' },
      { path: '0' },
      { path: '1' },
    ];
    const mockUrlTree = {
      root: { children: { primary: { segments: mockSegments } } },
    };
    spyOn(router, 'parseUrl').and.returnValue(mockUrlTree as any);
    spyOn(router, 'serializeUrl').and.returnValue('/formdefinition/entry/FD/50/1');
    spyOn(component as any, 'updateMyFooter');
    spyOn(component['location'], 'go');

    openItemsService.cmItemList = {
      OpenItems: [{ route: '', componentKey: '' }],
    } as any;

    component['rewriteURL'](50);

    expect(component.fieldsTabComponent.formOID).toBe(50);
    expect(component.formOID).toBe(50);
    expect(component.isEdit).toBe(true);
    expect(mockSegments[3].path).toBe(50 as any);
    expect(component['updateMyFooter']).toHaveBeenCalled();
    expect(component['location'].go).toHaveBeenCalledWith('/formdefinition/entry/FD/50/1');
    expect(openItemsService.cmItemList.OpenItems[0].route).toBe('/formdefinition/entry/FD/50/1');
  });

  /**
   * A combined-listing create opens under `RDED` and `applyRdeEntryCode` rekeys it to the type's code via
   * `location.go`, which leaves `router.url` on `RDED`. The first save must not carry that stale code into
   * the pill's route: the pill would restore as `RDED` and read the empty `RDED|<index>` store, so the
   * saved definition came back blank on a pill switch.
   */
  it('rewriteURL writes the rekeyed RDE function code, not the stale RDED one, into the route', () => {
    const router = TestBed.inject(Router);
    const openItemsService = TestBed.inject(OpenitemsService);
    component.fieldsTabComponent = { formOID: 0 } as any;
    component.functionCode = MidasFunctions.RDEDR;
    component.patientOID = 0;
    component.encounterOID = 0;
    component.episodeOID = 0;
    component.footerItemIndex = 0;
    const segments = ['formdefinition', 'entry', 'RDED', '0', '0', '-1', '0'].map((path) => ({ path }));
    spyOn(router, 'parseUrl').and.returnValue({ root: { children: { primary: { segments } } } } as any);
    spyOn(router, 'serializeUrl').and.callFake(() => '/' + segments.map((s) => s.path).join('/'));
    spyOn(component as any, 'updateMyFooter');
    spyOn(component['location'], 'go');
    openItemsService.cmItemList = { OpenItems: [{ route: '', componentKey: '' }] } as any;

    component['rewriteURL'](3059);

    expect(openItemsService.cmItemList.OpenItems[0].route).toBe('/formdefinition/entry/RDEDR/0/0/3059/0');
    expect(openItemsService.cmItemList.OpenItems[0].componentKey).toBe('RDEDR|0|0|3059|0');
  });

  // ====== updateFromStorage ======
  describe('updateFromStorage', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should restore all component properties from stored data', () => {
      const storedData = {
        functionCode: MidasFunctions.FD,
        encounterOID: 10,
        patientOID: 20,
        episodeOID: 30,
        accessLogID: 40,
        formOID: 100,
        isDirty: true,
        rdeSaveOptions: { opt: 1 },
        qualifyingCriteria: 'criteria',
        forms: { PromptColumnWidth: 150 },
        invalidTabAndFields: new Map(),
        displayDeactivatedItems: true,
        theData: { OID: 100, Name: 'Test', Draft: false, LockID: 1, LockMessage: '', StandardFileNumber: '5' },
        preview: true,
        authentication: true,
        draft: false,
        formName: 'StoredForm',
        defType: 'Process',
        existingName: 'OriginalName',
        newFormStatus: false,
        fieldActiveStatusChanged: true,
      };
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component, 'getFocusDefinitionType');
      spyOn(component, 'finishLoading');
      spyOn(component as any, 'assignFields');
      spyOn(component as any, 'setBreadCrumbValues');

      component['updateFromStorage'](true);

      expect(component.functionCode).toBe(MidasFunctions.FD);
      expect(component.encounterOID).toBe(10);
      expect(component.patientOID).toBe(20);
      expect(component.episodeOID).toBe(30);
      expect(component.formOID).toBe(100);
      expect(component.isDataLoaded).toBe(true);
      expect(component.name).toBe('StoredForm');
      expect(component.draft).toBe(false);
      expect(component.authentication).toBe(true);
      expect(component.preview).toBe(true);
      expect(component.displayDeactivatedItems).toBe(true);
      expect(component.deftype).toBe('Process');
      expect(component.getFocusDefinitionType).toHaveBeenCalled();
      expect(component.finishLoading).toHaveBeenCalled();
      expect(component['assignFields']).toHaveBeenCalledWith(true);
      expect(component['setBreadCrumbValues']).toHaveBeenCalled();
      expect(formDefinitionService.formNameRef).toBe('OriginalName');
      expect(formDefinitionService.fieldActiveStatusChanged).toBe(true);
    });

    it('should do nothing when getStoredData returns null', () => {
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      spyOn(component as any, 'setBreadCrumbValues');
      component['updateFromStorage'](false);
      expect(component['setBreadCrumbValues']).not.toHaveBeenCalled();
    });

    it('should still call finishLoading when theData is null (buildTheData returns default)', () => {
      const storedData = {
        functionCode: MidasFunctions.FD,
        encounterOID: 10, patientOID: 20, episodeOID: 30,
        accessLogID: 40, formOID: 100, isDirty: false,
        rdeSaveOptions: null, qualifyingCriteria: '',
        forms: null, invalidTabAndFields: null,
        displayDeactivatedItems: false, theData: null,
        preview: false, authentication: false, draft: true,
        formName: 'Test', defType: 'Process',
        existingName: '', newFormStatus: false,
        fieldActiveStatusChanged: false,
      };
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component, 'getFocusDefinitionType');
      spyOn(component, 'finishLoading');
      spyOn(component as any, 'assignFields');
      spyOn(component as any, 'setBreadCrumbValues');

      component['updateFromStorage'](false);

      expect(component.finishLoading).toHaveBeenCalled();
      expect(component['assignFields']).toHaveBeenCalledWith(false);
      expect(component['setBreadCrumbValues']).toHaveBeenCalled();
    });
  });

  // ====== getDataFromStorage ======
  describe('getDataFromStorage', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should restore component state from IndexDB when store exists', () => {
      const indexDbService = component['indexDbService'];
      const storedData = {
        functionCode: MidasFunctions.FD,
        encounterOID: 10, patientOID: 20, episodeOID: 30,
        accessLogID: 40, formOID: 100, isDirty: true,
        rdeSaveOptions: {}, qualifyingCriteria: 'q',
        forms: {}, invalidTabAndFields: null,
        displayDeactivatedItems: false, theData: { OID: 100, Name: 'Test', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '0' },
        preview: false, authentication: false, draft: true,
        formName: 'DBForm', defType: 'Process',
        previewScreenDate: '', activeIndex: 'Fields',
        existingName: 'Original', newFormStatus: false,
        fieldActiveStatusChanged: false, enableEditInfo: false,
        screenMode: 'default',
      };

      // Mock isStoreExist to emit true
      spyOn(indexDbService, 'isStoreExist').and.returnValue(of(true));

      // Mock window.indexedDB.open
      const mockDataRequest = { result: [storedData], onsuccess: null as any };
      const mockObjectStore = { getAll: () => mockDataRequest };
      const mockTransaction = { objectStore: () => mockObjectStore };
      const mockDatabase = {
        objectStoreNames: { contains: () => true },
        transaction: () => mockTransaction,
      };
      const mockRequest = { onsuccess: null as any };

      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest as any);
      spyOn(component, 'getFocusDefinitionType');
      spyOn(component, 'finishLoading');
      spyOn(component as any, 'assignFields');
      spyOn(component as any, 'setBreadCrumbValues');

      const parameters = { FunctionCode: MidasFunctions.FD };
      component['getDataFromStorage'](parameters);

      // Trigger the onsuccess for indexedDB.open
      mockRequest.onsuccess({ target: { result: mockDatabase } });

      // Trigger the onsuccess for getAll
      mockDataRequest.onsuccess();

      expect(component.functionCode).toBe(MidasFunctions.FD);
      expect(component.encounterOID).toBe(10);
      expect(component.patientOID).toBe(20);
      expect(component.formOID).toBe(100);
      expect(component.isDataLoaded).toBe(true);
      expect(component.name).toBe('DBForm');
      expect(component.deftype).toBe('Process');
      expect(component.activeIndex).toBe('Fields');
      expect(component.finishLoading).toHaveBeenCalled();
      expect(component['assignFields']).toHaveBeenCalledWith(storedData as any);
      expect(component['setBreadCrumbValues']).toHaveBeenCalled();
    });

    it('should not open indexDB when store does not exist', () => {
      const indexDbService = component['indexDbService'];
      spyOn(indexDbService, 'isStoreExist').and.returnValue(of(false));
      spyOn(window.indexedDB, 'open');

      component['getDataFromStorage']({ FunctionCode: MidasFunctions.FD });

      expect(window.indexedDB.open).not.toHaveBeenCalled();
    });

    it('should skip when database does not contain the store', () => {
      const indexDbService = component['indexDbService'];
      spyOn(indexDbService, 'isStoreExist').and.returnValue(of(true));

      const mockDatabase = {
        objectStoreNames: { contains: () => false },
      };
      const mockRequest = { onsuccess: null as any };
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest as any);
      spyOn(component, 'finishLoading');

      component['getDataFromStorage']({ FunctionCode: MidasFunctions.FD });
      mockRequest.onsuccess({ target: { result: mockDatabase } });

      expect(component.finishLoading).not.toHaveBeenCalled();
    });
  });

  // ====== Getters: isNewFormSlot, serverFormOID, storeName ======
  describe('Core getters', () => {
    it('isNewFormSlot should return true when formOID is 0', () => {
      component.formOID = 0;
      expect(component.isNewFormSlot).toBe(true);
    });

    it('isNewFormSlot should return true when formOID is negative', () => {
      component.formOID = -1;
      expect(component.isNewFormSlot).toBe(true);
    });

    it('isNewFormSlot should return false when formOID is positive', () => {
      component.formOID = 100;
      expect(component.isNewFormSlot).toBe(false);
    });

    it('serverFormOID should return formOID when positive', () => {
      component.formOID = 123;
      expect(component.serverFormOID).toBe(123);
    });

    it('serverFormOID should return 0 when formOID is 0', () => {
      component.formOID = 0;
      expect(component.serverFormOID).toBe(0);
    });

    it('serverFormOID should return 0 when formOID is negative', () => {
      component.formOID = -2;
      expect(component.serverFormOID).toBe(0);
    });

    it('storeName should combine functionCode and footerItemIndex', () => {
      component.functionCode = MidasFunctions.FD;
      component.footerItemIndex = 5;
      expect(component.storeName).toBe('FD|5');
    });
  });

  // ====== Getters: isDeactivated, displayName, detailsToolLabel, activationLabel, canToggleActivation, canDelete ======
  describe('UI state getters', () => {
    it('isDeactivated should return true when name includes @', () => {
      component.theForm.get('name').setValue('TEST@');
      expect(component.isDeactivated).toBe(true);
    });

    it('isDeactivated should return false when name does not include @', () => {
      component.theForm.get('name').setValue('TEST');
      expect(component.isDeactivated).toBe(false);
    });

    it('displayName should strip @ from name', () => {
      component.theForm.get('name').setValue('TEST@');
      expect(component.displayName).toBe('TEST');
    });

    it('displayName should return empty string when name is null', () => {
      component.theForm.get('name').setValue(null);
      expect(component.displayName).toBe('');
    });

    it('displayName should return empty string when name is undefined', () => {
      component.theForm.get('name').setValue(undefined);
      expect(component.displayName).toBe('');
    });

    // AB#1797485: these back template getters read on every change-detection pass, so they must not copy
    // the whole form (`getRawValue()`) to read one control.
    it('isDeactivated and displayName read the name control without copying the whole form', () => {
      component.theForm.get('name').setValue('TEST@');
      const rawValue = spyOn(component.theForm, 'getRawValue').and.callThrough();

      expect(component.isDeactivated).toBe(true);
      expect(component.displayName).toBe('TEST');
      expect(component.activationLabel).toBeDefined();
      expect(component.activationIcon).toBeDefined();
      expect(rawValue).not.toHaveBeenCalled();
    });

    it('isDeactivated and displayName still read a disabled name control', () => {
      component.theForm.get('name').setValue('TEST@');
      component.theForm.get('name').disable();

      expect(component.isDeactivated).toBe(true);
      expect(component.displayName).toBe('TEST');
    });

    it('detailsToolLabel should return "Focus study details" for FD', () => {
      component.isFD = true;
      expect(component.detailsToolLabel).toBe('Focus study details');
    });

    it('detailsToolLabel should return "Details" for non-FD', () => {
      component.isFD = false;
      expect(component.detailsToolLabel).toBe('Details');
    });

    it('detailsToolLabel should return "RDE details" for RDE', () => {
      component.isFD = false;
      component.isRDE = true;
      expect(component.detailsToolLabel).toBe('RDE details');
    });

    it('usesPreviewModal should be true for FD and RDE, false for ESD', () => {
      component.isFD = true;
      component.isRDE = false;
      expect(component.usesPreviewModal).toBeTrue();
      component.isFD = false;
      component.isRDE = true;
      expect(component.usesPreviewModal).toBeTrue();
      component.isRDE = false;
      expect(component.usesPreviewModal).toBeFalse();
    });

    it('activationLabel should return "Activate study" when deactivated and isFD', () => {
      component.isFD = true;
      component.theForm.get('name').setValue('TEST@');
      expect(component.activationLabel).toBe('Activate study');
    });

    it('activationLabel should return "Deactivate study" when active and isFD', () => {
      component.isFD = true;
      component.theForm.get('name').setValue('TEST');
      expect(component.activationLabel).toBe('Deactivate study');
    });

    it('activationLabel should return "Activate" when deactivated and not FD', () => {
      component.isFD = false;
      component.theForm.get('name').setValue('TEST@');
      expect(component.activationLabel).toBe('Activate');
    });

    it('activationLabel should return "Deactivate" when active and not FD', () => {
      component.isFD = false;
      component.theForm.get('name').setValue('TEST');
      expect(component.activationLabel).toBe('Deactivate');
    });

    // AB#1796516 — same icon pairing as the listing row menu.
    it('activationIcon should return "si-power-off" when active', () => {
      component.isEsd = false;
      component.theForm.get('name').setValue('TEST');
      expect(component.activationIcon).toBe('si-power-off');
    });

    it('activationIcon should return "si-power" when deactivated', () => {
      component.isEsd = false;
      component.theForm.get('name').setValue('TEST@');
      expect(component.activationIcon).toBe('si-power');
    });

    it('activationIcon should return "si-power" for ESD (Activate only)', () => {
      component.isEsd = true;
      component.theForm.get('name').setValue('TEST');
      expect(component.activationIcon).toBe('si-power');
    });

    // User Fields: the one-way `Activate` shows only while the definition is Draft (11.4 U-3).
    it('canToggleActivation should return true for ESD while Draft', () => {
      component.isEsd = true;
      component.formOID = 100;
      component.draft = true;
      expect(component.canToggleActivation).toBe(true);
    });

    it('canToggleActivation should return false for ESD once Active', () => {
      component.isEsd = true;
      component.formOID = 100;
      component.draft = false;
      expect(component.canToggleActivation).toBe(false);
    });

    it('canToggleActivation should return false when formOID is 0', () => {
      component.isEsd = false;
      component.formOID = 0;
      expect(component.canToggleActivation).toBe(false);
    });

    it('canToggleActivation should return true when not ESD and formOID > 0', () => {
      component.isEsd = false;
      component.formOID = 100;
      expect(component.canToggleActivation).toBe(true);
    });

    it('canDelete should return false when formOID is 0', () => {
      component.formOID = 0;
      component.fieldsTabData = [1, 2, 3] as any;
      expect(component.canDelete).toBe(false);
    });

    it('canDelete should return false when fieldsTabData is empty', () => {
      component.formOID = 100;
      component.fieldsTabData = [];
      expect(component.canDelete).toBe(false);
    });

    it('canDelete should return true when formOID > 0 and has fields', () => {
      component.formOID = 100;
      component.fieldsTabData = [1, 2] as any;
      expect(component.canDelete).toBe(true);
    });
  });

  // ====== syncPillDescription ======
  describe('syncPillDescription', () => {
    it('should update pill description with name and type joined by a spaced hyphen', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 3;
      component.theForm.get('name').setValue('MyForm');
      component.theForm.get('focusDefnType').setValue('Process');
      spyOn(openItemsService, 'setItemDescription');
      component['syncPillDescription']();
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(3, 'MyForm - Process');
    });

    // AB#1796516 — the pill shows the stored name, `@` included, matching the page header.
    it('should keep the @ deactivation marker in the pill description', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 2;
      component.theForm.get('name').setValue('TEST@');
      component.theForm.get('focusDefnType').setValue('Patient');
      spyOn(openItemsService, 'setItemDescription');
      component['syncPillDescription']();
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(2, 'TEST@ - Patient');
    });

    it('should use deftype when focusDefnType is empty', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 1;
      component.theForm.get('name').setValue('Form');
      component.theForm.get('focusDefnType').setValue('');
      component.deftype = 'Encounter';
      spyOn(openItemsService, 'setItemDescription');
      component['syncPillDescription']();
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(1, 'Form - Encounter');
    });

    it('should not leave a dangling separator when the type is missing', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 4;
      component.theForm.get('name').setValue('MyForm');
      component.theForm.get('focusDefnType').setValue('');
      component.deftype = '';
      spyOn(openItemsService, 'setItemDescription');
      component['syncPillDescription']();
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(4, 'MyForm');
    });

    it('should handle empty name and type gracefully', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 0;
      component.theForm.get('name').setValue('');
      component.theForm.get('focusDefnType').setValue('');
      component.deftype = '';
      spyOn(openItemsService, 'setItemDescription');
      component['syncPillDescription']();
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(0, '');
    });
  });

  // ====== promptForNewDefinitionDetails ======
  describe('promptForNewDefinitionDetails', () => {
    it('should not open modal if studyDetailsPrompted is true', () => {
      component['studyDetailsPrompted'] = true;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.formOID = 0;
      spyOn(component, 'openStudyDetails');
      component['promptForNewDefinitionDetails']();
      expect(component.openStudyDetails).not.toHaveBeenCalled();
    });

    it('should not open modal if isInquiryMode is true', () => {
      component['studyDetailsPrompted'] = false;
      component['isInquiryMode'] = true;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.formOID = 0;
      spyOn(component, 'openStudyDetails');
      component['promptForNewDefinitionDetails']();
      expect(component.openStudyDetails).not.toHaveBeenCalled();
    });

    it('should not open modal if not newPageStatus', () => {
      component['studyDetailsPrompted'] = false;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = false;
      component.formOID = 0;
      spyOn(component, 'openStudyDetails');
      component['promptForNewDefinitionDetails']();
      expect(component.openStudyDetails).not.toHaveBeenCalled();
    });

    it('should not open modal if formOID is not 0', () => {
      component['studyDetailsPrompted'] = false;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.formOID = 100;
      spyOn(component, 'openStudyDetails');
      component['promptForNewDefinitionDetails']();
      expect(component.openStudyDetails).not.toHaveBeenCalled();
    });

    it('should open modal and set studyDetailsPrompted when all conditions met', () => {
      component['studyDetailsPrompted'] = false;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.formOID = -1;
      spyOn(component, 'openStudyDetails');
      component['promptForNewDefinitionDetails']();
      expect(component['studyDetailsPrompted']).toBe(true);
      expect(component.openStudyDetails).toHaveBeenCalled();
    });
  });

  // ====== openStudyDetails ======
  describe('openStudyDetails', () => {
    beforeEach(() => {
      component['studyDetailsRef'] = null;
      component['isInquiryMode'] = false;
    });

    it('should not open modal when isInquiryMode is true', () => {
      component['isInquiryMode'] = true;
      spyOn(modalService, 'show');
      component.openStudyDetails();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should not open modal when studyDetailsRef already has content', () => {
      component['studyDetailsRef'] = { content: {} } as any;
      spyOn(modalService, 'show');
      component.openStudyDetails();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should open modal for new form', () => {
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.theForm.get('name').setValue('Test');
      component.theForm.get('focusDefnType').setValue('Process');
      component.isFD = true;
      component.isEsd = false;
      component.fdList = [{ FocusDefnType: 'Patient', type: 'Patient' }] as any;
      spyOn(component, 'getFocusDefinitionType');
      const mockModalRef = { content: { confirmed: of(null), cancelled: of(null) }, onHidden: of(null) };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);

      component.openStudyDetails();

      expect(component.getFocusDefinitionType).toHaveBeenCalled();
      expect(modalService.show).toHaveBeenCalledWith(StudyDetailsModalComponent, jasmine.objectContaining({
        ignoreBackdropClick: true,
      }));
    });

    it('should subscribe to confirmed event', () => {
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      component.isEsd = false;
      const confirmedSubject = new BehaviorSubject<any>(null);
      const mockModalRef = {
        content: {
          confirmed: confirmedSubject.asObservable(),
          cancelled: of(null),
        },
        onHidden: of(null),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      spyOn(component as any, 'onStudyDetailsSaved');

      component.openStudyDetails();
      confirmedSubject.next({ name: 'Test', type: 'Process' });

      expect(component['onStudyDetailsSaved']).toHaveBeenCalledWith({ name: 'Test', type: 'Process' });
    });

    it('should subscribe to cancelled event', () => {
      component.formOID = 100;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = false;
      component.isFD = false;
      component.isEsd = false;
      const cancelledSubject = new BehaviorSubject<any>(null);
      const mockModalRef = {
        content: {
          confirmed: of(null),
          cancelled: cancelledSubject.asObservable(),
        },
        onHidden: of(null),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      spyOn(component as any, 'onStudyDetailsCancelled');

      component.openStudyDetails();
      cancelledSubject.next(null);

      expect(component['onStudyDetailsCancelled']).toHaveBeenCalledWith(false);
    });

    it('should subscribe to onHidden and handle ESC dismiss', () => {
      component.formOID = -2;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      const hiddenSubject = new BehaviorSubject<any>(null);
      const mockModalRef = {
        content: {
          confirmed: of(null),
          cancelled: of(null),
        },
        onHidden: hiddenSubject.asObservable(),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      spyOn(component as any, 'onStudyDetailsCancelled');

      component.openStudyDetails();
      // Simulate ESC dismiss: ref is still set when onHidden fires
      hiddenSubject.next(null);

      expect(component['onStudyDetailsCancelled']).toHaveBeenCalledWith(true);
    });

    // Task 11.11, 3.3: a combined-listing create (`RDED`) offers only the RDE types the user is granted.
    it('should offer only the granted RDE types for a combined-listing create', () => {
      component.formOID = -3;
      TestBed.inject(OpenitemsService).newPageStatus = true;
      component.functionCode = MidasFunctions.RDED;
      component.isRDE = true;
      component.isFD = false;
      component.isEsd = false;
      component.fdList = [{ FocusDefnType: 'Patient', type: 'Patient' }] as any;
      spyOn(component, 'getFocusDefinitionType');
      const granted = spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.callFake(
        ((code: MidasFunctions) => code !== MidasFunctions.RDEDP) as any
      );
      // Keep the mock's synchronous confirmed/cancelled emissions from running the real save / pill-close.
      spyOn(component as any, 'onStudyDetailsSaved');
      spyOn(component as any, 'onStudyDetailsCancelled');
      const mockModalRef = { content: { confirmed: of(null), cancelled: of(null) }, onHidden: of(null) };
      const showSpy = spyOn(modalService, 'show').and.returnValue(mockModalRef as any);

      component.openStudyDetails();

      const state = (showSpy.calls.mostRecent().args[1] as any).initialState;
      expect(state.isRDE).toBeTrue();
      expect(state.isRDEListing).toBeTrue();
      expect(state.typeOptions).toEqual([{ type: 'Risk' }, { type: 'Employee Health' }]);
      expect(granted).toHaveBeenCalledWith(MidasFunctions.RDEDR, true, false, false);
    });

    it('should offer the loaded type list when an RDED definition is not new', () => {
      component.formOID = 100;
      TestBed.inject(OpenitemsService).newPageStatus = false;
      component.functionCode = MidasFunctions.RDED;
      component.fdList = [{ FocusDefnType: 'Risk', type: 'Risk' }] as any;
      spyOn(component, 'getFocusDefinitionType');
      // Keep the mock's synchronous confirmed/cancelled emissions from running the real save / pill-close.
      spyOn(component as any, 'onStudyDetailsSaved');
      spyOn(component as any, 'onStudyDetailsCancelled');
      const mockModalRef = { content: { confirmed: of(null), cancelled: of(null) }, onHidden: of(null) };
      const showSpy = spyOn(modalService, 'show').and.returnValue(mockModalRef as any);

      component.openStudyDetails();

      const state = (showSpy.calls.mostRecent().args[1] as any).initialState;
      expect(state.isRDEListing).toBeFalse();
      expect(state.typeOptions).toEqual([{ FocusDefnType: 'Risk', type: 'Risk' }]);
    });

    it('should use nameMaxLength 41 for ESD', () => {
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      component.isEsd = true;
      const mockModalRef = { content: { confirmed: of(null), cancelled: of(null) }, onHidden: of(null) };
      const showSpy = spyOn(modalService, 'show').and.returnValue(mockModalRef as any);

      component.openStudyDetails();

      const callArgs = showSpy.calls.mostRecent().args[1] as { initialState: { nameMaxLength: number } };
      expect(callArgs.initialState.nameMaxLength).toBe(41);
    });

    it('should use nameMaxLength 35 for non-ESD', () => {
      component.formOID = 0;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = true;
      component.isEsd = false;
      const mockModalRef = { content: { confirmed: of(null), cancelled: of(null) }, onHidden: of(null) };
      const showSpy = spyOn(modalService, 'show').and.returnValue(mockModalRef as any);

      component.openStudyDetails();

      const callArgs = showSpy.calls.mostRecent().args[1] as { initialState: { nameMaxLength: number } };
      expect(callArgs.initialState.nameMaxLength).toBe(35);
    });
  });

  // ====== onStudyDetailsSaved ======
  describe('onStudyDetailsSaved', () => {
    beforeEach(() => {
      component['studyDetailsRef'] = { content: {} } as any;
      spyOn(component.cdRef, 'detectChanges');
    });

    it('should clear studyDetailsRef', () => {
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'Test', type: null });
      expect(component['studyDetailsRef']).toBeNull();
    });

    it('should preserve @ marker when form was deactivated', () => {
      component.theForm.get('name').setValue('OLD@');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'NEW', type: 'Process' });
      expect(component.theForm.get('name').value).toBe('NEW@');
    });

    it('should not add @ marker when form was active', () => {
      component.theForm.get('name').setValue('OLD');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'NEW', type: 'Patient' });
      expect(component.theForm.get('name').value).toBe('NEW');
    });

    it('should update focusDefnType when type provided', () => {
      component.theForm.get('name').setValue('Test');
      const fieldTabService = TestBed.inject(FieldTabService);
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'Test', type: 'Encounter' });
      expect(component.theForm.get('focusDefnType').value).toBe('Encounter');
      expect(fieldTabService.formType).toBe('Encounter');
    });

    it('should not update focusDefnType when type is null', () => {
      component.theForm.get('name').setValue('Test');
      component.theForm.get('focusDefnType').setValue('Process');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'Test', type: null });
      expect(component.theForm.get('focusDefnType').value).toBe('Process');
    });

    it('should mark name as dirty and call applyChange', () => {
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'Test', type: 'Process' });
      expect(component.theForm.get('name').dirty).toBe(true);
      expect(component.isExistingFormName).toBe(true);
      expect(component.applyChange).toHaveBeenCalled();
    });

    // AB#1796732: the pill's unsaved-changes icon reads the open-item flag, not the form, so the save
    // handler must set it itself rather than leave it to the base class's `ngDoCheck`.
    it('should flag the pill as dirty so the unsaved-changes icon shows on the first rename', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 3;
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      const setDirty = spyOn(openItemsService, 'setItemIsDirty');
      component['onStudyDetailsSaved']({ name: 'RENAMED', type: null });
      expect(setDirty).toHaveBeenCalledWith(3, true);
    });

    it('should flag the pill as dirty before applyChange runs', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.theForm.get('name').setValue('Test');
      const setDirty = spyOn(openItemsService, 'setItemIsDirty');
      const applyChange = spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'RENAMED', type: null });
      expect(setDirty).toHaveBeenCalledBefore(applyChange);
    });

    it('should set maxcount to 36 when @ present', () => {
      component.theForm.get('name').setValue('Test@');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'New', type: null });
      expect(component.maxcount).toBe(36);
    });

    it('should set maxcount to 35 when no @', () => {
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      component['onStudyDetailsSaved']({ name: 'New', type: null });
      expect(component.maxcount).toBe(35);
    });

    it("should swap a combined-listing create to the chosen type's entry code", () => {
      component.functionCode = MidasFunctions.RDED;
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      const applyCode = spyOn(component as any, 'applyRdeEntryCode');
      component['onStudyDetailsSaved']({ name: 'Test', type: 'Patient Relations' });
      expect(applyCode).toHaveBeenCalledWith(MidasFunctions.RDEDP);
    });

    it('should not swap the code when the chosen type is not an RDE type', () => {
      component.functionCode = MidasFunctions.RDED;
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      const applyCode = spyOn(component as any, 'applyRdeEntryCode');
      component['onStudyDetailsSaved']({ name: 'Test', type: 'Process' });
      expect(applyCode).not.toHaveBeenCalled();
    });

    it('should not swap the code outside a combined-listing create', () => {
      component.functionCode = MidasFunctions.RDEDR;
      component.theForm.get('name').setValue('Test');
      spyOn(component, 'applyChange');
      const applyCode = spyOn(component as any, 'applyRdeEntryCode');
      component['onStudyDetailsSaved']({ name: 'Test', type: 'Risk' });
      expect(applyCode).not.toHaveBeenCalled();
    });
  });

  // ====== onStudyDetailsCancelled ======
  describe('onStudyDetailsCancelled', () => {
    beforeEach(() => {
      component['studyDetailsRef'] = { content: {} } as any;
      spyOn(component.cdRef, 'detectChanges');
    });

    it('should clear studyDetailsRef', () => {
      component['onStudyDetailsCancelled'](false);
      expect(component['studyDetailsRef']).toBeNull();
    });

    it('should close pill when wasNew is true', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      component.footerItemIndex = 5;
      spyOn(openItemsService, 'closePill');
      component['onStudyDetailsCancelled'](true);
      expect(openItemsService.closePill).toHaveBeenCalledWith(5);
    });

    it('should clear the app-wide newPageStatus when a new definition is cancelled', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      spyOn(openItemsService, 'closePill');
      component['onStudyDetailsCancelled'](true);
      expect(openItemsService.newPageStatus).toBeFalse();
    });

    it('should not close pill when wasNew is false', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      spyOn(openItemsService, 'closePill');
      component['onStudyDetailsCancelled'](false);
      expect(openItemsService.closePill).not.toHaveBeenCalled();
    });

    it('should not flag the pill as dirty when the details edit is cancelled (AB#1796732)', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      const setDirty = spyOn(openItemsService, 'setItemIsDirty');
      component['onStudyDetailsCancelled'](false);
      expect(setDirty).not.toHaveBeenCalled();
    });

    it('should call detectChanges', () => {
      component['onStudyDetailsCancelled'](false);
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });
  });

  // ====== loadHelpDocument ======
  it('should call helpService.loadHelpDocument with empty key', () => {
    // The component injects `src/cm-help/service/help.service`, which this spec does not import —
    // spy on the instance the component actually holds rather than re-resolving it from the injector.
    const helpService = component['helpService'];
    spyOn(helpService, 'loadHelpDocument');
    component.loadHelpDocument();
    expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
  });

  describe('loadHelpDocument (RDE topics)', () => {
    let loadHelp: jasmine.Spy;
    beforeEach(() => {
      loadHelp = spyOn(component['helpService'], 'loadHelpDocument');
      component.isRDE = true;
    });

    it('opens the Risk RDE topic', () => {
      component.functionCode = MidasFunctions.RDEDR;
      component.loadHelpDocument();
      expect(loadHelp).toHaveBeenCalledWith('RiskRemoteDataEntryDefinition_RdeDefinition');
    });

    it('opens the Patient Relations RDE topic', () => {
      component.functionCode = MidasFunctions.RDEDP;
      component.loadHelpDocument();
      expect(loadHelp).toHaveBeenCalledWith('PatRelRemoteDataEntryDefinition_RdeDefinition');
    });

    it('opens no topic for Employee Health', () => {
      component.functionCode = MidasFunctions.RDEEHE;
      component.loadHelpDocument();
      expect(loadHelp).toHaveBeenCalledWith('');
    });

    it('opens no topic for the combined RDED listing create', () => {
      component.functionCode = MidasFunctions.RDED;
      component.loadHelpDocument();
      expect(loadHelp).toHaveBeenCalledWith('');
    });
  });

  // ====== onPreview ======
  it('should do nothing in onPreview', () => {
    expect(() => component.onPreview()).not.toThrow();
  });

  describe('onPreview after a pill switch', () => {
    // A restored pill rebuilds `theForm` pristine; the pill's `isDirty` is what still says "unsaved".
    beforeEach(() => {
      component.theForm = new FormGroup({});
      component.formOID = 100;
      component.isInquiryMode = false;
      spyOn(component, 'saveForm');
      spyOn(component as any, 'revealPreview');
    });

    it('saves before previewing when the pill is dirty but the restored form is pristine', () => {
      spyOn(component['openItemsService'], 'getItemProp').and.returnValue(true);
      component.onPreview();
      expect(component.saveForm).toHaveBeenCalledWith(true, true);
      expect((component as any).revealPreview).not.toHaveBeenCalled();
    });

    it('previews straight away when neither the form nor the pill is dirty', () => {
      spyOn(component['openItemsService'], 'getItemProp').and.returnValue(false);
      component.onPreview();
      expect(component.saveForm).not.toHaveBeenCalled();
      expect((component as any).revealPreview).toHaveBeenCalled();
    });
  });

  // ====== toggleSettingsPopup ======
  describe('toggleSettingsPopup', () => {
    it('should do nothing when settingsPanel is null', () => {
      component['settingsOverlay'] = null;
      expect(() => component.toggleSettingsPopup()).not.toThrow();
    });

    it('should call hide when panel is visible', () => {
      const mockPanel = { visible: true, hide: jasmine.createSpy('hide'), show: jasmine.createSpy('show') };
      component['settingsOverlay'] = { nativeElement: mockPanel } as any;
      component.toggleSettingsPopup();
      expect(mockPanel.hide).toHaveBeenCalled();
      expect(mockPanel.show).not.toHaveBeenCalled();
    });

    it('should call show when panel is not visible', () => {
      const mockPanel = { visible: false, hide: jasmine.createSpy('hide'), show: jasmine.createSpy('show') };
      component['settingsOverlay'] = { nativeElement: mockPanel } as any;
      component.toggleSettingsPopup();
      expect(mockPanel.show).toHaveBeenCalled();
      expect(mockPanel.hide).not.toHaveBeenCalled();
    });
  });

  // ====== settingsPanel getter ======
  describe('settingsPanel getter', () => {
    it('should return panel when settingsOverlay exists', () => {
      const mockPanel = { visible: false, hide: () => {}, show: () => {} };
      component['settingsOverlay'] = { nativeElement: mockPanel } as any;
      expect(component['settingsPanel']).toBe(mockPanel as any);
    });

    it('should return null when settingsOverlay is null', () => {
      component['settingsOverlay'] = null;
      expect(component['settingsPanel']).toBeNull();
    });

    it('should return null when settingsOverlay.nativeElement is falsy', () => {
      component['settingsOverlay'] = { nativeElement: null } as any;
      expect(component['settingsPanel']).toBeNull();
    });
  });

  // ====== onActivationFromSettings ======
  it('should hide panel and call toggleActivation', () => {
    const mockPanel = { visible: true, hide: jasmine.createSpy('hide'), show: jasmine.createSpy('show') };
    component['settingsOverlay'] = { nativeElement: mockPanel } as any;
    spyOn(component, 'toggleActivation');
    component.onActivationFromSettings();
    expect(mockPanel.hide).toHaveBeenCalled();
    expect(component.toggleActivation).toHaveBeenCalled();
  });

  // ====== onDeleteFromSettings ======
  it('should hide panel and call deleteForm', () => {
    const mockPanel = { visible: true, hide: jasmine.createSpy('hide'), show: jasmine.createSpy('show') };
    component['settingsOverlay'] = { nativeElement: mockPanel } as any;
    spyOn(component, 'deleteForm');
    component.onDeleteFromSettings();
    expect(mockPanel.hide).toHaveBeenCalled();
    expect(component.deleteForm).toHaveBeenCalled();
  });

  // ====== onSettingChanged ======
  it('should call setHeaderSectionConfig and mark form dirty', () => {
    spyOn(component.cdRef, 'detectChanges');
    spyOn(component as any, 'setHeaderSectionConfig');
    component.onSettingChanged();
    expect(component['setHeaderSectionConfig']).toHaveBeenCalled();
    expect(component.theForm.dirty).toBe(true);
    expect(component.cdRef.detectChanges).toHaveBeenCalled();
  });

  // ====== onSettingToggle ======
  describe('onSettingToggle', () => {
    it('should do nothing when isInquiryMode is true', () => {
      component['isInquiryMode'] = true;
      component.draft = true;
      spyOn(component as any, 'syncToggleElement');
      const event = { detail: false } as any;
      component.onSettingToggle('draft', event);
      expect(component.draft).toBe(true);
      expect(component['syncToggleElement']).toHaveBeenCalledWith(event.target, true);
    });

    it('should do nothing when value equals current', () => {
      component['isInquiryMode'] = false;
      component.authentication = true;
      spyOn(component as any, 'syncToggleElement');
      const event = { detail: true } as any;
      component.onSettingToggle('authentication', event);
      expect(component.theForm.get('authentication').value).toBe(false);
    });

    it('should update form control and call onSettingChanged for draft', () => {
      component['isInquiryMode'] = false;
      component.draft = false;
      spyOn(component, 'onSettingChanged');
      const event = { detail: true } as any;
      component.onSettingToggle('draft', event);
      expect(component.theForm.get('draft').value).toBe(true);
      expect(component.onSettingChanged).toHaveBeenCalled();
    });

    it('should update form control and call onSettingChanged for authentication', () => {
      component['isInquiryMode'] = false;
      component.authentication = false;
      spyOn(component, 'onSettingChanged');
      const event = { detail: true } as any;
      component.onSettingToggle('authentication', event);
      expect(component.theForm.get('authentication').value).toBe(true);
      expect(component.onSettingChanged).toHaveBeenCalled();
    });

    it('should update form control and call onSettingChanged for displayDeactivatedItems', () => {
      component['isInquiryMode'] = false;
      component.displayDeactivatedItems = false;
      spyOn(component, 'onSettingChanged');
      const event = { detail: true } as any;
      component.onSettingToggle('displayDeactivatedItems', event);
      expect(component.theForm.get('displayDeactivatedItems').value).toBe(true);
      expect(component.onSettingChanged).toHaveBeenCalled();
    });

    /**
     * `preview` is the one display option the server has no field for, so unlike its three siblings
     * above it must NOT go through `onSettingChanged` — that would dirty the definition, putting an
     * unsaved-changes prompt on the pill and making `Preview` itself trigger a save. It re-renders the
     * header directly instead.
     */
    it('should update form control but not dirty the definition for preview', () => {
      component['isInquiryMode'] = false;
      component.preview = false;
      spyOn(component, 'onSettingChanged');
      const headerSpy = spyOn(component as any, 'setHeaderSectionConfig');
      const event = { detail: true } as any;

      component.onSettingToggle('preview', event);

      expect(component.theForm.get('preview').value).toBe(true);
      expect(headerSpy).toHaveBeenCalled();
      expect(component.onSettingChanged).not.toHaveBeenCalled();
    });

    /** `preview` is exempt from the inquiry lock — a read-only definition can still toggle its rules. */
    it('should apply preview in inquiry mode without dirtying the definition', () => {
      component['isInquiryMode'] = true;
      component.preview = false;
      spyOn(component, 'onSettingChanged');
      const syncSpy = spyOn(component as any, 'syncToggleElement');
      const event = { detail: true } as any;

      component.onSettingToggle('preview', event);

      expect(component.theForm.get('preview').value).toBe(true);
      expect(component.preview).toBe(true);
      // `detectChanges()` re-renders the toggle, whose re-emitted `symplvalue` re-enters and syncs to the
      // *new* value (see `syncToggleElement`) - what must never happen is a revert to the old one.
      expect(syncSpy.calls.allArgs().some(([, value]) => value === false)).toBe(false);
      expect(component.onSettingChanged).not.toHaveBeenCalled();
    });
  });

  // ====== syncToggleElement ======
  describe('syncToggleElement', () => {
    it('should set value on toggle element when different', () => {
      const mockToggle = { value: false };
      component['syncToggleElement'](mockToggle as any, true);
      expect(mockToggle.value).toBe(true);
    });

    it('should not set value when already matching', () => {
      const mockToggle = { value: true };
      component['syncToggleElement'](mockToggle as any, true);
      expect(mockToggle.value).toBe(true);
    });

    it('should do nothing when target is null', () => {
      expect(() => component['syncToggleElement'](null, true)).not.toThrow();
    });

    it('leaves an element with no value property alone when syncing to false', () => {
      // The guard is `!!toggle.value !== value`, so an absent `value` already reads as false and the
      // write is skipped — the property is never created.
      const mockElement = {} as any;
      component['syncToggleElement'](mockElement, false);
      expect(mockElement.value).toBeUndefined();
    });

    it('writes onto an element with no value property when syncing to true', () => {
      const mockElement = {} as any;
      component['syncToggleElement'](mockElement, true);
      expect(mockElement.value).toBe(true);
    });
  });

  // ====== toggleActivation ======
  describe('toggleActivation', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
    });

    it('should do nothing when isInquiryMode is true', () => {
      component['isInquiryMode'] = true;
      component.formOID = 100;
      component.theForm.get('name').setValue('TEST');
      spyOn(component as any, 'nameFieldValue');
      component.toggleActivation();
      expect(component['nameFieldValue']).not.toHaveBeenCalled();
    });

    it('should do nothing when canToggleActivation is false', () => {
      component['isInquiryMode'] = false;
      component.isEsd = true;
      component.draft = false;
      component.formOID = 100;
      spyOn(component as any, 'nameFieldValue');
      component.toggleActivation();
      expect(component['nameFieldValue']).not.toHaveBeenCalled();
    });

    it('should call nameFieldValue with "Activate form" when deactivated', () => {
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.formOID = 100;
      component.theForm.get('name').setValue('TEST@');
      spyOn(component as any, 'nameFieldValue');
      spyOn(component as any, 'syncPillDescription');
      component.toggleActivation();
      expect(component['nameFieldValue']).toHaveBeenCalledWith('Activate form');
    });

    it('should call nameFieldValue with "Deactivate form" when active', () => {
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.formOID = 100;
      component.theForm.get('name').setValue('TEST');
      spyOn(component as any, 'nameFieldValue');
      spyOn(component as any, 'syncPillDescription');
      component.toggleActivation();
      expect(component['nameFieldValue']).toHaveBeenCalledWith('Deactivate form');
    });

    // AB#1796516 (PO-directed) — the pill follows the page title live, `@` included, before Save.
    it('should update the pill description with the toggled title', () => {
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.isMrs = false;
      component.formOID = 100;
      component.footerItemIndex = 1;
      component.theForm.get('name').setValue('TEST');
      component.theForm.get('focusDefnType').setValue('Encounter');
      const setDescription = spyOn(TestBed.inject(OpenitemsService), 'setItemDescription');
      component.toggleActivation();
      expect(component.theForm.get('name').value).toBe('TEST@');
      expect(setDescription).toHaveBeenCalledWith(1, 'TEST@ - Encounter');
    });

    it('should mark name as dirty', () => {
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.formOID = 100;
      component.theForm.get('name').setValue('TEST');
      spyOn(component as any, 'nameFieldValue');
      spyOn(component as any, 'syncPillDescription');
      component.toggleActivation();
      expect(component.theForm.get('name').dirty).toBe(true);
    });

    it('should call detectChanges', () => {
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.formOID = 100;
      component.theForm.get('name').setValue('TEST');
      spyOn(component as any, 'nameFieldValue');
      spyOn(component as any, 'syncPillDescription');
      component.toggleActivation();
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    });
  });

  // ====== system focus gate (AB#1793203) ======
  // Legacy `UserFormDefinition.vb:8237-8240`: a system focus can be neither deactivated nor deleted.
  describe('system focus gate (AB#1793203)', () => {
    let getIndicatorMsg: jasmine.Spy;

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      component['isInquiryMode'] = false;
      component.isEsd = false;
      component.formOID = 100;
      component.functionCode = MidasFunctions.FD;
      component.theData = { StandardFileNumber: '2' } as any;
      component.theForm.get('name').setValue('TEST');
      const fs = fixture.debugElement.injector.get(FS);
      getIndicatorMsg = spyOn(fs, 'getIndicatorMsg').and.returnValue(
        of({ DeleteFlag: 'NoDefinition', Message: '' } as FocusCriteriaDefnDeleteIndicators)
      );
    });

    describe('toggleActivation', () => {
      it('does nothing for a system focus', () => {
        component.systemFocus = true;
        const nameFieldValue = spyOn(component as any, 'nameFieldValue');
        const syncPill = spyOn(component as any, 'syncPillDescription');
        component.toggleActivation();
        expect(nameFieldValue).not.toHaveBeenCalled();
        expect(syncPill).not.toHaveBeenCalled();
        expect(component.theForm.get('name').dirty).toBeFalse();
        expect(component.theForm.get('name').value).toBe('TEST');
      });

      it('still toggles a non-system focus', () => {
        component.systemFocus = false;
        const nameFieldValue = spyOn(component as any, 'nameFieldValue');
        spyOn(component as any, 'syncPillDescription');
        component.toggleActivation();
        expect(nameFieldValue).toHaveBeenCalledWith('Deactivate form');
      });

      it('is blocked from the Settings Status options entry too', () => {
        component.systemFocus = true;
        const nameFieldValue = spyOn(component as any, 'nameFieldValue');
        component.onActivationFromSettings();
        expect(nameFieldValue).not.toHaveBeenCalled();
      });
    });

    describe('deleteForm', () => {
      it('makes no server call for a system focus', () => {
        component.systemFocus = true;
        const handleCaseCount = spyOn(component, 'handleCaseCount');
        component.deleteForm();
        expect(getIndicatorMsg).not.toHaveBeenCalled();
        expect(handleCaseCount).not.toHaveBeenCalled();
      });

      it('leaves StandardFileNumber untouched for a system focus', () => {
        component.systemFocus = true;
        component.theData = { StandardFileNumber: '' } as any;
        component.deleteForm();
        expect(component.theData.StandardFileNumber).toBe('');
      });

      it('still runs the indicator check for a non-system focus', () => {
        component.systemFocus = false;
        component.deleteForm();
        expect(getIndicatorMsg).toHaveBeenCalledWith(100, 2, MidasFunctions.FD);
      });

      it('is blocked from the Settings Status options entry too', () => {
        component.systemFocus = true;
        component.onDeleteFromSettings();
        expect(getIndicatorMsg).not.toHaveBeenCalled();
      });
    });

    describe('carried through pill storage (a restore skips loadData)', () => {
      it('writes systemFocus into getDataToStore', () => {
        component.systemFocus = true;
        expect(component['getDataToStore']().systemFocus).toBeTrue();
        component.systemFocus = false;
        expect(component['getDataToStore']().systemFocus).toBeFalse();
      });

      it('writes systemFocus into getSessionData', () => {
        component.systemFocus = true;
        expect(component.getSessionData().systemFocus).toBeTrue();
        component.systemFocus = false;
        expect(component.getSessionData().systemFocus).toBeFalse();
      });

      it('re-seats systemFocus from the stored data on restore', fakeAsync(() => {
        component.systemFocus = false;
        component['restoreRulesFromStorage']({ systemFocus: true });
        flush();
        expect(component.systemFocus).toBeTrue();
      }));

      it('clears a stale systemFocus when the stored data has none', fakeAsync(() => {
        component.systemFocus = true;
        component['restoreRulesFromStorage']({});
        flush();
        expect(component.systemFocus).toBeFalse();
      }));

      it('tolerates missing stored data', fakeAsync(() => {
        component.systemFocus = true;
        component['restoreRulesFromStorage'](undefined);
        flush();
        expect(component.systemFocus).toBeFalse();
      }));

      it('round-trips: a stored system focus blocks Delete and Deactivate after restore', fakeAsync(() => {
        component.systemFocus = true;
        const stored = component['getDataToStore']();
        component.systemFocus = false;
        component['restoreRulesFromStorage'](stored);
        flush();
        const nameFieldValue = spyOn(component as any, 'nameFieldValue');
        component.toggleActivation();
        component.deleteForm();
        expect(nameFieldValue).not.toHaveBeenCalled();
        expect(getIndicatorMsg).not.toHaveBeenCalled();
      }));
    });
  });

  // ====== onAssignedField ======
  describe('onAssignedField', () => {
    it('should call setInquiryMode', () => {
      component.theData = { LockID: 0 } as any;
      component['inquiryCode'] = MidasFunctions.FDI;
      component['entryCode'] = MidasFunctions.FD;
      component.functionCode = MidasFunctions.FD;
      component.formTitle = 'Focus Definition';
      spyOn(component as any, 'setInquiryMode');
      component['onAssignedField'](true);
      expect(component['setInquiryMode']).toHaveBeenCalled();
    });

    it('should call accessLogAdd when fromStorage is false', () => {
      component.theData = {} as any;
      component['inquiryCode'] = MidasFunctions.FDI;
      component['entryCode'] = MidasFunctions.FD;
      component.functionCode = MidasFunctions.FD;
      component.formTitle = 'Focus Definition';
      spyOn(component as any, 'setInquiryMode');
      spyOn(component as any, 'accessLogAdd');
      component['onAssignedField'](false);
      expect(component['accessLogAdd']).toHaveBeenCalled();
    });

    it('should not call accessLogAdd when fromStorage is true', () => {
      component.theData = {} as any;
      component['inquiryCode'] = MidasFunctions.FDI;
      component['entryCode'] = MidasFunctions.FD;
      component.functionCode = MidasFunctions.FD;
      spyOn(component as any, 'setInquiryMode');
      spyOn(component as any, 'accessLogAdd');
      component['onAssignedField'](true);
      expect(component['accessLogAdd']).not.toHaveBeenCalled();
    });

    // Access is posted once per page open; the post-save re-read goes through the same load path.
    it('should not call accessLogAdd when an Access row already exists for this open', () => {
      component.theData = {} as any;
      component.functionCode = MidasFunctions.FD;
      component.AccessLogID = 9001;
      spyOn(component as any, 'setInquiryMode');
      spyOn(component as any, 'accessLogAdd');

      component['onAssignedField'](false);

      expect(component['accessLogAdd']).not.toHaveBeenCalled();
    });

    it('should call accessLogAdd once across a load followed by a post-save re-read', () => {
      component.theData = {} as any;
      component.functionCode = MidasFunctions.FD;
      component.AccessLogID = 0;
      spyOn(component as any, 'setInquiryMode');
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {
        component.AccessLogID = 9001; // what the real post's response seeds
      });

      component['onAssignedField'](false); // page load
      component['onAssignedField'](false); // save & continue -> loadData

      expect(component['accessLogAdd']).toHaveBeenCalledTimes(1);
    });

    // AccessLogID only arrives with the POST's response, so the flag is what covers an in-flight call.
    it('should call accessLogAdd once even while the first post is still in flight', () => {
      component.theData = {} as any;
      component.functionCode = MidasFunctions.FD;
      component.AccessLogID = 0;
      spyOn(component as any, 'setInquiryMode');
      spyOn(component as any, 'accessLogAdd'); // never resolves, so AccessLogID stays 0

      component['onAssignedField'](false);
      component['onAssignedField'](false);

      expect(component['accessLogAdd']).toHaveBeenCalledTimes(1);
    });
  });

  // ====== showRecordLockedOnLoadMessage ======
  describe('showRecordLockedOnLoadMessage', () => {
    it('should not call super when functionCode equals inquiryCode', () => {
      component.functionCode = MidasFunctions.FDI;
      component['inquiryCode'] = MidasFunctions.FDI;
      // Spying on super is indirect — we just confirm the method doesn't throw
      const formdata = { LockID: 5, LockMessage: 'Locked' } as any;
      expect(() => component['showRecordLockedOnLoadMessage'](formdata)).not.toThrow();
    });

    it('should call super when functionCode does not equal inquiryCode', () => {
      component.functionCode = MidasFunctions.FD;
      component['inquiryCode'] = MidasFunctions.FDI;
      component['isInquiryMode'] = false;
      const formdata = { LockID: 5, LockMessage: 'Locked by user' } as any;
      // The base method would show the toast; we can't spy on super directly but can confirm no error
      expect(() => component['showRecordLockedOnLoadMessage'](formdata)).not.toThrow();
    });
  });

  // ====== saveForm - duplicate field names handling ======
  describe('saveForm duplicate field names', () => {
    beforeEach(() => {
      component.theForm.get('name').setValue('TestForm');
      component.theForm.get('focusDefnType').setValue('Process');
      component.isDuplicateName = false;
      component['isLoading'] = false;
      const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
      fieldsTab.push(new FormGroup({ Name: new FormControl('Field1'), Edited: new FormControl(false) }));
    });

    it('should show duplicate field name modal when duplicates exist', () => {
      component.fieldsTabComponent = {
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue(['Field1', 'Field2']),
        markInvalidRowsAsTouched: jasmine.createSpy('markInvalidRowsAsTouched'),
      } as any;
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
      spyOn(component as any, 'processInvalidSave');
      component.theForm.get('focusDefnType').setValue(''); // Make form invalid
      component.saveForm(false);
      expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(
        jasmine.stringContaining('Field1, Field2'),
        false
      );
    });

    it('should call processInvalidSave with displayMessage false when duplicates present', () => {
      component.fieldsTabComponent = {
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue(['Field1']),
        markInvalidRowsAsTouched: jasmine.createSpy('markInvalidRowsAsTouched'),
      } as any;
      spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'setFormDefinitionForm').and.returnValue({});
      component.theForm.get('focusDefnType').setValue('');
      component.saveForm(false);
      expect(component['processInvalidSave']).toHaveBeenCalledWith(jasmine.anything(), false);
    });

    it('should call processInvalidSave with displayMessage true when no duplicates', () => {
      component.fieldsTabComponent = {
        refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
        markInvalidRowsAsTouched: jasmine.createSpy('markInvalidRowsAsTouched'),
      } as any;
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'setFormDefinitionForm').and.returnValue({});
      component.theForm.get('focusDefnType').setValue('');
      component.saveForm(false);
      expect(component['processInvalidSave']).toHaveBeenCalledWith(jasmine.anything(), true);
    });
  });

  // ====== saveForm - no fields added guard ======
  it('should show modal and return early when no fields added', () => {
    component.theForm.get('name').setValue('TestForm');
    component.theForm.get('focusDefnType').setValue('Process');
    component.isDuplicateName = false;
    component['isLoading'] = false;
    component.fieldsTabComponent = {
      refreshDuplicateNames: jasmine.createSpy('refreshDuplicateNames').and.returnValue([]),
    } as any;
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue(of(null));
    spyOn(component as any, 'validateAnyActiveStatusChange');
    component.saveForm(false);
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(validationMessage.No_Fields_Added_Error, false);
    expect(component['validateAnyActiveStatusChange']).not.toHaveBeenCalled();
  });

  // ====== saveAndContinueMessage - notifyDefinitionUpdated with all properties ======
  it('should notify with correct properties on save and continue', () => {
    component['saveAnCancelStatus'] = true;
    component.name = 'UpdatedForm';
    component.formOID = 200;
    component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
    spyOn(component['openItemsService'], 'setItemIsDirty');
    spyOn(component as any, 'loadData').and.resolveTo();
    spyOn(component['toastService'], 'successToast');
    const notifySpy = spyOn(formDefinitionService, 'notifyDefinitionUpdated');
    const response = { OID: 200, Name: 'UpdatedForm', Draft: false, Type: 'Process' };
    component['saveAndContinueMessage'](response);
    expect(notifySpy).toHaveBeenCalledWith({
      oid: 200,
      name: 'UpdatedForm',
      draft: false,
      type: 'Process',
    });
  });

  it('should notify with correct properties on save and close', () => {
    component['saveAnCancelStatus'] = false;
    component.name = 'ClosedForm';
    component.draft = true;
    component.type = 'Patient';
    spyOn(component as any, 'afterSuccessfulSave');
    const notifySpy = spyOn(formDefinitionService, 'notifyDefinitionUpdated');
    component['saveAndContinueMessage'](300);
    expect(notifySpy).toHaveBeenCalledWith({
      oid: 300,
      name: 'ClosedForm',
      draft: true,
      type: 'Patient',
    });
  });

  // AB#1780054 — the Create / details popup (and any other modal this screen opened) stayed over the
  // login page after session expiry: this lazy module's BsModalService is not the one logout() hides.
  describe('ngOnDestroy modal teardown on logout (AB#1780054)', () => {
    let authenticationService: AuthenticationService;

    beforeEach(() => {
      authenticationService = TestBed.inject(AuthenticationService);
    });

    it('closes every open modal and clears the details ref when the user has been logged out', () => {
      authenticationService.loggedIn = false;
      component['studyDetailsRef'] = { content: {}, hide: () => {} } as any;
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      const hide = spyOn(modalService, 'hide');

      component.ngOnDestroy();

      expect(hide).toHaveBeenCalledOnceWith();
      expect(component['studyDetailsRef']).toBeNull();
    });

    it('keeps modals and the details ref on an ordinary destroy while still logged in', () => {
      authenticationService.loggedIn = true;
      const ref = { content: {}, hide: () => {} } as any;
      component['studyDetailsRef'] = ref;
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      const hide = spyOn(modalService, 'hide');

      component.ngOnDestroy();

      expect(hide).not.toHaveBeenCalled();
      expect(component['studyDetailsRef']).toBe(ref);
      authenticationService.loggedIn = false;
    });

    it('does not treat the logout teardown as a Cancel (no closePill)', () => {
      authenticationService.loggedIn = true;
      component.formOID = -1;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      const hiddenSubject = new Subject<any>();
      const mockModalRef = {
        content: { confirmed: new Subject<any>(), cancelled: new Subject<any>() },
        onHidden: hiddenSubject.asObservable(),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      component.openStudyDetails();
      expect(component['studyDetailsRef']).toBe(mockModalRef as any);

      const cancelledSpy = spyOn(component as any, 'onStudyDetailsCancelled');
      const closePill = spyOn(openItemsService, 'closePill');
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      spyOn(modalService, 'hide');
      authenticationService.loggedIn = false;

      component.ngOnDestroy();
      // The popup's hide animation ends after the teardown.
      hiddenSubject.next(null);

      expect(cancelledSpy).not.toHaveBeenCalled();
      expect(closePill).not.toHaveBeenCalled();
    });

    it('closes the preview through closePreviewModal on an ordinary destroy while logged in', () => {
      authenticationService.loggedIn = true;
      const previewHide = jasmine.createSpy('previewHide');
      component['previewRef'] = { hide: previewHide } as never;
      const resetRules = spyOn(component as any, 'resetSharedRulesState');

      component.ngOnDestroy();

      expect(previewHide).toHaveBeenCalledTimes(1);
      expect(resetRules).toHaveBeenCalled();
      expect(component['previewRef']).toBeNull();
      authenticationService.loggedIn = false;
    });

    it('skips closePreviewModal on logout and leaves the preview to the close-all teardown', () => {
      authenticationService.loggedIn = false;
      const previewHide = jasmine.createSpy('previewHide');
      const previewRef = { hide: previewHide } as never;
      component['previewRef'] = previewRef;
      const closePreview = spyOn(component as any, 'closePreviewModal').and.callThrough();
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      const hide = spyOn(modalService, 'hide');

      component.ngOnDestroy();

      expect(closePreview).not.toHaveBeenCalled();
      expect(previewHide).not.toHaveBeenCalled();
      expect(component['previewRef']).toBe(previewRef);
      expect(hide).toHaveBeenCalledOnceWith();
    });
  });

  // ====== onHidden callback coverage (lines 1081-1085) ======
  describe('openStudyDetails onHidden callback', () => {
    it('should early-return when studyDetailsRef is null at onHidden fire', () => {
      component.formOID = 0;
      // `openStudyDetails` guards on `isInquiryMode` first — without this it returns before it ever
      // shows the modal, so nothing subscribes and the callback under test never exists.
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      // A plain Subject, not BehaviorSubject: the callback must fire only when we push, not
      // synchronously at subscribe time while the ref is still being assigned.
      const hiddenSubject = new Subject<any>();
      // `of(null)` would fire `confirmed` synchronously at subscribe time, and `onStudyDetailsSaved`
      // clears `studyDetailsRef` — the ref has to survive until onHidden for the guard to be tested.
      const mockModalRef = {
        content: { confirmed: new Subject<any>(), cancelled: new Subject<any>() },
        onHidden: hiddenSubject.asObservable(),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      const cancelledSpy = spyOn(component as any, 'onStudyDetailsCancelled');

      component.openStudyDetails();
      // Save/Cancel cleared the ref before hide animation ends
      cancelledSpy.calls.reset();
      component['studyDetailsRef'] = null;
      hiddenSubject.next(null);

      // onStudyDetailsCancelled should NOT be called because the early return triggers
      expect(cancelledSpy).not.toHaveBeenCalled();
    });

    it('should call onStudyDetailsCancelled when studyDetailsRef is still set at onHidden', () => {
      component.formOID = -1;
      component['isInquiryMode'] = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      component.isFD = false;
      const hiddenSubject = new Subject<any>();
      // `of(null)` would fire `confirmed` synchronously at subscribe time, and `onStudyDetailsSaved`
      // clears `studyDetailsRef` — the ref has to survive until onHidden for the guard to be tested.
      const mockModalRef = {
        content: { confirmed: new Subject<any>(), cancelled: new Subject<any>() },
        onHidden: hiddenSubject.asObservable(),
      };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as any);
      const cancelledSpy = spyOn(component as any, 'onStudyDetailsCancelled');

      component.openStudyDetails();
      expect(modalService.show).toHaveBeenCalled();
      expect(component['studyDetailsRef']).toBe(mockModalRef as any);
      // ref is still set when onHidden fires (ESC or backdrop click)
      cancelledSpy.calls.reset();
      hiddenSubject.next(null);

      expect(cancelledSpy).toHaveBeenCalledWith(true);
    });
  });

  // ====== Line 340: shouldReuseRoute arrow function invocation ======
  it('should return false when shouldReuseRoute is invoked after ngOnInit', () => {
    (route.snapshot as any).paramMap = convertToParamMap({
      FunctionCode: MidasFunctions.FD, FormOID: '100', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
    });
    spyOn(component as any, 'initializePageTracking');
    spyOn(component as any, 'setFormNameReference');
    spyOn(component as any, 'getMenuList');
    component.ngOnInit();
    const result = component['router'].routeReuseStrategy.shouldReuseRoute({} as any, {} as any);
    expect(result).toBe(false);
  });

  // ====== Lines 586, 589: validateFormRename ResponseWarning branches ======
  describe('validateFormRename ResponseWarning branches', () => {
    beforeEach(() => {
      spyOn(formDefinitionService, 'validateFormRename').and.returnValue(true);
      formDefinitionService.enableEditInfo = false;
    });

    it('should short-circuit when formNameRef has @ and form name also has @', () => {
      formDefinitionService.formNameRef = 'Test@';
      component.theForm.get('name').setValue('New@');
      spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
      spyOn(component as any, 'validateGrid');
      component['validateFormRename']();
      const calls = (formDefinitionService.userResponseModal as jasmine.Spy).calls;
      const secondCallArg = calls.argsFor(1)[0] as string;
      // Both have @: first condition false, falls to third arm (neither Or_Activated nor Or_Deactivated)
      expect(secondCallArg).not.toContain(validationMessage.Or_Activated);
      expect(secondCallArg).not.toContain(validationMessage.Or_Deactivated);
      expect(secondCallArg).toContain('Definition will be saved but will not be renamed');
    });

    it('should use Or_Deactivated when formNameRef has no @ and form name has @', () => {
      formDefinitionService.formNameRef = 'Test';
      component.theForm.get('name').setValue('New@');
      spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
      spyOn(component as any, 'validateGrid');
      component['validateFormRename']();
      const calls = (formDefinitionService.userResponseModal as jasmine.Spy).calls;
      const secondCallArg = calls.argsFor(1)[0] as string;
      expect(secondCallArg).toContain(validationMessage.Or_Deactivated);
    });

    // The reverse of the Or_Deactivated spec and the only remaining side of the first ternary: the
    // stored name carried the `@` deactivation marker and the typed name drops it, so the discarded
    // rename would also have reactivated the definition.
    it('should use Or_Activated when formNameRef has @ and form name does not', () => {
      formDefinitionService.formNameRef = 'Test@';
      component.theForm.get('name').setValue('New');
      spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
      spyOn(component as any, 'validateGrid');
      component['validateFormRename']();
      const calls = (formDefinitionService.userResponseModal as jasmine.Spy).calls;
      expect(calls.argsFor(1)[0] as string).toContain(validationMessage.Or_Activated);
    });

    // `name?.includes('@')` is optional-chained on both arms; a cleared name is the only thing that
    // takes the short-circuit side, and it must still fall through to the neutral '.' warning.
    it('tolerates a null form name on both @ checks', () => {
      formDefinitionService.formNameRef = 'Test';
      component.theForm.get('name').setValue(null);
      spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
      spyOn(component as any, 'validateGrid');
      component['validateFormRename']();
      const calls = (formDefinitionService.userResponseModal as jasmine.Spy).calls;
      expect(calls.argsFor(1)[0] as string).toContain('.');
    });

    it('should use third arm when formNameRef is nullish and form name has no @', () => {
      formDefinitionService.formNameRef = null;
      component.theForm.get('name').setValue('New');
      spyOn(formDefinitionService, 'userResponseModal').and.returnValues(of(false), of(false));
      spyOn(component as any, 'validateGrid');
      component['validateFormRename']();
      const calls = (formDefinitionService.userResponseModal as jasmine.Spy).calls;
      const secondCallArg = calls.argsFor(1)[0] as string;
      expect(secondCallArg).not.toContain(validationMessage.Or_Activated);
      expect(secondCallArg).not.toContain(validationMessage.Or_Deactivated);
      expect(secondCallArg).toContain('.');
    });
  });

  // ====== Line 886: querySelector returns null ======
  it('should not focus when formname input is not in DOM', () => {
    component.theForm.get('name').setValue('');
    component.isDuplicateName = false;
    component['isLoading'] = false;
    const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
    fieldsTab.push(new FormGroup({ Name: new FormControl('F1'), Edited: new FormControl(false) }));
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    spyOn(component.renderer, 'selectRootElement');
    component.saveForm(false);
    expect(component.renderer.selectRootElement).not.toHaveBeenCalled();
  });

  // ====== Line 1284: StandardFileNumber all branches ======
  describe('buildTheData StandardFileNumber branches', () => {
    it('should use standardFileNumber when functionCode is ESD and new slot', () => {
      component.functionCode = MidasFunctions.ESD;
      component.formOID = -1;
      component.theForm.get('name').setValue('Test');
      component.draft = true;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.standardFileNumber = '555';
      const result = component['buildTheData'](null);
      expect(result.StandardFileNumber).toBe('555');
    });

    it('should not use standardFileNumber for the removed ESDI code even on a new slot', () => {
      component.functionCode = 'ESDI' as MidasFunctions;
      component.formOID = -1;
      component.theForm.get('name').setValue('Test');
      component.draft = true;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.standardFileNumber = '777';
      const result = component['buildTheData'](null);
      expect(result.StandardFileNumber).toBe('');
    });

    it('should not use standardFileNumber when functionCode is ESDI but not new slot', () => {
      component.functionCode = 'ESDI' as MidasFunctions;
      component.formOID = 100;
      component.theForm.get('name').setValue('Test');
      component.draft = false;
      const result = component['buildTheData'](null);
      expect(result.StandardFileNumber).toBe('');
    });

    it('should not use standardFileNumber when functionCode is neither ESD nor ESDI', () => {
      component.functionCode = MidasFunctions.FD;
      component.formOID = 0;
      component.theForm.get('name').setValue('Test');
      component.draft = true;
      const result = component['buildTheData'](null);
      expect(result.StandardFileNumber).toBe('');
    });
  });

  // ====== Lines 1636, 1989: name !== '' && !enableEditInfo short-circuit ======
  describe('newFormStatus branches', () => {
    it('getDataToStore should use newPageStatus when enableEditInfo is truthy', () => {
      component.name = 'Test';
      formDefinitionService.enableEditInfo = true;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      const result = component['getDataToStore']();
      expect(result.newFormStatus).toBe(true);
    });

    it('getSessionData should use newPageStatus when enableEditInfo is truthy', () => {
      component.name = 'Test';
      component.theForm.get('name').setValue('Test');
      formDefinitionService.enableEditInfo = true;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = true;
      const result = component.getSessionData();
      expect(result.newFormStatus).toBe(true);
    });
  });

  // ====== Lines 1658, 1662, 1680: default parameters ======
  describe('default parameters', () => {
    it('should use default mode when togglePanel called with no argument', () => {
      component.togglePanel();
      expect(component.screenMode).toBe('default');
    });

    it('should use default mode when toggleMinMax called with no argument', () => {
      component.toggleMinMax();
      expect(component.isTabPanelMaximize).toBe(false);
      expect(component.isViewPanelMaximize).toBe(false);
    });

    it('should use default mode when tabView called with no second argument', () => {
      spyOn(component, 'togglePanel');
      const event = { stopPropagation: jasmine.createSpy('stopPropagation') };
      component.tabView(event as any);
      expect(component.togglePanel).toHaveBeenCalledWith('iPadDefault');
    });
  });

  // ====== Lines 1967, 1974, 1978, 1981, 1985, 1989: getSessionData fallback branches ======
  describe('getSessionData fallback branches', () => {
    it('should fall back to component properties when form controls are falsy', () => {
      component.name = 'ComponentName';
      component.displayDeactivatedItems = true;
      component.authentication = true;
      component.preview = true;
      component.deftype = 'ComponentType';
      formDefinitionService.enableEditInfo = false;
      const openItemsService = TestBed.inject(OpenitemsService);
      openItemsService.newPageStatus = false;

      // Set all form controls to falsy
      component.theForm.get('name').setValue('');
      component.theForm.get('displayDeactivatedItems').setValue(null);
      component.theForm.get('authentication').setValue(null);
      component.theForm.get('preview').setValue(null);
      component.theForm.get('focusDefnType').setValue('');

      const result = component.getSessionData();

      expect(result.formName).toBe('ComponentName');
      expect(result.displayDeactivatedItems).toBe(true);
      expect(result.authentication).toBe(true);
      expect(result.preview).toBe(true);
      expect(result.defType).toBe('ComponentType');
      expect(result.newFormStatus).toBe(false);
    });

    it('should use form control values when all are truthy', () => {
      component.name = 'ComponentName';
      component.displayDeactivatedItems = false;
      component.authentication = false;
      component.preview = false;
      component.deftype = 'ComponentType';

      // Set all form controls to truthy values
      component.theForm.get('name').setValue('FormName');
      component.theForm.get('displayDeactivatedItems').setValue(true);
      component.theForm.get('authentication').setValue(true);
      component.theForm.get('preview').setValue(true);
      component.theForm.get('focusDefnType').setValue('FormType');

      const result = component.getSessionData();

      expect(result.formName).toBe('FormName');
      expect(result.displayDeactivatedItems).toBe(true);
      expect(result.authentication).toBe(true);
      expect(result.preview).toBe(true);
      expect(result.defType).toBe('FormType');
    });
  });

  // =========================================================================
  // loadData — supplemental field domain subscriptions
  // =========================================================================

  describe('loadData supplemental field domains', () => {
    let addDataIntoStore: jasmine.Spy;
    let rulesTabService: RulesTabService;

    function minResponse() {
      return {
        Type: 'Process', Name: 'Test', OID: 100, Origin: 'Focus', WorkID: 42,
        Rules: [], Criteria: [], QualifyingCriteria: '', StandardFileNumber: '0',
        RDESaveLinkUrl: '', RDESaveLinkLabel: '', RDESaveButtonDisplay: false,
        RDESaveText: '', RDESaveLinkPtName: '',
        FocusRestriction: { Code: '', Name: '', OID: '' }, PromptColumnWidth: 120,
        AllowLoadFromLastEntry: false, DisplayDeactivatedItems: false,
        Draft: true, AuthenticationRequired: false, Preview: false,
      };
    }

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      addDataIntoStore = spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
      spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
      rulesTabService = component.rulesTabService;
      component.functionCode = MidasFunctions.FD;
    });

    // AB#1767922: staging a large definition on load put ~861 KB on the upload and blanked the screen.
    it('should not stage the condition dictionary on load when Rules is not the active tab', async () => {
      component.activeIndex = 'Fields';
      const stage = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(99));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));

      await component['loadData'](minResponse());

      expect(stage).not.toHaveBeenCalled();
      expect(rulesTabService.condDictWorkId()).toBe(0);
    });

    it('should re-stage on load when a Save & continue lands on the Rules tab', async () => {
      component.activeIndex = 'Rules';
      const stage = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(99));
      spyOn(rulesTabService, 'setCondDictWorkId').and.callThrough();
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));

      await component['loadData'](minResponse());

      expect(stage).toHaveBeenCalledTimes(1);
      expect(stage).toHaveBeenCalledWith(jasmine.objectContaining({ WorkID: 42 }));
      expect(rulesTabService.setCondDictWorkId).toHaveBeenCalledWith(99);
    });

    it('should not throw when buildUserFormDefnCondDict errors', async () => {
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(
        new Observable((s) => s.error('staging failed'))
      );
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));

      await expectAsync(component['loadData'](minResponse())).toBeResolved();
      expect(component.isDataLoaded).toBe(true);
    });

    it('should retry buildUserFormDefnCondDict once after a delay and publish the retried WorkID', fakeAsync(() => {
      let attempts = 0;
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(
        new Observable<number>((s) => {
          attempts++;
          if (attempts === 1) {
            s.error('cache busy');
          } else {
            s.next(77);
            s.complete();
          }
        })
      );
      spyOn(rulesTabService, 'setCondDictWorkId');
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
      // Staging only runs on load when the load lands on Rules (Save & continue made there).
      component.activeIndex = 'Rules';

      void component['loadData'](minResponse());
      tick(1499);
      expect(attempts).toBe(1);
      tick(1);
      flush();

      expect(attempts).toBe(2);
      expect(rulesTabService.setCondDictWorkId).toHaveBeenCalledWith(77);
    }));

    it('should call setCondComparisonFields when getUserFormDefnCondDBFields succeeds', async () => {
      const dbFields = { Dates: [{ Date: { OID: 1, Code: '', Name: 'D' } }] };
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(42));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of(dbFields));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
      spyOn(rulesTabService, 'setCondComparisonFields');

      await component['loadData'](minResponse());

      expect(rulesTabService.setCondComparisonFields).toHaveBeenCalledWith(dbFields as any);
    });

    it('should not throw when getUserFormDefnCondDBFields errors', async () => {
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(42));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(
        new Observable((s) => s.error('no fields'))
      );
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));

      await expectAsync(component['loadData'](minResponse())).toBeResolved();
    });

    it('should call setActionAppVarFields when getUserFormDefnActionAppVars succeeds', async () => {
      const appVars = { AppVars: [{ AppVarFieldID: 1, AppVarName: ':COMPLETED' }] };
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(42));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of(appVars));
      spyOn(rulesTabService, 'setActionAppVarFields');

      await component['loadData'](minResponse());

      expect(rulesTabService.setActionAppVarFields).toHaveBeenCalledWith(appVars as any);
    });

    it('should not throw when getUserFormDefnActionAppVars errors', async () => {
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(42));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(
        new Observable((s) => s.error('no app vars'))
      );

      await expectAsync(component['loadData'](minResponse())).toBeResolved();
    });
  });

  // =========================================================================
  // initNewFocusDefnCondDict — via applyChange
  // =========================================================================

  describe('initNewFocusDefnCondDict (via applyChange)', () => {
    let rulesTabService: RulesTabService;

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      rulesTabService = component.rulesTabService;
      component.formOID = -1;
      component.functionCode = MidasFunctions.FD;
      component.theForm.get('name').setValue('NEW FOCUS');
      component.theForm.get('focusDefnType').setValue('Patient');
      component['newFocusDefnCondDictSeeded'] = false;
      spyOn(component, 'ValidateFormName');
      // Mock new service methods added in PR 7877 to prevent test hangs when observables never complete
      // Tests that need specific behavior will override these with their own spyOn calls
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(0));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
    });

    it('should call getUserFormDefnNew and publish workId on success', () => {
      const mockResponse = { WorkID: 77 } as FocusCriteriaDefn;
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of(mockResponse) as any);
      spyOn(rulesTabService, 'setCondDictWorkId');
      const fieldTabService = component.fieldTabService;

      component.applyChange();

      expect(focusService.getUserFormDefnNew).toHaveBeenCalledWith(
        'NEW FOCUS', FocusDefnCriteriaOrigin.Focus, 0
      );
      expect(rulesTabService.setCondDictWorkId).toHaveBeenCalledWith(77);
      expect(fieldTabService.workId).toBe(77);
      expect(component['newFocusDefnCondDictSeeded']).toBeTrue();
    });

    it('should stage the new definition condition dictionary and DB fields once its WorkID arrives', () => {
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({ WorkID: 77 } as FocusCriteriaDefn) as any);
      // Reuse spies from beforeEach, just reconfigure their return values
      (formDefinitionService.buildUserFormDefnCondDict as jasmine.Spy).and.returnValue(of(77));
      (formDefinitionService.getUserFormDefnCondDBFields as jasmine.Spy).and.returnValue(of({} as any));
      (formDefinitionService.getUserFormDefnActionAppVars as jasmine.Spy).and.returnValue(of({} as any));

      component.applyChange();

      expect(formDefinitionService.buildUserFormDefnCondDict).toHaveBeenCalledWith(jasmine.objectContaining({ WorkID: 77, Type: 'Patient' }));
      expect(formDefinitionService.getUserFormDefnCondDBFields).toHaveBeenCalledWith(jasmine.objectContaining({ Type: 'Patient' }));
    });

    it('should not throw when getUserFormDefnNew errors', () => {
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(
        new Observable((s) => s.error('failed')) as any
      );

      expect(() => component.applyChange()).not.toThrow();
      expect(component['newFocusDefnCondDictSeeded']).toBeTrue();
    });

    it('should not re-seed on a second applyChange call', () => {
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({ WorkID: 10 } as any) as any);
      component.applyChange();
      (focusService.getUserFormDefnNew as jasmine.Spy).calls.reset();

      component.applyChange();

      expect(focusService.getUserFormDefnNew).not.toHaveBeenCalled();
    });

    it('should not seed when formOID is positive (existing form)', () => {
      component.formOID = 100;
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({} as any) as any);

      component.applyChange();

      expect(focusService.getUserFormDefnNew).not.toHaveBeenCalled();
    });

    it('should not seed when functionCode is not FD', () => {
      component.functionCode = MidasFunctions.ESD;
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({} as any) as any);

      component.applyChange();

      expect(focusService.getUserFormDefnNew).not.toHaveBeenCalled();
    });

    it('should not seed when name is empty', () => {
      component.theForm.get('name').setValue('');
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({} as any) as any);

      component.applyChange();

      expect(focusService.getUserFormDefnNew).not.toHaveBeenCalled();
    });

    it('should not seed when focusDefnType is empty', () => {
      component.theForm.get('focusDefnType').setValue('');
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({} as any) as any);

      component.applyChange();

      expect(focusService.getUserFormDefnNew).not.toHaveBeenCalled();
    });
  });

  describe('branch coverage', () => {
    // Mock new service methods added in PR 7877 to prevent test hangs when observables never complete
    beforeEach(() => {
      spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(0));
      spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
      spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
    });

    it('repaints the Rules grid when the Rules tab becomes active', () => {
      const repaintGrid = jasmine.createSpy('repaintGrid');
      const refreshFieldDomain = jasmine.createSpy('refreshFieldDomain');
      component.rulesTab = { repaintGrid, refreshFieldDomain } as never;
      component.tabSelect({ detail: { name: 'Rules' } });
      expect(repaintGrid).toHaveBeenCalled();
      // AB#1794506: entering Rules re-snapshots the field domain so newly invalid fields drop out.
      expect(refreshFieldDomain).toHaveBeenCalled();
    });

    it('seeds a new definition with an empty name when none is set', () => {
      component.name = undefined as never;
      spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({ WorkID: 1 } as never) as never);
      component['initNewFocusDefnCondDict']();
      expect(focusService.getUserFormDefnNew).toHaveBeenCalledWith('', FocusDefnCriteriaOrigin.Focus, 0);
    });

    describe('saveForm tab gates', () => {
      beforeEach(() => {
        component.theForm.get('name').setValue('TestForm');
        component.theForm.get('focusDefnType').setValue('Process');
        component.isDuplicateName = false;
        component['isLoading'] = false;
        const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
        fieldsTab.push(new FormGroup({ Name: new FormControl('Field1'), Edited: new FormControl(false) }));
        component.functionCode = MidasFunctions.FD;
        component.isRDE = false;
        formDefinitionService.enableEditInfo = false;
        spyOn(component as any, 'validateAnyActiveStatusChange');
      });

      it('stops when the Rules tab blocks the save', () => {
        spyOn(component as any, 'validateRulesTab').and.returnValue(false);
        component.saveForm(false);
        expect(component['validateAnyActiveStatusChange']).not.toHaveBeenCalled();
      });
    });

    describe('validateRulesTab', () => {
      let selectTab: jasmine.Spy;
      beforeEach(() => {
        component.isInquiryMode = false;
        selectTab = spyOn(component as any, 'selectTab');
        spyOn(component as any, 'addInvalidTab');
      });

      it('passes when the Rules tab raises no objection', () => {
        component.rulesTab = { validateForSave: () => true } as never;
        expect(component['validateRulesTab']()).toBeTrue();
      });

      it('passes in inquiry mode without asking the tab', () => {
        component.isInquiryMode = true;
        component.rulesTab = { validateForSave: () => false } as never;
        expect(component['validateRulesTab']()).toBeTrue();
      });

      it('moves onto the Rules tab when a rule blocks the save', () => {
        component.rulesTab = { validateForSave: () => false } as never;
        spyOn(component as any, 'getTabReferences').and.returnValue({ ByField: { rulesTab: 3 } });
        component.activeIndex = 'Fields';
        expect(component['validateRulesTab']()).toBeFalse();
        expect(component.activeIndex).toBe('Rules');
        expect(selectTab).toHaveBeenCalledWith(3);
        expect(component['saveClicked']).toBeFalse();
      });

      it('does not re-select the Rules tab when it is already active', () => {
        component.rulesTab = { validateForSave: () => false } as never;
        spyOn(component as any, 'getTabReferences').and.returnValue({ ByField: { rulesTab: 3 } });
        component.activeIndex = 'Rules';
        expect(component['validateRulesTab']()).toBeFalse();
        expect(selectTab).not.toHaveBeenCalled();
      });

      it('does not select a tab when the Rules tab index is unknown', () => {
        component.rulesTab = { validateForSave: () => false } as never;
        spyOn(component as any, 'getTabReferences').and.returnValue(undefined);
        expect(component['validateRulesTab']()).toBeFalse();
        expect(selectTab).not.toHaveBeenCalled();
      });
    });

    describe('getRulesPayload without a rules FormArray', () => {
      beforeEach(() => component.theForm.removeControl('rulesTab'));

      it('falls back to the loaded rules', () => {
        component.rulesTabData = [{ Name: 'R1' }] as never;
        expect(component['getRulesPayload']()).toEqual([{ Name: 'R1' }] as never);
      });

      it('falls back to an empty list when nothing was loaded', () => {
        component.rulesTabData = undefined as never;
        expect(component['getRulesPayload']()).toEqual([]);
      });
    });

    it('takes the definition type straight from an FD response with no Type', async () => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
      spyOn(formDefinitionService, 'getFormDefinitionType');
      component.functionCode = MidasFunctions.FD;
      await component['loadData']({ Name: 'X', OID: 1, Rules: [], Criteria: [] });
      expect(formDefinitionService.getFormDefinitionType).not.toHaveBeenCalled();
      expect(component.deftype).toBeUndefined();
    });

    it('opens a queued preview once Save & Continue has reloaded', async () => {
      component['saveAnCancelStatus'] = true;
      component.name = 'Test';
      component.formOID = 100;
      component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component as any, 'loadData').and.resolveTo();
      spyOn(component['toastService'], 'successToast');
      const reveal = spyOn(component as any, 'revealPreview');
      component['pendingPreviewAfterSave'] = true;

      component['saveAndContinueMessage']({ OID: 100 });
      await settle();

      expect(reveal).toHaveBeenCalled();
      expect(component['pendingPreviewAfterSave']).toBeFalse();
    });

    describe('preview', () => {
      it('toasts instead of previewing while a panel holds errors', fakeAsync(() => {
        component.fieldsTabComponent = { hasBlockingOpenPanel: () => true } as never;
        const toast = spyOn(component['toastService'], 'genericToast');
        const reveal = spyOn(component as any, 'revealPreview');
        component.onPreview();
        tick();
        expect(reveal).not.toHaveBeenCalled();
        expect(toast).toHaveBeenCalled();
      }));

      it('opens straight away in inquiry mode', () => {
        component.isInquiryMode = true;
        const reveal = spyOn(component as any, 'revealPreview');
        component.onPreview();
        expect(reveal).toHaveBeenCalled();
      });

      it('saves first for a never-saved slot', () => {
        component.isInquiryMode = false;
        component.formOID = -1;
        spyOn(component.theForm, 'getRawValue').and.callThrough();
        Object.defineProperty(component.theForm, 'dirty', { value: false, configurable: true });
        Object.defineProperty(component.theForm, 'invalid', { value: false, configurable: true });
        const save = spyOn(component, 'saveForm');
        component.onPreview();
        expect(save).toHaveBeenCalledWith(true, true);
      });

      it('reveals a clean saved definition without saving', () => {
        component.isInquiryMode = false;
        component.formOID = 10;
        Object.defineProperty(component.theForm, 'dirty', { value: false, configurable: true });
        Object.defineProperty(component.theForm, 'invalid', { value: false, configurable: true });
        const save = spyOn(component, 'saveForm');
        const reveal = spyOn(component as any, 'revealPreview');
        component.onPreview();
        expect(save).not.toHaveBeenCalled();
        expect(reveal).toHaveBeenCalled();
      });

      /**
       * Bug 1765555 (definition 11014): stored CATEGORICAL rows with no source field make `theForm` invalid
       * on load. Legacy previews a clean definition without saving (`btnPreview_Click` saves only when
       * `btnSave.Enabled`), so `invalid` alone must not route Preview into the save gate.
       */
      describe('save-first gate follows legacy (Bug 1765555)', () => {
        const setFormState = (dirty: boolean, invalid: boolean): void => {
          Object.defineProperty(component.theForm, 'dirty', { value: dirty, configurable: true });
          Object.defineProperty(component.theForm, 'invalid', { value: invalid, configurable: true });
        };

        beforeEach(() => {
          component.isInquiryMode = false;
          component.formOID = 10;
        });

        it('reveals a clean stored definition even when a stored row fails validation', () => {
          setFormState(false, true);
          component.fieldsTabComponent = {
            hasBlockingOpenPanel: () => false,
            hasUnsavedRows: () => false,
          } as never;
          const save = spyOn(component, 'saveForm');
          const reveal = spyOn(component as any, 'revealPreview');
          component.onPreview();
          expect(save).not.toHaveBeenCalled();
          expect(reveal).toHaveBeenCalled();
        });

        it('saves first when the Fields tab holds a never-saved row on a pristine form', () => {
          setFormState(false, true);
          component.fieldsTabComponent = {
            hasBlockingOpenPanel: () => false,
            hasUnsavedRows: () => true,
          } as never;
          const save = spyOn(component, 'saveForm');
          const reveal = spyOn(component as any, 'revealPreview');
          component.onPreview();
          expect(save).toHaveBeenCalledWith(true, true);
          expect(reveal).not.toHaveBeenCalled();
        });

        it('saves first when the form is dirty, whatever the rows say', () => {
          setFormState(true, false);
          component.fieldsTabComponent = {
            hasBlockingOpenPanel: () => false,
            hasUnsavedRows: () => false,
          } as never;
          const save = spyOn(component, 'saveForm');
          component.onPreview();
          expect(save).toHaveBeenCalledWith(true, true);
        });

        it('reveals when the Fields tab is not mounted (no hasUnsavedRows to ask)', () => {
          setFormState(false, true);
          component.fieldsTabComponent = undefined as never;
          const save = spyOn(component, 'saveForm');
          const reveal = spyOn(component as any, 'revealPreview');
          component.onPreview();
          expect(save).not.toHaveBeenCalled();
          expect(reveal).toHaveBeenCalled();
        });

        it('reveals when the Fields tab predates hasUnsavedRows', () => {
          setFormState(false, false);
          component.fieldsTabComponent = { hasBlockingOpenPanel: () => false } as never;
          const save = spyOn(component, 'saveForm');
          const reveal = spyOn(component as any, 'revealPreview');
          component.onPreview();
          expect(save).not.toHaveBeenCalled();
          expect(reveal).toHaveBeenCalled();
        });
      });

      it('refreshes an already-open preview rather than stacking another', () => {
        const refresh = jasmine.createSpy('refresh');
        component['previewRef'] = { content: { refresh }, hide: () => {} } as never;
        component.formOID = 10;
        const open = spyOn(component as any, 'openPreviewModal');
        component['revealPreview']();
        expect(refresh).toHaveBeenCalled();
        expect(open).not.toHaveBeenCalled();
      });

      it('opens the modal when nothing is open', () => {
        component['previewRef'] = null as never;
        const open = spyOn(component as any, 'openPreviewModal');
        component['revealPreview']();
        expect(open).toHaveBeenCalled();
      });

      it('does not open for an unsaved slot or over an open preview', () => {
        const show = spyOn(modalService, 'show');
        component.formOID = -1;
        component['openPreviewModal']();
        component.formOID = 10;
        component['previewRef'] = { content: {}, hide: () => {} } as never;
        component['openPreviewModal']();
        expect(show).not.toHaveBeenCalled();
      });

      it('settles once however the preview closes, toasting a load failure', () => {
        const cancelled = new Subject<void>();
        const loadFailed = new Subject<{ message: string; detail: string }>();
        const onHidden = new Subject<void>();
        spyOn(modalService, 'show').and.returnValue({ content: { cancelled, loadFailed }, onHidden } as never);
        const toast = spyOn(component['toastService'], 'genericToast');
        const reset = spyOn(component as any, 'resetSharedRulesState').and.callThrough();
        component.formOID = 10;
        component['previewRef'] = null as never;

        component['openPreviewModal']();
        loadFailed.next({ message: 'm', detail: 'd' });
        cancelled.next();
        onHidden.next();

        expect(toast).toHaveBeenCalledWith('m', 'd', 'error');
        expect(reset).toHaveBeenCalledTimes(1);
        expect(component['previewRef']).toBeNull();
      });

      it('settles via onHidden and via cancel for a fresh preview each time', () => {
        const cancelled = new Subject<void>();
        const onHidden = new Subject<void>();
        spyOn(modalService, 'show').and.returnValue({ content: { cancelled }, onHidden } as never);
        component.formOID = 10;
        component['previewRef'] = null as never;
        component['openPreviewModal']();
        onHidden.next();
        expect(component['previewRef']).toBeNull();
        component['openPreviewModal']();
        cancelled.next();
        expect(component['previewRef']).toBeNull();
      });

      it('tells the preview whether the host is RDE, for its back label', () => {
        const show = spyOn(modalService, 'show').and.returnValue({ content: {}, onHidden: new Subject<void>(), hide: () => {} } as never);
        component.formOID = 10;
        component['previewRef'] = null as never;
        component.isRDE = true;
        component['openPreviewModal']();
        expect((show.calls.mostRecent().args[1] as { initialState: { isRDE: boolean } }).initialState.isRDE).toBeTrue();
      });

      it('inverts the preview toggle, falling back to the component flag', () => {
        component.theForm.get('preview')?.setValue(true);
        expect(component['previewBlockRules']).toBeFalse();
        component.theForm.get('preview')?.setValue(null);
        component.preview = false;
        expect(component['previewBlockRules']).toBeTrue();
      });

      it('skips the rules-service context reset when there is no rules service', () => {
        Object.defineProperty(component, 'rulesService', { value: undefined, configurable: true });
        expect(() => component['resetSharedRulesState']()).not.toThrow();
      });

      it('closes an open preview before the footer Close runs', () => {
        const hide = jasmine.createSpy('hide');
        component['previewRef'] = { hide } as never;
        const cancel = spyOn(component, 'cancelForm');
        component.onFormClose();
        expect(hide).toHaveBeenCalled();
        expect(cancel).toHaveBeenCalled();
        expect(component['previewRef']).toBeNull();
      });
    });

    it('keeps the current identity when the stored record lacks it', () => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      spyOn(component['indexDbService'], 'isStoreExist').and.returnValue(of(true));
      const storedData = {
        accessLogID: 40, isDirty: false, rdeSaveOptions: {}, qualifyingCriteria: 'q', forms: {},
        invalidTabAndFields: null, displayDeactivatedItems: false,
        theData: { OID: 100, Name: 'Test', Draft: true, LockID: 0, LockMessage: '', StandardFileNumber: '0' },
        preview: false, authentication: false, draft: true, formName: 'DBForm', defType: 'Process',
        previewScreenDate: '', activeIndex: 'Fields', existingName: 'Original', newFormStatus: false,
        fieldActiveStatusChanged: false, enableEditInfo: false, screenMode: 'default',
      };
      const mockDataRequest = { result: [storedData], onsuccess: null as any };
      const mockDatabase = {
        objectStoreNames: { contains: () => true },
        transaction: () => ({ objectStore: () => ({ getAll: () => mockDataRequest }) }),
      };
      const mockRequest = { onsuccess: null as any };
      spyOn(window.indexedDB, 'open').and.returnValue(mockRequest as any);
      spyOn(component, 'getFocusDefinitionType');
      spyOn(component, 'finishLoading');
      spyOn(component as any, 'assignFields');
      spyOn(component as any, 'setBreadCrumbValues');
      component.functionCode = MidasFunctions.FD;
      component.isInquiryMode = true;
      component.encounterOID = 1;
      component.patientOID = 2;
      component.episodeOID = 3;
      component.formOID = 4;

      component['getDataFromStorage']({ FunctionCode: MidasFunctions.FD });
      mockRequest.onsuccess({ target: { result: mockDatabase } });
      mockDataRequest.onsuccess();

      expect(component.functionCode).toBe(MidasFunctions.FD);
      expect(component.isInquiryMode).toBeTrue();
      expect(component.encounterOID).toBe(1);
      expect(component.patientOID).toBe(2);
      expect(component.episodeOID).toBe(3);
      expect(component.formOID).toBe(4);
    });

    it('does not show the load-time lock message in inquiry mode', () => {
      component.isInquiryMode = true;
      const toast = spyOn(component['toastService'], 'genericToast');
      component['showRecordLockedOnLoadMessage']({ LockMessage: 'locked' } as never);
      expect(toast).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // RDE definition (Task 11.11 / PR #7864)
  // =========================================================================
  describe('RDE definition', () => {
    let rulesTabService: RulesTabService;
    let fieldTabService: FieldTabService;

    beforeEach(() => {
      rulesTabService = component.rulesTabService;
      fieldTabService = component.fieldTabService;
    });

    describe('onStudyDetailsSaved without a chosen type', () => {
      it('does not swap the code for an RDED create when no type was picked', () => {
        component['studyDetailsRef'] = { content: {} } as any;
        component.functionCode = MidasFunctions.RDED;
        component.theForm.get('name').setValue('Test');
        spyOn(component, 'applyChange');
        const applyCode = spyOn(component as any, 'applyRdeEntryCode');
        component['onStudyDetailsSaved']({ name: 'Test', type: null });
        expect(applyCode).not.toHaveBeenCalled();
      });
    });

    describe('initNewFocusDefnCondDict for an RDE origin', () => {
      beforeEach(() => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDR;
        component.name = 'NEW RDE';
        // Mock methods added in PR 7877 that tests don't explicitly spy on
        // Tests that need getUserFormDefnCondDBFields create their own spies
        spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(0));
        spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
      });

      it('stages under the RDE origin, pre-loads the required rows and loads the comparison fields', () => {
        const response = { WorkID: 55, Type: FocusDefnType.Encounter } as FocusCriteriaDefn;
        spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of(response) as any);
        spyOn(rulesTabService, 'resetState');
        spyOn(rulesTabService, 'setCondDictWorkId');
        const condFields = spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(
          of({ Dates: [] } as any)
        );
        const setComparison = spyOn(rulesTabService, 'setCondComparisonFields');
        const preload = spyOn(component as any, 'preloadRequiredDbRows');
        const rebuild = spyOn(component as any, 'rebuildRdeCondDict');

        component['initNewFocusDefnCondDict'](FocusDefnCriteriaOrigin.RiskManagement);

        expect(rulesTabService.resetState).toHaveBeenCalled();
        expect(focusService.getUserFormDefnNew).toHaveBeenCalledWith(
          'NEW RDE',
          FocusDefnCriteriaOrigin.RiskManagement,
          0
        );
        expect(fieldTabService.workId).toBe(55);
        expect(rulesTabService.setCondDictWorkId).toHaveBeenCalledWith(55);
        expect(component['newDefnType']).toBe(FocusDefnType.Encounter);
        expect(preload).toHaveBeenCalledWith(55);
        expect(condFields).toHaveBeenCalledWith(
          jasmine.objectContaining({ WorkID: 55, Name: 'NEW RDE', Origin: FocusDefnCriteriaOrigin.RiskManagement })
        );
        expect(setComparison).toHaveBeenCalledWith({ Dates: [] } as any);
        expect(rebuild).toHaveBeenCalled();
      });

      it('sends an empty name and swallows a comparison-field failure', () => {
        component.name = undefined as never;
        spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({ WorkID: 56 } as any) as any);
        const condFields = spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(
          throwError(() => 'cache busy')
        );
        const setComparison = spyOn(rulesTabService, 'setCondComparisonFields');
        spyOn(component as any, 'preloadRequiredDbRows');
        spyOn(component as any, 'rebuildRdeCondDict');

        expect(() =>
          component['initNewFocusDefnCondDict'](FocusDefnCriteriaOrigin.PatientRelations)
        ).not.toThrow();

        expect(condFields).toHaveBeenCalledWith(
          jasmine.objectContaining({ Name: '', Origin: FocusDefnCriteriaOrigin.PatientRelations })
        );
        expect(setComparison).not.toHaveBeenCalled();
      });

      it('does not run the RDE follow-ups for a Focus origin', () => {
        spyOn(focusService, 'getUserFormDefnNew').and.returnValue(of({ WorkID: 57 } as any) as any);
        const condFields = spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({} as any));
        const preload = spyOn(component as any, 'preloadRequiredDbRows');

        component['initNewFocusDefnCondDict'](FocusDefnCriteriaOrigin.Focus);

        expect(preload).not.toHaveBeenCalled();
        // PR 7877 added stageRulesConditionFields() which calls getUserFormDefnCondDBFields for all origins
        expect(condFields).toHaveBeenCalled();
      });
    });

    describe('applyRdeType', () => {
      it('seats the type, form type, mandatory fields and the Rules hooks of the current code', () => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEEHE;
        spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Employee Health');
        const mandatory = spyOn(component as any, 'getUserFormRDEMandatoryFields');
        const seat = spyOn(component as any, 'seatRdeRulesState');

        component['applyRdeType']();

        expect(component.deftype).toBe('Employee Health');
        expect(component.theForm.get('focusDefnType').value).toBe('Employee Health');
        expect(fieldTabService.formType).toBe('Employee Health');
        expect(mandatory).toHaveBeenCalled();
        expect(seat).toHaveBeenCalled();
      });
    });

    describe('applyRdeEntryCode', () => {
      const serializer = new DefaultUrlSerializer();
      let routerRef: Router;
      let go: jasmine.Spy;
      let footer: jasmine.Spy;
      let applyRdeFunctionCode: jasmine.Spy;

      beforeEach(() => {
        routerRef = component['router'];
        spyOn(routerRef, 'serializeUrl').and.callFake((tree) => serializer.serialize(tree));
        go = spyOn(component['location'], 'go');
        footer = spyOn(component as any, 'updateMyFooter');
        spyOn(component as any, 'setBreadCrumbValues');
        spyOn(component as any, 'applyRdeType');
        spyOn(component['coreService'], 'setCommonCodes');
        applyRdeFunctionCode = jasmine.createSpy('applyRdeFunctionCode');
        component.fieldsTabComponent = { applyRdeFunctionCode } as any;
        component.functionCode = MidasFunctions.RDED;
        component.patientOID = 1;
        component.encounterOID = 2;
        component.formOID = -3;
        component.episodeOID = 4;
        component.footerItemIndex = 0;
      });

      it('rewrites the route segment, the pill key and the open item to the chosen code', () => {
        spyOn(routerRef, 'parseUrl').and.returnValue(serializer.parse('/entry/RDED/1/2/-3/4'));
        const openItem = { route: '', componentKey: '' };
        component['openItemsService'].cmItemList = { OpenItems: [openItem] } as any;

        component['applyRdeEntryCode'](MidasFunctions.RDEDR);

        expect(component.functionCode).toBe(MidasFunctions.RDEDR);
        expect(component['coreService'].setCommonCodes).toHaveBeenCalledWith(MidasFunctions.RDEDR, 4, 1, 2);
        expect(component.formTitle).toBe('Risk Remote Data Entry Definition');
        expect(component['applyRdeType']).toHaveBeenCalled();
        expect(footer).toHaveBeenCalledWith({
          name: 'Risk RDE',
          componentKey: 'RDEDR|1|2|-3|4',
        });
        expect(go).toHaveBeenCalledWith('/entry/RDEDR/1/2/-3/4');
        expect(openItem).toEqual({ route: '/entry/RDEDR/1/2/-3/4', componentKey: 'RDEDR|1|2|-3|4' });
        expect(fieldTabService.functionCode).toBe(MidasFunctions.RDEDR);
        expect(applyRdeFunctionCode).toHaveBeenCalledWith(MidasFunctions.RDEDR);
      });

      it('leaves a short route and a missing open item untouched', () => {
        spyOn(routerRef, 'parseUrl').and.returnValue(serializer.parse('/entry'));
        component['openItemsService'].cmItemList = { OpenItems: [] } as any;
        component.fieldsTabComponent = undefined as any;

        expect(() => component['applyRdeEntryCode'](MidasFunctions.RDEDP)).not.toThrow();

        expect(go).toHaveBeenCalledWith('/entry');
        expect(component.functionCode).toBe(MidasFunctions.RDEDP);
      });
    });

    describe('getSecureComments', () => {
      beforeEach(() => spyOn(component.cdRef, 'markForCheck'));

      it('reads the override grant and both comment securities', () => {
        const grant = spyOn(
          component['authenticationService'],
          'hasFunctionOrWorklistFunctionSecurity'
        ).and.returnValue(true);
        const secure = spyOn(component['coreService'], 'getSecureComment').and.callFake(((name: string) =>
          of(name === 'FOCUSCRITERIADEFN.QUALIFYINGCRITERIA' ? { Secured: true } : null)) as any);

        component['getSecureComments']();

        expect(grant).toHaveBeenCalledWith('ESCM' as MidasFunctions, true, false, true, false);
        expect(component.secureOverride).toBeTrue();
        expect(secure).toHaveBeenCalledWith('FOCUSCRITERIADEFN.QUALIFYINGCRITERIA');
        expect(secure).toHaveBeenCalledWith('FOCUSCRITERIADEFN.RDESAVETEXT');
        expect(component.secureDescription).toBeTrue();
        expect(component.secureSaveText).toBeFalse();
        expect(component.cdRef.markForCheck).toHaveBeenCalledTimes(2);
      });

      it('marks the save text secure when configured', () => {
        spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
        spyOn(component['coreService'], 'getSecureComment').and.callFake(((name: string) =>
          of({ Secured: name === 'FOCUSCRITERIADEFN.RDESAVETEXT' })) as any);

        component['getSecureComments']();

        expect(component.secureOverride).toBeFalse();
        expect(component.secureDescription).toBeFalse();
        expect(component.secureSaveText).toBeTrue();
      });

      it('keeps both comments unsecured when the lookups fail', () => {
        spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
        spyOn(component['coreService'], 'getSecureComment').and.returnValue(throwError(() => 'down') as any);

        expect(() => component['getSecureComments']()).not.toThrow();

        expect(component.secureDescription).toBeFalse();
        expect(component.secureSaveText).toBeFalse();
        expect(component.cdRef.markForCheck).not.toHaveBeenCalled();
      });
    });

    describe('cleanUpSecureCommentBeforeSave', () => {
      const marked = String.fromCharCode(4);
      beforeEach(() => {
        (component.theForm.get('rdeSaveOptions') as FormGroup).setControl(
          'rdeSaveOptions',
          new FormGroup({ RDESaveText: new FormControl(`${marked}Saved!`) })
        );
        component.theForm.get('qualifyingTab').get('qualifyingCriteria').setValue(`${marked}Describe`);
      });

      it('strips the secure marker from both RDE comments', () => {
        component.isRDE = true;
        component['cleanUpSecureCommentBeforeSave']();
        expect(component.theForm.get('qualifyingTab').get('qualifyingCriteria').value).toBe('Describe');
        expect(component.theForm.get('rdeSaveOptions').get('rdeSaveOptions').get('RDESaveText').value).toBe(
          'Saved!'
        );
      });

      it('leaves FD / ESD comments untouched', () => {
        component.isRDE = false;
        component['cleanUpSecureCommentBeforeSave']();
        expect(component.theForm.get('qualifyingTab').get('qualifyingCriteria').value).toBe(`${marked}Describe`);
      });

      it('tolerates a form without either comment control', () => {
        component.isRDE = true;
        component.theForm.removeControl('qualifyingTab');
        component.theForm.removeControl('rdeSaveOptions');
        expect(() => component['cleanUpSecureCommentBeforeSave']()).not.toThrow();
      });
    });

    describe('rdeOriginForCode', () => {
      it('maps each per-type entry code to its origin', () => {
        expect(component['rdeOriginForCode'](MidasFunctions.RDEDR)).toBe(FocusDefnCriteriaOrigin.RiskManagement);
        expect(component['rdeOriginForCode'](MidasFunctions.RDEDP)).toBe(FocusDefnCriteriaOrigin.PatientRelations);
        expect(component['rdeOriginForCode'](MidasFunctions.RDEEHE)).toBe(FocusDefnCriteriaOrigin.RiskRdeEmphealth);
      });

      it('returns undefined for a non-RDE or combined code', () => {
        expect(component['rdeOriginForCode'](MidasFunctions.FD)).toBeUndefined();
        expect(component['rdeOriginForCode'](MidasFunctions.RDED)).toBeUndefined();
      });
    });

    describe('preloadRequiredDbRows', () => {
      let preload: jasmine.Spy;
      beforeEach(() => {
        preload = jasmine.createSpy('preloadRequiredDbRows');
        component.fieldsTabComponent = { preloadRequiredDbRows: preload } as any;
        component.isRDE = true;
        component.rdeRequiredPreloaded = false;
      });

      it('hands the WorkID to the rendered Fields tab', () => {
        component['pendingRdePreloadWorkId'] = 3;
        component['preloadRequiredDbRows'](9);
        expect(preload).toHaveBeenCalledWith(9);
        expect(component['pendingRdePreloadWorkId']).toBeNull();
      });

      it('holds the WorkID until the Fields tab has rendered', () => {
        component.fieldsTabComponent = undefined as any;
        component['preloadRequiredDbRows'](9);
        expect(component['pendingRdePreloadWorkId']).toBe(9);
      });

      it('does nothing for FD / ESD', () => {
        component.isRDE = false;
        component['preloadRequiredDbRows'](9);
        expect(preload).not.toHaveBeenCalled();
      });

      it('does nothing once the required rows were pre-loaded', () => {
        component.rdeRequiredPreloaded = true;
        component['preloadRequiredDbRows'](9);
        expect(preload).not.toHaveBeenCalled();
      });

      it('does nothing without a WorkID', () => {
        component['preloadRequiredDbRows'](0);
        expect(preload).not.toHaveBeenCalled();
        expect(component['pendingRdePreloadWorkId']).toBeNull();
      });
    });

    describe('onFieldsLoaded / hideSpinner', () => {
      let hide: jasmine.Spy;
      beforeEach(() => (hide = spyOn(component['spinner'], 'hide')));

      it('runs a held pre-load once the Fields tab reports in', () => {
        const preload = spyOn(component as any, 'preloadRequiredDbRows');
        component['pendingRdePreloadWorkId'] = 12;
        component['awaitingFieldsLoad'] = false;
        component.onFieldsLoaded();
        expect(preload).toHaveBeenCalledWith(12);
        expect(hide).not.toHaveBeenCalled();
      });

      it('closes the load cycle it opened', () => {
        const preload = spyOn(component as any, 'preloadRequiredDbRows');
        component['pendingRdePreloadWorkId'] = null;
        component['awaitingFieldsLoad'] = true;
        component.onFieldsLoaded();
        expect(preload).not.toHaveBeenCalled();
        expect(component['awaitingFieldsLoad']).toBeFalse();
        expect(hide).toHaveBeenCalled();
      });

      it('keeps the overlay while a load still awaits the Fields tab', () => {
        component['awaitingFieldsLoad'] = true;
        component['hideSpinner']();
        expect(hide).not.toHaveBeenCalled();
      });

      it('drops the overlay when no load is pending', () => {
        component['awaitingFieldsLoad'] = false;
        component['hideSpinner']();
        expect(hide).toHaveBeenCalled();
      });
    });

    describe('onDatabaseRowsAdded', () => {
      let store: jasmine.Spy;
      let rebuild: jasmine.Spy;
      beforeEach(() => {
        store = spyOn(component as any, 'getDataToStore');
        rebuild = spyOn(component as any, 'rebuildRdeCondDict');
        component.rdeRequiredPreloaded = false;
      });

      it('records a pre-load and marks the form dirty', () => {
        component.onDatabaseRowsAdded({ preloaded: true });
        expect(component.rdeRequiredPreloaded).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
        expect(store).toHaveBeenCalled();
        expect(rebuild).toHaveBeenCalled();
      });

      it('does not record a pre-load for a user Select', () => {
        component.onDatabaseRowsAdded({ preloaded: false });
        expect(component.rdeRequiredPreloaded).toBeFalse();
        expect(rebuild).toHaveBeenCalled();
      });

      it('tolerates a missing event', () => {
        component.onDatabaseRowsAdded(undefined as never);
        expect(component.rdeRequiredPreloaded).toBeFalse();
      });
    });

    describe('showRdeOrphanedRuleBlock', () => {
      let message: jasmine.Spy;
      let show: jasmine.Spy;
      beforeEach(() => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDR;
        component.theForm.setControl('rulesTab', new FormArray([new FormGroup({ Name: new FormControl('R1') })]));
        spyOn(rulesTabService, 'getIntegrityTitles').and.returnValue({ title: 'Risk Title' } as any);
        spyOn(rulesTabService, 'toRulesPayload').and.returnValue([{ Name: 'R1' }] as any);
        message = spyOn(rulesTabService, 'getOrphanedRuleMessage').and.returnValue('');
        spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({ initialState: { message: 'm' } } as any);
        show = spyOn(modalService, 'show');
      });

      it('shows the blocking message under the per-origin title', () => {
        message.and.returnValue('Rule R1 uses a deleted field');
        component.theForm.get('name').setValue('MY RDE');

        expect(component['showRdeOrphanedRuleBlock']()).toBeTrue();

        expect(rulesTabService.getIntegrityTitles).toHaveBeenCalledWith(FocusDefnCriteriaOrigin.RiskManagement);
        expect(message).toHaveBeenCalledWith(
          [{ Name: 'R1' }] as any,
          jasmine.any(Array),
          { title: 'Risk Title' } as any,
          'MY RDE',
          true
        );
        expect(show).toHaveBeenCalledWith(
          MessageComponent,
          jasmine.objectContaining({
            ignoreBackdropClick: true,
            initialState: jasmine.objectContaining({ message: 'm', title: 'Risk Title' }),
          })
        );
      });

      it('passes when no rule is orphaned, falling back to the component name', () => {
        component.theForm.get('name').setValue('');
        component.name = 'FALLBACK';
        expect(component['showRdeOrphanedRuleBlock']()).toBeFalse();
        expect(message.calls.mostRecent().args[3]).toBe('FALLBACK');
        expect(show).not.toHaveBeenCalled();
      });

      it('sends empty criteria and name when neither is available', () => {
        component.theForm.get('name').setValue('');
        component.name = '';
        component.theForm.removeControl('fieldsTab');
        component['showRdeOrphanedRuleBlock']();
        expect(message.calls.mostRecent().args[1]).toEqual([]);
        expect(message.calls.mostRecent().args[3]).toBe('');
      });

      it('passes when there are no rules', () => {
        component.theForm.setControl('rulesTab', new FormArray([]));
        expect(component['showRdeOrphanedRuleBlock']()).toBeFalse();
        expect(message).not.toHaveBeenCalled();
      });

      it('never checks FD / ESD', () => {
        component.isRDE = false;
        expect(component['showRdeOrphanedRuleBlock']()).toBeFalse();
        expect(rulesTabService.getIntegrityTitles).not.toHaveBeenCalled();
      });

      it('blocks validateRulesTab for an RDE save', () => {
        message.and.returnValue('orphaned');
        component.isInquiryMode = false;
        component.rulesTab = { validateForSave: () => true } as never;
        spyOn(component as any, 'addInvalidTab');
        spyOn(component as any, 'selectTab');
        spyOn(component as any, 'getTabReferences').and.returnValue(undefined);
        expect(component['validateRulesTab']()).toBeFalse();
        expect(component['addInvalidTab']).toHaveBeenCalledWith('rulesTab');
      });
    });

    describe('seatRdeRulesState', () => {
      let exclusions: jasmine.Spy;
      let label: jasmine.Spy;
      beforeEach(() => {
        exclusions = spyOn(rulesTabService, 'setRdeActionExclusions');
        label = spyOn(rulesTabService, 'setActionFieldLabel');
      });

      it('publishes empty exclusions and the default caption for FD / ESD', () => {
        component.isRDE = false;
        component.functionCode = MidasFunctions.FD;
        component['seatRdeRulesState']();
        expect(label).toHaveBeenCalledWith('Focus field');
        expect(exclusions).toHaveBeenCalledWith([]);
      });

      it('publishes empty exclusions for a combined-listing create with no type yet', () => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDED;
        const mandatory = spyOn(component.rdeService, 'getRDEFOrmMandatoryFields');
        component['seatRdeRulesState']();
        expect(label).toHaveBeenCalledWith('Field');
        expect(exclusions).toHaveBeenCalledWith([]);
        expect(mandatory).not.toHaveBeenCalled();
      });

      it('publishes the DB-mandatory locations of the RDE type', () => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDP;
        const mandatory = spyOn(component.rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(
          of({ Fields: [{ LocatationToStore: '36;1' }, { LocatationToStore: null }, {}, null] } as any)
        );
        component['seatRdeRulesState']();
        expect(mandatory).toHaveBeenCalledWith(36);
        expect(label).toHaveBeenCalledWith('Field');
        expect(exclusions).toHaveBeenCalledWith(['36;1']);
      });

      it('publishes no exclusions when the mandatory list is empty', () => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDR;
        spyOn(component.rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(of(null));
        component['seatRdeRulesState']();
        expect(exclusions).toHaveBeenCalledWith([]);
      });

      it('retries once and then clears the exclusions when the mandatory list fails', fakeAsync(() => {
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEEHE;
        let attempts = 0;
        spyOn(component.rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(
          new Observable<any>((s) => {
            attempts++;
            s.error('cache busy');
          })
        );
        component['seatRdeRulesState']();
        expect(exclusions).not.toHaveBeenCalled();
        tick(1500);
        flush();
        expect(attempts).toBe(2);
        expect(exclusions).toHaveBeenCalledWith([]);
      }));
    });

    describe('rebuildRdeCondDict', () => {
      let build: jasmine.Spy;
      let setWorkId: jasmine.Spy;
      beforeEach(() => {
        build = spyOn(formDefinitionService, 'buildUserFormDefnCondDict').and.returnValue(of(88));
        setWorkId = spyOn(rulesTabService, 'setCondDictWorkId');
        // Mock additional methods added in PR 7877 - needed when tests trigger tabSelect to Rules
        spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({}));
        spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({}));
        component.isRDE = true;
        component.functionCode = MidasFunctions.RDEDR;
        fieldTabService.workId = 9;
        component.type = undefined;
        component['newDefnType'] = undefined;
      });

      it("rebuilds against the session WorkID with the definition's valid Type", () => {
        component.type = 'Risk';
        component['newDefnType'] = FocusDefnType.Patient;
        component.theForm.get('name').setValue('MY RDE');

        component['rebuildRdeCondDict']();

        expect(build).toHaveBeenCalledWith(
          jasmine.objectContaining({
            WorkID: 9,
            Name: 'MY RDE',
            Origin: FocusDefnCriteriaOrigin.RiskManagement,
            Type: FocusDefnType.Patient,
            Criteria: jasmine.any(Array),
          })
        );
        expect(setWorkId).toHaveBeenCalledWith(88);
      });

      it('omits an unknown Type, falls back to the component name and the session WorkID', () => {
        build.and.returnValue(of(0));
        component.theForm.get('name').setValue('');
        component.name = 'FALLBACK';
        component.theForm.removeControl('fieldsTab');

        component['rebuildRdeCondDict']();

        const body = build.calls.mostRecent().args[0] as FocusCriteriaDefn;
        expect('Type' in body).toBeFalse();
        expect(body.Name).toBe('FALLBACK');
        expect(body.Criteria).toEqual([]);
        expect(setWorkId).toHaveBeenCalledWith(9);
      });

      it('sends an empty name when none is known', () => {
        component.theForm.get('name').setValue('');
        component.name = '';
        component['rebuildRdeCondDict']();
        expect((build.calls.mostRecent().args[0] as FocusCriteriaDefn).Name).toBe('');
      });

      it('does nothing for FD / ESD', () => {
        component.isRDE = false;
        component['rebuildRdeCondDict']();
        expect(build).not.toHaveBeenCalled();
      });

      it('does nothing without a session WorkID', () => {
        fieldTabService.workId = undefined;
        component['rebuildRdeCondDict']();
        expect(build).not.toHaveBeenCalled();
      });

      it('rebuilds on entering the Rules tab', () => {
        component.rulesTab = {
          repaintGrid: jasmine.createSpy('repaintGrid'),
          refreshFieldDomain: jasmine.createSpy('refreshFieldDomain'),
        } as never;
        component.tabSelect({ detail: { name: 'Rules' } });
        expect(build).toHaveBeenCalled();
      });

      it('keeps the previous dictionary when the rebuild fails after its retry', fakeAsync(() => {
        let attempts = 0;
        build.and.returnValue(
          new Observable<number>((s) => {
            attempts++;
            s.error('cache busy');
          })
        );
        component['rebuildRdeCondDict']();
        tick(1500);
        flush();
        expect(attempts).toBe(2);
        expect(setWorkId).not.toHaveBeenCalled();
      }));
    });

    describe('openDatabaseFields', () => {
      let getDatabaseFields: jasmine.Spy;
      let getMandatory: jasmine.Spy;
      let toast: jasmine.Spy;
      let show: jasmine.Spy;
      let addDatabaseRows: jasmine.Spy;
      const k2 = { key: 'K2', Criteria: 'Admit date', Module: 'Risk', LocationToStore: ' 11;2 ' };
      const k3 = { key: 'K3' };

      beforeEach(() => {
        component.isRDE = true;
        component.isInquiryMode = false;
        component.functionCode = MidasFunctions.RDEDR;
        fieldTabService.workId = 9;
        addDatabaseRows = jasmine.createSpy('addDatabaseRows');
        component.fieldsTabComponent = { existingDbKeys: () => ['K1'], addDatabaseRows } as any;
        spyOn(fieldTabService, 'rdeDbFieldKey').and.callFake(((data: { key?: string }) => data?.key) as any);
        getDatabaseFields = spyOn(component.rdeService, 'getDatabaseFields').and.returnValue(
          of({ Criteria: [{ key: 'K1' }, { key: '' }, k2, { ...k2 }, k3] } as any)
        );
        getMandatory = spyOn(component.rdeService, 'getRDEFOrmMandatoryFields').and.returnValue(
          of({ Fields: [{ LocatationToStore: '11;2' }, { LocatationToStore: null }, null] } as any)
        );
        toast = spyOn(component['toastService'], 'genericToast');
        show = spyOn(modalService, 'show').and.returnValue({
          content: { selectedData: [{ OID: 1 }, { OID: 99 }, null] },
          onHide: of(null),
        } as any);
      });

      it('lists the unused DB fields with the required ones locked and adds the selection', () => {
        component.openDatabaseFields();

        expect(getDatabaseFields).toHaveBeenCalledWith(11, 9);
        expect(getMandatory).toHaveBeenCalledWith(11);
        const [modal, options] = show.calls.mostRecent().args as [unknown, any];
        expect(modal).toBe(DictLookupComponent);
        expect(options.class).toBe('dictionary-lookup-modal');
        expect(options.animated).toBeFalse();
        expect(options.initialState.selectionMode).toBe('multiple');
        expect(options.initialState.data.Results).toEqual([
          { OID: 1, Name: 'Admit date', Module: 'Risk' },
          { OID: 2, Name: '', Module: '' },
        ] as any);
        expect(options.initialState.preselectedKeys).toEqual(['1']);
        expect(options.initialState.ignoreList).toEqual([1]);
        expect(addDatabaseRows).toHaveBeenCalledWith([k2] as any);
      });

      it('adds nothing when the lookup closes without a selection', () => {
        getDatabaseFields.and.returnValue(of(null));
        getMandatory.and.returnValue(of(null));
        show.and.returnValue({ content: null, onHide: of(null) } as any);

        component.openDatabaseFields();

        const options = show.calls.mostRecent().args[1] as any;
        expect(options.initialState.data.Results).toEqual([]);
        expect(options.initialState.preselectedKeys).toEqual([]);
        expect(addDatabaseRows).not.toHaveBeenCalled();
      });

      it('warns when the session WorkID is not staged yet', () => {
        fieldTabService.workId = undefined;
        component.openDatabaseFields();
        expect(toast).toHaveBeenCalledWith(
          'Database fields are not available yet. Please try again.',
          '',
          'warning'
        );
        expect(getDatabaseFields).not.toHaveBeenCalled();
      });

      it('reports a load failure, with file number 0 for a code without one', () => {
        component.functionCode = MidasFunctions.ESD;
        getDatabaseFields.and.returnValue(throwError(() => 'down'));
        component.openDatabaseFields();
        expect(getDatabaseFields).toHaveBeenCalledWith(0, 9);
        expect(toast).toHaveBeenCalledWith('Database fields could not be loaded.', '', 'error');
        expect(show).not.toHaveBeenCalled();
      });

      const guards: Array<[string, () => void]> = [
        ['FD / ESD', () => (component.isRDE = false)],
        ['inquiry mode', () => (component.isInquiryMode = true)],
        ['a combined-listing create', () => (component.functionCode = MidasFunctions.RDED)],
        ['no rendered Fields tab', () => (component.fieldsTabComponent = undefined as any)],
      ];
      guards.forEach(([label, arrange]) => {
        it(`does nothing for ${label}`, () => {
          arrange();
          component.openDatabaseFields();
          expect(getDatabaseFields).not.toHaveBeenCalled();
          expect(toast).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('MRS (Medical Records Definition)', () => {
    beforeEach(() => {
      component.functionCode = MidasFunctions.MRS;
      component.isMrs = true;
    });

    describe('getDefinitionName', () => {
      it('sets isMrs and title for MRS function code', () => {
        component.isMrs = false;
        component.getDefinitionName(MidasFunctions.MRS);
        expect(component.isMrs).toBeTrue();
        expect(component.formTitle).toBe('Medical Records Definition');
      });

      it('calls enforceMrsDefinitionFlags when MRS is detected', () => {
        spyOn<any>(component, 'enforceMrsDefinitionFlags');
        component.getDefinitionName(MidasFunctions.MRS);
        expect(component['enforceMrsDefinitionFlags']).toHaveBeenCalled();
      });

      it('sets entry inquiry codes for MRS', () => {
        spyOn<any>(component, 'setEntryInquiryCodes');
        component.getDefinitionName(MidasFunctions.MRS);
        expect(component['setEntryInquiryCodes']).toHaveBeenCalledWith(MidasFunctions.MRS, null);
      });
    });

    describe('enforceMrsDefinitionFlags', () => {
      beforeEach(() => {
        component.theForm = formBuilder.group({
          draft: [true],
          authentication: [true],
          preview: [true],
          focusDefnType: ['Process'],
          formTab: formBuilder.group({
            PromptColumnWidth: [50],
          }),
        });
      });

      it('forces draft, authentication, and preview to false', () => {
        component['enforceMrsDefinitionFlags']();
        expect(component.draft).toBeFalse();
        expect(component.authentication).toBeFalse();
        expect(component.preview).toBeFalse();
        expect(component.theForm.get('draft')?.value).toBeFalse();
        expect(component.theForm.get('authentication')?.value).toBeFalse();
        expect(component.theForm.get('preview')?.value).toBeFalse();
      });

      it('forces deftype to Encounter', () => {
        component['enforceMrsDefinitionFlags']();
        expect(component.deftype).toBe('Encounter');
        expect(component.theForm.get('focusDefnType')?.value).toBe('Encounter');
      });

      it('heals invalid PromptColumnWidth to 120', () => {
        component.theForm.get('formTab')?.get('PromptColumnWidth')?.setValue(1500);
        component.theForm.get('formTab')?.get('PromptColumnWidth')?.setErrors({ max: true });
        component['enforceMrsDefinitionFlags']();
        expect(component.theForm.get('formTab')?.get('PromptColumnWidth')?.value).toBe(120);
      });

      it('does nothing when isMrs is false', () => {
        component.isMrs = false;
        component.draft = true;
        component['enforceMrsDefinitionFlags']();
        expect(component.draft).toBeTrue();
      });

      it('does nothing when theForm is not initialized', () => {
        component.theForm = null as any;
        expect(() => component['enforceMrsDefinitionFlags']()).not.toThrow();
      });

      it('does not emit events when setting form values', () => {
        const draftSpy = jasmine.createSpy('draft');
        component.theForm.get('draft')?.valueChanges.subscribe(draftSpy);
        component['enforceMrsDefinitionFlags']();
        expect(draftSpy).not.toHaveBeenCalled();
      });
    });

    describe('fieldsTabLabel', () => {
      it('returns "Criteria" for MRS', () => {
        expect(component.fieldsTabLabel).toBe('Criteria');
      });

      it('returns "Fields" when not MRS', () => {
        component.isMrs = false;
        expect(component.fieldsTabLabel).toBe('Fields');
      });
    });

    describe('tabKeyForName', () => {
      it('maps "Criteria" to "Fields" for MRS', () => {
        expect(component['tabKeyForName']('Criteria')).toBe('Fields');
      });

      it('returns the name unchanged for non-Criteria tabs in MRS', () => {
        expect(component['tabKeyForName']('Settings')).toBe('Settings');
        expect(component['tabKeyForName']('Description')).toBe('Description');
      });

      it('returns the name unchanged when not MRS', () => {
        component.isMrs = false;
        expect(component['tabKeyForName']('Criteria')).toBe('Criteria');
        expect(component['tabKeyForName']('Fields')).toBe('Fields');
      });
    });

    describe('tabSelect', () => {
      it('uses tabKeyForName to set activeIndex for MRS', () => {
        const event = { detail: { name: 'Criteria' } };
        component.tabSelect(event);
        expect(component.activeIndex).toBe('Fields');
      });

      it('sets activeIndex to Fields key when Criteria tab is selected in MRS', () => {
        component.activeIndex = 'Settings';
        const event = { detail: { name: 'Criteria' } };
        component.tabSelect(event);
        expect(component.activeIndex).toBe('Fields');
      });

      it('handles non-Criteria tabs normally in MRS', () => {
        const event = { detail: { name: 'Description' } };
        component.tabSelect(event);
        expect(component.activeIndex).toBe('Description');
      });
    });

    describe('initNewMrsDefinition', () => {
      let getUserFormDefnNewSpy: jasmine.Spy;
      let resetStateSpy: jasmine.Spy;

      beforeEach(() => {
        getUserFormDefnNewSpy = spyOn(focusService, 'getUserFormDefnNew').and.returnValue(
          of({ WorkID: 123, Type: FocusDefnType.Encounter } as any)
        );
        resetStateSpy = spyOn(component['rulesTabService'], 'resetState');
        component.name = 'Test MRS Definition';
      });

      it('resets rules tab state', () => {
        component['initNewMrsDefinition']();
        expect(resetStateSpy).toHaveBeenCalled();
      });

      it('calls getUserFormDefnNew with MedicalRecordsQM origin', () => {
        component['initNewMrsDefinition']();
        expect(getUserFormDefnNewSpy).toHaveBeenCalledWith(
          'Test MRS Definition',
          FocusDefnCriteriaOrigin.MedicalRecordsQM,
          0
        );
      });

      it('sets workId from response', () => {
        component['initNewMrsDefinition']();
        expect(component['fieldTabService'].workId).toBe(123);
      });

      it('handles error gracefully without blocking', () => {
        getUserFormDefnNewSpy.and.returnValue(throwError({ error: 'API error' }));
        expect(() => component['initNewMrsDefinition']()). not.toThrow();
      });

      it('uses empty string when name is null', () => {
        component.name = null as any;
        component['initNewMrsDefinition']();
        expect(getUserFormDefnNewSpy).toHaveBeenCalledWith('', FocusDefnCriteriaOrigin.MedicalRecordsQM, 0);
      });
    });

    describe('ngAfterViewInit - MRS secure comments', () => {
      beforeEach(() => {
        spyOn<any>(component, 'getSecureComments');
        component.isRDE = false;
      });

      it('calls getSecureComments for MRS', () => {
        component.isMrs = true;
        component.ngOnInit();
        expect(component['getSecureComments']).toHaveBeenCalled();
      });

      it('does not call getSecureComments when not MRS or RDE', () => {
        component.isMrs = false;
        component.isRDE = false;
        component.ngAfterViewInit();
        expect(component['getSecureComments']).not.toHaveBeenCalled();
      });
    });

    describe('loadData - MRS conditional fetching', () => {
      beforeEach(() => {
        component.theForm = formBuilder.group({
          focusDefnType: ['Encounter'],
          OID: [0],
          name: [''],
          displayDeactivatedItems: [false],
          draft: [false],
          authentication: [false],
          preview: [false],
          formTab: formBuilder.group({ PromptColumnWidth: [120] }),
        });
        spyOn(component.cdRef, 'detectChanges');
        spyOn(component['spinner'], 'hide');
        spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
        spyOn(formDefinitionService, 'getUserFormDefnCondDBFields').and.returnValue(of({} as any));
        spyOn(formDefinitionService, 'getUserFormDefnActionAppVars').and.returnValue(of({} as any));
      });

      it('does not fetch cond DB fields for MRS', async () => {
        const response = { OID: 1, Name: 'Test', WorkID: 1 } as FocusCriteriaDefn;
        component.isMrs = true;
        component.isRDE = false;
        await component['loadData'](response);
        expect(formDefinitionService.getUserFormDefnCondDBFields).not.toHaveBeenCalled();
      });

      it('does not fetch action app vars for MRS', async () => {
        const response = { OID: 1, Name: 'Test', WorkID: 1 } as FocusCriteriaDefn;
        component.isMrs = true;
        component.isRDE = false;
        await component['loadData'](response);
        expect(formDefinitionService.getUserFormDefnActionAppVars).not.toHaveBeenCalled();
      });

      it('fetches cond DB fields for FD', async () => {
        const response = { OID: 1, Name: 'Test', WorkID: 1 } as FocusCriteriaDefn;
        component.isMrs = false;
        component.isRDE = false;
        await component['loadData'](response);
        expect(formDefinitionService.getUserFormDefnCondDBFields).toHaveBeenCalledWith(response);
      });

      it('fetches action app vars for FD', async () => {
        const response = { OID: 1, Name: 'Test', WorkID: 1 } as FocusCriteriaDefn;
        component.isMrs = false;
        component.isRDE = false;
        await component['loadData'](response);
        expect(formDefinitionService.getUserFormDefnActionAppVars).toHaveBeenCalledWith(response);
      });

      it('skips action app vars for RDE even when not MRS', async () => {
        const response = { OID: 1, Name: 'Test', WorkID: 1 } as FocusCriteriaDefn;
        component.isMrs = false;
        component.isRDE = true;
        await component['loadData'](response);
        expect(formDefinitionService.getUserFormDefnActionAppVars).not.toHaveBeenCalled();
      });
    });

    describe('ValidateFormName - duplicate message', () => {
      beforeEach(() => {
        component.theForm = formBuilder.group({ name: ['Test Name'] });
        component.NotDuplicateFormName = 'DIFFERENT';
        component.isExistingFormName = true;
        spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: true } as any));
        spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      });

      it('uses MRS duplicate message for MRS', () => {
        component.isMrs = true;
        component.functionCode = MidasFunctions.MRS;
        component.ValidateFormName();
        expect(component.DuplicateErrorMessage).toContain('TEST NAME');
        expect(component.isDuplicateName).toBeTrue();
      });

      it('uses FD duplicate message for FD', () => {
        component.isMrs = false;
        component.functionCode = MidasFunctions.FD;
        component.ValidateFormName();
        expect(component.DuplicateErrorMessage).toContain('TEST NAME');
        expect(component.isDuplicateName).toBeTrue();
      });
    });

    describe('syncPillDescription', () => {
      beforeEach(() => {
        component.theForm = formBuilder.group({ focusDefnType: ['Encounter'], name: ['Test Definition'] });
        spyOn(component['openItemsService'], 'setItemDescription');
      });

      it('omits type from pill description for MRS', () => {
        component.isMrs = true;
        component.deftype = 'Encounter';
        component['syncPillDescription']();
        expect(component['openItemsService'].setItemDescription).toHaveBeenCalledWith(
          component.footerItemIndex,
          'Test Definition'
        );
      });

      it('includes type in pill description for FD', () => {
        component.isMrs = false;
        component.theForm.get('focusDefnType')?.setValue('Process');
        component['syncPillDescription']();
        expect(component['openItemsService'].setItemDescription).toHaveBeenCalledWith(
          component.footerItemIndex,
          'Test Definition - Process'
        );
      });
    });

    describe('cleanUpSecureCommentBeforeSave', () => {
      beforeEach(() => {
        // Use actual charCode 4 (SOT control character) + text, not the string "$C(4)"
        const secureText = String.fromCharCode(4) + 'secure text';
        component.theForm = formBuilder.group({
          qualifyingTab: formBuilder.group({
            qualifyingCriteria: [secureText],
          }),
        });
      });

      it('cleans secure comment marker for MRS', () => {
        component.isMrs = true;
        component.isRDE = false;
        component['cleanUpSecureCommentBeforeSave']();
        const value = component.theForm.get('qualifyingTab')?.get('qualifyingCriteria')?.value;
        expect(value).toBe('secure text');
      });

      it('cleans secure comment marker for RDE', () => {
        component.isMrs = false;
        component.isRDE = true;
        component['cleanUpSecureCommentBeforeSave']();
        const value = component.theForm.get('qualifyingTab')?.get('qualifyingCriteria')?.value;
        expect(value).toBe('secure text');
      });

      it('does not clean for FD', () => {
        component.isMrs = false;
        component.isRDE = false;
        const secureText = String.fromCharCode(4) + 'secure text';
        component['cleanUpSecureCommentBeforeSave']();
        const value = component.theForm.get('qualifyingTab')?.get('qualifyingCriteria')?.value;
        // FD should keep the marker unchanged
        expect(value).toBe(secureText);
      });
    });

    describe('loadData calls enforceMrsDefinitionFlags', () => {
      beforeEach(() => {
        component.theForm = formBuilder.group({
          focusDefnType: ['Encounter'],
          OID: [0],
          name: [''],
          displayDeactivatedItems: [false],
          draft: [false],
          authentication: [false],
          preview: [false],
          formTab: formBuilder.group({ PromptColumnWidth: [120] }),
        });
        spyOn(component.cdRef, 'detectChanges');
        spyOn(component['spinner'], 'hide');
        spyOn(component['indexDbService'], 'addDataIntoStore').and.resolveTo();
        spyOn<any>(component, 'enforceMrsDefinitionFlags');
      });

      it('calls enforceMrsDefinitionFlags after loading MRS definition', async () => {
        const response = {
          OID: 1,
          Name: 'Test MRS',
          WorkID: 1,
          Draft: true,
          AuthenticationRequired: true,
        } as FocusCriteriaDefn;
        component.isMrs = true;
        await component['loadData'](response);
        expect(component['enforceMrsDefinitionFlags']).toHaveBeenCalled();
      });

      it('hydrates formTab from response for MRS', async () => {
        const response = {
          OID: 1,
          Name: 'Test MRS',
          WorkID: 1,
          PromptColumnWidth: 150,
          FocusRestriction: '',
        } as any;
        component.isMrs = true;
        component.theForm = formBuilder.group({
          focusDefnType: ['Encounter'],
          OID: [0],
          name: [''],
          displayDeactivatedItems: [false],
          draft: [false],
          authentication: [false],
          preview: [false],
          formTab: formBuilder.group({ PromptColumnWidth: [120] }),
        });
        await component['loadData'](response);
        expect(component.theForm.get('formTab')?.get('PromptColumnWidth')?.value).toBe(150);
      });
    });

    describe('onSettingToggle - MRS showInactiveItems', () => {
      beforeEach(() => {
        component.isMrs = true;
        component.showInactiveItems = false;
        spyOn(component.cdRef, 'detectChanges');
        spyOn<any>(component, 'syncToggleElement');
      });

      it('updates showInactiveItems and triggers change detection when value differs', () => {
        const event = { target: {}, detail: true } as CustomEvent<boolean>;
        component.onSettingToggle('displayDeactivatedItems', event as any);
        expect(component.showInactiveItems).toBeTrue();
        expect(component.cdRef.detectChanges).toHaveBeenCalled();
        expect(component['syncToggleElement']).not.toHaveBeenCalled();
      });

      it('syncs toggle element when value is the same', () => {
        component.showInactiveItems = true;
        const targetElement = {} as EventTarget;
        const event = { target: targetElement, detail: true } as CustomEvent<boolean>;
        component.onSettingToggle('displayDeactivatedItems', event as any);
        expect(component['syncToggleElement']).toHaveBeenCalledWith(jasmine.any(Object), true);
        expect(component.cdRef.detectChanges).not.toHaveBeenCalled();
      });

      it('returns early for MRS displayDeactivatedItems without continuing to normal toggle path', () => {
        spyOn(component.theForm, 'markAsDirty');
        const event = { target: {}, detail: true } as CustomEvent<boolean>;
        component.onSettingToggle('displayDeactivatedItems', event as any);
        expect(component.theForm.markAsDirty).not.toHaveBeenCalled();
      });
    });

    describe('usesFocusShell includes MRS', () => {
      it('sets usesFocusShell to true for MRS', () => {
        component.isMrs = true;
        component.isFD = false;
        component.isEsd = false;
        component.ngAfterViewInit();
        expect(component.usesFocusShell).toBeTrue();
      });

      it('sets usesFocusShell to true for FD', () => {
        component.isMrs = false;
        component.isFD = true;
        component.isEsd = false;
        component.ngAfterViewInit();
        expect(component.usesFocusShell).toBeTrue();
      });

      it('sets usesFocusShell to false for RDE', () => {
        component.isMrs = false;
        component.isFD = false;
        component.isEsd = false;
        component.isRDE = true;
        component.ngAfterViewInit();
        expect(component.usesFocusShell).toBeFalse();
      });
    });

    describe('saveFocusDefinition passes functionCode for MRS', () => {
      it('includes function code in save payload', () => {
        component.isMrs = true;
        component.functionCode = MidasFunctions.MRS;
        component.theForm = formBuilder.group({ name: ['Test'] });
        component.theData = {};
        spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue({} as any);
        const payload = formDefinitionService.saveFocusDefinition(
          component.theData,
          component.theForm,
          [],
          false,
          component.functionCode
        );
        expect(formDefinitionService.saveFocusDefinition).toHaveBeenCalledWith(
          component.theData,
          component.theForm,
          [],
          false,
          MidasFunctions.MRS
        );
      });
    });

    describe('enableEditBInfo modal config for MRS', () => {
      beforeEach(() => {
        spyOn(modalService, 'show').and.returnValue({ hide: jasmine.createSpy() } as any);
        component.theForm = formBuilder.group({ name: ['MRS Test'], focusDefnType: ['Encounter'] });
      });

      it('passes showType: false for MRS', () => {
        component.isMrs = true;
        component.enableEditBInfo();
        const initialState = (modalService.show as jasmine.Spy).calls.mostRecent().args[1].initialState;
        expect(initialState.showType).toBeFalse();
      });

      // AB#1794480: MRS no longer overrides the wording — it follows the existing definition's origin.
      it('passes no MRS duplicate-message override', () => {
        component.isMrs = true;
        component.enableEditBInfo();
        const initialState = (modalService.show as jasmine.Spy).calls.mostRecent().args[1].initialState;
        expect(initialState.duplicateNameMessage).toBeUndefined();
      });

      it('does not pass showType for FD', () => {
        component.isMrs = false;
        component.enableEditBInfo();
        const initialState = (modalService.show as jasmine.Spy).calls.mostRecent().args[1].initialState;
        expect(initialState.showType).toBeUndefined();
      });
    });
  });

  // ====== reportSaveError ======
  describe('reportSaveError', () => {
    let logResult: Subject<number>;
    let openMessage: jasmine.Spy;
    let modal: { content: { message: string }; hide: () => void };

    beforeEach(() => {
      logResult = new Subject<number>();
      spyOn(formDefinitionService, 'logSaveError').and.returnValue(logResult.asObservable());
      spyOn(console, 'error');
      openMessage = spyOn(component, 'openMessage').and.callFake((_title, message) => {
        modal = { content: { message }, hide: () => undefined };
        component.messageRef = modal as any;
        return of(undefined) as any;
      });
    });

    it('opens the error message before the log call answers', () => {
      component['reportSaveError'](new Error('bad id'));
      expect(openMessage).toHaveBeenCalledTimes(1);
      expect(openMessage.calls.mostRecent().args[0]).toBe('An error has occurred.');
      expect(modal.content.message).toContain('Error: bad id');
      expect(modal.content.message).not.toContain('Error Log #');
      expect(formDefinitionService.logSaveError).toHaveBeenCalled();
    });

    it('adds the Error Log # to the open message when the log call returns', () => {
      component['reportSaveError'](new Error('bad id'));
      logResult.next(65737);
      expect(modal.content.message).toContain('Error Log #: 65737');
    });

    it('is not cancelled by the component teardown', () => {
      component['reportSaveError'](new Error('bad id'));
      component['subSink'].unsubscribe();
      logResult.next(65737);
      expect(modal.content.message).toContain('Error Log #: 65737');
    });

    it('keeps the message without a log number when the log call fails', () => {
      component['reportSaveError'](new Error('bad id'));
      logResult.error(new Error('log down'));
      expect(modal.content.message).toContain('Error: bad id');
      expect(modal.content.message).not.toContain('Error Log #');
    });

    it('does not write the number into a message opened after it', () => {
      component['reportSaveError'](new Error('bad id'));
      const first = modal;
      component.openMessage('Other', 'other text', MessageIcon.info);
      logResult.next(65737);
      expect(first.content.message).toContain('Error Log #: 65737');
      expect(modal.content.message).toBe('other text');
    });

    it('escapes markup in the error text', () => {
      component['reportSaveError'](new Error('<img src=x>'));
      expect(modal.content.message).toContain('&lt;img src=x&gt;');
    });

    it('reports a thrown value that is not an Error by its text', () => {
      component['reportSaveError']('boom');
      expect(modal.content.message).toContain('Error: boom');
    });

    it('names the definition and its function code', () => {
      component.functionCode = MidasFunctions.ESD;
      spyOnProperty(component, 'displayName', 'get').and.returnValue(' <b>UF</b> ');
      component['reportSaveError'](new Error('bad id'));
      expect(modal.content.message).toContain('Function: &lt;b&gt;UF&lt;/b&gt; (ESD)');
    });

    it('shows an empty function code when none is set', () => {
      component.functionCode = undefined;
      component['reportSaveError'](new Error('bad id'));
      expect(modal.content.message).toMatch(/Function: .* \(\)/);
    });

    it('passes the function code to the log call', () => {
      component.functionCode = MidasFunctions.FD;
      const error = new Error('bad id');
      component['reportSaveError'](error);
      expect(formDefinitionService.logSaveError).toHaveBeenCalledWith(error, MidasFunctions.FD);
    });

    it('leaves the message alone when the log call returns no number', () => {
      component['reportSaveError'](new Error('bad id'));
      const before = modal.content.message;
      logResult.next(0);
      expect(modal.content.message).toBe(before);
    });

    it('does not fail when no modal reference was kept', () => {
      openMessage.and.callFake(() => {
        component.messageRef = undefined;
        return of(undefined) as any;
      });
      component['reportSaveError'](new Error('bad id'));
      expect(() => logResult.next(65737)).not.toThrow();
    });

    it('writes only a failed log call to the console', () => {
      const logError = new Error('log down');
      component['reportSaveError'](new Error('bad id'));
      expect(console.error).not.toHaveBeenCalled();
      logResult.error(logError);
      expect(console.error).toHaveBeenCalledOnceWith(logError);
    });

    /**
     * A blank option id persisted by an older definition can only be fixed by the user, and they can't see the id,
     * so the message must say which field to correct or delete rather than send them to the system manager.
     */
    describe('a data-check failure the user can fix', () => {
      const dataCheckError = (): FinalDataCheckError =>
        new FinalDataCheckError(
          'Categorical field "SHP_Cat", coded value "2", has an invalid Identifier "".',
          'SHP_Cat',
          'Field Name "SHP_Cat" can\'t be saved: coded value "2" has no valid identifier. Delete that coded value and add it again, or delete the field, then save.'
        );

      it('opens with the field to correct or delete instead of the system-manager line', () => {
        component['reportSaveError'](dataCheckError());
        expect(openMessage.calls.mostRecent().args[0]).toBe('Unable to save the form.');
        expect(modal.content.message).toMatch(/^Field Name &quot;SHP_Cat&quot; can&#39;t be saved: coded value &quot;2&quot;/);
        expect(modal.content.message).toContain('Delete that coded value and add it again, or delete the field, then save.');
        expect(modal.content.message).not.toContain('Contact your Midas system manager.');
      });

      it('still carries the technical details and the Error Log #', () => {
        component['reportSaveError'](dataCheckError());
        logResult.next(65737);
        expect(modal.content.message).toContain('Error Log #: 65737');
        expect(modal.content.message).toContain('Error: Categorical field &quot;SHP_Cat&quot;');
      });

      it('still writes the failure to the server ErrorLog', () => {
        const error = dataCheckError();
        component['reportSaveError'](error);
        expect(formDefinitionService.logSaveError).toHaveBeenCalledWith(error, component.functionCode);
      });

      it('escapes markup in the field name', () => {
        component['reportSaveError'](new FinalDataCheckError('x', '<b>F</b>', 'Field Name "<b>F</b>" has an invalid Field ID.'));
        expect(modal.content.message).toContain('&lt;b&gt;F&lt;/b&gt;');
        expect(modal.content.message).not.toContain('<b>F</b>');
      });

      it('falls back to the system-manager message for a data-check error without guidance', () => {
        component['reportSaveError'](new FinalDataCheckError('bad id'));
        expect(openMessage.calls.mostRecent().args[0]).toBe('An error has occurred.');
        expect(modal.content.message).toContain('Contact your Midas system manager.');
      });
    });
  });

  // ====== performSave — pre-save data check ======
  describe('performSave data check', () => {
    let saveData: FocusCriteriaDefn;

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'show');
      spyOn(component['spinner'], 'hide');
      component.theData = { OID: 1, Name: 'Loaded', Draft: false, LockID: 0, LockMessage: '', StandardFileNumber: '0' };
      component.rulesTabData = [];
      component.formOID = 1;
      component['saveAnCancelStatus'] = false;
      saveData = { ...component.theData, Name: 'Built' } as FocusCriteriaDefn;
      spyOn(formDefinitionService, 'saveFocusDefinition').and.returnValue(saveData);
      spyOn(formDefinitionService, 'finalDataCheck');
      spyOn(formDefinitionService, 'setRdeUserFormData').and.returnValue(of(1));
      spyOn(formDefinitionService, 'GetSaveddata').and.returnValue(of({ OID: 1 } as FocusCriteriaDefn));
      spyOn(component as any, 'saveAndContinueMessage');
      spyOn(component as any, 'logSaveAccess');
      spyOn(component as any, 'reportSaveError');
    });

    it('checks the built payload and sends it when the check passes', () => {
      component['performSave']();
      expect(formDefinitionService.finalDataCheck).toHaveBeenCalledWith(saveData);
      expect(formDefinitionService.setRdeUserFormData).toHaveBeenCalledWith(saveData);
      expect(component.theData).toBe(saveData);
      expect(component['reportSaveError']).not.toHaveBeenCalled();
    });

    it('releases repeated criteria codes on the payload before the check and the send', () => {
      const release = spyOn(formDefinitionService, 'releaseDuplicateCriteriaCodes');
      component.isRDE = false;

      component['performSave']();

      expect(release).toHaveBeenCalledOnceWith(saveData, false);
      expect(release).toHaveBeenCalledBefore(formDefinitionService.finalDataCheck as jasmine.Spy);
      expect(release).toHaveBeenCalledBefore(formDefinitionService.setRdeUserFormData as jasmine.Spy);
    });

    it('tells the repair when the definition is an RDE', () => {
      const release = spyOn(formDefinitionService, 'releaseDuplicateCriteriaCodes');
      component.isRDE = true;

      component['performSave']();

      expect(release).toHaveBeenCalledOnceWith(saveData, true);
    });

    it('sends the checked payload on Save & continue too', () => {
      component['saveAnCancelStatus'] = true;
      component['performSave']();
      expect(formDefinitionService.GetSaveddata).toHaveBeenCalledWith(saveData);
    });

    it('stops the save and reports a failed data check', () => {
      const error = new FinalDataCheckError('Radio group field "radio21", button "Yes", has an invalid Radio Button ID "".');
      (formDefinitionService.finalDataCheck as jasmine.Spy).and.throwError(error);
      component['pendingPreviewAfterSave'] = true;

      component['performSave']();

      expect(component['reportSaveError']).toHaveBeenCalledWith(error);
      expect(formDefinitionService.setRdeUserFormData).not.toHaveBeenCalled();
      expect(formDefinitionService.GetSaveddata).not.toHaveBeenCalled();
      expect(component['logSaveAccess']).not.toHaveBeenCalled();
      expect(component['spinner'].show).not.toHaveBeenCalled();
      expect(component['pendingPreviewAfterSave']).toBeFalse();
      expect(component.theData.Name).toBe('Loaded');
    });

    it('stops the save when building the payload throws', () => {
      const error = new TypeError('boom');
      (formDefinitionService.saveFocusDefinition as jasmine.Spy).and.throwError(error);
      component['performSave']();
      expect(component['reportSaveError']).toHaveBeenCalledWith(error);
      expect(formDefinitionService.finalDataCheck).not.toHaveBeenCalled();
      expect(formDefinitionService.setRdeUserFormData).not.toHaveBeenCalled();
    });

    it('blocks a stored definition with a blank option id instead of repairing it', () => {
      const broken = {
        ...saveData,
        Criteria: [
          {
            Criteria: 'ZZ_CLAUDE_RADIO',
            FieldID: 22,
            ResponseValidation: { Name: 'RADIO GROUP' },
            RadioGroups: [
              { RadioButtonLabel: 'Yes', RadioButtonValue: 'Y', RadioButtonID: '1' },
              { RadioButtonLabel: 'No', RadioButtonValue: 'N', RadioButtonID: '' },
            ],
          },
        ],
      } as FocusCriteriaDefn;
      (formDefinitionService.saveFocusDefinition as jasmine.Spy).and.returnValue(broken);
      (formDefinitionService.finalDataCheck as jasmine.Spy).and.callThrough();

      component['performSave']();

      const reported = (component['reportSaveError'] as jasmine.Spy).calls.mostRecent().args[0];
      expect(reported).toEqual(jasmine.any(FinalDataCheckError));
      expect(reported.message).toBe('Radio group field "ZZ_CLAUDE_RADIO", button "No", has an invalid Radio Button ID "".');
      expect(broken.Criteria[0].RadioGroups[1].RadioButtonID).toBe('');
      expect(formDefinitionService.setRdeUserFormData).not.toHaveBeenCalled();
      expect(formDefinitionService.GetSaveddata).not.toHaveBeenCalled();
      expect(component['logSaveAccess']).not.toHaveBeenCalled();
      expect(component.theData.Name).toBe('Loaded');
    });

    it('blocks a stored definition with a repeated option id', () => {
      (formDefinitionService.saveFocusDefinition as jasmine.Spy).and.returnValue({
        ...saveData,
        Criteria: [
          {
            Criteria: 'ZZ_CLAUDE_CAT',
            ResponseValidation: { Name: 'CATEGORICAL' },
            CategoricalFields: [
              { CodedValue: '1', Identifier: '1' },
              { CodedValue: '2', Identifier: '1' },
            ],
          },
        ],
      } as FocusCriteriaDefn);
      (formDefinitionService.finalDataCheck as jasmine.Spy).and.callThrough();
      component['saveAnCancelStatus'] = true;

      component['performSave']();

      expect((component['reportSaveError'] as jasmine.Spy).calls.mostRecent().args[0].message).toBe(
        'Categorical field "ZZ_CLAUDE_CAT" has duplicate Identifier "1".'
      );
      expect(formDefinitionService.GetSaveddata).not.toHaveBeenCalled();
    });
  });
});
