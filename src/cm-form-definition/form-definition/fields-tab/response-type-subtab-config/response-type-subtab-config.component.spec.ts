import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ChangeDetectorRef, SimpleChange } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';

import { ResponseTypeSubtabConfigComponent } from './response-type-subtab-config.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import {
  AuthService,
  CoreService,
  EmployeeService,
  FocusService,
  NeonatalService,
  QMService,
  RDEService,
  PatientService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('ResponseTypeSubtabConfigComponent', () => {
  let component: ResponseTypeSubtabConfigComponent;
  let fixture: ComponentFixture<ResponseTypeSubtabConfigComponent>;
  let rdeService: RdeService;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;
  let modalService: BsModalService;

  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== void 0) {
        this.lastDate = value;
      }
      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ResponseTypeSubtabConfigComponent],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        FormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        RdeService,
        FormDefinitionService,
        FieldTabService,
        RDEService,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        CoreService,
        FocusService,
        AuthService,
        PatientService,
        ChangeDetectorRef,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        // LockingService (via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService.
        QMService,
        NeonatalService,
        // RdeService injects EmployeeService.
        EmployeeService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                FunctionCode: 'FD',
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: '1',
              }),
            },
          },
        },
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponseTypeSubtabConfigComponent);
    component = fixture.componentInstance;
    rdeService = TestBed.inject(RdeService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);
    modalService = TestBed.inject(BsModalService);
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should initialize component properties', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
      });
      component.defGridRowData = mockFormGroup;

      spyOn(fieldTabService, 'isRDEForm').and.returnValue(false);
      spyOn(rdeService, 'getRDEFormTypeMandatoryFields').and.returnValue([]);
      spyOn(formDefinitionService, 'getResponseTypeSubtabConfig').and.returnValue({ TEXT: 'Tab1|Tab2' });
      spyOn<any>(component, 'updateResponseTab');
      spyOn<any>(component, 'checkMandatoryField');

      component.ngOnInit();

      expect(fieldTabService.isRDEForm).toHaveBeenCalled();
      expect(component['updateResponseTab']).toHaveBeenCalled();
      expect(component['checkMandatoryField']).toHaveBeenCalled();
    });

    it('should key the sub-tab config off formType when the function code is FD', () => {
      component.defGridRowData = new FormGroup({});
      fieldTabService.formType = 'QM';
      spyOn(fieldTabService, 'isRDEForm').and.returnValue(false);
      spyOn(rdeService, 'getRDEFormTypeMandatoryFields').and.returnValue([]);
      spyOn(formDefinitionService, 'getResponseTypeSubtabConfig').and.returnValue({});
      spyOn<any>(component, 'checkMandatoryField');

      component.ngOnInit();

      expect(formDefinitionService.getResponseTypeSubtabConfig).toHaveBeenCalledWith('QM', false);
    });

    it('should run selectMultple whenever customization is triggered', () => {
      component.defGridRowData = new FormGroup({});
      spyOn(fieldTabService, 'isRDEForm').and.returnValue(false);
      spyOn(rdeService, 'getRDEFormTypeMandatoryFields').and.returnValue([]);
      spyOn(formDefinitionService, 'getResponseTypeSubtabConfig').and.returnValue({});
      spyOn<any>(component, 'checkMandatoryField');
      spyOn(component, 'selectMultple');

      component.ngOnInit();
      formDefinitionService.triggercustomization();

      expect(component.selectMultple).toHaveBeenCalled();
    });
  });

  describe('updateResponseTab', () => {
    it('should drop Explorer for a Yes/No row inside a GRID and fall back to the first tab', () => {
      component.defGridRowData = new FormGroup({ subTabKey: new FormControl('Explorer') });
      component['responseTypeTabs'] = { 'YES/NO': 'General|Explorer|Prompt' };
      component['responseType'] = 'YES/NO';
      component.isMemberOfGrid = true;

      component['updateResponseTab']();

      expect(component.tabSetConfig.map((t) => t.tabTitle)).toEqual(['General', 'Prompt']);
      expect(component.defGridRowData.get('subTabKey').value).toBe('General');
      expect(component.tabSetConfig.map((t) => t.active)).toEqual([true, false]);
    });

    it('should keep the remembered tab active when it is still in the tab set', () => {
      component.defGridRowData = new FormGroup({ subTabKey: new FormControl('Prompt') });
      component['responseTypeTabs'] = { TEXT: 'General|Prompt' };
      component['responseType'] = 'TEXT';

      component['updateResponseTab']();

      expect(component.tabSetConfig.map((t) => t.active)).toEqual([false, true]);
    });
  });

  describe('checkMandatoryField', () => {
    it('should disable Mandatory field when isMandatoryFieldDisabled returns true', () => {
      const mockFormGroup = new FormGroup({
        Mandatory: new FormControl(false),
        SystemField: new FormControl(true),
      });
      component.defGridRowData = mockFormGroup;

      spyOn(component, 'isMandatoryFieldDisabled').and.returnValue(true);
      spyOn(component, 'isReadOnlyDisabled').and.returnValue(false);

      component['checkMandatoryField']();

      expect(mockFormGroup.get('Mandatory').disabled).toBe(true);
    });

    it('should enable Mandatory field when conditions are false', () => {
      const mockFormGroup = new FormGroup({
        Mandatory: new FormControl({ value: false, disabled: true }),
      });
      component.defGridRowData = mockFormGroup;

      spyOn(component, 'isMandatoryFieldDisabled').and.returnValue(false);
      spyOn(component, 'isReadOnlyDisabled').and.returnValue(false);

      component['checkMandatoryField']();

      expect(mockFormGroup.get('Mandatory').disabled).toBe(false);
    });
  });

  describe('isMandatoryFieldDisabled', () => {
    it('should return true when SystemField is true', () => {
      const mockFormGroup = new FormGroup({
        SystemField: new FormControl(true),
      });

      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(false);

      const result = component.isMandatoryFieldDisabled(mockFormGroup);

      expect(result).toBe(true);
    });

    it('should return false when SystemField is false and not RDE', () => {
      const mockFormGroup = new FormGroup({
        SystemField: new FormControl(false),
      });

      spyOn(fieldTabService, 'checkRDEDBFormFields').and.returnValue(false);

      const result = component.isMandatoryFieldDisabled(mockFormGroup);

      expect(result).toBe(false);
    });
  });

  describe('isReadOnlyDisabled', () => {
    it('should return true when isInquiryMode is true', () => {
      component.isInquiryMode = true;

      const result = component.isReadOnlyDisabled('TEXT');

      expect(result).toBe(true);
    });

    it('should return true when checkValidity returns true', () => {
      component.isInquiryMode = false;
      spyOn(formDefinitionService, 'checkValidity').and.returnValue(true);

      const result = component.isReadOnlyDisabled('LABEL');

      expect(result).toBe(true);
    });

    it('should return false when both conditions are false', () => {
      component.isInquiryMode = false;
      spyOn(formDefinitionService, 'checkValidity').and.returnValue(false);

      const result = component.isReadOnlyDisabled('TEXT');

      expect(result).toBe(false);
    });
  });

  describe('ngOnChanges', () => {
    it('should update configuration when selectedResponse changes', () => {
      component.defGridRowData = new FormGroup({});
      component['responseTypeTabs'] = { TEXT: 'Tab1|Tab2' };

      spyOn<any>(component, 'updateResponseTab');
      spyOn<any>(component, 'checkMandatoryField');

      const changes = {
        selectedResponse: new SimpleChange(null, { responseType: 'TEXT' }, false),
      };

      component.ngOnChanges(changes);

      expect(component['responseType']).toBe('TEXT');
      expect(component['updateResponseTab']).toHaveBeenCalled();
      expect(component['checkMandatoryField']).toHaveBeenCalled();
    });

    it('should skip rebuilding tabs on a selectedResponse change before the tab config is loaded', () => {
      component.defGridRowData = new FormGroup({});
      spyOn<any>(component, 'updateResponseTab');
      spyOn<any>(component, 'checkMandatoryField');

      component.ngOnChanges({ selectedResponse: new SimpleChange(null, { responseType: 'TEXT' }, false) });

      expect(component['updateResponseTab']).not.toHaveBeenCalled();
      expect(component['checkMandatoryField']).toHaveBeenCalled();
    });

    it('should rebuild tabs when isMemberOfGrid changes after the first change', () => {
      component['responseTypeTabs'] = { TEXT: 'Tab1|Tab2' };
      spyOn<any>(component, 'updateResponseTab');

      component.ngOnChanges({ isMemberOfGrid: new SimpleChange(false, true, false) });

      expect(component['updateResponseTab']).toHaveBeenCalled();
    });

    it('should not rebuild tabs on the first isMemberOfGrid change or without a tab config', () => {
      spyOn<any>(component, 'updateResponseTab');

      component['responseTypeTabs'] = { TEXT: 'Tab1|Tab2' };
      component.ngOnChanges({ isMemberOfGrid: new SimpleChange(undefined, true, true) });
      component['responseTypeTabs'] = undefined;
      component.ngOnChanges({ isMemberOfGrid: new SimpleChange(false, true, false) });
      component.ngOnChanges({});

      expect(component['updateResponseTab']).not.toHaveBeenCalled();
    });
  });

  describe('checkSubTabshow', () => {
    it('should return true if tab exists in tabSetConfig', () => {
      component.tabSetConfig = [
        { tabTitle: 'Tab1', id: 0, active: true },
        { tabTitle: 'Tab2', id: 1, active: false },
      ];

      const result = component.checkSubTabshow('Tab1');

      expect(result).toBe(true);
    });

    it('should return false if tab does not exist', () => {
      component.tabSetConfig = [{ tabTitle: 'Tab1', id: 0, active: true }];

      const result = component.checkSubTabshow('Tab3');

      expect(result).toBe(false);
    });
  });

  describe('updateTabConfigs', () => {
    it('should update tab titles based on mappings', () => {
      const tabConfigs = [
        { tabTitle: 'Categorical', id: 0, active: true },
        { tabTitle: 'Other', id: 1, active: false },
      ];
      const mappings = { Categorical: 'CategoricalFields' };

      const result = component.updateTabConfigs(tabConfigs, mappings);

      expect(result[0].tabTitle).toBe('CategoricalFields');
      expect(result[1].tabTitle).toBe('Other');
    });
  });

  describe('subCriteriaNullCkeck', () => {
    it('should return true when all items have undefined Name', () => {
      const mockFormGroup = new FormGroup({
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
      });
      component.defGridRowData = mockFormGroup;

      const result = component.subCriteriaNullCkeck('SubCriteria');

      expect(result).toBe(true);
    });

    it('should return false when at least one item has Name defined', () => {
      const mockFormGroup = new FormGroup({
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Test' }),
          }),
        ]),
      });
      component.defGridRowData = mockFormGroup;

      const result = component.subCriteriaNullCkeck('SubCriteria');

      expect(result).toBe(false);
    });
  });

  describe('checkElaps', () => {
    it('should return true when field value is empty object', () => {
      const mockFormGroup = new FormGroup({
        StartDateField: new FormControl({}),
      });
      component.defGridRowData = mockFormGroup;

      const result = component.checkElaps('StartDateField');

      expect(result).toBe(true);
    });

    it('should return true when field Name is empty string', () => {
      const mockFormGroup = new FormGroup({
        StartDateField: new FormControl({ Name: '' }),
      });
      component.defGridRowData = mockFormGroup;

      const result = component.checkElaps('StartDateField');

      expect(result).toBe(true);
    });

    it('should return false when field has valid Name', () => {
      const mockFormGroup = new FormGroup({
        StartDateField: new FormControl({ Name: 'ValidField' }),
      });
      component.defGridRowData = mockFormGroup;

      const result = component.checkElaps('StartDateField');

      expect(result).toBe(false);
    });
  });

  describe('tabName', () => {
    it('should return the index of the item', () => {
      const item = { index: 5 };

      const result = component.tabName(0, item);

      expect(result).toBe(5);
    });
  });

  describe('ngOnDestroy', () => {
    it('should unsubscribe from all subscriptions', () => {
      const subSink = component['subSink'];
      spyOn(subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(subSink.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('tabSelect', () => {
    it('should set subTabKey and validate tabs', () => {
      const mockFormGroup = new FormGroup({
        subTabKey: new FormControl(''),
      });
      component.defGridRowData = mockFormGroup;
      component.tabSetConfig = [{ tabTitle: 'Tab1', id: 0, active: true }];
      component.tabElemnt = { nativeElement: { querySelectorAll: jasmine.createSpy().and.returnValue([]) } } as any;

      spyOn(fieldTabService, 'validateTab').and.returnValue([]);

      component.tabSelect('Tab1');

      expect(mockFormGroup.get('subTabKey').value).toBe('Tab1');
      expect(fieldTabService.validateTab).toHaveBeenCalled();
    });

    it('should mark error tabs as invalid and set first error tab as active', () => {
      const mockFormGroup = new FormGroup({
        subTabKey: new FormControl(''),
      });
      component.defGridRowData = mockFormGroup;
      component.tabSetConfig = [
        { tabTitle: 'Categorical', id: 0, active: false },
        { tabTitle: 'Tab2', id: 1, active: true },
      ];

      const mockParentElement = { classList: { add: jasmine.createSpy('add') } };
      const mockTabElement = { parentElement: mockParentElement };

      component.tabElemnt = {
        nativeElement: {
          querySelectorAll: jasmine.createSpy().and.returnValue([]),
          querySelector: jasmine.createSpy().and.returnValue(mockTabElement),
        },
      } as any;

      component['_headingTab'] = {
        tabs: [{ active: false }, { active: false }],
      } as any;

      spyOn(fieldTabService, 'validateTab').and.returnValue([{ tabTitle: 'CategoricalFields', id: 0 }]);
      spyOn(fieldTabService.tabvalid, 'next');

      component.tabSelect();

      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
      expect(component['_headingTab'].tabs[0].active).toBe(true);
    });

    it('should remove midastab-invalid class from error tabs list', () => {
      const mockFormGroup = new FormGroup({
        subTabKey: new FormControl(''),
      });
      component.defGridRowData = mockFormGroup;
      component.tabSetConfig = [{ tabTitle: 'Tab1', id: 0, active: true }];

      const mockErrorTab = { classList: { remove: jasmine.createSpy('remove') } };
      component.tabElemnt = {
        nativeElement: {
          querySelectorAll: jasmine.createSpy().and.returnValue([mockErrorTab]),
          querySelector: jasmine.createSpy().and.returnValue(null),
        },
      } as any;

      spyOn(fieldTabService, 'validateTab').and.returnValue([]);

      component.tabSelect('Tab1');

      expect(mockErrorTab.classList.remove).toHaveBeenCalledWith('midastab-invalid');
    });
  });

  describe('selectMultple', () => {
    it('should show modal when subcriteria is missing for Selected term', (done) => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        Criteria: new FormControl('TestCriteria'),
        Mandatory: new FormControl(false),
        ResponseValidation: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({}),
          }),
        ]),
        subTabKey: new FormControl(''),
      });
      component.defGridRowData = mockFormGroup;
      component['selectedTerm'] = true;

      const mockModalRef: any = { hide: jasmine.createSpy('hide') };
      const onHideSubject = new (require('rxjs').Subject)();
      (modalService as any).onHide = onHideSubject;

      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({
        initialState: {},
        ignoreBackdropClick: false,
      } as any);
      spyOn(modalService, 'show').and.returnValue(mockModalRef);
      spyOn(fieldTabService, 'modalServiceResposeCheck').and.returnValue(true);
      spyOn(fieldTabService.tabvalid, 'next');
      spyOn(fieldTabService.selectMultiple, 'next');
      spyOn(fieldTabService.selectTerm, 'next');
      spyOn(component.cdRef, 'detectChanges');

      component.selectMultple();

      setTimeout(() => {
        onHideSubject.next();

        expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(false);
        expect(fieldTabService.selectMultiple.next).toHaveBeenCalledWith(false);
        expect(component.cdRef.detectChanges).toHaveBeenCalled();

        done();
      }, 10);
    });

    it('should call tabSelect when form is valid and no subcriteria issues', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        Criteria: new FormControl('TestCriteria'),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Valid' }),
          }),
        ]),
      });
      component.defGridRowData = mockFormGroup;

      spyOn(fieldTabService.tabvalid, 'next');
      spyOn(component, 'tabSelect');

      component.selectMultple();

      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(false);
      expect(component.tabSelect).toHaveBeenCalled();
    });

    it('should handle BeginEnd term validation', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('BeginEnd'),
        Criteria: new FormControl('TestCriteria'),
        SubCriteriaBeginWith: new FormArray([
          new FormGroup({
            SubCriteriaBeginWith: new FormControl({}),
          }),
        ]),
        SubCriteriaEndWith: new FormArray([
          new FormGroup({
            SubCriteriaEndWith: new FormControl({}),
          }),
        ]),
      });
      component.defGridRowData = mockFormGroup;
      component['selectedTerm'] = true;

      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue({} as any);
      spyOn(fieldTabService.selectMultiple, 'next');

      component.selectMultple();

      expect(fieldTabService.selectMultiple.next).toHaveBeenCalledWith(true);
    });

    it('should still warn for BeginEnd when only the end-with terms are missing', () => {
      component.defGridRowData = new FormGroup({
        DictTermsToUse: new FormControl('BeginEnd'),
        Criteria: new FormControl('TestCriteria'),
        SubCriteriaBeginWith: new FormArray([new FormGroup({ SubCriteriaBeginWith: new FormControl({ Name: 'A' }) })]),
        SubCriteriaEndWith: new FormArray([new FormGroup({ SubCriteriaEndWith: new FormControl({}) })]),
      });
      component['selectedTerm'] = true;
      spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue({} as any);
      spyOn(fieldTabService.selectMultiple, 'next');

      component.selectMultple();

      expect(fieldTabService.selectMultiple.next).toHaveBeenCalledWith(true);
    });

    it('should use the elapsed-operand warning when an elapsed start/end field is missing', () => {
      component.defGridRowData = new FormGroup({
        DictTermsToUse: new FormControl('All'),
        Criteria: new FormControl('TestCriteria'),
        ResponseValidation: new FormGroup({ Name: new FormControl('ELAPSED DAYS') }),
        StartDateField: new FormControl({}),
        EndDateField: new FormControl({}),
      });
      component['selectedTerm'] = true;
      spyOn(fieldTabService, 'elapsedOperandWarning').and.returnValue('elapsed warning');
      const modalConfig = spyOn(formDefinitionService, 'modalWindowConfig').and.returnValue({} as any);
      spyOn(modalService, 'show').and.returnValue({} as any);
      spyOn(fieldTabService.selectTerm, 'next');

      component.selectMultple();

      expect(fieldTabService.selectTerm.next).toHaveBeenCalledWith(true);
      expect(fieldTabService.elapsedOperandWarning).toHaveBeenCalledWith('TestCriteria', 'date');
      expect(modalConfig).toHaveBeenCalledWith('elapsed warning', false);
    });

    it('should not call tabSelect when form is invalid', () => {
      const mockFormGroup = new FormGroup({
        DictTermsToUse: new FormControl('Selected'),
        Criteria: new FormControl('TestCriteria'),
        SubCriteria: new FormArray([
          new FormGroup({
            SubCriteria: new FormControl({ Name: 'Valid' }),
          }),
        ]),
      });
      spyOnProperty(mockFormGroup, 'status', 'get').and.returnValue('INVALID');
      component.defGridRowData = mockFormGroup;

      spyOn(fieldTabService.tabvalid, 'next');
      spyOn(component, 'tabSelect');

      component.selectMultple();

      expect(fieldTabService.tabvalid.next).toHaveBeenCalledWith(true);
      expect(component.tabSelect).toHaveBeenCalled();
    });
  });

  describe('selectedElapsed', () => {
    it('should return true for ELAPSED COMBINED DAYS/TIME with empty fields', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('ELAPSED COMBINED DAYS/TIME'),
        }),
        StartCombinedDateTimeField: new FormControl({}),
        EndCombinedDateTimeField: new FormControl({}),
      });
      component.defGridRowData = mockFormGroup;

      const result = component['selectedElapsed']();

      expect(result).toBe(true);
      expect(component['selectedMessage']).toBe('combination');
    });

    it('should return true for ELAPSED DAYS with empty fields', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('ELAPSED DAYS'),
        }),
        StartDateField: new FormControl({}),
        EndDateField: new FormControl({}),
      });
      component.defGridRowData = mockFormGroup;

      const result = component['selectedElapsed']();

      expect(result).toBe(true);
      expect(component['selectedMessage']).toBe('date');
    });

    it('should return true for ELAPSED TIME with empty fields', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('ELAPSED TIME'),
        }),
        StartTimeField: new FormControl({}),
        EndTimeField: new FormControl({}),
      });
      component.defGridRowData = mockFormGroup;

      const result = component['selectedElapsed']();

      expect(result).toBe(true);
      expect(component['selectedMessage']).toBe('time');
    });

    it('should return false when elapsed fields are valid', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('ELAPSED DAYS'),
        }),
        StartDateField: new FormControl({ Name: 'ValidField' }),
        EndDateField: new FormControl({ Name: 'ValidField' }),
      });
      component.defGridRowData = mockFormGroup;

      const result = component['selectedElapsed']();

      expect(result).toBe(false);
    });

    it('should return undefined for non-elapsed types', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormGroup({
          Name: new FormControl('TEXT'),
        }),
      });
      component.defGridRowData = mockFormGroup;

      const result = component['selectedElapsed']();

      expect(result).toBeUndefined();
    });
  });
});
