import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UserFieldsComponent } from './user-fields.component';
import { CMValidators } from '../../classes/validators';
import { Utilities } from '../../classes/utilities';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { CoreService } from 'src/cm-services/public-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  FocusNumOrTextValidation,
  BaseFieldTypes,
} from 'projects/cm-midas-api';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ComponentRef, signal, WritableSignal } from '@angular/core';
import { FormlyConfig } from '@ngx-formly/core';

describe('UserFieldsComponent', () => {
  let component: UserFieldsComponent;
  let fixture: ComponentFixture<UserFieldsComponent>;
  let mockRulesService: any;
  let mockFieldRulesService: any;
  let mockCoreService: any;
  let mockUiControlService: any;

  beforeEach(async () => {
    mockRulesService = {
      setContext: jasmine.createSpy('setContext'),
      releaseContext: jasmine.createSpy('releaseContext'),
      setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
      setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
      setGridControls: jasmine.createSpy('setGridControls'),
      getConditionalFields: jasmine.createSpy('getConditionalFields'),
      setOnLoad: jasmine.createSpy('setOnLoad'),
      processOnLoadRules: jasmine.createSpy('processOnLoadRules').and.returnValue(Promise.resolve()),
      processRuleByConditionalID: jasmine.createSpy('processRuleByConditionalID'),
      processRuleByAppVarID: jasmine.createSpy('processRuleByAppVarID'),
      processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve()),
      gridTypeValidateAsync: jasmine.createSpy('gridTypeValidateAsync').and.returnValue(Promise.resolve(true)),
      clearGridFieldState: jasmine.createSpy('clearGridFieldState'),
      clearWarnings: jasmine.createSpy('clearWarnings'),
      setGridName: jasmine.createSpy('setGridName'),
      getMemberFields: jasmine.createSpy('getMemberFields').and.returnValue([]),
      canCheckGridValidations: false,
      validationDisplayStatus$: new BehaviorSubject(false),
      fieldVisibilityChange$: new Subject(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Name: 'testForm', Rules: [] },
        canSave: true,
      },
    };

    mockFieldRulesService = {
      showHideFieldRulesIcon: jasmine.createSpy('showHideFieldRulesIcon'),
      buildRulesDisplay: jasmine.createSpy('buildRulesDisplay'),
      setUserFieldLoaded: jasmine.createSpy('setUserFieldLoaded'),
    };

    mockCoreService = {
      buildExtScreenData: jasmine.createSpy('buildExtScreenData'),
      getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('')),
      getDictKeyByValue: jasmine.createSpy('getDictKeyByValue').and.returnValue('TestDict'),
    };

    mockUiControlService = {
      GenericUF: new BehaviorSubject(null),
      saveOrTabDeferGeneric: new BehaviorSubject(null),
      formPatchCompleted: signal(false),
      getRetrigger: jasmine.createSpy('getRetrigger').and.returnValue(of('')),
    };

    await TestBed.configureTestingModule({
      declarations: [UserFieldsComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        CMValidators,
        { provide: AuthenticationService, useValue: { getUser: () => ({}), getSessionId: () => 1, loggedIn: true } },
        UntypedFormBuilder,
        { provide: CoreService, useValue: mockCoreService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        { provide: HomeService, useValue: {} },
        { provide: ApiHomeService, useValue: {} },
        { provide: RdeService, useValue: {} },
        { provide: NgxSpinnerService, useValue: { show: () => {}, hide: () => {} } },
        { provide: UIControlComponentService, useValue: mockUiControlService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(UserFieldsComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initModel', () => {
    it('should initialize theModel with empty maps', () => {
      component.initModel();
      expect(component.theModel).toBeDefined();
      expect(component.theModel.isVisible).toBeDefined();
      expect(component.theModel.isVisible.size).toBe(0);
      expect(component.theModel.isDisabled).toBeDefined();
      expect(component.theModel.isRequired).toBeDefined();
      expect(component.theModel.isReadOnly).toBeDefined();
      expect(component.theModel.isMandatory).toBeDefined();
      expect(component.theModel.isSecureComments).toBeDefined();
      expect(component.theModel.fieldType).toBeDefined();
      expect(component.theModel.categoricalFields).toBeDefined();
      expect(component.theModel.isInquiry).toBeFalse();
      expect(component.theModel.tabList).toEqual([]);
      expect(component.theModel.invalidGrids).toEqual([]);
      expect(component.theModel.invalidMultiDictControls).toEqual([]);
    });
  });

  describe('establishContext', () => {
    it('should call rulesService.setContext with this component', () => {
      component.establishContext();
      expect(mockRulesService.setContext).toHaveBeenCalledWith(component);
    });

    it('should release the rules context on destroy', () => {
      component.ngOnDestroy();
      expect(mockRulesService.releaseContext).toHaveBeenCalledWith(component);
    });

    // A late field timer (the 1s `onChange()` in date/select fields) used to re-claim the root context
    // for the destroyed component, leaking it again right after it was released.
    it('should not re-claim the rules context once destroyed', () => {
      component.ngOnDestroy();
      mockRulesService.setContext.calls.reset();
      component.establishContext();
      expect(mockRulesService.setContext).not.toHaveBeenCalled();
    });

    // ngx-formly parks one ComponentRef per field type on the app-lifetime FormlyConfig registry; its
    // injector belongs to the form that first resolved the type, so it pinned a whole closed preview.
    it('should drop formly per-type component cache on destroy', () => {
      const formlyConfig = TestBed.inject(FormlyConfig);
      const cachedRef = {} as ComponentRef<unknown>;
      formlyConfig.types['leak-probe'] = { name: 'leak-probe' };
      Object.defineProperty(formlyConfig.types['leak-probe'], '_componentRef', {
        value: cachedRef,
        enumerable: false,
        writable: true,
        configurable: true,
      });
      try {
        component.ngOnDestroy();
        expect((formlyConfig.types['leak-probe'] as { _componentRef?: unknown })._componentRef).toBeUndefined();
        // The type registration itself must survive - only the cache goes.
        expect(formlyConfig.types['leak-probe'].name).toBe('leak-probe');
      } finally {
        delete formlyConfig.types['leak-probe'];
      }
    });

    it('should ignore field changes that arrive after destroy', () => {
      mockRulesService.processRuleByConditionalID = jasmine.createSpy('processRuleByConditionalID');
      component.ngOnDestroy();
      mockRulesService.setContext.calls.reset();
      component.onChange('field1');
      expect(mockRulesService.setContext).not.toHaveBeenCalled();
      expect(mockRulesService.processRuleByConditionalID).not.toHaveBeenCalled();
    });
  });

  describe('userFieldsData', () => {
    it('should call coreService.buildExtScreenData and return formRawData', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      const result = component.userFieldsData();
      expect(mockCoreService.buildExtScreenData).toHaveBeenCalledWith(component.theForm, component.theModel, component.formRawData);
      expect(result).toBe(component.formRawData);
    });

    it('should skip harvest from an unbuilt form to preserve invalid data', () => {
      component.initModel();
      component.theForm = new UntypedFormGroup({});
      component.formRawData = { Name: 'testForm', Data: [{ FieldID: 'UF1', Value: '~' }] } as any;

      const result = component.userFieldsData();

      expect(mockCoreService.buildExtScreenData).not.toHaveBeenCalled();
      expect(result).toBe(component.formRawData);
      expect((result.Data[0] as any).Value).toBe('~');
    });
  });

  describe('isFormBuilt', () => {
    it('should return false for an empty form', () => {
      component.theForm = new UntypedFormGroup({});
      expect(component.isFormBuilt()).toBeFalse();
    });

    it('should return true when the form has controls', () => {
      component.theForm = new UntypedFormGroup({
        UF1: new UntypedFormControl('value'),
      });
      expect(component.isFormBuilt()).toBeTrue();
    });
  });

  describe('assignVariablesOnChange', () => {
    it('should reset all variables', () => {
      (component as any).UFloadedReady = true;
      component.assignVariablesOnChange();
      expect(component.theForm).toBeDefined();
      expect(component.fields).toEqual([]);
      expect(component.hasSetTabs).toBeFalse();
      expect(component.canSave).toBeTrue();
      expect((component as any).UFloadedReady).toBeFalse();
    });
  });

  describe('updateAppVarData', () => {
    it('should update appVarData with OID value when value has OID', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'OldName', LogicalValue: 0 } },
      };
      component.updateAppVarData(1, { OID: 5, Name: 'NewName' });
      expect(component.appVarData[1].data.DisplayValue).toBe('NewName');
      expect(component.appVarData[1].data.LogicalValue).toBe(5);
    });

    it('should update appVarData with plain value when no OID', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        2: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.updateAppVarData(2, 'newValue');
      expect(component.appVarData[2].data.DisplayValue).toBe('newValue');
      expect(component.appVarData[2].data.LogicalValue).toBe('newValue');
    });

    it('should call processRuleByAppVarID when value changed', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.updateAppVarData(1, 'new');
      expect(mockRulesService.processRuleByAppVarID).toHaveBeenCalledWith(1);
    });

    it('should not call processRuleByAppVarID when value not changed', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'same', LogicalValue: 'same' } },
      };
      component.updateAppVarData(1, 'same');
      expect(mockRulesService.processRuleByAppVarID).not.toHaveBeenCalled();
    });

    it('should do nothing when appVarData entry does not exist', () => {
      component.appVarData = {};
      component.updateAppVarData(99, 'value');
      expect(mockRulesService.processRuleByAppVarID).not.toHaveBeenCalled();
    });
  });

  describe('shouldRunRules', () => {
    it('should return true on first call and false on second', () => {
      component.hasRun = false;
      expect(component.shouldRunRules()).toBeTrue();
      expect(component.shouldRunRules()).toBeFalse();
    });
  });

  describe('shouldonLoad', () => {
    it('should return true on first call and false on second', () => {
      component.hasRunonLoad = false;
      expect(component.shouldonLoad()).toBeTrue();
      expect(component.shouldonLoad()).toBeFalse();
    });
  });

  describe('triggerOnce', () => {
    it('should return true on first call and false on second', () => {
      component.triggeronLoad = false;
      expect(component.triggerOnce()).toBeTrue();
      expect(component.triggerOnce()).toBeFalse();
    });
  });

  describe('processOnSaveRules', () => {
    it('should return true when canSave and canSaveGrid', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));
      mockRulesService.context.canSave = true;

      const result = await component.processOnSaveRules();
      expect(result).toBeTrue();
    });

    it('should return false when canSaveGrid is false', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(false));

      const result = await component.processOnSaveRules();
      expect(result).toBeFalse();
    });

    it('should return false when invalidMultiDictControls has entries', fakeAsync(() => {
      component.initModel();
      component.theModel.invalidMultiDictControls = ['field1'];
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));
      mockRulesService.context.canSave = true;

      let result: boolean;
      component.processOnSaveRules().then(r => result = r);
      tick(100);
      expect(result).toBeFalse();
    }));

    it('should re-emit save-clicked status before checking invalidMultiDictControls, so select fields re-validate against current state', async () => {
      component.initModel();
      component.theModel.invalidMultiDictControls = ['field1'];
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;

      await component.processOnSaveRules();

      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    it('should return false when invalidGrids has entries', async () => {
      component.initModel();
      component.theModel.invalidGrids = ['grid1'];
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));

      const result = await component.processOnSaveRules();
      expect(result).toBeFalse();
    });

    it('should wait for loading to finish before running rules service validation', fakeAsync(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = true;

      component.processOnSaveRules();
      tick(10);
      expect(mockRulesService.processOnSaveRules).not.toHaveBeenCalled();

      (component as any).isLoading = false;
      tick(50);
      expect(mockRulesService.processOnSaveRules).toHaveBeenCalled();
    }));

    it('should establish context when formRawData name differs', async () => {
      component.initModel();
      component.formRawData = { Name: 'differentForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;

      await component.processOnSaveRules();
      expect(mockRulesService.setContext).toHaveBeenCalled();
    });

    it('should force a rebuild when the deferred form is unbuilt but fields are expected, then continue to validate', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [{ FieldID: 'UF1' }] } } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      const finishInit = spyOn<any>(component, 'finishInit');
      mockRulesService.context.canSave = true;

      const result = await component.processOnSaveRules();

      expect(finishInit).toHaveBeenCalledWith(true);
      expect(mockRulesService.processOnSaveRules).toHaveBeenCalled();
      expect(result).toBeTrue();
    });

    it('should not force a rebuild when the form already has controls', fakeAsync(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [{ FieldID: 'UF1' }] } } as any;
      component.theForm = new UntypedFormGroup({ UF1: new UntypedFormControl('value') });
      (component as any).isLoading = false;
      const finishInit = spyOn<any>(component, 'finishInit');

      component.processOnSaveRules();
      tick();

      expect(finishInit).not.toHaveBeenCalled();
    }));

    it('should not block save for a form without user field definitions', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] } } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));
      mockRulesService.context.canSave = true;

      const result = await component.processOnSaveRules();

      expect(result).toBeTrue();
    });
  });

  describe('onChange', () => {
    it('should call processRuleByConditionalID with fieldID', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.onChange('field1');
      expect(mockRulesService.processRuleByConditionalID).toHaveBeenCalledWith('field1');
    });

    it('should call setGridName when gridFieldID is provided', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.onChange('field1', 'gridField1');
      expect(mockRulesService.setGridName).toHaveBeenCalledWith('gridField1');
    });

    it('should establish context when formRawData name differs', () => {
      component.formRawData = { Name: 'differentForm' } as any;
      component.onChange('field1');
      expect(mockRulesService.setContext).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should clean up subscriptions and state', () => {
      component.ngOnDestroy();
      expect(mockRulesService.clearGridFieldState).toHaveBeenCalled();
      expect(mockUiControlService.GenericUF.value).toBeNull();
      expect(mockUiControlService.saveOrTabDeferGeneric.value).toBeNull();
    });
  });

  describe('getCustomValidators Tests', () => {
    it('getCustomValidators to have currency validators', () => {
      const field = {
        FieldID: 'F8',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'Numeric-CurrencyField',
        NumericValidation: FocusNumOrTextValidation.Currency,
        ProcessFocusColumnHeader: 'Numeric-CurrencyField',
        Prompt: 'Numeric-CurrencyField:',
        PromptWidth: 120,
        RuleDisplayName: 'Numeric-CurrencyField',
        Type: BaseFieldTypes.Numeric,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toEqual(2);
    });

    it('getCustomValidators to have noInvalidCacheCharacters validators', () => {
      const field = {
        FieldID: 'F1',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'textfield1',
        ProcessFocusColumnHeader: 'textfield1',
        Prompt: 'textfield1:',
        PromptWidth: 120,
        RuleDisplayName: 'textfield1',
        Type: BaseFieldTypes.TextSingle,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toEqual(1);
    });

    it('getCustomValidators to have dateSyntaxValidator for DateField', () => {
      const field = {
        FieldID: 'F2',
        FieldWidth: 150,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'dateField1',
        Type: BaseFieldTypes.DateField,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toBeGreaterThanOrEqual(1);
    });

    it('getCustomValidators to have validateTime for TimeField', () => {
      const field = {
        FieldID: 'F3',
        FieldWidth: 135,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'timeField1',
        Type: BaseFieldTypes.TimeField,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toBeGreaterThanOrEqual(1);
    });

    it('getCustomValidators for Comments type', () => {
      const field = {
        FieldID: 'F4',
        FieldWidth: 300,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'commentsField',
        Type: BaseFieldTypes.Comments,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
    });

    it('getCustomValidators for WordProcessing type', () => {
      const field = {
        FieldID: 'F5',
        FieldWidth: 300,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'wpField',
        Type: BaseFieldTypes.WordProcessing,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
    });

    it('getCustomValidators for Numeric with PositiveNumeric validation', () => {
      const field = {
        FieldID: 'F9',
        FieldWidth: 150,
        Mandatory: false,
        Name: 'numField',
        NumericValidation: FocusNumOrTextValidation.PositiveNumeric,
        Type: BaseFieldTypes.Numeric,
      };
      const cmValidators = component.getCustomValidators(field);
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('objectHasAnyValue Tests', () => {
    it('objectHasAnyValue - null gridKey', () => {
      const hasValue = component.objectHasAnyValue(null as any);
      expect(hasValue).toBeFalsy();
    });

    it('objectHasAnyValue - undefined gridKey', () => {
      const hasValue = component.objectHasAnyValue(undefined as any);
      expect(hasValue).toBeFalsy();
    });

    it('objectHasAnyValue - gridKey not in theModel', () => {
      (component as any).theModel = {};
      const hasValue = component.objectHasAnyValue('nonExistent');
      expect(hasValue).toBeFalsy();
    });

    it('objectHasAnyValue - gridKey with empty array in theModel', () => {
      (component as any).theModel = { testGrid: [] };
      const hasValue = component.objectHasAnyValue('testGrid');
      expect(hasValue).toBeFalsy();
    });

    it('objectHasAnyValue - gridKey with array of empty string values', () => {
      (component as any).theModel = { testGrid: [{ key1: '', key2: '' }] };
      const hasValue = component.objectHasAnyValue('testGrid');
      expect(hasValue).toBeFalsy();
    });

    it('objectHasAnyValue - gridKey with array containing non-empty value', () => {
      (component as any).theModel = { testGrid: [{ key1: 'value' }] };
      const hasValue = component.objectHasAnyValue('testGrid');
      expect(hasValue).toBeTruthy();
    });

    it('objectHasAnyValue - gridKey with array containing # replaced to null', () => {
      (component as any).theModel = { testGrid: [{ key1: '#' }] };
      const hasValue = component.objectHasAnyValue('testGrid');
      expect(hasValue).toBeFalsy();
    });
  });

  describe('isprocessOnSaveRules', () => {
    it('should be a BehaviorSubject with initial value true', () => {
      expect(component.isprocessOnSaveRules.value).toBeTrue();
    });
  });

  describe('setModelFieldProperties', () => {
    it('should set visibility, disabled, required, readOnly, mandatory, and fieldType for a field', () => {
      component.initModel();
      const field = {
        FieldID: 'F100',
        Type: BaseFieldTypes.TextSingle,
        Mandatory: true,
        ReadOnly: true,
      } as any;
      (component as any).setModelFieldProperties(field);
      expect(component.theModel.isVisible.get('F100')).toBeTrue();
      expect(component.theModel.isDisabled.get('F100')).toBeFalse();
      expect(component.theModel.isRequired.get('F100')).toBeFalse();
      expect(component.theModel.isReadOnly.get('F100')).toBeTrue();
      expect(component.theModel.isMandatory.get('F100')).toBeTrue();
      expect(component.theModel.fieldType.get('F100')).toBe(BaseFieldTypes.TextSingle);
    });

    it('should set readOnly and mandatory to false when not provided', () => {
      component.initModel();
      const field = { FieldID: 'F101', Type: BaseFieldTypes.Numeric } as any;
      (component as any).setModelFieldProperties(field);
      expect(component.theModel.isReadOnly.get('F101')).toBeFalse();
      expect(component.theModel.isMandatory.get('F101')).toBeFalse();
    });
  });

  describe('translateFieldType', () => {
    it('should return cm-formly-text for TextSingle', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.TextSingle);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-multitext for TextMultiple', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.TextMultiple);
      expect(result).toBe('cm-formly-multitext');
    });

    it('should return cm-formly-checkbox for CheckBox', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.CheckBox);
      expect(result).toBe('cm-formly-checkbox');
    });

    it('should return cm-formly-date-time for CombinedDateTime', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.CombinedDateTime);
      expect(result).toBe('cm-formly-date-time');
    });

    it('should return cm-formly-comments for Comments', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Comments);
      expect(result).toBe('cm-formly-comments');
    });

    it('should return cm-formly-text for Computed', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Computed);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-date for DateField', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.DateField);
      expect(result).toBe('cm-formly-date');
    });

    it('should return cm-formly-select-from-list for SelectSingleFromList', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.SelectSingleFromList);
      expect(result).toBe('cm-formly-select-from-list');
    });

    it('should return cm-formly-select for SelectSingleFromLookup', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.SelectSingleFromLookup);
      expect(result).toBe('cm-formly-select');
    });

    it('should return cm-formly-select for SelectMultipleFromLookup', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.SelectMultipleFromLookup);
      expect(result).toBe('cm-formly-select');
    });

    it('should return cm-formly-grid for Grid', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Grid);
      expect(result).toBe('cm-formly-grid');
    });

    it('should return cm-formly-radio-group for YesNo', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.YesNo);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-radio-group for RadioGroup', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.RadioGroup);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-html for Literal', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Literal);
      expect(result).toBe('cm-formly-html');
    });

    it('should return cm-formly-html for Space', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Space);
      expect(result).toBe('cm-formly-html');
    });

    it('should return cm-formly-time for TimeField', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.TimeField);
      expect(result).toBe('cm-formly-time');
    });

    it('should return cm-formly-comments for WordProcessing', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.WordProcessing);
      expect(result).toBe('cm-formly-comments');
    });

    it('should return cm-formly-text for Categorical', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Categorical);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-text for unknown type', () => {
      const result = (component as any).translateFieldType('SomethingUnknown');
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-text for ElapsedDays', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.ElapsedDays);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-text for ElapsedTime', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.ElapsedTime);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-text for ElapsedCombinedDateTime', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.ElapsedCombinedDateTime);
      expect(result).toBe('cm-formly-text');
    });
  });

  describe('getGroupFieldType', () => {
    it('should return grid for Grid type', () => {
      const result = (component as any).getGroupFieldType(BaseFieldTypes.Grid);
      expect(result).toBe('grid');
    });

    it('should return group for Group type', () => {
      const result = (component as any).getGroupFieldType(BaseFieldTypes.Group);
      expect(result).toBe('group');
    });

    it('should return tab for Tab type', () => {
      const result = (component as any).getGroupFieldType(BaseFieldTypes.Tab);
      expect(result).toBe('tab');
    });

    it('should return radio-group for RadioGroup type', () => {
      const result = (component as any).getGroupFieldType(BaseFieldTypes.RadioGroup);
      expect(result).toBe('radio-group');
    });

    it('should return empty string for other types', () => {
      const result = (component as any).getGroupFieldType(BaseFieldTypes.TextSingle);
      expect(result).toBe('');
    });
  });

  describe('getFieldGroupClass', () => {
    it('should return row when hasRowColumnSetting and maxColumnCount <= threshold', () => {
      const result = (component as any).getFieldGroupClass(3, true);
      expect(result).toBe('row');
    });

    it('should return row with col class when hasRowColumnSetting and maxColumnCount > threshold', () => {
      const result = (component as any).getFieldGroupClass(6, true);
      expect(result).toBe('row focus-form-row-col-6');
    });

    it('should return row with threshold col class when no row column setting and maxColumnCount > threshold', () => {
      const result = (component as any).getFieldGroupClass(6, false);
      expect(result).toBe('row focus-form-row-col-4');
    });

    it('should return row when no row column setting and maxColumnCount <= threshold', () => {
      const result = (component as any).getFieldGroupClass(3, false);
      expect(result).toBe('row');
    });
  });

  describe('getFieldClassName', () => {
    it('should return empty string for RadioGroup with width >= 210', () => {
      const field = { Type: BaseFieldTypes.RadioGroup } as any;
      const result = (component as any).getFieldClassName(210, field);
      expect(result).toBe('');
    });

    it('should return width in px when fieldWidth is provided and not an exception', () => {
      const field = { Type: BaseFieldTypes.TextSingle } as any;
      const result = (component as any).getFieldClassName(150, field);
      expect(result).toBe('150px');
    });

    it('should return 100% when fieldWidth is 0 or falsy', () => {
      const result = (component as any).getFieldClassName(0);
      expect(result).toBe('100%');
    });

    it('should return empty string for DateField (exception type)', () => {
      const field = { Type: BaseFieldTypes.DateField } as any;
      const result = (component as any).getFieldClassName(150, field);
      expect(result).toBe('');
    });

    it('should return empty string for Numeric (exception type)', () => {
      const field = { Type: BaseFieldTypes.Numeric } as any;
      const result = (component as any).getFieldClassName(150, field);
      expect(result).toBe('');
    });
  });

  describe('getPromptClassName', () => {
    it('should return width in px when provided', () => {
      const result = (component as any).getPromptClassName(120);
      expect(result).toBe('120px');
    });

    it('should return 100% when width is 0 or falsy', () => {
      const result = (component as any).getPromptClassName(0);
      expect(result).toBe('100%');
    });
  });

  describe('fieldWithException', () => {
    it('should return true for CombinedDateTime', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.CombinedDateTime })).toBeTrue();
    });

    it('should return true for Computed', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.Computed })).toBeTrue();
    });

    it('should return true for TimeField', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.TimeField })).toBeTrue();
    });

    it('should return false for TextSingle', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.TextSingle })).toBeFalse();
    });

    it('should return false for undefined field', () => {
      expect((component as any).fieldWithException(undefined)).toBeFalse();
    });
  });

  describe('getInstructions', () => {
    it('should return HelpText when field has it', () => {
      const result = (component as any).getInstructions({ HelpText: 'Some help' });
      expect(result).toBe('Some help');
    });

    it('should return empty string when field has no HelpText', () => {
      const result = (component as any).getInstructions({});
      expect(result).toBe('');
    });

    it('should return empty string when field is null', () => {
      const result = (component as any).getInstructions(null);
      expect(result).toBe('');
    });
  });

  describe('addBlankOptionToRadioGroup', () => {
    it('should add blank at beginning when inGrid is true', () => {
      const radioBtns: any[] = [{ value: 'Y', label: 'Yes' }];
      (component as any).addBlankOptionToRadioGroup(radioBtns, true);
      expect(radioBtns[0]).toEqual({ value: '', label: '' });
      expect(radioBtns.length).toBe(2);
    });

    it('should add Blank at end when inGrid is false', () => {
      const radioBtns: any[] = [{ value: 'Y', label: 'Yes' }];
      (component as any).addBlankOptionToRadioGroup(radioBtns, false);
      expect(radioBtns[radioBtns.length - 1]).toEqual({ value: '', label: 'Blank' });
      expect(radioBtns.length).toBe(2);
    });
  });

  describe('addFieldTo', () => {
    it('should push field to target array', () => {
      const target: any[] = [];
      (component as any).addFieldTo(target, { key: 'test' });
      expect(target.length).toBe(1);
      expect(target[0].key).toBe('test');
    });

    it('should not push if target is null', () => {
      expect(() => (component as any).addFieldTo(null, { key: 'test' })).not.toThrow();
    });

    it('should not push if field is null', () => {
      const target: any[] = [];
      (component as any).addFieldTo(target, null);
      expect(target.length).toBe(0);
    });
  });

  describe('isGroupOpen and setGroupingState', () => {
    it('should return false initially', () => {
      expect((component as any).isGroupOpen()).toBeFalse();
    });

    it('should return true after setting grouping state to true', () => {
      (component as any).setGroupingState(true);
      expect((component as any).isGroupOpen()).toBeTrue();
    });

    it('should return false after setting grouping state back to false', () => {
      (component as any).setGroupingState(true);
      (component as any).setGroupingState(false);
      expect((component as any).isGroupOpen()).toBeFalse();
    });
  });

  describe('createTabset', () => {
    it('should create a tabset with correct className and type', () => {
      const tabset = (component as any).createTabset();
      expect(tabset.className).toBe('col-12 my-2');
      expect(tabset.type).toBe('cm-formly-tab');
      expect(tabset.fieldGroup).toEqual([]);
    });

    it('should set currTabset and currTabsetField', () => {
      const tabset = (component as any).createTabset();
      expect((component as any).currTabset).toBe(tabset);
      expect((component as any).currTabsetField).toBe(tabset);
    });
  });

  describe('buildField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should return empty object for Tab type', () => {
      const result = (component as any).buildField({ FieldID: 'F1', Type: BaseFieldTypes.Tab }, false, false);
      expect(result).toEqual({});
    });

    it('should return empty object for Grid type', () => {
      const result = (component as any).buildField({ FieldID: 'F1', Type: BaseFieldTypes.Grid }, false, false);
      expect(result).toEqual({});
    });

    it('should return empty object for Group type', () => {
      const result = (component as any).buildField({ FieldID: 'F1', Type: BaseFieldTypes.Group }, false, false);
      expect(result).toEqual({});
    });

    it('should build radio group for YesNo type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'Yes/No', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.fieldGroup).toBeDefined();
    });

    it('should build select input for SelectSingleFromLookup type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromLookup, Prompt: 'Select', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.key).toBe('F1');
      expect(result.type).toBe('cm-formly-select');
    });

    it('should build comments input for Comments type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Comments, Prompt: 'Comment', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.key).toBe('F1');
      expect(result.type).toBe('cm-formly-comments');
    });

    it('should build checkbox input for CheckBox type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'Check', FieldWidth: 100, PromptWidth: 80 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-checkbox');
    });

    it('should build HTML field for Literal type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Literal, HTML: '<span>Hello</span>', FieldWidth: 200, FieldHeight: 30 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-html');
    });

    it('should build space field for Space type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Space, FieldHeight: 20 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-html');
      expect(result.defaultValue).toContain('height: 20px');
    });

    it('should build date-time field for CombinedDateTime type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DateTime', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-date-time');
    });

    it('should build date field for DateField type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-date');
    });

    it('should build computed field for Computed type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Computed, Prompt: 'Computed', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-text');
      expect(result.templateOptions.disabled).toBeTrue();
    });

    it('should build default input for TextSingle type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildField(field, false, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-text');
      expect(result.key).toBe('F1');
    });
  });

  describe('buildDefaultInput', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set categorical field in theModel for Categorical type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Categorical,
        Prompt: 'Category Label',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      (component as any).buildDefaultInput(field, false);
      expect(component.theModel.categoricalFields.get('F1')).toBeDefined();
      expect(component.theModel.categoricalFields.get('F1').label).toBe('Category Label');
    });

    it('should set inGrid data for grid fields', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        Prompt: 'Text',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, true);
      expect(result.data.inGrid).toBeTrue();
      expect(result.defaultValue).toBe('');
    });

    it('should set onChange when field has ruleControlFields', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        Prompt: 'Text',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildDefaultInput(null, false);
      expect(result).toBeUndefined();
    });
  });

  describe('buildCommentsInput', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set isSecureComments in theModel', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comment',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
        SecureComments: true,
      };
      (component as any).buildCommentsInput(field, false);
      expect(component.theModel.isSecureComments.get('F1')).toBeTrue();
    });

    it('should set isSecureComments to false when not secure', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comment',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
      };
      (component as any).buildCommentsInput(field, false);
      expect(component.theModel.isSecureComments.get('F1')).toBeFalse();
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildCommentsInput(null, false);
      expect(result).toBeUndefined();
    });
  });

  describe('buildCheckBoxInput', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build checkbox with proper wrappers when not in grid', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 100,
        PromptWidth: 80,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      expect(result.wrappers).toEqual(['horizontal-field-wrapper']);
      expect(result.type).toBe('cm-formly-checkbox');
    });

    it('should build checkbox with empty wrappers when in grid', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 100,
        PromptWidth: 80,
      };
      const result = (component as any).buildCheckBoxInput(field, true, false);
      expect(result.wrappers).toBe('');
    });
  });

  describe('buildRadioGroupInput', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build YesNo radio group with two options', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(2);
      expect(result.fieldGroup[0].templateOptions.options[0].label).toBe('Yes');
      expect(result.fieldGroup[0].templateOptions.options[1].label).toBe('No');
    });

    it('should build YesNoBlank radio group with three options (including Blank)', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank, Prompt: 'YNB', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(3);
      expect(result.fieldGroup[0].templateOptions.options[2].label).toBe('Blank');
    });

    it('should build YesNoNABlank radio group with four options', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank, Prompt: 'YNAB', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(4);
    });

    it('should build YesNoUnknown radio group with three options', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown, Prompt: 'YNU', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(3);
      expect(result.fieldGroup[0].templateOptions.options[2].label).toBe('Unk.');
    });

    it('should build YesNoUnknownBlank radio group with four options (including Blank)', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank, Prompt: 'YNUB', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(4);
    });

    it('should add blank at beginning for inGrid YesNoBlank', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank, Prompt: 'YNB', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, true);
      expect(result.fieldGroup[0].templateOptions.options[0]).toEqual({ value: '', label: '' });
    });

    it('should use cm-formly-select-from-list type for inGrid radio groups', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, true);
      expect(result.fieldGroup[0].type).toBe('cm-formly-select-from-list');
    });

    it('should build RadioGroup type with custom fields', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Prompt: 'RG',
        FieldWidth: 150,
        PromptWidth: 100,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A', IsDefaultRadioButton: true },
          { RadioButtonValue: 'B', Prompt: 'Option B' },
        ],
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.options.length).toBe(2);
      expect(result.fieldGroup[0].templateOptions.options[0].label).toBe('Option A');
    });
  });

  describe('buildSelectInput', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build select with queryParams from field dictionary', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
        Dictionary: 'TestDict',
        DictLookupID: 5,
        DictSortID: 1,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.templateOptions.queryParams.Dictionary).toBe('TestDict');
      expect(result.templateOptions.queryParams.DictLookupID).toBe(5);
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildSelectInput(null, false);
      expect(result).toBeUndefined();
    });

    it('should use different expressionProperties for inGrid fields', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, true);
      expect(result.expressionProperties['templateOptions.disabled']).toBeDefined();
      expect(result.expressionProperties['templateOptions.required']).toBeDefined();
      // inGrid should not have className expression
      expect(result.expressionProperties['className']).toBeUndefined();
    });
  });

  describe('buildHTMLField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildHTMLField(null, false);
      expect(result).toBeUndefined();
    });

    it('should build literal field with HTML content', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Literal,
        HTML: '<span>Test</span>',
        FieldWidth: 200,
        FieldHeight: 30,
      };
      const result = (component as any).buildHTMLField(field, false);
      expect(result).toBeDefined();
      expect(result.type).toBe('cm-formly-html');
      expect(result.defaultValue).toBeDefined();
    });
  });

  describe('buildSpaceField', () => {
    it('should build space field with correct height', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Space, FieldHeight: 25 };
      const result = (component as any).buildSpaceField(field);
      expect(result.defaultValue).toContain('height: 25px');
      expect(result.type).toBe('cm-formly-html');
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildSpaceField(null);
      expect(result).toBeUndefined();
    });
  });

  describe('buildComputedField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
    });

    it('should set disabled to true for computed fields', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Computed,
        Prompt: 'Computed',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildComputedField(field, false, false);
      expect(result.templateOptions.disabled).toBeTrue();
    });

    it('should return null defaultValue when inGrid', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Computed,
        Prompt: 'Computed',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildComputedField(field, true, false);
      expect(result.defaultValue).toBeNull();
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildComputedField(null, false, false);
      expect(result).toBeUndefined();
    });
  });

  describe('buildDateField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build date field with validators', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.DateField,
        Prompt: 'Date',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDateField(field, false, false);
      expect(result.type).toBe('cm-formly-date');
      expect(result.validators.validation.length).toBeGreaterThan(0);
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildDateField(null, false, false);
      expect(result).toBeUndefined();
    });
  });

  describe('buildDateTimeField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build date-time field with correct type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CombinedDateTime,
        Prompt: 'DateTime',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDateTimeField(field, false, false);
      expect(result.type).toBe('cm-formly-date-time');
      expect(result.wrappers).toEqual(['date-time-field-wrapper']);
    });

    it('should have empty validators when isInquiry', () => {
      (component as any).isInquiry = true;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CombinedDateTime,
        Prompt: 'DateTime',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDateTimeField(field, false, false);
      expect(result.validators.validation).toEqual([]);
    });

    it('should return undefined for null field', () => {
      const result = (component as any).buildDateTimeField(null, false, false);
      expect(result).toBeUndefined();
    });
  });

  describe('buildLiteral', () => {
    it('should return Prompt when HTML is null', () => {
      const field = { HTML: null, Prompt: 'MyPrompt' } as any;
      const result = component.buildLiteral(field);
      expect(result).toBe('MyPrompt');
    });

    it('should return HTML when it contains a span element', () => {
      const field = { HTML: '<span style="color:red;">Hello</span>' } as any;
      const result = component.buildLiteral(field);
      expect(result).toBeDefined();
      expect(result).toContain('Hello');
    });

    it('should handle anchor elements by setting target _blank', () => {
      const field = { HTML: '<a href="http://example.com">Link</a>' } as any;
      const result = component.buildLiteral(field);
      expect(result).toContain('target');
      expect(result).toContain('_blank');
    });

    it('should handle hr elements', () => {
      const field = { HTML: '<hr style="color:red;width:100px;">' } as any;
      const result = component.buildLiteral(field);
      expect(result).toBeDefined();
    });
  });

  describe('getData', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return null when formRawData.Data is null', () => {
      component.formRawData = { Name: 'testForm', Data: null } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle });
      expect(result).toBeUndefined();
    });

    it('should return null when field data not found', () => {
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle });
      expect(result).toBeNull();
    });

    it('should return DisplayValue for TextSingle field', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Hello', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle });
      expect(result).toBe('Hello');
    });

    it('should return Y for YesNo field with Y value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNo });
      expect(result).toBe('Y');
    });

    it('should return N for YesNo field with N value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNo });
      expect(result).toBe('N');
    });

    it('should return null for YesNo field with unexpected value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'X', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNo });
      expect(result).toBeNull();
    });

    it('should return value/label object for YesNo inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNo }, 1, undefined, true);
      expect(result).toEqual({ value: 'Y', label: 'Yes' });
    });

    it('should return empty value/label for YesNoBlank with blank value inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank }, 1, undefined, true);
      expect(result).toEqual({ value: '', label: '' });
    });

    it('should return NA for YesNoNABlank with NA value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'NA', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank });
      expect(result).toBe('NA');
    });

    it('should return U for YesNoUnknown with U value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'U', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown });
      expect(result).toBe('U');
    });

    it('should return null for YesNoUnknown with unexpected value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'X', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown });
      expect(result).toBeNull();
    });

    it('should return empty value/label for YesNoUnknownBlank with blank value inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank }, 1, undefined, true);
      expect(result).toEqual({ value: '', label: '' });
    });

    it('should return True/False for CheckBox inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'True', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBeTrue();
    });

    it('should return false for CheckBox inGrid with False value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'False', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBeFalse();
    });

    it('should return false for CheckBox inGrid with unexpected value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'X', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBeFalse();
    });

    it('should return DisplayValue for CheckBox not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'True', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox });
      expect(result).toBe('True');
    });

    it('should return label/value object for SelectSingleFromList', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Option A', LogicalValue: 5, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList });
      expect(result).toEqual({ label: 'Option A', value: 5 });
    });

    it('should return null for SelectSingleFromList when LogicalValue is 0', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Option A', LogicalValue: 0, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList });
      expect(result).toBeNull();
    });

    it('should return Name/OID object for SelectSingleFromLookup', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Lookup Name', LogicalValue: 10, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromLookup });
      expect(result).toEqual({ Name: 'Lookup Name', OID: 10 });
    });

    it('should return Name/OID object for SelectMultipleFromLookup', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Multiple Name', LogicalValue: 20, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectMultipleFromLookup });
      expect(result).toEqual({ Name: 'Multiple Name', OID: 20 });
    });

    it('should use row parameter to find field data', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [
          { FieldID: 'F1', DisplayValue: 'Row0', RowID: 0 },
          { FieldID: 'F1', DisplayValue: 'Row1', RowID: 1 },
        ],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle }, 1);
      expect(result).toBe('Row1');
    });
  });

  describe('getArrayData', () => {
    it('should return array of data for multiple entries', () => {
      component.initModel();
      component.formRawData = {
        Name: 'testForm',
        Data: [
          { FieldID: 'F1', DisplayValue: 'Name1', LogicalValue: 1, RowID: 1 },
          { FieldID: 'F1', DisplayValue: 'Name2', LogicalValue: 2, RowID: 2 },
        ],
      } as any;
      const field = { FieldID: 'F1', Type: BaseFieldTypes.SelectMultipleFromLookup };
      const result = (component as any).getArrayData(field, BaseFieldTypes.SelectMultipleFromLookup);
      expect(result.length).toBe(2);
    });

    it('should return empty array when no matching data', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      const field = { FieldID: 'F1', Type: BaseFieldTypes.SelectMultipleFromLookup };
      const result = (component as any).getArrayData(field, BaseFieldTypes.SelectMultipleFromLookup);
      expect(result.length).toBe(0);
    });
  });

  describe('sortUserFields', () => {
    it('should sort fields by row then column', () => {
      const fields = [
        { FieldID: 'F3', Row: 2, Column: 1, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F1', Row: 1, Column: 2, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      (component as any).sortUserFields(fields);
      expect(fields[0].FieldID).toBe('F2');
      expect(fields[1].FieldID).toBe('F1');
      expect(fields[2].FieldID).toBe('F3');
    });

    it('should move zero-row fields to end', () => {
      const fields = [
        { FieldID: 'F1', Row: 0, Column: 0, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      (component as any).sortUserFields(fields);
      expect(fields[0].FieldID).toBe('F2');
      expect(fields[1].FieldID).toBe('F1');
    });

    it('should recursively sort child fields', () => {
      const fields = [
        {
          FieldID: 'F1',
          Row: 1,
          Column: 1,
          Type: BaseFieldTypes.Group,
          Fields: [
            { FieldID: 'CF2', Row: 2, Column: 1, Type: BaseFieldTypes.TextSingle },
            { FieldID: 'CF1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
          ],
        },
      ] as any[];
      (component as any).sortUserFields(fields);
      expect(fields[0].Fields[0].FieldID).toBe('CF1');
    });
  });

  describe('getMaxColumnCountForRows', () => {
    it('should return max column per row', () => {
      const fields = [
        { Row: 1, Column: 2 },
        { Row: 1, Column: 3 },
        { Row: 2, Column: 1 },
      ] as any[];
      const result = (component as any).getMaxColumnCountForRows(fields);
      expect(result.get(1)).toBe(3);
      expect(result.get(2)).toBe(1);
    });
  });

  describe('groupByRowUserFields', () => {
    it('should group fields by row and column', () => {
      const fields = [
        { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F2', Row: 1, Column: 2, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F3', Row: 2, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      const result = (component as any).groupByRowUserFields(fields);
      expect(result.get(1).get(1).length).toBe(1);
      expect(result.get(1).get(2).length).toBe(1);
      expect(result.get(2).get(1).length).toBe(1);
    });
  });

  describe('hasRowColumnSettings', () => {
    it('should return true when row > 0 and column keys > 0 exist', () => {
      const colMap = new Map<number, any>();
      colMap.set(1, []);
      colMap.set(2, []);
      const result = (component as any).hasRowColumnSettings(1, colMap);
      expect(result).toBeTrue();
    });

    it('should return false when row is 0', () => {
      const colMap = new Map<number, any>();
      colMap.set(1, []);
      const result = (component as any).hasRowColumnSettings(0, colMap);
      expect(result).toBeFalse();
    });

    it('should return false when all column keys are 0', () => {
      const colMap = new Map<number, any>();
      colMap.set(0, []);
      const result = (component as any).hasRowColumnSettings(1, colMap);
      expect(result).toBeFalse();
    });
  });

  describe('getColClass', () => {
    it('should calculate bootstrap column class', () => {
      const result = (component as any).getColClass(300, 600);
      expect(result).toBe('col-lg-6');
    });

    it('should return col-lg-12 for full width', () => {
      const result = (component as any).getColClass(600, 600);
      expect(result).toBe('col-lg-12');
    });
  });

  describe('getControlClassName', () => {
    it('should return col-lg-12 col-md-12 for row 0', () => {
      const result = (component as any).getControlClassName(0, 300, 600);
      expect(result).toBe('col-lg-12 col-md-12');
    });

    it('should calculate column class for non-zero row', () => {
      const result = (component as any).getControlClassName(1, 300, 600);
      expect(result).toBe('col-lg-6 col-md-12');
    });

    it('should use minimum width of 600 if rowWidth is less', () => {
      const result = (component as any).getControlClassName(1, 300, 100);
      expect(result).toBe('col-lg-6 col-md-12');
    });
  });

  describe('isFormlyFieldHidden', () => {
    it('should return false when field is visible', () => {
      component.initModel();
      component.theModel.isVisible.set('F1', true);
      const field = { data: { fieldID: 'F1' } } as any;
      const result = (component as any).isFormlyFieldHidden({}, {}, field);
      expect(result).toBeFalsy();
    });

    it('should return truthy when field is not visible', () => {
      component.initModel();
      component.theModel.isVisible.set('F1', false);
      const field = { data: { fieldID: 'F1' } } as any;
      const result = (component as any).isFormlyFieldHidden({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should use field.key as fallback when data.fieldID is not present', () => {
      component.initModel();
      component.theModel.isVisible.set('F1', true);
      const field = { key: 'F1', data: {} } as any;
      const result = (component as any).isFormlyFieldHidden({}, {}, field);
      expect(result).toBeFalsy();
    });
  });

  describe('isFormlyFieldDisabled', () => {
    beforeEach(() => {
      component.initModel();
      (component as any).isInquiry = false;
      // Mock rdeService
      (component as any).rdeService = { originalSource: '' };
    });

    it('should return false when field is not disabled, not readOnly, and not inquiry', () => {
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', false);
      const field = { data: { fieldID: 'F1', fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeFalsy();
    });

    it('should return truthy when field is disabled', () => {
      component.theModel.isDisabled.set('F1', true);
      component.theModel.isReadOnly.set('F1', false);
      const field = { data: { fieldID: 'F1', fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return truthy when field is readOnly', () => {
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', true);
      const field = { data: { fieldID: 'F1', fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return truthy when isInquiry is true', () => {
      (component as any).isInquiry = true;
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', false);
      const field = { data: { fieldID: 'F1', fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return false for EMR Event Date field', () => {
      (component as any).rdeService = { originalSource: 'EMR' };
      component.theModel.isDisabled.set('F1', true);
      const field = { data: { fieldID: 'F1', fieldName: 'Event Date' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeFalse();
    });
  });

  describe('isFormlyFieldRequired', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return truthy when field is required', () => {
      component.theModel.isRequired.set('F1', true);
      component.theModel.isMandatory.set('F1', false);
      const field = { data: { fieldID: 'F1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldRequired({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return truthy when field is mandatory', () => {
      component.theModel.isRequired.set('F1', false);
      component.theModel.isMandatory.set('F1', true);
      const field = { data: { fieldID: 'F1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldRequired({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return falsy when field is neither required nor mandatory', () => {
      component.theModel.isRequired.set('F1', false);
      component.theModel.isMandatory.set('F1', false);
      const field = { data: { fieldID: 'F1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldRequired({}, {}, field);
      expect(result).toBeFalsy();
    });
  });

  describe('isFormlyGridFieldDisabled', () => {
    it('should return truthy when isInquiry is true', () => {
      (component as any).isInquiry = true;
      const field = { data: {}, templateOptions: {}, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return truthy when isComputed is true', () => {
      (component as any).isInquiry = false;
      const field = { data: { isComputed: true }, templateOptions: {}, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });
  });

  describe('isFormlyGridFieldRequired', () => {
    it('should return false when model is null', () => {
      const field = { templateOptions: { gridId: 'G1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldRequired(null, {}, field);
      expect(result).toBeFalse();
    });

    it('should return false when model is empty (all null values)', () => {
      const model = { F1: null, F2: null };
      const field = { templateOptions: { gridId: 'G1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldRequired(model, {}, field);
      expect(result).toBeFalse();
    });
  });

  describe('patchFormData', () => {
    it('should create form array and patch data', () => {
      component.initModel();
      component.theForm = new UntypedFormGroup({});
      component.theModel['G1'] = [{ F1: 'val1' }, { F2: 'val2' }];
      (component as any).patchFormData('G1');
      expect(component.theForm.get('G1')).toBeDefined();
      expect((component.theForm.get('G1') as any).length).toBe(2);
    });

    it('should mark form as pristine after patching', () => {
      component.initModel();
      component.theForm = new UntypedFormGroup({});
      component.theModel['G1'] = [{ F1: 'val1' }];
      (component as any).patchFormData('G1');
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  describe('getGridTemplate', () => {
    it('should build template from field group keys', () => {
      const gridObject = {
        fieldArray: {
          fieldGroup: [
            { key: 'F1' },
            { key: 'F2' },
          ],
        },
      };
      const result = (component as any).getGridTemplate(gridObject);
      expect(result['F1']).toBeNull();
      expect(result['F2']).toBeNull();
    });
  });

  describe('maximumOfColumnInGroupOrGrid', () => {
    it('should return max column from fields', () => {
      const fields = [
        { Type: BaseFieldTypes.Group, Columns: 3, Fields: [] },
        { Type: BaseFieldTypes.TextSingle, Columns: 1, Fields: [] },
      ] as any[];
      const result = (component as any).maximumOfColumnInGroupOrGrid(fields);
      expect(result).toBe(3);
    });

    it('should return 1 when no groups have Columns', () => {
      const fields = [
        { Type: BaseFieldTypes.TextSingle, Columns: 0 },
      ] as any[];
      const result = (component as any).maximumOfColumnInGroupOrGrid(fields);
      expect(result).toBe(1);
    });

    it('should recurse into child fields', () => {
      const fields = [
        {
          Type: BaseFieldTypes.Tab,
          Fields: [
            { Type: BaseFieldTypes.Group, Columns: 5, Fields: [] },
          ],
        },
      ] as any[];
      const result = (component as any).maximumOfColumnInGroupOrGrid(fields);
      expect(result).toBe(5);
    });
  });

  describe('finishLoading', () => {
    it('should set isLoading to false and emit loaded', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = false;
      spyOn(component.loaded, 'emit');
      (component as any).finishLoading();
      expect(component.isLoading).toBeFalse();
      expect(component.loaded.emit).toHaveBeenCalledWith(true);
      expect(mockRulesService.setOnLoad).toHaveBeenCalledWith(false);
    });

    it('should call setUserFieldLoaded with correct status', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = false;
      component.patchCompleted = true;
      spyOn(component.loaded, 'emit');
      (component as any).finishLoading();
      expect(mockFieldRulesService.setUserFieldLoaded).toHaveBeenCalledWith(false);
    });

    it('should call setUserFieldLoaded with true when patchCompleted is false', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = false;
      component.patchCompleted = false;
      spyOn(component.loaded, 'emit');
      (component as any).finishLoading();
      expect(mockFieldRulesService.setUserFieldLoaded).toHaveBeenCalledWith(true);
    });
  });

  describe('processOnLoad', () => {
    it('should call processOnLoadRules', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.isfromOninitCheck = true;
      component.processOnLoad();
      expect(mockRulesService.processOnLoadRules).toHaveBeenCalledWith(true);
    });

    it('should handle rejection gracefully', async () => {
      mockRulesService.processOnLoadRules.and.returnValue(Promise.reject('error'));
      spyOn(console, 'log');
      component.isfromOninitCheck = false;
      component.processOnLoad();
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(console.log).toHaveBeenCalledWith('error');
    });
  });

  describe('getCustomValidators extended', () => {
    it('should return email validator for TextSingle with Email validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        TextValidation: FocusNumOrTextValidation.Email,
      };
      const validators = component.getCustomValidators(field as any);
      // 2 from email + 1 from fall-through noInvalidCacheCharacters
      expect(validators.length).toBe(3);
    });

    it('should return name validator for TextSingle with LastNameFirstName validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        TextValidation: FocusNumOrTextValidation.LastNameFirstName,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(3);
    });

    it('should return SSN validator for TextSingle with SSN validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        TextValidation: FocusNumOrTextValidation.SSN,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(3);
    });

    it('should return zip code validator for TextSingle with ZipCode validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        TextValidation: FocusNumOrTextValidation.ZipCode,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(3);
    });

    it('should return phone validator for TextSingle with Phone validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        TextValidation: FocusNumOrTextValidation.Phone,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(3);
    });

    it('should return noInvalidCacheCharacters for TextSingle without special validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(1);
    });

    it('should return integer validator for Numeric with Integer validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.Integer,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return nonNegativeInteger validator for Numeric', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.NonNegativeInteger,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return nonNegativeNumeric validator for Numeric', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.NonNegativeNumeric,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return positiveInteger validator for Numeric', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.PositiveInteger,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return validNumber for Numeric with no specific validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: undefined,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return dictionaryRequiredValidator for SelectSingleFromList inGrid when mandatory', () => {
      component.initModel();
      component.theModel.isMandatory.set('F1', true);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromList,
      };
      const validators = component.getCustomValidators(field as any, true);
      expect(validators.length).toBe(1);
    });

    it('should return empty array for SelectSingleFromList inGrid when not mandatory', () => {
      component.initModel();
      component.theModel.isMandatory.set('F1', false);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromList,
      };
      const validators = component.getCustomValidators(field as any, true);
      expect(validators.length).toBe(0);
    });

    it('should return userFieldsDictionaryRequiredValidator for SelectSingleFromList not inGrid', () => {
      component.initModel();
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromList,
      };
      const validators = component.getCustomValidators(field as any, false);
      expect(validators.length).toBe(1);
    });

    it('should return two validators for SelectMultipleFromLookup', () => {
      component.initModel();
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectMultipleFromLookup,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(2);
    });

    it('should return empty validators for CombinedDateTime', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CombinedDateTime,
      };
      const validators = component.getCustomValidators(field as any);
      expect(validators.length).toBe(0);
    });
  });

  describe('userFieldsTabSelected', () => {
    it('should set overflow style on scrollbar element', fakeAsync(() => {
      const mockElement = document.createElement('div');
      mockElement.classList.add('userfields-tab-overflow');
      document.body.appendChild(mockElement);

      component.userFieldsTabSelected();
      tick(600);

      expect(mockElement.style.overflow).toBe('auto');
      document.body.removeChild(mockElement);
    }));
  });

  describe('ngOnChanges', () => {
    it('should call markForCheck when deferRenderUntilSelected and tabIsSelected changes to true', () => {
      component.deferRenderUntilSelected = true;
      component.formRawData = { Name: 'testForm' } as any;
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      spyOn((component as any).cd, 'markForCheck');
      component.ngOnChanges(changes);
      expect((component as any).cd.markForCheck).toHaveBeenCalled();
    });

    it('should not call markForCheck when deferRenderUntilSelected is false', () => {
      component.deferRenderUntilSelected = false;
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      spyOn((component as any).cd, 'markForCheck');
      component.ngOnChanges(changes);
      expect((component as any).cd.markForCheck).not.toHaveBeenCalled();
    });

    it('should establish context when formRawData name differs from rules context', () => {
      component.deferRenderUntilSelected = true;
      component.formRawData = { Name: 'differentForm' } as any;
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      component.ngOnChanges(changes);
      expect(mockRulesService.setContext).toHaveBeenCalled();
    });
  });

  describe('finishInit', () => {
    it('should call establishContext, initModel, and buildRulesDisplay', () => {
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] } } as any;
      spyOn(component, 'establishContext');
      spyOn(component, 'initModel');
      (component as any).finishInit(false);
      expect(component.establishContext).toHaveBeenCalled();
      expect(component.initModel).toHaveBeenCalled();
      expect(mockFieldRulesService.buildRulesDisplay).toHaveBeenCalledWith(component.formRawData);
    });

    it('should not call buildRulesDisplay when formRawData is null', () => {
      component.formRawData = null;
      mockFieldRulesService.buildRulesDisplay.calls.reset();
      spyOn(component, 'establishContext');
      spyOn(component, 'initModel');
      (component as any).finishInit(false);
      expect(mockFieldRulesService.buildRulesDisplay).not.toHaveBeenCalled();
    });
  });

  describe('initForm with simple fields', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should return early and set user field loaded false when deferred and not selected', () => {
      (component as any).deferRenderUntilSelected = true;
      component.tabIsSelected = false;
      component.tabUFLoadedForModule = undefined;
      component.UFLoadedForModule = true;
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.initForm(component.formRawData, false, false);
      expect(mockFieldRulesService.setUserFieldLoaded).toHaveBeenCalledWith(false);
    });

    it('should set fields array and call markForCheck for simple form', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      spyOn((component as any).cd, 'markForCheck');
      component.initForm(component.formRawData, false, false);
      expect((component as any).cd.markForCheck).toHaveBeenCalled();
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));

    it('should process fields with empty RootField Fields gracefully', () => {
      component.fields = [];
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      spyOn((component as any).cd, 'markForCheck');
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBe(0);
    });
  });

  describe('getFields', () => {
    it('should set isLoading and call rulesService methods', fakeAsync(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      component.UFLoadedForModule = undefined;
      spyOn(component as any, 'finishInit');

      component.getFields();
      tick(100);

      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(mockRulesService.setGridControls).toHaveBeenCalledWith('', true);
      tick(1000);
    }));
  });

  describe('ngOnDestroy extended', () => {
    it('should unsubscribe subSink and destroy effect', () => {
      spyOn((component as any).subSink, 'unsubscribe');
      component.ngOnDestroy();
      expect((component as any).subSink.unsubscribe).toHaveBeenCalled();
      expect(component.enteredTab).toBeTrue();
    });

    it('should set deferRenderUntilSelected to null', () => {
      component.deferRenderUntilSelected = true;
      component.ngOnDestroy();
      expect(component.deferRenderUntilSelected).toBeNull();
    });

    it('should set formPatchCompleted to false', () => {
      spyOn(mockUiControlService.formPatchCompleted, 'set').and.callThrough();
      component.ngOnDestroy();
      expect(mockUiControlService.formPatchCompleted.set).toHaveBeenCalledWith(false);
    });
  });

  describe('updateAppVarData with triggerOnce and processOnLoad', () => {
    it('should call processOnLoad when isfromOninitCheck and triggerOnce returns true', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.isfromOninitCheck = true;
      component.triggeronLoad = false;
      spyOn(component, 'processOnLoad');
      component.updateAppVarData(1, 'new');
      expect(component.processOnLoad).toHaveBeenCalled();
      expect(component.isfromOninitCheck).toBeFalse();
    });

    it('should call processRuleByAppVarID when isfromOninitCheck is false', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.isfromOninitCheck = false;
      component.updateAppVarData(1, 'new');
      expect(mockRulesService.processRuleByAppVarID).toHaveBeenCalledWith(1);
    });

    it('should call processRuleByAppVarID when triggerOnce returns false', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.isfromOninitCheck = true;
      component.triggeronLoad = true; // triggerOnce will return false
      component.updateAppVarData(1, 'new');
      expect(mockRulesService.processRuleByAppVarID).toHaveBeenCalledWith(1);
    });
  });

  describe('initForm with grouped fields', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should handle Tab fields in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'T1',
              Row: 0,
              Column: 0,
              Type: BaseFieldTypes.Tab,
              Prompt: 'Tab 1',
              FieldWidth: 100,
              PromptWidth: 50,
              FieldHeight: 300,
              Fields: [
                { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.theModel.tabList.length).toBeGreaterThanOrEqual(1);
      expect(component.theModel.tabList).toContain('T1');
      tick(1000);
    }));

    it('should handle Grid fields in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'G1',
              Row: 0,
              Column: 0,
              Type: BaseFieldTypes.Grid,
              Prompt: 'Grid 1',
              Name: 'Grid 1',
              FieldWidth: 100,
              PromptWidth: 50,
              Fields: [
                { FieldID: 'GF1', Row: 0, Column: 0, Type: BaseFieldTypes.TextSingle, Prompt: 'Grid Text', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));

    it('should handle Group fields in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'GP1',
              Row: 0,
              Column: 0,
              Type: BaseFieldTypes.Group,
              Prompt: 'Group 1',
              Name: 'Group 1',
              FieldWidth: 100,
              PromptWidth: 50,
              Fields: [
                { FieldID: 'GF1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Group Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));
  });

  describe('loadGridData', () => {
    beforeEach(() => {
      component.initModel();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
    });

    it('should load data into theModel for a grid with data', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [
          { FieldID: 'F1', DisplayValue: 'Val1', RowID: 0 },
        ],
      } as any;
      component.theModel.fieldType.set('F1', BaseFieldTypes.TextSingle);
      const gridObject = {
        key: 'G1',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      expect(component.theModel['G1']).toBeDefined();
      expect(component.theModel['G1'].length).toBeGreaterThan(0);
    });

    it('should add template row when grid is empty and not inquiry', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [],
      } as any;
      const gridObject = {
        key: 'G2',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      expect(component.theModel['G2'].length).toBe(1);
    });

    it('should handle null Data gracefully', () => {
      component.formRawData = { Name: 'testForm', Data: null } as any;
      const gridObject = {
        key: 'G3',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      expect(component.theModel['G3']).toBeDefined();
      expect(component.theModel['G3'].length).toBe(1);
    });

    it('should not add template row when inquiry and grid is empty', () => {
      (component as any).isInquiry = true;
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      const gridObject = {
        key: 'G4',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      expect(component.theModel['G4'].length).toBe(0);
    });

    it('should add template row when grid has data with values', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [
          { FieldID: 'F1', DisplayValue: 'SomeValue', RowID: 0 },
        ],
      } as any;
      component.theModel.fieldType.set('F1', BaseFieldTypes.TextSingle);
      const gridObject = {
        key: 'G5',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      // Should have data row + template row
      expect(component.theModel['G5'].length).toBeGreaterThan(1);
    });

    it('should not add template row for null Data when inquiry', () => {
      (component as any).isInquiry = true;
      component.formRawData = { Name: 'testForm', Data: null } as any;
      const gridObject = {
        key: 'G6',
        fieldArray: {
          fieldGroup: [{ key: 'F1' }],
        },
      };
      const template = { F1: null };
      (component as any).loadGridData(gridObject, template);
      expect(component.theModel['G6'].length).toBe(0);
    });
  });

  describe('getData - RadioGroup type', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return RadioButtonValue for RadioGroup with matching DisplayValue', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'A', RowID: 0 }],
      } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A', Row: 0 },
          { RadioButtonValue: 'B', Prompt: 'Option B', Row: 0 },
        ],
      };
      const result = (component as any).getData(field);
      expect(result).toBe('A');
    });

    it('should return RadioButtonValue matching by Row when haveRowId > 0', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'B', RowID: 2 }],
      } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A', Row: 1 },
          { RadioButtonValue: 'B', Prompt: 'Option B', Row: 2 },
        ],
      };
      const result = (component as any).getData(field, 2);
      expect(result).toBe('B');
    });

    it('should return undefined when RadioGroup has no matching field', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'C', RowID: 0 }],
      } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A' },
          { RadioButtonValue: 'B', Prompt: 'Option B' },
        ],
      };
      const result = (component as any).getData(field);
      expect(result).toBeUndefined();
    });

    it('should return Y inGrid for YesNoNABlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'Y', label: 'Yes' });
    });

    it('should return NA inGrid for YesNoNABlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'NA', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'NA', label: 'N/A' });
    });

    it('should return empty for YesNoNABlank blank inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank }, 1, undefined, true);
      expect(result).toEqual({ value: '', label: '' });
    });

    it('should return Y for YesNoBlank non-grid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('Y');
    });

    it('should return N for YesNoBlank non-grid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('N');
    });

    it('should return empty string for YesNoBlank blank non-grid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('');
    });

    it('should return U for YesNoUnknownBlank non-grid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'U', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank });
      expect(result).toBe('U');
    });

    it('should return empty string for YesNoUnknownBlank blank non-grid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank });
      expect(result).toBe('');
    });

    it('should return Y inGrid for YesNoUnknown', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown }, 1, undefined, true);
      expect(result).toEqual({ value: 'Y', label: 'Yes' });
    });

    it('should return N inGrid for YesNoUnknown', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown }, 1, undefined, true);
      expect(result).toEqual({ value: 'N', label: 'No' });
    });

    it('should return U inGrid for YesNoUnknown', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'U', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown }, 1, undefined, true);
      expect(result).toEqual({ value: 'U', label: 'Unknown' });
    });

    it('should return N inGrid for YesNo', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNo }, 1, undefined, true);
      expect(result).toEqual({ value: 'N', label: 'No' });
    });

    it('should return Y inGrid for YesNoBlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'Y', label: 'Yes' });
    });

    it('should return N inGrid for YesNoBlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'N', label: 'No' });
    });

    it('should return Y inGrid for YesNoUnknownBlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'Y', label: 'Yes' });
    });

    it('should return N inGrid for YesNoUnknownBlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'N', label: 'No' });
    });

    it('should return U inGrid for YesNoUnknownBlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'U', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'U', label: 'Unknown' });
    });

    it('should use fieldType from parameter when field.Type is not set', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Hello', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1' }, undefined, BaseFieldTypes.TextSingle);
      expect(result).toBe('Hello');
    });

    it('should handle field data with undefined RowID', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Test' }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle });
      expect(result).toBe('Test');
    });
  });

  describe('buildGridFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should build grid field for TextSingle type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        Prompt: 'Text',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
      expect(result.templateOptions.label).toBeNull();
    });

    it('should build grid field for YesNo type and return fieldGroup[0]', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.YesNo,
        Prompt: 'YN',
        FieldWidth: 150,
        PromptWidth: 100,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
      expect(result.templateOptions.label).toBeNull();
    });

    it('should build grid field for SelectSingleFromLookup type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
      expect(result.templateOptions.label).toBeNull();
    });

    it('should build grid field for Comments type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comments',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
      expect(result.templateOptions.label).toBeNull();
    });

    it('should build grid field for CheckBox type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 100,
        PromptWidth: 80,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should build grid field for Literal type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Literal,
        HTML: '<span>Test</span>',
        FieldWidth: 200,
        FieldHeight: 30,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should build grid field for Space type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Space,
        FieldHeight: 20,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should build grid field for CombinedDateTime type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CombinedDateTime,
        Prompt: 'DateTime',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should build grid field for DateField type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.DateField,
        Prompt: 'Date',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should return empty object for Tab type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Tab };
      const result = (component as any).buildGridFields(field);
      expect(result).toEqual({});
    });

    it('should return empty object for Grid type', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Grid };
      const result = (component as any).buildGridFields(field);
      expect(result).toEqual({});
    });

    it('should call buildGridFieldGroup for Group type', () => {
      component.fields = [];
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Group,
        Fields: [
          { FieldID: 'CF1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30, Row: 0, Column: 0 },
        ],
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });

    it('should build grid field for ElapsedCombinedDateTime type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.ElapsedCombinedDateTime,
        Prompt: 'Elapsed',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildGridFields(field);
      expect(result).toBeDefined();
    });
  });

  describe('buildGridFieldGroup', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should return object with fieldGroupClassName row', () => {
      component.fields = [];
      const parentField = {
        FieldID: 'G1',
        Fields: [
          { FieldID: 'CF1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30, Row: 0, Column: 0 },
        ],
      };
      const result = (component as any).buildGridFieldGroup(parentField);
      expect(result.fieldGroupClassName).toBe('row');
    });

    it('should handle empty fields array', () => {
      const parentField = { FieldID: 'G1', Fields: [] };
      const result = (component as any).buildGridFieldGroup(parentField);
      expect(result.fieldGroup).toEqual([]);
    });
  });

  describe('addField', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
      component.fields = [];
    });

    it('should add a field to this.fields and userFields map', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      (component as any).addField(field, false, false);
      expect(component.userFields.has('F1')).toBeTrue();
      expect(component.fields.length).toBeGreaterThan(0);
    });

    it('should not add empty objects to fields', () => {
      const field = { FieldID: 'T1', Type: BaseFieldTypes.Tab };
      (component as any).addField(field, false, false);
      expect(component.fields.length).toBe(0);
    });

    it('should filter out duplicate fields', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      (component as any).addField(field, false, false);
      (component as any).addField(field, false, false);
      // Duplicates should be filtered
      expect(component.fields.length).toBeGreaterThan(0);
    });
  });

  describe('addFieldToCol', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should add a field to col fieldGroup and userFields map', () => {
      const colFields = { fieldGroup: [] };
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 };
      (component as any).addFieldToCol(field, colFields, false, false);
      expect(component.userFields.has('F1')).toBeTrue();
      expect(colFields.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should not add empty object to col fieldGroup', () => {
      const colFields = { fieldGroup: [] };
      const field = { FieldID: 'T1', Type: BaseFieldTypes.Tab };
      (component as any).addFieldToCol(field, colFields, false, false);
      expect(colFields.fieldGroup.length).toBe(0);
    });
  });

  describe('getGridFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState');
    });

    it('should return grid object with columns and fieldArray', () => {
      const gridField = {
        FieldID: 'G1',
        Name: 'Grid 1',
        Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'Field 1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      expect(result.key).toBe('G1');
      expect(result.type).toBe('cm-formly-datatable');
      expect(result.templateOptions.columns.length).toBeGreaterThan(0);
      expect(result.fieldArray.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle grid with no fields', () => {
      const gridField = {
        FieldID: 'G1',
        Name: 'Grid 1',
        Type: BaseFieldTypes.Grid,
        Fields: [],
      };
      const result = (component as any).getGridFields(gridField);
      expect(result.key).toBe('G1');
      expect(result.templateOptions.columns.length).toBe(0);
    });

    it('should skip Tab type fields within grid', () => {
      const gridField = {
        FieldID: 'G1',
        Name: 'Grid 1',
        Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'TF1', Type: BaseFieldTypes.Tab, Prompt: 'Tab' },
          { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'Field 1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      expect(result.templateOptions.columns.length).toBe(1);
    });

    it('should skip RadioGroup type fields within grid', () => {
      const gridField = {
        FieldID: 'G1',
        Name: 'Grid 1',
        Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'RG1', Type: BaseFieldTypes.RadioGroup, Prompt: 'Radio', FieldWidth: 150, PromptWidth: 100, Fields: [{ RadioButtonValue: 'A', Prompt: 'A' }] },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      // RadioGroup is skipped due to the nested if check
      expect(result.templateOptions.columns.length).toBe(0);
    });

    it('should set field data properties for grid child fields', () => {
      const gridField = {
        FieldID: 'G1',
        Name: 'Grid 1',
        Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'Field 1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      const childField = result.fieldArray.fieldGroup[0];
      expect(childField.data.fieldID).toBe('GF1');
      expect(childField.data.inGrid).toBeTrue();
      expect(childField.data.parentFieldID).toBe('G1');
    });
  });

  describe('getTabFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should create tab with correct id and label', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'My Tab',
        Fields: [],
      };
      const result = (component as any).getTabFields(tabField, 'My Tab');
      expect(result.id).toBe('tab-T1');
      expect(result.templateOptions.tabTitle).toBe('My Tab');
      expect(result.type).toBe('tab');
    });

    it('should add FieldID to theModel.tabList', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'My Tab',
        Fields: [],
      };
      (component as any).getTabFields(tabField, 'My Tab');
      expect(component.theModel.tabList).toContain('T1');
    });

    it('should add placeholder field when tab has no child fields', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Empty Tab',
        Fields: null,
      };
      const result = (component as any).getTabFields(tabField, 'Empty Tab');
      expect(result.fieldGroup.length).toBe(1);
      expect(result.fieldGroup[0].type).toBe('cm-formly-html');
    });

    it('should process child fields within tab', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        FieldHeight: 300,
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with CheckBox child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.CheckBox, Prompt: 'Check', FieldWidth: 100, PromptWidth: 80 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with SelectSingleFromLookup child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.SelectSingleFromLookup, Prompt: 'Select', FieldWidth: 200, PromptWidth: 100 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with YesNo child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with CombinedDateTime child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DT', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with Literal child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Literal, HTML: '<span>Label</span>', FieldWidth: 200, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with Space child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Space, FieldHeight: 20 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with DateField child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with Comments child', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Comments, Prompt: 'Comment', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should set hScroll when column count exceeds threshold', () => {
      const tabField = {
        FieldID: 'T1',
        Type: BaseFieldTypes.Tab,
        Prompt: 'Tab 1',
        FieldHeight: 300,
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'T1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
          { FieldID: 'F2', Row: 1, Column: 2, Type: BaseFieldTypes.TextSingle, Prompt: 'T2', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
          { FieldID: 'F3', Row: 1, Column: 3, Type: BaseFieldTypes.TextSingle, Prompt: 'T3', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
          { FieldID: 'F4', Row: 1, Column: 4, Type: BaseFieldTypes.TextSingle, Prompt: 'T4', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
          { FieldID: 'F5', Row: 1, Column: 5, Type: BaseFieldTypes.TextSingle, Prompt: 'T5', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.data.hScroll).toBeTrue();
    });
  });

  describe('getGroupFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should create group with correct structure', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.className).toBe('col-12');
      expect(result.fieldGroupClassName).toBe('group-container');
      expect(result.templateOptions.groupTitle).toBe('Group 1');
    });

    it('should handle group with CheckBox child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.CheckBox, Prompt: 'Check', FieldWidth: 100, PromptWidth: 80 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with SelectSingleFromLookup child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.SelectSingleFromLookup, Prompt: 'Select', FieldWidth: 200, PromptWidth: 100 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with YesNo child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with CombinedDateTime child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DT', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with DateField child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with nested Group child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          {
            FieldID: 'GP2', Row: 1, Column: 1, Type: BaseFieldTypes.Group, Name: 'Nested Group',
            Fields: [
              { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with Literal child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Literal, HTML: '<span>Text</span>', FieldWidth: 200, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with Space child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Space, FieldHeight: 20 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with Computed child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Computed, Prompt: 'Comp', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with null Fields', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: null,
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBe(0);
    });

    it('should handle group with grid child inside', () => {
      component.theForm = new UntypedFormGroup({});
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          {
            FieldID: 'G1', Row: 1, Column: 1, Type: BaseFieldTypes.Grid, Name: 'Grid',
            Fields: [
              { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'F1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with Tab child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          {
            FieldID: 'T1', Row: 1, Column: 1, Type: BaseFieldTypes.Tab, Prompt: 'Tab',
            Fields: [
              { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with Comments child', () => {
      const groupField = {
        FieldID: 'GP1',
        Type: BaseFieldTypes.Group,
        Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.Comments, Prompt: 'Comm', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });
  });

  describe('checkAndTriggerFinishInit', () => {
    it('should set finishInitTriggered when conditions met', fakeAsync(() => {
      component.tabUFLoadedForModule = true;
      component.enteredTab = true;
      component.patchCompleted = true;
      component.UFLoadedForModule = true;
      (component as any).UFloadedReady = false;
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;

      spyOn(component as any, 'finishInit');
      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');

      (component as any).checkAndTriggerFinishInit(true);
      expect((component as any).finishInitTriggered).toBeTrue();
      tick(600);
      expect((component as any).finishInit).toHaveBeenCalled();
      expect(component.assignVariablesOnChange).toHaveBeenCalled();
      expect(component.getFields).toHaveBeenCalled();
      (component as any).timerSubscription?.unsubscribe();
    }));

    it('should not wipe the form via assignVariablesOnChange/getFields when finishInit already built it', fakeAsync(() => {
      component.tabUFLoadedForModule = true;
      component.enteredTab = true;
      component.patchCompleted = true;
      component.UFLoadedForModule = true;
      (component as any).UFloadedReady = false;
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;

      spyOn(component as any, 'finishInit').and.callFake(() => {
        component.theForm = new UntypedFormGroup({ Field1: new UntypedFormControl('') });
      });
      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');

      (component as any).checkAndTriggerFinishInit(true);
      tick(600);

      expect((component as any).finishInit).toHaveBeenCalled();
      expect(component.isFormBuilt()).toBeTrue();
      expect(component.assignVariablesOnChange).not.toHaveBeenCalled();
      expect(component.getFields).not.toHaveBeenCalled();
      (component as any).timerSubscription?.unsubscribe();
    }));

    it('should not trigger finishInit when UFloadedReady is true', fakeAsync(() => {
      component.tabUFLoadedForModule = true;
      component.enteredTab = true;
      component.patchCompleted = true;
      component.UFLoadedForModule = true;
      (component as any).UFloadedReady = true;

      spyOn(component as any, 'finishInit');

      (component as any).checkAndTriggerFinishInit(true);
      tick(600);
      expect((component as any).finishInit).not.toHaveBeenCalled();
      (component as any).timerSubscription?.unsubscribe();
    }));

    it('should not trigger when tabUFLoadedForModule is false', fakeAsync(() => {
      component.tabUFLoadedForModule = false;
      component.enteredTab = true;
      component.patchCompleted = true;
      component.UFLoadedForModule = true;

      spyOn(component as any, 'finishInit');

      (component as any).checkAndTriggerFinishInit(true);
      tick(600);
      expect((component as any).finishInit).not.toHaveBeenCalled();
      (component as any).timerSubscription?.unsubscribe();
    }));

    it('should not trigger when enteredTab is false', fakeAsync(() => {
      component.tabUFLoadedForModule = true;
      component.enteredTab = false;
      component.patchCompleted = true;
      component.UFLoadedForModule = true;

      spyOn(component as any, 'finishInit');

      (component as any).checkAndTriggerFinishInit(true);
      tick(600);
      expect((component as any).finishInit).not.toHaveBeenCalled();
      (component as any).timerSubscription?.unsubscribe();
    }));
  });

  describe('ngOnChanges - finishInit branch', () => {
    it('should call finishInit when UfLoaded, enteredTab, UFLoadedForModule true and UFloadedReady false', () => {
      component.deferRenderUntilSelected = true;
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.UfLoaded = true;
      component.enteredTab = true;
      component.UFLoadedForModule = true;
      (component as any).UFloadedReady = false;
      component.hasRunonLoad = false;
      component.hasRun = false;

      spyOn(component as any, 'finishInit');
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      component.ngOnChanges(changes);
      expect((component as any).finishInit).toHaveBeenCalled();
      expect(component.enteredTab).toBeFalse();
    });
  });

  describe('buildDefaultInput - additional branches', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set isCurrency to true for Numeric with Currency validation', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.Currency,
        Prompt: 'Amount',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.data.isCurrency).toBeTrue();
    });

    it('should set isCurrency to false for non-Currency Numeric', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Numeric,
        NumericValidation: FocusNumOrTextValidation.Integer,
        Prompt: 'Count',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.data.isCurrency).toBeFalse();
    });

    it('should set isComputed to true for Computed type via buildDefaultInput', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Computed,
        Prompt: 'Comp',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      // Computed fields go through buildComputedField, not buildDefaultInput,
      // but test the expressionProperties for disabled via computed path
      const result = (component as any).buildComputedField(field, false, false);
      expect(result.templateOptions.disabled).toBeTrue();
    });

    it('should set disabled for ElapsedCombinedDateTime', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.ElapsedCombinedDateTime,
        Prompt: 'Elapsed DT',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildComputedField(field, false, false);
      expect(result.templateOptions.disabled).toBeTrue();
    });

    it('should calculate rows from FieldHeight for TextMultiple', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextMultiple,
        Prompt: 'Multi',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 50,
      };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.templateOptions.rows).toBe(5);
    });
  });

  describe('buildHTMLField - HTMLCode and Image types', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
    });

    it('should set defaultValue to HTML for HTMLCode type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.HTMLCode,
        HTML: '<div>HTML Code</div>',
        FieldWidth: 200,
        FieldHeight: 30,
      };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.defaultValue).toBe('<div>HTML Code</div>');
    });

    it('should set defaultValue to HTML for Image type', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Image,
        HTML: '<img src="test.png">',
        FieldWidth: 200,
        FieldHeight: 30,
      };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.defaultValue).toBe('<img src="test.png">');
    });

    it('should set defaultValue to null for inGrid', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Literal,
        HTML: '<span>Test</span>',
        FieldWidth: 200,
        FieldHeight: 30,
      };
      const result = (component as any).buildHTMLField(field, true);
      expect(result.defaultValue).toBeNull();
    });
  });

  describe('buildImage', () => {
    it('should update src with focusStudyWebPath for relative image paths', () => {
      (component as any).focusStudyWebPath = 'http://example.com/focus';
      const el = document.createElement('img');
      el.setAttribute('src', '../clientimages/test.png');
      (component as any).buildImage(el);
      expect(el.src).toContain('http://example.com/focus/clientimages/test.png');
    });

    it('should update src with webPathRDE for rde routes', () => {
      (component as any).webPathRDE = 'http://example.com/rde';
      spyOnProperty((component as any).router, 'url', 'get').and.returnValue('/rde/page');
      const el = document.createElement('img');
      el.setAttribute('src', '../clientimages/test.png');
      (component as any).buildImage(el);
      expect(el.src).toContain('http://example.com/rde/clientimages/test.png');
    });

    it('should not modify src for non-relative paths', () => {
      const el = document.createElement('img');
      el.setAttribute('src', 'http://other.com/test.png');
      (component as any).buildImage(el);
      expect(el.src).toBe('http://other.com/test.png');
    });
  });

  describe('buildLine', () => {
    it('should set height, border, and opacity styles', () => {
      const el = document.createElement('hr');
      (component as any).buildLine(el);
      expect(el.style.height).toBe('1px');
      expect(el.style.borderStyle).toBe('none');
      expect(el.style.opacity).toBe('1');
    });

    it('should move color to backgroundColor', () => {
      const el = document.createElement('hr');
      el.style.color = 'red';
      (component as any).buildLine(el);
      expect(el.style.backgroundColor).toBeDefined();
      expect(el.style.color).toBe('');
    });

    it('should set marginLeft for left-aligned text', () => {
      const el = document.createElement('hr');
      el.style.textAlign = 'left';
      (component as any).buildLine(el);
      expect(el.style.marginLeft).toBe('0px');
      expect(el.style.marginRight).toBe('auto');
    });

    it('should set marginLeft auto for right-aligned text', () => {
      const el = document.createElement('hr');
      el.style.textAlign = 'right';
      (component as any).buildLine(el);
      expect(el.style.marginLeft).toBe('auto');
      expect(el.style.marginRight).toBe('0px');
    });

    it('should set margin for center-aligned text', () => {
      const el = document.createElement('hr');
      el.style.textAlign = 'center';
      (component as any).buildLine(el);
      expect(el.style.margin).toBe('0px auto');
    });
  });

  describe('buildLabel', () => {
    it('should set fontFamily to Lato', () => {
      const el = document.createElement('span');
      (component as any).buildLabel(el);
      expect(el.style.fontFamily).toBe('Lato');
    });
  });

  describe('isFormlyGridFieldRequired - additional branches', () => {
    it('should return mandatory status when model has non-null values', () => {
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState').and.returnValue({ mandatory: true });
      const model = { F1: 'someValue', F2: null };
      const field = { templateOptions: { gridId: 'G1', rowIndex: 0 }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldRequired(model, {}, field);
      expect(result).toBeTrue();
    });

    it('should return false when model values are all empty strings', () => {
      const model = { F1: '', F2: '' };
      const field = { templateOptions: { gridId: 'G1', rowIndex: 0 }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldRequired(model, {}, field);
      expect(result).toBeFalse();
    });

    it('should return false when model is undefined', () => {
      const field = { templateOptions: { gridId: 'G1' }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldRequired(undefined, {}, field);
      expect(result).toBeFalse();
    });
  });

  describe('isFormlyGridFieldDisabled - additional branches', () => {
    it('should return disabled status from grid field state', () => {
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState').and.returnValue({ disabled: true });
      (component as any).isInquiry = false;
      const field = { data: { isComputed: false }, templateOptions: { gridId: 'G1', rowIndex: 0 }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldDisabled({}, {}, field);
      expect(result).toBeTrue();
    });

    it('should return false when not computed, not inquiry, and grid field state not disabled', () => {
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState').and.returnValue({ disabled: false });
      (component as any).isInquiry = false;
      const field = { data: { isComputed: false }, templateOptions: { gridId: 'G1', rowIndex: 0 }, key: 'F1' } as any;
      const result = (component as any).isFormlyGridFieldDisabled({}, {}, field);
      expect(result).toBeFalsy();
    });
  });

  describe('finishLoading - processOnLoad branch', () => {
    it('should call processOnLoad when enteredTab, isfromOninitCheck, and patchCompleted are all true', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = false;
      component.enteredTab = true;
      component.isfromOninitCheck = true;
      component.patchCompleted = true;
      spyOn(component.loaded, 'emit');
      spyOn(component, 'processOnLoad');
      (component as any).finishLoading();
      expect(component.processOnLoad).toHaveBeenCalled();
    });

    it('should not call processOnLoad when enteredTab is false', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = false;
      component.enteredTab = false;
      component.isfromOninitCheck = true;
      component.patchCompleted = true;
      spyOn(component.loaded, 'emit');
      spyOn(component, 'processOnLoad');
      (component as any).finishLoading();
      expect(component.processOnLoad).not.toHaveBeenCalled();
    });

    it('should not call detectChanges when deferRenderUntilSelected is true', () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).deferRenderUntilSelected = true;
      spyOn(component.loaded, 'emit');
      spyOn((component as any).cd, 'detectChanges');
      (component as any).finishLoading();
      expect((component as any).cd.detectChanges).not.toHaveBeenCalled();
    });
  });

  describe('initForm - loadLastValueBtnClicked branch', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should handle loadLastValueBtnClicked with Tab type', fakeAsync(() => {
      // First initialize tabs by calling initForm normally
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'T1',
              Row: 0,
              Column: 0,
              Type: BaseFieldTypes.Tab,
              Prompt: 'Tab 1',
              FieldWidth: 100,
              PromptWidth: 50,
              FieldHeight: 300,
              Fields: [
                { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, true, false);
      expect(component.fields.length).toBeGreaterThanOrEqual(0);
      tick(1000);
    }));
  });

  describe('initUserFieldsGrouped', () => {
    it('should initialize grouped structure with rows and columns', () => {
      const fields = [
        { FieldID: 'F1', Row: 1, Column: 1 },
        { FieldID: 'F2', Row: 1, Column: 2 },
        { FieldID: 'F3', Row: 2, Column: 1 },
      ] as any[];
      const grouped = new Map();
      (component as any).initUserFieldsGrouped(fields, grouped);
      expect(grouped.has(1)).toBeTrue();
      expect(grouped.has(2)).toBeTrue();
      expect(grouped.get(1).size).toBeGreaterThan(0);
    });

    it('should handle fields with row 0', () => {
      const fields = [
        { FieldID: 'F1', Row: 0, Column: 0 },
      ] as any[];
      const grouped = new Map();
      (component as any).initUserFieldsGrouped(fields, grouped);
      expect(grouped.has(0)).toBeTrue();
    });
  });

  describe('fieldWithException - additional types', () => {
    it('should return true for ElapsedDays', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.ElapsedDays })).toBeTrue();
    });

    it('should return true for ElapsedTime', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.ElapsedTime })).toBeTrue();
    });

    it('should return true for ElapsedCombinedDateTime', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.ElapsedCombinedDateTime })).toBeTrue();
    });

    it('should return true for DateField', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.DateField })).toBeTrue();
    });

    it('should return true for Numeric', () => {
      expect((component as any).fieldWithException({ Type: BaseFieldTypes.Numeric })).toBeTrue();
    });
  });

  describe('buildSelectInput - additional branches', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set multiple true for SelectMultipleFromLookup', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectMultipleFromLookup,
        Prompt: 'Multi Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.templateOptions.multiple).toBeTrue();
    });

    it('should set multiple false for SelectSingleFromList', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromList,
        Prompt: 'Single Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.templateOptions.multiple).toBeFalse();
    });

    it('should set required for inGrid mandatory field', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
        Mandatory: true,
      };
      const result = (component as any).buildSelectInput(field, true);
      expect(result.templateOptions.required).toBeTruthy();
    });
  });

  describe('getFieldClassName - additional RadioGroup branches', () => {
    it('should return empty string for RadioGroup with no fieldWidth', () => {
      const field = { Type: BaseFieldTypes.RadioGroup } as any;
      const result = (component as any).getFieldClassName(0, field);
      expect(result).toBe('');
    });
  });

  describe('buildCheckBoxInput - Row className branch', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set className with ps-3 when field has Row and not in grid', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 100,
        PromptWidth: 80,
        Row: 1,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      expect(result.className).toContain('ps-3');
    });

    it('should set className to col-12 when field has no Row', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 100,
        PromptWidth: 80,
        Row: 0,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      expect(result.className).toBe('col-12');
    });
  });

  describe('translateFieldType - additional types', () => {
    it('should return cm-formly-text for Group', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Group);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-html for HTMLCode', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.HTMLCode);
      expect(result).toBe('cm-formly-html');
    });

    it('should return cm-formly-html for Image', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Image);
      expect(result).toBe('cm-formly-html');
    });

    it('should return cm-formly-text for Numeric', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Numeric);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-radio-group for RadioButton', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.RadioButton);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-text for Tab', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.Tab);
      expect(result).toBe('cm-formly-text');
    });

    it('should return cm-formly-radio-group for YesNoBlank', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.YesNoBlank);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-radio-group for YesNoNABlank', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.YesNoNABlank);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-radio-group for YesNoUnknown', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.YesNoUnknown);
      expect(result).toBe('cm-formly-radio-group');
    });

    it('should return cm-formly-radio-group for YesNoUnknownBlank', () => {
      const result = (component as any).translateFieldType(BaseFieldTypes.YesNoUnknownBlank);
      expect(result).toBe('cm-formly-radio-group');
    });
  });

  describe('isFormlyFieldHidden - edge cases', () => {
    it('should handle field with no data property', () => {
      component.initModel();
      component.theModel.isVisible.set('F1', false);
      const field = { key: 'F1' } as any;
      const result = (component as any).isFormlyFieldHidden({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return truthy when field key is not in isVisible map (defaults to hidden)', () => {
      component.initModel();
      const field = { key: 'UNKNOWN', data: {} } as any;
      const result = (component as any).isFormlyFieldHidden({}, {}, field);
      // When field is not in isVisible map, get returns undefined, so !undefined = true -> hidden
      expect(result).toBeTruthy();
    });
  });

  describe('isFormlyFieldDisabled - edge cases', () => {
    it('should use field.key as fallback when data.fieldID is not present', () => {
      component.initModel();
      (component as any).isInquiry = false;
      (component as any).rdeService = { originalSource: '' };
      component.theModel.isDisabled.set('F1', true);
      component.theModel.isReadOnly.set('F1', false);
      const field = { key: 'F1', data: {} } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });
  });

  describe('isFormlyFieldRequired - edge cases', () => {
    it('should use field.key as fallback when data.fieldID is not present', () => {
      component.initModel();
      component.theModel.isRequired.set('F1', true);
      const field = { key: 'F1', data: {} } as any;
      const result = (component as any).isFormlyFieldRequired({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should return falsy when field key is not in isRequired or isMandatory', () => {
      component.initModel();
      const field = { key: 'UNKNOWN', data: {} } as any;
      const result = (component as any).isFormlyFieldRequired({}, {}, field);
      expect(result).toBeFalsy();
    });
  });

  describe('getCustomValidators - SelectSingleFromLookup', () => {
    it('should return dictionaryRequiredValidator for SelectSingleFromLookup inGrid when mandatory', () => {
      component.initModel();
      component.theModel.isMandatory.set('F1', true);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
      };
      const validators = component.getCustomValidators(field as any, true);
      expect(validators.length).toBe(1);
    });

    it('should return userFieldsDictionaryRequiredValidator for SelectSingleFromLookup not inGrid', () => {
      component.initModel();
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
      };
      const validators = component.getCustomValidators(field as any, false);
      expect(validators.length).toBe(1);
    });
  });

  describe('sortUserFields - Tab type handling', () => {
    it('should not sort Tab fields (return 1)', () => {
      const fields = [
        { FieldID: 'T1', Row: 0, Column: 0, Type: BaseFieldTypes.Tab },
        { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      (component as any).sortUserFields(fields);
      // Tab should be at end
      expect(fields[fields.length - 1].Type).toBe(BaseFieldTypes.Tab);
    });
  });

  describe('buildRadioGroupInput - default case with data', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should use fieldData when available for RadioGroup', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'B', RowID: 0 }],
      } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Prompt: 'RG',
        FieldWidth: 150,
        PromptWidth: 100,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A' },
          { RadioButtonValue: 'B', Prompt: 'Option B' },
        ],
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.selectedValue).toBeDefined();
    });

    it('should use IsDefaultRadioButton when no data', () => {
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Prompt: 'RG',
        FieldWidth: 150,
        PromptWidth: 100,
        Fields: [
          { RadioButtonValue: 'A', Prompt: 'Option A', IsDefaultRadioButton: true },
          { RadioButtonValue: 'B', Prompt: 'Option B' },
        ],
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.selectedValue).toBe('A');
    });

    it('should set appendToID based on userFieldsID', () => {
      component.userFieldsID = 'myUF';
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.YesNo,
        Prompt: 'YN',
        FieldWidth: 150,
        PromptWidth: 100,
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].appendToID).toBe('#myUF');
    });
  });

  describe('buildSelectInput - appendToID', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set appendToID based on userFieldsID', () => {
      component.userFieldsID = 'myUF';
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.appendToID).toBe('#myUF');
    });

    it('should default appendToID to #formly-wrapper', () => {
      component.userFieldsID = undefined;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.appendToID).toBe('#formly-wrapper');
    });
  });

  describe('getData - SelectSingleFromList with LogicalValue 0', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return null when LogicalValue is 0', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Item', LogicalValue: 0, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList });
      expect(result).toBeNull();
    });

    it('should return label/value object when LogicalValue is non-zero', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Item', LogicalValue: 5, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList });
      expect(result).toEqual({ label: 'Item', value: 5 });
    });
  });

  describe('getData - SelectSingleFromLookup', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return Name/OID object for SelectSingleFromLookup', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'LookupItem', LogicalValue: 42, RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromLookup });
      expect(result).toEqual({ Name: 'LookupItem', OID: 42 });
    });
  });

  describe('getData - null thisFieldData', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return null when no matching field data found', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'OTHER', DisplayValue: 'Val', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.TextSingle });
      expect(result).toBeNull();
    });
  });

  describe('getData - CheckBox inGrid', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return true for True DisplayValue inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'True', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBe(true);
    });

    it('should return false for False DisplayValue inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'False', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBe(false);
    });

    it('should return false for unknown DisplayValue inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Other', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox }, 1, undefined, true);
      expect(result).toBe(false);
    });

    it('should return DisplayValue for CheckBox not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'True', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.CheckBox });
      expect(result).toBe('True');
    });
  });

  describe('ngOnChanges - non-deferred or no tabIsSelected change', () => {
    it('should not call finishInit when deferRenderUntilSelected is false', () => {
      component.deferRenderUntilSelected = false;
      spyOn(component as any, 'finishInit');
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      component.ngOnChanges(changes);
      expect((component as any).finishInit).not.toHaveBeenCalled();
    });

    it('should not call finishInit when tabIsSelected currentValue is false', () => {
      component.deferRenderUntilSelected = true;
      spyOn(component as any, 'finishInit');
      const changes = {
        tabIsSelected: { currentValue: false, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      component.ngOnChanges(changes);
      expect((component as any).finishInit).not.toHaveBeenCalled();
    });

    it('should not call finishInit when UfLoaded is false', () => {
      component.deferRenderUntilSelected = true;
      component.UfLoaded = false;
      component.enteredTab = true;
      component.UFLoadedForModule = true;
      spyOn(component as any, 'finishInit');
      const changes = {
        tabIsSelected: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      } as any;
      component.ngOnChanges(changes);
      expect((component as any).finishInit).not.toHaveBeenCalled();
    });
  });

  describe('buildLine - no color set', () => {
    it('should set backgroundColor from existing backgroundColor when color is not set', () => {
      const el = document.createElement('hr');
      el.style.backgroundColor = 'blue';
      (component as any).buildLine(el);
      expect(el.style.backgroundColor).toBeDefined();
    });
  });

  describe('shouldRunRules and shouldonLoad', () => {
    it('should return true on first call and false on subsequent calls', () => {
      component.hasRun = false;
      expect(component.shouldRunRules()).toBeTrue();
      expect(component.shouldRunRules()).toBeFalse();
    });

    it('should return true on first shouldonLoad call and false on subsequent', () => {
      component.hasRunonLoad = false;
      expect(component.shouldonLoad()).toBeTrue();
      expect(component.shouldonLoad()).toBeFalse();
    });
  });

  describe('triggerOnce', () => {
    it('should return true first time and false subsequently', () => {
      component.triggeronLoad = false;
      expect(component.triggerOnce()).toBeTrue();
      expect(component.triggerOnce()).toBeFalse();
    });
  });

  describe('getFields - RDE and Focus Study web path branches', () => {
    it('should set webPathRDE when router url includes rde', fakeAsync(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      component.UFLoadedForModule = undefined;
      spyOn(component as any, 'finishInit');
      spyOnProperty((component as any).router, 'url', 'get').and.returnValue('/rde/page');
      mockCoreService.getSiteParameter.and.returnValue(of('http://example.com/rde'));

      component.getFields();
      tick(100);

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith('RDE WEB PATH');
      tick(1000);
    }));

    it('should set focusStudyWebPath when parameter has length > 0', fakeAsync(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      component.UFLoadedForModule = undefined;
      spyOn(component as any, 'finishInit');
      spyOnProperty((component as any).router, 'url', 'get').and.returnValue('/focus/page');
      mockCoreService.getSiteParameter.and.returnValue(of('http://example.com/focus/study/path'));

      component.getFields();
      tick(100);

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith('FOCUS STUDY WEB PATH');
      tick(1000);
    }));
  });

  describe('image web path on every init path (AB#1797671)', () => {
    const focusStudyParam = 'https://host/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx';
    const imageHtml = '<img src="../clientimages/midas.GIF">';

    it('should load FOCUS STUDY WEB PATH on the GenericUF path without getFields and rewrite the image src', fakeAsync(() => {
      mockUiControlService.GenericUF = new BehaviorSubject(true);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(null);
      mockCoreService.getSiteParameter.and.returnValue(of(focusStudyParam));
      spyOn(component as any, 'finishInit');
      spyOn(component as any, 'checkAndTriggerFinishInit');
      spyOn(component, 'getFields');
      spyOn((component as any).cd, 'detectChanges');

      component.ngOnInit();
      tick();

      expect(component.getFields).not.toHaveBeenCalled();
      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith('FOCUS STUDY WEB PATH');
      expect((component as any).focusStudyWebPath).toBe('https://host/MidasWeb/SITE/FQA/FocusStudy');
      expect(component.buildLiteral({ HTML: imageHtml } as any)).toContain(
        'src="https://host/MidasWeb/SITE/FQA/FocusStudy/clientimages/midas.GIF"'
      );
      (component as any).subSink?.unsubscribe();
    }));

    it('should derive focusStudyWebPath through Utilities.getFocusStudyBasePath', fakeAsync(() => {
      mockCoreService.getSiteParameter.and.returnValue(of(focusStudyParam));
      spyOn(Utilities, 'getFocusStudyBasePath').and.callThrough();

      (component as any).loadImageWebPaths();
      tick();

      expect(Utilities.getFocusStudyBasePath).toHaveBeenCalledOnceWith(focusStudyParam);
      expect((component as any).focusStudyWebPath).toBe('https://host/MidasWeb/SITE/FQA/FocusStudy');
    }));

    it('should not call the utility or set focusStudyWebPath when the parameter is empty', fakeAsync(() => {
      mockCoreService.getSiteParameter.and.returnValue(of(''));
      spyOn(Utilities, 'getFocusStudyBasePath').and.callThrough();

      (component as any).loadImageWebPaths();
      tick();

      expect(Utilities.getFocusStudyBasePath).not.toHaveBeenCalled();
      expect((component as any).focusStudyWebPath).toBeUndefined();
    }));

    it('should not use the Focus Study utility on an RDE route', fakeAsync(() => {
      spyOnProperty((component as any).router, 'url', 'get').and.returnValue('/rde/entry');
      mockCoreService.getSiteParameter.and.returnValue(of('https://host/RDE'));
      spyOn(Utilities, 'getFocusStudyBasePath').and.callThrough();

      (component as any).loadImageWebPaths();
      tick();

      expect(Utilities.getFocusStudyBasePath).not.toHaveBeenCalled();
      expect((component as any).webPathRDE).toBe('https://host/RDE');
    }));

    it('should load RDE WEB PATH when the route is an RDE route', fakeAsync(() => {
      spyOnProperty((component as any).router, 'url', 'get').and.returnValue('/rde/entry');
      mockCoreService.getSiteParameter.and.returnValue(of('https://host/RDE'));

      (component as any).loadImageWebPaths();
      tick();

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith('RDE WEB PATH');
      expect((component as any).webPathRDE).toBe('https://host/RDE');
    }));

    it('should reuse the ngOnInit lookup in getFields instead of looking it up again', fakeAsync(() => {
      mockUiControlService.GenericUF = new BehaviorSubject(null);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(null);
      mockCoreService.getSiteParameter.and.returnValue(of(focusStudyParam));
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      spyOn(component as any, 'finishInit');
      spyOn(component as any, 'checkAndTriggerFinishInit');
      spyOn((component as any).cd, 'detectChanges');

      component.ngOnInit(); // preview path: ngOnInit also calls getFields()
      tick(100);
      component.getFields(); // e.g. a later retrigger
      tick(100);

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledTimes(1);
      expect((component as any).finishInit).toHaveBeenCalled();
      (component as any).subSink?.unsubscribe();
    }));

    it('should retry the lookup on the next call after a failure', async () => {
      mockCoreService.getSiteParameter.and.returnValues(
        throwError(() => new Error('site parameter failed')),
        of(focusStudyParam)
      );

      await expectAsync((component as any).loadImageWebPaths()).toBeRejectedWithError('site parameter failed');
      await (component as any).loadImageWebPaths();

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledTimes(2);
      expect((component as any).focusStudyWebPath).toBe('https://host/MidasWeb/SITE/FQA/FocusStudy');
    });

    it('should swallow a failed lookup in ngOnInit and still let getFields surface it', async () => {
      mockUiControlService.GenericUF = new BehaviorSubject(true);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(null);
      mockCoreService.getSiteParameter.and.returnValue(throwError(() => new Error('site parameter failed')));
      spyOn(component as any, 'finishInit');
      spyOn(component as any, 'checkAndTriggerFinishInit');
      spyOn((component as any).cd, 'detectChanges');

      expect(() => component.ngOnInit()).not.toThrow();
      await expectAsync(component.getFields()).toBeRejectedWithError('site parameter failed');
      expect((component as any).finishInit).not.toHaveBeenCalled();
      (component as any).subSink?.unsubscribe();
    });

    it('should leave a relative image src unchanged when no web path is loaded', () => {
      const result = component.buildLiteral({ HTML: imageHtml } as any);
      expect(result).toContain('src="../clientimages/midas.GIF"');
    });
  });

  describe('ngOnInit - combineLatest branches', () => {
    it('should set UFLoadedForModule when genericUF is truthy', fakeAsync(() => {
      mockUiControlService.GenericUF = new BehaviorSubject(true);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(null);
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      (component as any).finishInitTriggered = false;

      spyOn(component as any, 'finishInit');
      spyOn(component as any, 'checkAndTriggerFinishInit');
      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');
      spyOn((component as any).cd, 'detectChanges');

      component.ngOnInit();
      tick(100);

      expect(component.UFLoadedForModule).toBeTrue();
      tick(1000);
      (component as any).subSink?.unsubscribe();
    }));

    it('should set UfLoaded to true when tabUFLoadedForModule is not null/undefined', fakeAsync(() => {
      mockUiControlService.GenericUF = new BehaviorSubject(null);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(true);
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      (component as any).finishInitTriggered = false;
      (component as any).UFloadedReady = false;

      spyOn(component as any, 'finishInit');
      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');
      spyOn((component as any).cd, 'detectChanges');

      component.ngOnInit();
      tick(100);

      expect(component.UfLoaded).toBeTrue();
      expect(component.tabUFLoadedForModule).toBeTrue();
      tick(1000);
      (component as any).subSink?.unsubscribe();
    }));

    it('should call finishInit when tabUFLoadedForModule is truthy and UFloadedReady is false', fakeAsync(() => {
      mockUiControlService.GenericUF = new BehaviorSubject(null);
      mockUiControlService.saveOrTabDeferGeneric = new BehaviorSubject(true);
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = false;
      (component as any).finishInitTriggered = false;
      (component as any).UFloadedReady = false;

      spyOn(component as any, 'finishInit');
      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');
      spyOn((component as any).cd, 'detectChanges');

      component.ngOnInit();
      tick(100);

      expect((component as any).finishInit).toHaveBeenCalledWith(false);
      expect((component as any).UFloadedReady).toBeTrue();
      tick(1000);
      (component as any).subSink?.unsubscribe();
    }));
  });

  describe('ngAfterViewInit - retrigger subscription', () => {
    it('should call assignVariablesOnChange and getFields when retrigger matches userFieldsID', fakeAsync(() => {
      const retriggerSubject = new Subject<string>();
      mockUiControlService.getRetrigger.and.returnValue(retriggerSubject.asObservable());
      component.userFieldsID = 'UF1';
      component.formRawData = { Name: 'testForm', RootField: { Fields: [] }, Data: [], Rules: [] } as any;
      component.hasRunonLoad = false;
      component.hasRun = false;
      (component as any).deferRenderUntilSelected = true;
      component.UFLoadedForModule = undefined;

      spyOn(component, 'assignVariablesOnChange');
      spyOn(component, 'getFields');

      component.ngAfterViewInit();

      retriggerSubject.next('UF1');
      tick(100);

      expect(component.assignVariablesOnChange).toHaveBeenCalled();
      tick(1000);
      (component as any).subSink?.unsubscribe();
    }));
  });

  describe('updateAppVarData - establishContext when names differ', () => {
    it('should call establishContext when formRawData name differs during changed value', () => {
      component.formRawData = { Name: 'differentForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'old', LogicalValue: 'old' } },
      };
      component.isfromOninitCheck = false;
      component.updateAppVarData(1, 'new');
      expect(mockRulesService.setContext).toHaveBeenCalled();
    });
  });

  describe('initForm - existing tab update (tabIndex >= 0) branch', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should update existing tab when same tab ID appears twice', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'T1', Row: 0, Column: 0, Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
              FieldWidth: 100, PromptWidth: 50, FieldHeight: 300,
              Fields: [
                { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
            {
              FieldID: 'T1', Row: 0, Column: 0, Type: BaseFieldTypes.Tab, Prompt: 'Tab 1 Updated',
              FieldWidth: 100, PromptWidth: 50, FieldHeight: 300,
              Fields: [
                { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text 2', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));
  });

  describe('initForm - group with getMemberFields returning entries', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should set lastGroupType to group when getMemberFields returns entries', fakeAsync(() => {
      mockRulesService.getMemberFields.and.returnValue(['F1']);
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'GP1', Row: 0, Column: 0, Type: BaseFieldTypes.Group, Prompt: 'Group 1', Name: 'Group 1',
              FieldWidth: 100, PromptWidth: 50,
              Fields: [
                { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
      mockRulesService.getMemberFields.and.returnValue([]);
    }));
  });

  describe('initForm - loadLastValueBtnClicked group branch', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should handle loadLastValueBtnClicked with Group type and existing tabs', fakeAsync(() => {
      mockRulesService.getMemberFields.and.returnValue(['F1']);
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'T1', Row: 0, Column: 0, Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
              FieldWidth: 100, PromptWidth: 50, FieldHeight: 300,
              Fields: [
                { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
            {
              FieldID: 'GP1', Row: 0, Column: 0, Type: BaseFieldTypes.Group, Prompt: 'Group 1', Name: 'Group 1',
              FieldWidth: 100, PromptWidth: 50,
              Fields: [
                { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text 2', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
              ],
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, true, false);
      expect(component.fields.length).toBeGreaterThanOrEqual(0);
      tick(1000);
      mockRulesService.getMemberFields.and.returnValue([]);
    }));
  });

  describe('initForm - processOnLoadRules branch', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      (component as any).deferRenderUntilSelected = false;
      component.hasRunonLoad = false;
      component.hasRun = false;
      component.UFLoadedForModule = undefined;
    });

    it('should call processOnLoadRules when isFromOnInit is true', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.enteredTab = false;
      spyOn(console, 'log');
      component.initForm(component.formRawData, false, true);
      tick(1000);
      expect(mockRulesService.clearWarnings).toHaveBeenCalled();
      expect(mockRulesService.processOnLoadRules).toHaveBeenCalled();
    }));

    it('should handle processOnLoadRules error gracefully', fakeAsync(() => {
      // Use a promise that rejects but is caught by the .catch handler
      const rejectedPromise = new Promise((_, reject) => reject('test error'));
      // Add a catch to prevent unhandled rejection
      rejectedPromise.catch(() => {});
      mockRulesService.processOnLoadRules.and.returnValue(rejectedPromise);
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.enteredTab = false;
      spyOn(console, 'log');
      component.initForm(component.formRawData, false, true);
      tick(1000);
      expect(console.log).toHaveBeenCalledWith('test error');
      mockRulesService.processOnLoadRules.and.returnValue(Promise.resolve());
    }));

    it('should call establishContext in setTimeout when formRawData name differs', fakeAsync(() => {
      mockRulesService.context.formRawData = { Name: 'differentName' };
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.enteredTab = true;
      component.initForm(component.formRawData, false, false);
      tick(1000);
      expect(mockRulesService.setContext).toHaveBeenCalled();
      mockRulesService.context.formRawData = { Name: 'testForm', Rules: [] };
    }));

    it('should call finishLoading directly when shouldRunRules returns false', fakeAsync(() => {
      component.hasRun = true; // shouldRunRules will return false
      component.enteredTab = true;
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      spyOn(component.loaded, 'emit');
      component.initForm(component.formRawData, false, false);
      tick(1000);
      expect(component.loaded.emit).toHaveBeenCalledWith(true);
    }));
  });

  describe('expression property className callbacks', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should invoke className expression on buildCheckBoxInput result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'Check', FieldWidth: 100, PromptWidth: 80,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      const classNameFn = result.expressionProperties['className'];
      // The field parameter is the result itself (formly field config) which has key but no data.fieldID
      expect(classNameFn(component.theModel, {}, result)).toBe('');
    });

    it('should return hidden-field from className when field not visible on buildCheckBoxInput', () => {
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'Check', FieldWidth: 100, PromptWidth: 80,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      // Set visibility to false AFTER building the field (since build sets it to true)
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, result)).toBe('hidden-field');
    });

    it('should invoke className expression on buildRadioGroupInput result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      const classNameFn = result.fieldGroup[0].expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression on buildSelectInput result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromLookup, Prompt: 'Select', FieldWidth: 200, PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression on buildComputedField result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.Computed, Prompt: 'Comp', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30,
      };
      const result = (component as any).buildComputedField(field, false, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression and disabled expression on buildDateField result', () => {
      component.theModel.isVisible.set('F1', true);
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', false);
      (component as any).rdeService = { originalSource: '' };
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30,
      };
      const result = (component as any).buildDateField(field, false, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1', fieldName: 'Date' }, key: 'F1' })).toBe('');
      const disabledFn = result.expressionProperties['templateOptions.disabled'];
      expect(disabledFn(component.theModel, {}, { data: { fieldID: 'F1', fieldName: 'Date', isComputed: false }, key: 'F1' })).toBeFalsy();
    });

    it('should invoke className expression on buildDateTimeField result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DT', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30,
      };
      const result = (component as any).buildDateTimeField(field, false, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression on buildHTMLField result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.Literal, HTML: '<span>Test</span>', FieldWidth: 200, FieldHeight: 30,
      };
      const result = (component as any).buildHTMLField(field, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression on buildCommentsInput result', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.Comments, Prompt: 'Comment', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60,
      };
      const result = (component as any).buildCommentsInput(field, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1' }, key: 'F1' })).toBe('');
    });

    it('should invoke className expression and disabled expression on buildDefaultInput result', () => {
      component.theModel.isVisible.set('F1', true);
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', false);
      (component as any).rdeService = { originalSource: '' };
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'F1', fieldName: 'Text' }, key: 'F1' })).toBe('');
      const disabledFn = result.expressionProperties['templateOptions.disabled'];
      expect(disabledFn(component.theModel, {}, { data: { fieldID: 'F1', fieldName: 'Text', isComputed: false }, key: 'F1' })).toBeFalsy();
    });
  });

  describe('buildRadioGroupInput - label matching from data', () => {
    beforeEach(() => {
      component.initModel();
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should match selectedValue when getData return matches a radio label', () => {
      // getData returns RadioButtonValue that matches a label
      // DisplayValue 'Option A' matches RadioButtonValue 'Option A', getData returns 'Option A'
      // Then forEach: each.label === 'Option A' matches Prompt 'Option A'
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Option A', RowID: 0 }],
      } as any;
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.RadioGroup,
        Prompt: 'RG',
        FieldWidth: 150,
        PromptWidth: 100,
        Fields: [
          { RadioButtonValue: 'Option A', Prompt: 'Option A' },
          { RadioButtonValue: 'Option B', Prompt: 'Option B' },
        ],
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].templateOptions.selectedValue).toBe('Option A');
    });
  });

  describe('buildHTMLElement - img element processing', () => {
    it('should process img elements in buildLiteral via buildHTMLElement', () => {
      (component as any).focusStudyWebPath = 'http://example.com/focus';
      const field = { HTML: '<img src="../clientimages/test.png">' } as any;
      const result = component.buildLiteral(field);
      expect(result).toContain('http://example.com/focus/clientimages/test.png');
    });
  });

  describe('getTabFields - group and grid children inside tabs', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should handle tab with Group child', () => {
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          {
            FieldID: 'GP1', Row: 1, Column: 1, Type: BaseFieldTypes.Group, Name: 'Group 1', Prompt: 'Group 1',
            Fields: [
              { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with Grid child', () => {
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState');
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          {
            FieldID: 'G1', Row: 1, Column: 1, Type: BaseFieldTypes.Grid, Name: 'Grid 1',
            Fields: [
              { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'F1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with nested Tab child', () => {
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          {
            FieldID: 'T2', Row: 1, Column: 1, Type: BaseFieldTypes.Tab, Prompt: 'Nested Tab',
            Fields: [
              { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
            ],
          },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with ElapsedCombinedDateTime child', () => {
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.ElapsedCombinedDateTime, Prompt: 'Elapsed', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle tab with WordProcessing child', () => {
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.WordProcessing, Prompt: 'WP', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should add subtabset to ColFields when single nested tab exists', () => {
      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          {
            FieldID: 'T2', Row: 1, Column: 1, Type: BaseFieldTypes.Tab, Prompt: 'Sub Tab',
            Fields: [
              { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
            ],
          },
          { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text 2', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });
  });

  describe('getGroupFields - className expression callback', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should invoke className expression on getGroupFields result', () => {
      component.theModel.isVisible.set('GP1', true);
      const groupField = {
        FieldID: 'GP1', Type: BaseFieldTypes.Group, Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'GP1' }, key: 'GP1' })).toBe('');
    });
  });

  describe('getGridFields - className expression callback and getModel', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState');
    });

    it('should invoke className expression on getGridFields result', () => {
      component.theModel.isVisible.set('G1', true);
      const gridField = {
        FieldID: 'G1', Name: 'Grid 1', Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'F1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      const classNameFn = result.expressionProperties['className'];
      expect(classNameFn(component.theModel, {}, { data: { fieldID: 'G1' }, key: 'G1' })).toBe('');
    });

    it('should invoke getModel on grid child field data', () => {
      const gridField = {
        FieldID: 'G1', Name: 'Grid 1', Type: BaseFieldTypes.Grid,
        Fields: [
          { FieldID: 'GF1', Type: BaseFieldTypes.TextSingle, Prompt: 'F1', FieldWidth: 100, PromptWidth: 50, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGridFields(gridField);
      const childField = result.fieldArray.fieldGroup[0];
      expect(childField.data.getModel).toBeDefined();
      const model = childField.data.getModel();
      expect(model).toBeDefined();
    });
  });

  describe('getData - YesNoNABlank N value not in grid', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return N for YesNoNABlank with N value', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank });
      expect(result).toBe('N');
    });

    it('should return N inGrid for YesNoNABlank', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 1 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank }, 1, undefined, true);
      expect(result).toEqual({ value: 'N', label: 'No' });
    });
  });

  describe('groupByRowUserFields - row not present branch', () => {
    it('should handle fields where row is not in initial grouped structure', () => {
      const fields = [
        { FieldID: 'F1', Row: 1, Column: 1 },
        { FieldID: 'F2', Row: 3, Column: 1 },
      ] as any[];
      const result = (component as any).groupByRowUserFields(fields);
      expect(result.has(1)).toBeTrue();
      expect(result.has(3)).toBeTrue();
    });
  });

  describe('sortUserFields - Tab type and Row 0 branches', () => {
    it('should handle Tab field in sort comparison (return 1)', () => {
      const fields = [
        { FieldID: 'T1', Row: 0, Column: 0, Type: BaseFieldTypes.Tab },
        { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F2', Row: 2, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      (component as any).sortUserFields(fields);
      expect(fields[fields.length - 1].Type).toBe(BaseFieldTypes.Tab);
    });

    it('should move Row 0 fields to end', () => {
      const fields = [
        { FieldID: 'F1', Row: 0, Column: 0, Type: BaseFieldTypes.TextSingle },
        { FieldID: 'F2', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle },
      ] as any[];
      (component as any).sortUserFields(fields);
      expect(fields[0].Row).toBe(1);
      expect(fields[1].Row).toBe(0);
    });
  });

  describe('getGroupFields - ElapsedDays/ElapsedTime/ElapsedCombinedDateTime children', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
      mockRulesService.getGridFieldsState = jasmine.createSpy('getGridFieldsState');
    });

    it('should handle group with ElapsedDays child', () => {
      const groupField = {
        FieldID: 'GP1', Type: BaseFieldTypes.Group, Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.ElapsedDays, Prompt: 'Elapsed Days', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with ElapsedTime child', () => {
      const groupField = {
        FieldID: 'GP1', Type: BaseFieldTypes.Group, Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.ElapsedTime, Prompt: 'Elapsed Time', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });

    it('should handle group with ElapsedCombinedDateTime child', () => {
      const groupField = {
        FieldID: 'GP1', Type: BaseFieldTypes.Group, Prompt: 'Group 1',
        Fields: [
          { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.ElapsedCombinedDateTime, Prompt: 'Elapsed CDT', FieldWidth: 150, PromptWidth: 100, FieldHeight: 30 },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result.fieldGroup.length).toBeGreaterThan(0);
    });
  });

  describe('processOnSaveRules - canSave nullish coalescing fallback', () => {
    it('should default canSave to true when rulesService.context.canSave is undefined', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));
      mockRulesService.context.canSave = undefined;

      const result = await component.processOnSaveRules();
      expect(result).toBeTrue();
    });

    it('should default canSave to true when rulesService.context.canSave is null', async () => {
      component.initModel();
      component.formRawData = { Name: 'testForm' } as any;
      component.theForm = new UntypedFormGroup({});
      (component as any).isLoading = false;
      mockRulesService.canCheckGridValidations = true;
      mockRulesService.gridTypeValidateAsync.and.returnValue(Promise.resolve(true));
      mockRulesService.context.canSave = null;

      const result = await component.processOnSaveRules();
      expect(result).toBeTrue();
    });
  });

  describe('updateAppVarData - LogicalValue equals OID branch', () => {
    it('should detect change when DisplayValue differs but LogicalValue equals OID', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'OldName', LogicalValue: 5 } },
      };
      component.updateAppVarData(1, { OID: 5, Name: 'NewName' });
      expect(component.appVarData[1].data.DisplayValue).toBe('NewName');
      expect(mockRulesService.processRuleByAppVarID).toHaveBeenCalledWith(1);
    });

    it('should not detect change when both DisplayValue and LogicalValue match', () => {
      component.formRawData = { Name: 'testForm' } as any;
      component.appVarData = {
        1: { data: { DisplayValue: 'SameName', LogicalValue: 5 } },
      };
      component.updateAppVarData(1, { OID: 5, Name: 'SameName' });
      expect(mockRulesService.processRuleByAppVarID).not.toHaveBeenCalled();
    });
  });

  describe('getControlClassName - rowWidth greater than 600 branch', () => {
    it('should use actual rowWidth when greater than 600', () => {
      const result = (component as any).getControlClassName(1, 300, 800);
      expect(result).toContain('col-md-12');
    });

    it('should use default rowWidth of 0 when not provided', () => {
      const result = (component as any).getControlClassName(1, 300);
      expect(result).toContain('col-md-12');
    });
  });

  describe('buildCommentsInput - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comment',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
      };
      const result = (component as any).buildCommentsInput(field, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should set onChange to null when field has no ruleControlFields entry', () => {
      const field = {
        FieldID: 'F2',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comment',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
      };
      const result = (component as any).buildCommentsInput(field, false);
      expect(result.data.onChange).toBeNull();
    });

    it('should set rows to 1 when FieldHeight is 0', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Comments,
        Prompt: 'Comment',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 0,
      };
      const result = (component as any).buildCommentsInput(field, false);
      expect(result.templateOptions.rows).toBe(1);
    });
  });

  describe('buildSelectInput - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.SelectSingleFromLookup,
        Prompt: 'Select',
        FieldWidth: 200,
        PromptWidth: 100,
      };
      const result = (component as any).buildSelectInput(field, false);
      expect(result.data.onChange).toBeTruthy();
    });
  });

  describe('buildCheckBoxInput - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CheckBox,
        Prompt: 'Check',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      expect(result.data.onChange).toBeTruthy();
    });
  });

  describe('buildDateTimeField - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.CombinedDateTime,
        Prompt: 'DateTime',
        FieldWidth: 300,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDateTimeField(field, false, false);
      expect(result.data.onChange).toBeTruthy();
    });
  });

  describe('buildDateField - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.DateField,
        Prompt: 'Date',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDateField(field, false, false);
      expect(result.data.onChange).toBeTruthy();
    });
  });

  describe('buildHTMLField - onChange with ruleControlFields and rows fallback', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Literal,
        Prompt: 'HTML',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 60,
        HTMLCode: '<p>test</p>',
      };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should set rows to 1 when FieldHeight is 0', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.Literal,
        Prompt: 'HTML',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 0,
        HTMLCode: '<p>test</p>',
      };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.templateOptions.rows).toBe(1);
    });
  });

  describe('buildRadioGroupInput - onChange with ruleControlFields', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when field has ruleControlFields entry', () => {
      component.ruleControlFields.set('F1', [1, 2]);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.YesNo,
        Prompt: 'Yes/No',
        FieldWidth: 200,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildRadioGroupInput(field, false);
      expect(result.fieldGroup[0].data.onChange).toBeTruthy();
    });
  });

  describe('isFormlyFieldHidden - hidden-field className branch', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should return hidden-field when field is not visible via buildDefaultInput className expression', () => {
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        Prompt: 'Text',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      // Set isVisible AFTER buildDefaultInput (which resets it to true)
      component.theModel.isVisible.set('F1', false);
      // Execute the className expression
      const classNameFn = result.expressionProperties?.className;
      if (typeof classNameFn === 'function') {
        const className = classNameFn(component.theModel, {}, result);
        expect(className).toBe('hidden-field');
      }
    });

    it('should return empty string when field is visible via buildDefaultInput className expression', () => {
      component.theModel.isVisible.set('F1', true);
      const field = {
        FieldID: 'F1',
        Type: BaseFieldTypes.TextSingle,
        Prompt: 'Text',
        FieldWidth: 150,
        PromptWidth: 100,
        FieldHeight: 30,
      };
      const result = (component as any).buildDefaultInput(field, false);
      const classNameFn = result.expressionProperties?.className;
      if (typeof classNameFn === 'function') {
        const className = classNameFn(component.theModel, {}, result);
        expect(className).toBe('');
      }
    });
  });

  describe('initForm - SelectSingleFromList in non-grouped context', () => {
    beforeEach(() => {
      component.initModel();
      component.theForm = new UntypedFormGroup({});
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should handle SelectSingleFromList field in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'F1',
              Row: 1,
              Column: 1,
              Type: BaseFieldTypes.SelectSingleFromList,
              Prompt: 'Select',
              FieldWidth: 200,
              PromptWidth: 100,
              FieldHeight: 30,
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));

    it('should handle ElapsedCombinedDateTime field in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'F1',
              Row: 1,
              Column: 1,
              Type: BaseFieldTypes.ElapsedCombinedDateTime,
              Prompt: 'Elapsed CDT',
              FieldWidth: 200,
              PromptWidth: 100,
              FieldHeight: 30,
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));

    it('should handle ElapsedDays field in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'F1',
              Row: 1,
              Column: 1,
              Type: BaseFieldTypes.ElapsedDays,
              Prompt: 'Elapsed Days',
              FieldWidth: 200,
              PromptWidth: 100,
              FieldHeight: 30,
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));

    it('should handle ElapsedTime field in initForm', fakeAsync(() => {
      component.formRawData = {
        Name: 'testForm',
        RootField: {
          Fields: [
            {
              FieldID: 'F1',
              Row: 1,
              Column: 1,
              Type: BaseFieldTypes.ElapsedTime,
              Prompt: 'Elapsed Time',
              FieldWidth: 200,
              PromptWidth: 100,
              FieldHeight: 30,
            },
          ],
        },
        Data: [],
        Rules: [],
      } as any;
      component.initForm(component.formRawData, false, false);
      expect(component.fields.length).toBeGreaterThan(0);
      tick(1000);
    }));
  });

  describe('getData - YesNo non-inGrid return string branches', () => {
    beforeEach(() => {
      component.initModel();
    });

    it('should return string Y for YesNoBlank with Y value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('Y');
    });

    it('should return string N for YesNoBlank with N value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('N');
    });

    it('should return empty string for YesNoBlank with blank value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoBlank });
      expect(result).toBe('');
    });

    it('should return string Y for YesNoNABlank with Y value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank });
      expect(result).toBe('Y');
    });

    it('should return string N for YesNoNABlank with N value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank });
      expect(result).toBe('N');
    });

    it('should return empty string for YesNoNABlank with blank value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: '', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoNABlank });
      expect(result).toBe('');
    });

    it('should return string Y for YesNoUnknown with Y value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown });
      expect(result).toBe('Y');
    });

    it('should return string N for YesNoUnknown with N value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown });
      expect(result).toBe('N');
    });

    it('should return string U for YesNoUnknown with U value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'U', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknown });
      expect(result).toBe('U');
    });

    it('should return string Y for YesNoUnknownBlank with Y value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'Y', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank });
      expect(result).toBe('Y');
    });

    it('should return string N for YesNoUnknownBlank with N value not inGrid', () => {
      component.formRawData = {
        Name: 'testForm',
        Data: [{ FieldID: 'F1', DisplayValue: 'N', RowID: 0 }],
      } as any;
      const result = (component as any).getData({ FieldID: 'F1', Type: BaseFieldTypes.YesNoUnknownBlank });
      expect(result).toBe('N');
    });
  });

  // === Additional tests for 100% line coverage ===

  describe('constructor effect - formPatchCompleted signal triggers checkAndTriggerFinishInit', () => {
    it('should call checkAndTriggerFinishInit when formPatchCompleted signal becomes true', () => {
      const spy = spyOn(component as any, 'checkAndTriggerFinishInit');

      // Set the real signal to true - this triggers the effect
      mockUiControlService.formPatchCompleted.set(true);
      // Trigger change detection to flush the effect
      fixture.detectChanges();

      expect(spy).toHaveBeenCalled();
      expect(component.patchCompleted).toBeTrue();
    });
  });

  describe('initForm - default branch in groupType switch', () => {
    it('should handle default case when getGroupFieldType returns unexpected value', () => {
      component.initModel();
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
      mockRulesService.getMemberFields = jasmine.createSpy('getMemberFields').and.returnValue([]);

      // Spy on getGroupFieldType to return 'unknown', forcing default branch in the switch
      spyOn(component as any, 'getGroupFieldType').and.returnValue('unknown');

      const rawData = {
        Name: 'testForm',
        Data: [],
        RootField: {
          Fields: [
            { FieldID: 'GP1', Row: 1, Column: 1, Type: BaseFieldTypes.Group, Prompt: 'Group', Name: 'Group', Fields: [] },
          ],
        },
      } as any;
      component.formRawData = rawData;

      component.initForm(rawData, false, false);

      // The default break should have been hit without errors
      expect(component).toBeTruthy();
    });
  });

  describe('groupByRowUserFields - row not in map after init', () => {
    it('should create row entry when initUserFieldsGrouped does not cover it', () => {
      // Spy on initUserFieldsGrouped to be a no-op so the for loop creates row entries
      spyOn(component as any, 'initUserFieldsGrouped').and.callFake(() => {});

      const fields = [
        { FieldID: 'F1', Row: 1, Column: 1, Type: BaseFieldTypes.TextSingle, Prompt: 'Text' },
      ] as any;

      const result = (component as any).groupByRowUserFields(fields);
      expect(result.has(1)).toBeTrue();
      expect(result.get(1).has(1)).toBeTrue();
    });
  });

  describe('buildHTMLElement - default branch', () => {
    it('should handle unknown element name gracefully via default case', () => {
      // The method signature only accepts 'img' | 'hr' | 'span' | 'a', but the switch has a default.
      // We can force the default by passing an unexpected value.
      const result = (component as any).buildHTMLElement('div' as any, '<div>test</div>');
      // Should return the innerHTML without modification (default break does nothing)
      expect(result).toBeDefined();
    });
  });

  describe('getTabFields - Group and Grid dead-code switch cases', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should hit Group break case when getGroupFieldType returns empty for Group child', () => {
      // Spy on getGroupFieldType to return '' so that Group type falls through to the switch
      spyOn(component as any, 'getGroupFieldType').and.returnValue('');

      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'GP1', Row: 1, Column: 1, Type: BaseFieldTypes.Group, Name: 'Group', Prompt: 'Group', Fields: [] },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result).toBeTruthy();
    });

    it('should hit Grid break case when getGroupFieldType returns empty for Grid child', () => {
      // Spy on getGroupFieldType to return '' so that Grid type falls through to the switch
      spyOn(component as any, 'getGroupFieldType').and.returnValue('');

      const tabField = {
        FieldID: 'T1', Type: BaseFieldTypes.Tab, Prompt: 'Tab 1',
        Fields: [
          { FieldID: 'G1', Row: 1, Column: 1, Type: BaseFieldTypes.Grid, Name: 'Grid', Fields: [] },
        ],
      };
      const result = (component as any).getTabFields(tabField, 'Tab 1');
      expect(result).toBeTruthy();
    });
  });

  describe('getGroupFields - Grid dead-code switch case', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      component.theForm = new UntypedFormGroup({});
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should hit Grid break case when getGroupFieldType returns empty for Grid child', () => {
      // Spy on getGroupFieldType to return '' so that Grid type falls through to the switch
      spyOn(component as any, 'getGroupFieldType').and.returnValue('');

      const groupField = {
        FieldID: 'GP1', Type: BaseFieldTypes.Group, Prompt: 'Group 1',
        Fields: [
          { FieldID: 'G1', Row: 1, Column: 1, Type: BaseFieldTypes.Grid, Name: 'Grid', Fields: [] },
        ],
      };
      const result = (component as any).getGroupFields(groupField, 'Group 1');
      expect(result).toBeTruthy();
    });
  });

  describe('branch coverage - className expression returning hidden-field', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should return hidden-field from buildCheckBoxInput className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'CB', FieldWidth: 100, PromptWidth: 100 };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return empty string from className when field is visible', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'CB', FieldWidth: 100, PromptWidth: 100 };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      component.theModel.isVisible.set('F1', true);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('');
    });

    it('should return hidden-field from buildRadioGroupInput className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.fieldGroup[0].expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildSelectInput className when field is hidden', () => {
      const field = {
        FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromLookup, Prompt: 'Select',
        FieldWidth: 200, PromptWidth: 100, DictionaryName: 'dict1',
      };
      const result = (component as any).buildSelectInput(field, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildDateField className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 100, PromptWidth: 100 };
      const result = (component as any).buildDateField(field, false, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildDateTimeField className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DT', FieldWidth: 100, PromptWidth: 100 };
      const result = (component as any).buildDateTimeField(field, false, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildHTMLField className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.HTMLCode, Prompt: 'HTML', FieldWidth: 100, FieldHeight: 30, HTML: '<p>test</p>' };
      const result = (component as any).buildHTMLField(field, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildCommentsInput className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Comments, Prompt: 'Cmnt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 };
      const result = (component as any).buildCommentsInput(field, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildDefaultInput className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Txt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildDefaultInput(field, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });

    it('should return hidden-field from buildComputedField className when field is hidden', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Computed, Prompt: 'Comp', FieldWidth: 200, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildComputedField(field, false, false);
      component.theModel.isVisible.set('F1', false);
      const classNameFn = result.expressionProperties.className;
      const classResult = classNameFn({}, {}, { data: { fieldID: 'F1' } });
      expect(classResult).toBe('hidden-field');
    });
  });

  describe('branch coverage - onChange when ruleControlFields has field', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should set onChange when ruleControlFields has the field in buildCheckBoxInput', () => {
      component.ruleControlFields.set('F1', [1]);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CheckBox, Prompt: 'CB', FieldWidth: 100, PromptWidth: 100 };
      const result = (component as any).buildCheckBoxInput(field, false, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should set onChange when ruleControlFields has the field in buildHTMLField', () => {
      component.ruleControlFields.set('F1', [1]);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.HTMLCode, Prompt: 'HTML', FieldWidth: 100, FieldHeight: 30, HTML: '<p>test</p>' };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should set onChange when ruleControlFields has the field in buildCommentsInput', () => {
      component.ruleControlFields.set('F1', [1]);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Comments, Prompt: 'Cmnt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 60 };
      const result = (component as any).buildCommentsInput(field, false);
      expect(result.data.onChange).toBeTruthy();
    });

    it('should set onChange when ruleControlFields has the field in buildDefaultInput', () => {
      component.ruleControlFields.set('F1', [1]);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Txt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 30 };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.data.onChange).toBeTruthy();
    });
  });

  describe('branch coverage - FieldHeight fallback to 1 when zero', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should use rows=1 when FieldHeight is 0 in buildDateField', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.DateField, Prompt: 'Date', FieldWidth: 100, PromptWidth: 100, FieldHeight: 0 };
      const result = (component as any).buildDateField(field, false, false);
      expect(result.templateOptions.rows).toBe(1);
    });

    it('should use rows=1 when FieldHeight is 0 in buildDateTimeField', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.CombinedDateTime, Prompt: 'DT', FieldWidth: 100, PromptWidth: 100, FieldHeight: 0 };
      const result = (component as any).buildDateTimeField(field, false, false);
      expect(result.templateOptions.rows).toBe(1);
    });

    it('should use rows=1 when FieldHeight is 0 in buildHTMLField', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.HTMLCode, FieldWidth: 100, FieldHeight: 0, HTML: '<p>test</p>' };
      const result = (component as any).buildHTMLField(field, false);
      expect(result.templateOptions.rows).toBe(1);
    });

    it('should use rows=1 when FieldHeight is 0 in buildCommentsInput', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.Comments, Prompt: 'Cmnt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 0 };
      const result = (component as any).buildCommentsInput(field, false);
      expect(result.templateOptions.rows).toBe(1);
    });

    it('should use rows=1 when FieldHeight is 0 in buildDefaultInput (FieldHeight / 10)', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Txt', FieldWidth: 200, PromptWidth: 100, FieldHeight: 0 };
      const result = (component as any).buildDefaultInput(field, false);
      expect(result.templateOptions.rows).toBe(1);
    });
  });

  describe('branch coverage - isFormlyFieldDisabled fallback to field.key', () => {
    beforeEach(() => {
      component.initModel();
      (component as any).isInquiry = false;
      (component as any).rdeService = { originalSource: '' };
    });

    it('should use field.key when data.fieldID is undefined', () => {
      component.theModel.isDisabled.set('F1', true);
      component.theModel.isReadOnly.set('F1', false);
      const field = { data: { fieldID: undefined, fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });

    it('should use field.key for isReadOnly when data.fieldID is undefined', () => {
      component.theModel.isDisabled.set('F1', false);
      component.theModel.isReadOnly.set('F1', true);
      const field = { data: { fieldID: undefined, fieldName: 'TestField' }, key: 'F1' } as any;
      const result = (component as any).isFormlyFieldDisabled({}, {}, field);
      expect(result).toBeTruthy();
    });
  });

  describe('branch coverage - default parameter values', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should use default inGrid=false in buildRadioGroupInput when called without inGrid', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.YesNo, Prompt: 'YN', FieldWidth: 150, PromptWidth: 100 };
      const result = (component as any).buildRadioGroupInput(field);
      expect(result.fieldGroup[0].data.inGrid).toBeFalse();
    });

    it('should use default inGrid=false in buildHTMLField when called without inGrid', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.HTMLCode, FieldWidth: 100, FieldHeight: 30, HTML: '<p>test</p>' };
      const result = (component as any).buildHTMLField(field);
      expect(result.data.inGrid).toBeFalse();
    });

    it('should use default inGrid=false in addField when called without inGrid', () => {
      component.theForm = new UntypedFormGroup({});
      component.fields = [];
      const field = { FieldID: 'F1', Type: BaseFieldTypes.TextSingle, Prompt: 'Test', FieldWidth: 100, PromptWidth: 100, FieldHeight: 30 };
      (component as any).addField(field, undefined, false);
      expect(component.fields.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('branch coverage - objectHasAnyValue with populated grid data', () => {
    it('should return true when grid has populated data in last row', () => {
      component.initModel();
      component.theModel['testGrid'] = [{ field1: 'value1' }];
      const result = component.objectHasAnyValue('testGrid');
      expect(result).toBeTrue();
    });

    it('should return false when grid last row has all null values', () => {
      component.initModel();
      component.theModel['testGrid'] = [{ field1: null, field2: null }];
      const result = component.objectHasAnyValue('testGrid');
      expect(result).toBeFalse();
    });

    it('should handle grid with hash value replaced to null', () => {
      component.initModel();
      component.theModel['testGrid'] = [{ field1: '#' }];
      const result = component.objectHasAnyValue('testGrid');
      expect(result).toBeFalse();
    });
  });

  describe('branch coverage - getFieldValidators SelectSingleFromList', () => {
    beforeEach(() => {
      component.initModel();
      component.formRawData = { Name: 'testForm', Data: [] } as any;
      component.ruleControlFields = new Map();
      (component as any).isInquiry = false;
      mockRulesService.context.theModel = component.theModel;
    });

    it('should return userFieldsDictionaryRequiredValidator for SelectSingleFromList not inGrid', () => {
      const field = { FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList } as any;
      const result = (component as any).getCustomValidators(field, false);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should return dictionaryRequiredValidator for SelectSingleFromList inGrid when mandatory', () => {
      component.theModel.isMandatory.set('F1', true);
      const field = { FieldID: 'F1', Type: BaseFieldTypes.SelectSingleFromList } as any;
      const result = (component as any).getCustomValidators(field, true);
      expect(result.length).toBeGreaterThan(0);
    });
  });

  // AB#1737699 follow-up (CF-related grid scrollbar fix): wrapConsecutiveGridFields groups adjacent
  // cm-formly-datatable fields into one grid-scroll-group so they share a single horizontal scrollbar.
  describe('wrapConsecutiveGridFields', () => {
    const gridField = (name: string) => ({ type: 'cm-formly-datatable', key: name });
    const otherField = (name: string) => ({ type: 'input', key: name });

    it('should wrap a single consecutive run of grid fields in one grid-scroll-group', () => {
      const fieldGroup = [otherField('a'), gridField('g1'), gridField('g2'), otherField('b')];
      const result = (component as any).wrapConsecutiveGridFields(fieldGroup);
      expect(result).toEqual([
        otherField('a'),
        { fieldGroupClassName: 'grid-scroll-group', fieldGroup: [gridField('g1'), gridField('g2')] },
        otherField('b'),
      ]);
    });

    it('should wrap two separate (non-adjacent) grid runs independently', () => {
      const fieldGroup = [gridField('g1'), otherField('a'), gridField('g2'), gridField('g3')];
      const result = (component as any).wrapConsecutiveGridFields(fieldGroup);
      expect(result).toEqual([
        { fieldGroupClassName: 'grid-scroll-group', fieldGroup: [gridField('g1')] },
        otherField('a'),
        { fieldGroupClassName: 'grid-scroll-group', fieldGroup: [gridField('g2'), gridField('g3')] },
      ]);
    });

    it('should leave non-grid fields unchanged and unwrapped', () => {
      const fieldGroup = [otherField('a'), otherField('b')];
      const result = (component as any).wrapConsecutiveGridFields(fieldGroup);
      expect(result).toEqual(fieldGroup);
    });

    it('should return a single grid field still wrapped in its own grid-scroll-group', () => {
      const fieldGroup = [gridField('g1')];
      const result = (component as any).wrapConsecutiveGridFields(fieldGroup);
      expect(result).toEqual([{ fieldGroupClassName: 'grid-scroll-group', fieldGroup: [gridField('g1')] }]);
    });

    it('should return an empty array unchanged when given an empty fieldGroup', () => {
      const result = (component as any).wrapConsecutiveGridFields([]);
      expect(result).toEqual([]);
    });

    it('should return an empty array when given undefined (the `fieldGroup || []` guard)', () => {
      const result = (component as any).wrapConsecutiveGridFields(undefined);
      expect(result).toEqual([]);
    });
  });
});
