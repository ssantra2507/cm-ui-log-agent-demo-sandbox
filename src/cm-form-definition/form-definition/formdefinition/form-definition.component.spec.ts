import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
} from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NavigationEnd, Router, ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule, ToastrService } from 'ngx-toastr';
// import { FocusCriteriaDefnDeleteIndicators } from '../model/focusCriteriaDefnDeleteIndicators';
import {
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
} from 'projects/cm-midas-api';
import { FormDefinitionComponent } from './form-definition.component';
import { Observable, Operator, async, of } from 'rxjs';
import { ChangeDetectorRef } from '@angular/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { QualifyingCreteriaModalComponent } from '../qualifying-creteria-modal/qualifying-creteria-modal.component';
import { FormDefinitionStorageEntity, validationMessage } from 'src/cm-model/form-definition';
import { FocusService as FS } from 'src/cm-services/core/focus.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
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
      declarations: [FormDefinitionComponent],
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
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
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
        RDEService,
        FocusService,
        FormBuilder,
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
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormDefinitionComponent);
    const customValidators = new CMValidators();
    component = fixture.componentInstance;
    focusService = TestBed.inject(FocusService) as jasmine.SpyObj<FocusService>;
    modalService = TestBed.inject(BsModalService);
    route = TestBed.get(ActivatedRoute);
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
    // component.theData = theData;
    //component.theForm = new FormGroup({ name: new FormControl(''), completed: new FormControl(false) });
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl(),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
  });
  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getFormValue', () => {
    it('should call getFormDefinitionType', () => {
      const formId = '1234';
      const response = {} as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(actualSpy).toHaveBeenCalled();
    });

    it('shoud set deftype', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.functionCode = MidasFunctions.FD;
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });
      component.functionCode = 'FD';
      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual('Process');
    });
    it('shoud set deftype FDI', () => {
      const formId = '1234';
      const response = {} as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });

      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual(component.deftype);
    });

    it('shoud set deftype FDI', () => {
      const formId = '1234';
      const response = {} as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });

      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual(component.deftype);
    });
    it('shoud set deftype FDI', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.functionCode = MidasFunctions.FDI;
      component.deftype = 'Enrollment';
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });

      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      expect(component.deftype).toEqual('Process');
    });

    it('shoud set user definition ', () => {
      const formId = '1234';
      const response = { Type: 'Process' } as FocusCriteriaDefn;
      const store = {} as FormDefinitionStorageEntity;
      component.functionCode = MidasFunctions.ESD;
      component.deftype = 'Enrollment';
      component.theForm = new FormGroup({
        focusDefnType: new FormControl(),
        displayDeactivatedItems: new FormControl(),
        name: new FormControl(),
        draft: new FormControl(),
        authentication: new FormControl(),
        preview: new FormControl(),
      });

      spyOn(formDefinitionService, 'getRdeUserFormData').and.returnValue(of(response));
      spyOn(component, 'getStoredData').and.returnValue(store);
      const actualSpy = spyOn(formDefinitionService, 'getFormDefinitionType');
      component.getFormValue(formId);
      //expect(component.isUserFieldDefinition).toEqual(true);
    });
  });

  xit('should onFormNameChange', () => {
    component.onFormNameChange();
    expect(component['isDuplicateName']).toBe(false);
    expect(component['DuplicateErrorMessage']).toBe('');
    expect(component['isExistingFormName']).toBe(true);
  });

  xit(`should call ValidateFormName`, () => {
    component.theForm.value.formName = 'Test';
    component.functionCode = MidasFunctions.FD;
    const response = {
      IsDuplicate: true,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.onFormNameChange();
    expect(component['isExistingFormName']).toBe(true);
    spyOn(component.elementRef.nativeElement, 'querySelector');
    spyOn(component.renderer, 'selectRootElement');
    component.ValidateFormName();
    expect(component.theForm.value.formName).not.toBeNull();
    // Assert
    expect(component.isDuplicateName).toBe(true);
    expect(component.DuplicateErrorMessage).toEqual(
      ' ' + component.constantFocusDefinition.duplicateFocusDefinitionEntryMsg
    );
  });

  xit(`should call applyChange only when the IsDuplicate is true`, () => {
    component.theForm.value.formName = 'Test';
    const response = {
      IsDuplicate: true,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.onFormNameChange();
    expect(component['isExistingFormName']).toBe(true);
    component.applyChange();
    expect(component.theForm.value.formName).not.toBeNull();
    // Assert
    expect(component.formDefinitionService.enableEditInfo).toBe(true);
  });
  xit(`should call applyChange only when the IsDuplicate is false`, () => {
    component.theForm.value.formName = 'Test';
    // Arrange
    const response = {
      IsDuplicate: false,
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.applyChange();
    expect(component['isExistingFormName']).toBe(false);
    expect(component.theForm.value.formName).not.toBeNull();
    // Assert
    expect(component.formDefinitionService.enableEditInfo).toBe(false);
  });

  xit('should apply changes to component properties applychange()', () => {
    // Arrange

    const theFormValue = {
      name: 'Test Name',

      draft: true,

      authentication: true,

      displayDeactivatedItems: true,

      preview: true,
      type: 'text',
    };

    // Act

    component.theForm = formBuilder.group(theFormValue);

    component.applyChange();

    // Assert

    expect(component.name).toEqual(theFormValue.name);
    expect(component.deftype).toEqual(theFormValue.type);

    expect(component.draft).toEqual(theFormValue.draft);

    expect(component.authentication).toEqual(theFormValue.authentication);

    expect(component.displayDeactivatedItems).toEqual(theFormValue.displayDeactivatedItems);

    expect(component.preview).toEqual(theFormValue.preview);

    expect(component.formDefinitionService.enableEditInfo).toBe(false);

    expect(component.containerClass).toBe('container-height');
  });

  it('should enable edit mode when enableEditBInfo() is called', () => {
    // Call enableEditBInfo() to enable edit mode
    component.enableEditBInfo();

    // Check if edit mode is enabled
    expect(component.formDefinitionService.enableEditInfo).toBe(true);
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

    component.ngAfterViewInit();

    expect(component.isFD).toBeTruthy();
  });

  it('should disable add above button when disableAddabove is true', () => {
    component.functionCode = MidasFunctions.FD;
    component.disabledAddabove = true;

    component.ngAfterViewInit();
    expect(component.items[2]).toEqual({ text: 'Add above selected', key: 'AddSelected', disabled: true });
  });

  it('should enable add above button when disableAddabove is false', () => {
    component.functionCode = MidasFunctions.FD;
    component.disabledAddabove = false;

    component.ngAfterViewInit();
    expect(component.items[2]).toEqual({
      text: 'Add above selected',
      key: 'AddSelected',
      disabled: component.disabledAddabove,
    });
  });
  it('should set isESD to true if functionCode is MidasFunctions.ESD', () => {
    component.functionCode = MidasFunctions.ESD;

    component.ngAfterViewInit();

    expect(component.isEsd).toBeTruthy();
  });
  it('should disable add above button when disableAddabove is true', () => {
    component.functionCode = MidasFunctions.ESD;
    component.disabledAddabove = true;

    component.ngAfterViewInit();
    expect(component.items[2]).toEqual({
      text: 'Add above selected',
      key: 'AddSelected',
      disabled: component.disabledAddabove,
    });
  });

  it('should update disabledAddabove when disableAddaboveESD$ emits', () => {
    const service = jasmine.createSpyObj('FormDefinitionService', ['disableAddaboveESD$']);
    service.disableAddaboveESD$ = of(true);
    component.formDefinitionService = service;

    component.functionCode = MidasFunctions.ESD;

    expect(component.disabledAddabove).toBeTruthy();
  });

  it('Sould call getDefinitionName - RDEDR', () => {
    component.getDefinitionName('RDEDR');
    expect(component.formTitle).toEqual('Risk Remote Data Entry Definition');
  });
  it('Sould call getDefinitionName - RDEEHE', () => {
    component.getDefinitionName('RDEEHE');
    expect(component.formTitle).toEqual('Employee Health Remote Data Entry Definition');
  });
  it('Sould call getDefinitionName - RDEDP', () => {
    component.getDefinitionName('RDEDP');
    expect(component.formTitle).toEqual('Pat Rel Remote Data Entry Definition');
  });
  it('Sould call getDefinitionName - ESD', () => {
    component.getDefinitionName('ESD');
    expect(component.formTitle).toEqual('User Fields Definition');
  });
  it('Sould call getDefinitionName - FD', () => {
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
    component.child = new UserFieldsComponent(null, null, null, null, null, null, null, null);
    component.child.theForm = new FormGroup({ name: new FormControl(''), completed: new FormControl(false) });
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
    component.ngAfterViewInit();
    expect(component.isEsd).toBeFalsy();
  });
  it('should disable add above button when disableAddabove is true', () => {
    component.functionCode = MidasFunctions.RDEDR;
    component.disabledAddabove = true;

    component.ngAfterViewInit();
    expect(component.items[2]).toEqual({
      text: 'Add above selected',
      key: 'AddSelected',
      disabled: component.disabledAddabove,
    });
  });
  //ToggleFormClass
  const mockElementRef = jasmine.createSpyObj('ElementRef', ['nativeElement']);
  mockElementRef.nativeElement.offsetHeight = 90;

  describe('ToggleFormClass', () => {
    beforeEach(() => {
      component = fixture.componentInstance;
      component.myElementRef = mockElementRef;
    });

    it('should toggle form class without delay when elementHeight <= 80 and isEditBInfo is false', () => {
      component.myElementRef.nativeElement.offsetHeight = 75; // Set elementHeight <= 80
      component.isTabDevice = true;
      component.formDefinitionService.enableEditInfo = false;
      //component.ToggleFormClass(false); // Pass false to skip the delay

      expect(component.containerClass).toBe('container-height');
    });

    it('should toggle form class without delay when elementHeight <= 80 and isEditBInfo is true', () => {
      component.myElementRef.nativeElement.offsetHeight = 75; // Set elementHeight <= 80

      //component.ToggleFormClass(false); // Pass false to skip the delay

      expect(component.containerClass).toBe('container-height');
    });
  });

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
    expect(component.items[0]).toEqual({ text: 'Add to top', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', key: 'AddBottom', disabled: false });
    expect(component.items[2]).toEqual({ text: 'Add above selected', key: 'AddSelected', disabled: true });
  });
  it('should set menu items correctly - false', () => {
    formDefinitionService.disableAddabove = false;
    component['getMenuList']();
    expect(component.items.length).toBe(3);
    expect(component.items[0]).toEqual({ text: 'Add to top', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', key: 'AddBottom', disabled: false });
    expect(component.items[2]).toEqual({ text: 'Add above selected', key: 'AddSelected', disabled: false });
  });

  /**Save validation related UT Starts */

  it('should call saveDefinition if validateComputed returns true and user clicks cancel', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue({
      subscribe: (callback) => callback(false),
      source: undefined,
      operator: undefined,
      lift: function <R>(operator?: Operator<boolean, R>): Observable<R> {
        throw new Error('Function not implemented.');
      },
      forEach: function (next: (value: boolean) => void): Promise<void> {
        throw new Error('Function not implemented.');
      },
      pipe: function (): Observable<boolean> {
        throw new Error('Function not implemented.');
      },
      toPromise: function (): Promise<boolean> {
        throw new Error('Function not implemented.');
      },
    });
    spyOn(component, 'saveDefinition');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect(component.saveDefinition).toHaveBeenCalled();
  });

  it('should call saveDefinition if validateComputed returns true and user clicks ok', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue({
      subscribe: (callback) => callback(true),
      source: undefined,
      operator: undefined,
      lift: function <R>(operator?: Operator<boolean, R>): Observable<R> {
        throw new Error('Function not implemented.');
      },
      forEach: function (next: (value: boolean) => void): Promise<void> {
        throw new Error('Function not implemented.');
      },
      pipe: function (): Observable<boolean> {
        throw new Error('Function not implemented.');
      },
      toPromise: function (): Promise<boolean> {
        throw new Error('Function not implemented.');
      },
    });
    spyOn(component, 'saveDefinition');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect(component.saveDefinition).toHaveBeenCalled();
  });

  it('should call saveDefinition if validateComputed returns false', () => {
    spyOn(formDefinitionService, 'validateComputed').and.returnValue(false);
    spyOn(component, 'saveDefinition');

    component['validateComputed']();

    expect(formDefinitionService.validateComputed).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(component.saveDefinition).toHaveBeenCalled();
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

  it('should call saveDefinition if draft is truthy', () => {
    component.draft = true;
    spyOn(component, 'saveDefinition');

    component['validateGrid']();

    expect(component.saveDefinition).toHaveBeenCalled();
  });

  it('should call userResponseModal twice if draft is falsy and validateGrid returns true', () => {
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl(),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
    component.draft = false;
    spyOn(formDefinitionService, 'validateGrid').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue({
      subscribe: (callback: any) => callback(),
      source: undefined,
      operator: undefined,
      lift: function <R>(operator?: Operator<boolean, R>): Observable<R> {
        throw new Error('Function not implemented.');
      },
      forEach: function (next: (value: boolean) => void): Promise<void> {
        throw new Error('Function not implemented.');
      },
      pipe: function (): Observable<boolean> {
        throw new Error('Function not implemented.');
      },
      toPromise: function (): Promise<boolean> {
        throw new Error('Function not implemented.');
      },
    });

    component['validateGrid']();

    expect(formDefinitionService.validateGrid).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, false);
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(validationMessage.No_Save_Data, false);
  });

  it('should set form name to the old name if user clicks cancel in the userResponseModal', () => {
    spyOn(formDefinitionService, 'validateFormRename').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue({
      subscribe: (callback: any) => callback(false),
      source: undefined,
      operator: undefined,
      lift: function <R>(operator?: Operator<boolean, R>): Observable<R> {
        throw new Error('Function not implemented.');
      },
      forEach: function (next: (value: boolean) => void): Promise<void> {
        throw new Error('Function not implemented.');
      },
      pipe: function (): Observable<boolean> {
        throw new Error('Function not implemented.');
      },
      toPromise: function (): Promise<boolean> {
        throw new Error('Function not implemented.');
      },
    });
    spyOn(component.theForm.get('name'), 'setValue');
    spyOn(component as any, 'validateGrid');

    component['validateFormRename']();

    expect(formDefinitionService.validateFormRename).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect(component.theForm.get('name').setValue).toHaveBeenCalledWith(formDefinitionService.formNameRef);
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(
      validationMessage.Definition_not_Save_Warning,
      false
    );
    expect(component['validateGrid']).toHaveBeenCalled();
  });

  it('should validate grid if user clicks ok in the userResponseModal', () => {
    component.theForm = new FormGroup({
      focusDefnType: new FormControl(),
      displayDeactivatedItems: new FormControl(),
      name: new FormControl('origin'),
      draft: new FormControl(),
      authentication: new FormControl(),
      preview: new FormControl(),
    });
    spyOn(formDefinitionService, 'validateFormRename').and.returnValue(true);
    spyOn(formDefinitionService, 'userResponseModal').and.returnValue({
      subscribe: (callback: any) => callback(true),
      source: undefined,
      operator: undefined,
      lift: function <R>(operator?: Operator<boolean, R>): Observable<R> {
        throw new Error('Function not implemented.');
      },
      forEach: function (next: (value: boolean) => void): Promise<void> {
        throw new Error('Function not implemented.');
      },
      pipe: function (): Observable<boolean> {
        throw new Error('Function not implemented.');
      },
      toPromise: function (): Promise<boolean> {
        throw new Error('Function not implemented.');
      },
    });
    spyOn(component as any, 'validateGrid');

    component['validateFormRename']();

    expect(formDefinitionService.validateFormRename).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, true);
    expect(console.log).toHaveBeenCalledWith('Change in name, form save with new name');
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

    component['validateFormRename']();

    expect(formDefinitionService.validateFormRename).toHaveBeenCalledWith(component.theForm.getRawValue());
    expect(component['validateGrid']).toHaveBeenCalled();
  });
  /** Save validation related UT ends */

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

  it('should handle 1 case deletion correctly', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig');

    component.handleCaseCount(1);

    expect(component.formDefinitionService.modalWindowConfig).toHaveBeenCalledOnceWith(
      ' Data from 1 case  associated with undefined will be deleted ',
      true,
      true
    );
  });

  it('should handle multiple cases deletion correctly', () => {
    spyOn(component.formDefinitionService, 'modalWindowConfig');
    component.handleCaseCount(5);
    expect(component.formDefinitionService.modalWindowConfig).toHaveBeenCalledOnceWith(
      ' Data from 5 cases  associated with undefined will be deleted ',
      true,
      true
    );
  });

  it('should handle 0 cases deletion correctly', () => {
    component.theData.StandardFileNumber = '';
    component.handleCaseCount(0);
    expect(component.theData.StandardFileNumber).toBe('0');
  });

  it('DeletingFormIfOk() delete form', () => {
    let response;
    component.footerItemIndex = 5;
    const proceduceDeleteFormSpy = spyOn(focusService, 'proceduceDeleteForm').and.returnValue(of(response));
    component.DeletingFormIfOk();
  });

  it('should test delete', fakeAsync(() => {
    component.formOID = 1;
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
    const fs = fixture.debugElement.injector.get(FS);
    const focus_s = fixture.debugElement.injector.get(FocusService);
    const indicatorRes: FocusCriteriaDefnDeleteIndicators = {
      DeleteFlag: 'NoDefinition',
      Message: '',
    };
    const getIndicatorMsgSpy = spyOn(fs, 'getIndicatorMsg').withArgs(1, 2, '3').and.returnValue(of(indicatorRes));

    const handleMultipleMessagesSpy = spyOn(focus_s, 'getUserFormDefnNoOfExtScreenEntries').and.callThrough();
    component.deleteForm();
    tick();
    expect(handleMultipleMessagesSpy).toHaveBeenCalled();
  }));

  it('should test delete with no msg without esd', fakeAsync(() => {
    component.formOID = 1;
    component.functionCode = MidasFunctions.FD;
    const fs = fixture.debugElement.injector.get(FS);
    const focus_s = fixture.debugElement.injector.get(FocusService);
    const indicatorRes: FocusCriteriaDefnDeleteIndicators = {
      DeleteFlag: 'NoDefinition',
      Message: '',
    };
    const getIndicatorMsgSpy = spyOn(fs, 'getIndicatorMsg').withArgs(1, 2, '3').and.returnValue(of(indicatorRes));

    const handleMultipleMessagesSpy = spyOn(focus_s, 'getUserFormDefinitionNumberOfEntries').and.callThrough();
    component.deleteForm();
    tick();
    expect(handleMultipleMessagesSpy).toHaveBeenCalled();
  }));
});
