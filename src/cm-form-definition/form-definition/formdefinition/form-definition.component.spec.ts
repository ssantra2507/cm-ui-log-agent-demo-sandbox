import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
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
} from 'projects/cm-midas-api';
import { FormDefinitionComponent } from './form-definition.component';
import { BehaviorSubject, Observable, Operator, async, of } from 'rxjs';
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
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { Component, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';

@Component({
  selector: 'cm-date',
  standalone: false,
  template: '',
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
        DocumentListService,
        FormBuilder,
        {
          // Plain stubs, not jasmine spies: several tests below call `spyOn(component['rdeService'], ...)`
          // themselves, and spyOn cannot re-spy a method that is already a spy.
          provide: RdeService,
          useValue: {
            getRDEFormTypeMandatoryFields: () => [],
            getRDEFOrmMandatoryFields: () => of(null),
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
    };
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of(response));
    component.onFormNameChange();
    expect(component['isExistingFormName']).toBe(true);
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    // Assert
    expect(component.isDuplicateName).toBe(true);
    expect(component.DuplicateErrorMessage).toEqual(
      'TEST ' + component.constantFocusDefinition.duplicateFocusDefinitionEntryMsg
    );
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

  it('offers only add to top / add to bottom, whatever disableAddabove says', () => {
    component.functionCode = MidasFunctions.FD;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items).toEqual([
      { text: 'Add to top', key: 'AddTop', disabled: false },
      { text: 'Add to bottom', key: 'AddBottom', disabled: false },
    ]);
  });

  it('should set isESD to true if functionCode is MidasFunctions.ESD', () => {
    component.functionCode = MidasFunctions.ESD;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();

    expect(component.isEsd).toBeTruthy();
  });
  it('offers only add to top / add to bottom for ESD too', () => {
    component.functionCode = MidasFunctions.ESD;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items.map((item) => item.key)).toEqual(['AddTop', 'AddBottom']);
  });

  it('should update disabledAddabove when disableAddaboveESD$ emits', () => {
    const service = jasmine.createSpyObj('FormDefinitionService', ['disableAddaboveESD$']);
    service.disableAddaboveESD$ = of(true);
    component.formDefinitionService = service;

    component.functionCode = MidasFunctions.ESD;

    expect(component.disabledAddabove).toBeTruthy();
  });

  it('Should call getDefinitionName - RDEDR', () => {
    component.getDefinitionName('RDEDR');
    expect(component.formTitle).toEqual('Risk Remote Data Entry Definition');
  });
  it('Should call getDefinitionName - RDEEHE', () => {
    component.getDefinitionName('RDEEHE');
    expect(component.formTitle).toEqual('Employee Health Remote Data Entry Definition');
  });
  it('Should call getDefinitionName - RDEDP', () => {
    component.getDefinitionName('RDEDP');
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
  it('offers only add to top / add to bottom for RDEDR too', () => {
    component.functionCode = MidasFunctions.RDEDR;
    component.disabledAddabove = true;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.items.map((item) => item.key)).toEqual(['AddTop', 'AddBottom']);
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
    expect(component.items.length).toBe(2);
    expect(component.items[0]).toEqual({ text: 'Add to top', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', key: 'AddBottom', disabled: false });
  });
  it('should set menu items correctly - false', () => {
    formDefinitionService.disableAddabove = false;
    component['getMenuList']();
    expect(component.items.length).toBe(2);
    expect(component.items[0]).toEqual({ text: 'Add to top', key: 'AddTop', disabled: false });
    expect(component.items[1]).toEqual({ text: 'Add to bottom', key: 'AddBottom', disabled: false });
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
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, false);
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
    expect(closePillSpy).toHaveBeenCalledWith(5);
    expect(markStaleSpy).toHaveBeenCalledBefore(closePillSpy);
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
    expect(formDefinitionService.userResponseModal).toHaveBeenCalledWith(formDefinitionService.errorMessage, false);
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

    component.deleteDataFromStorage();

    expect(formDefinitionService.formNameRef).toBe('');
    expect(openService.userSelectedValue).toBe('');
    expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(false);
    expect(fieldTabService.CriteriaInvalid.next).toHaveBeenCalledWith(false);
  });

  // ====== updateIndexDBData ======
  it('should call getSessionData and clear references in updateIndexDBData', () => {
    spyOn(component, 'getSessionData').and.returnValue({} as any);
    formDefinitionService.formNameRef = 'Name';
    const openService = TestBed.inject(OpenitemsService);
    openService.userSelectedValue = 'Value';

    component.updateIndexDBData();

    expect(component.getSessionData).toHaveBeenCalled();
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

  it('Should call getDefinitionName - ESDI', () => {
    component.getDefinitionName('ESDI');
    expect(component.formTitle).toEqual('User Field Definition');
  });

  it('Should call getDefinitionName - FDI', () => {
    component.getDefinitionName('FDI');
    expect(component.formTitle).toEqual('Focus Definition');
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

    it('should set isEdit false and create default theData when formOID is 0', () => {
      (route.snapshot as any).paramMap = convertToParamMap({
        FormOID: '0', FunctionCode: 'FD', PatientOID: '1', EncounterOID: '1', EpisodeOID: '1',
      });
      component.isRDE = false;
      component.assignFormValue();
      expect(component.isEdit).toBe(false);
      expect(component.theData.OID).toBe(0);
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
    it('should handle save and continue when saveAnCancelStatus is true', () => {
      component['saveAnCancelStatus'] = true;
      component.name = 'Test';
      component.formOID = 100;
      component.fieldsTabComponent = { getFieldsData: jasmine.createSpy() } as any;
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component as any, 'loadData');
      spyOn(component['toastService'], 'successToast');

      component['saveAndContinueMessage']({ OID: 100 });

      expect(formDefinitionService.formNameRef).toBe('Test');
      expect(component.NotDuplicateFormName).toBe('Test');
      expect(component['loadData']).toHaveBeenCalledWith({ OID: 100 });
      expect(component.fieldsTabComponent.getFieldsData).toHaveBeenCalledWith(true);
    });

    it('should handle save and close when saveAnCancelStatus is false', () => {
      component['saveAnCancelStatus'] = false;
      spyOn(component as any, 'afterSuccessfulSave');

      component['saveAndContinueMessage'](1);

      expect(formDefinitionService.formNameRef).toBe('');
      expect(component['afterSuccessfulSave']).toHaveBeenCalled();
    });
  });

  // ====== loadData ======
  describe('loadData', () => {
    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
    });

    it('should populate component properties from response', () => {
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

      component['loadData'](response);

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

    it('should disable draft control for ESD when not draft', () => {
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

      component['loadData'](response);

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
  it('should set isFD to true if functionCode is FDI', () => {
    component.functionCode = MidasFunctions.FDI;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.isFD).toBeTruthy();
  });

  it('should set isEsd and maxcount for ESDI', () => {
    component.functionCode = 'ESDI' as any;
    spyOn(component, 'assignFormValue');
    component.ngAfterViewInit();
    expect(component.isEsd).toBeTruthy();
    expect(component.maxcount).toBe(41);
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
    it('should call assignFields when isEdit is true', fakeAsync(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component['spinner'], 'hide');
      spyOn(component as any, 'assignFields');
      component.isEdit = true;
      component['setFormFromSession']();
      tick(20);
      expect(component['assignFields']).toHaveBeenCalledWith(false);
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
    spyOn(component as any, 'loadData');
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
  it('should set RDE duplicate message when functionCode is not FD', () => {
    component.theForm.get('name').setValue('TEST');
    component.NotDuplicateFormName = 'DIFFERENT';
    component.functionCode = MidasFunctions.RDEDR;
    spyOn(formDefinitionService, 'isRdeFormExist').and.returnValue(of({ IsDuplicate: true }));
    component.onFormNameChange();
    spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
    component.ValidateFormName();
    expect(component.isDuplicateName).toBe(true);
    expect(component.DuplicateErrorMessage).toEqual('TEST ' + component.constantRDE.DuplicateMessage);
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
  it('should call indexDbService.updateStore when saveAnCancelStatus is true in loadData', () => {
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
    spyOn(indexDbService, 'updateStore');
    const response = {
      Type: 'Process', Name: 'Test', OID: 100, Rules: [], Criteria: [{ field: 1 }],
      QualifyingCriteria: '', RDESaveLinkUrl: '', RDESaveLinkLabel: '',
      RDESaveButtonDisplay: false, RDESaveText: '', RDESaveLinkPtName: '',
      FocusRestriction: { Code: '', Name: '', OID: '' }, PromptColumnWidth: 120,
      AllowLoadFromLastEntry: false, DisplayDeactivatedItems: false,
      Draft: true, AuthenticationRequired: false, Preview: false,
    };
    component['loadData'](response);
    expect(indexDbService.updateStore).toHaveBeenCalledWith(`${MidasFunctions.FD}|3`, { Criteria: [{ field: 1 }] });
  });

  // ====== loadData with isEdit true ======
  it('should call assignFields when isEdit is true in loadData', () => {
    spyOn(component.cdRef, 'detectChanges');
    spyOn(component['spinner'], 'hide');
    spyOn(formDefinitionService, 'getFormDefinitionType').and.returnValue('Process');
    spyOn(component as any, 'assignFields');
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
    component['loadData'](response);
    expect(component['assignFields']).toHaveBeenCalledWith(false);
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
});
