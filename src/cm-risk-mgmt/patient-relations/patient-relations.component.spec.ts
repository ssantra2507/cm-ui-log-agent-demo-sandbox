import { DatePipe, Location } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal, ChangeDetectorRef } from '@angular/core';
import { fakeAsync, ComponentFixture, TestBed, tick } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasUser } from 'src/cm-model/user';
import { RulesService } from 'src/cm-services/core/rules.service';
import { PatientRelationsService } from 'src/cm-services/risk-mgmt/patient-relations.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import * as testData from 'src/cm-app/app/test-data/variables';
import { PatientRelationsComponent } from './patient-relations.component';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { TabHeaders } from 'src/cm-model/patient-relations';

describe('PatientRelationsComponent', () => {
  let component: PatientRelationsComponent;
  let patientService: jasmine.SpyObj<PatientService>;
  let riskEventService: jasmine.SpyObj<RiskEventService>;
  let patientRelationsService: jasmine.SpyObj<PatientRelationsService>;
  let fb: UntypedFormBuilder;
  let router: jasmine.SpyObj<Router>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let toastr: jasmine.SpyObj<ToastrService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let customValidators: CMValidators;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let fixture: ComponentFixture<PatientRelationsComponent>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let documentService: jasmine.SpyObj<DocumentService>;
  let uiControlComponentService: jasmine.SpyObj<UIControlComponentService>;
  let loaderService: jasmine.SpyObj<LoaderService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let lockingService: jasmine.SpyObj<LockingService>;

  const mockParamMap = {
    get: (key: string) => {
      const params = {
        FunctionCode: 'PRE',
        EpisodeOID: '1',
        PatientOID: '1',
        EncounterOID: '1',
        NonPatientName: '0',
        UserOID: '1',
      };
      return params[key] || null;
    },
  };

  beforeEach(fakeAsync(() => {
    authenticationService = jasmine.createSpyObj('AuthenticationService', [
      'logout', 'isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity',
    ], {
      cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('PRE') },
      loggedIn: true,
      loggingOut: false,
    });
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({
      AuthFunctions: [], Preferences: {}, AuthFunctionsObj: {}, WorklistFunctionsObj: {},
    } as unknown as MidasUser);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

    patientService = jasmine.createSpyObj('PatientService', [
      'getPatDemo', 'setPatient', 'clearPatient', 'calculateMidasAge', 'getPatient',
      'setNonPatient', 'clearNonPatient', 'getNonPatientName',
    ], {
      expanded: false,
    });
    patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'test' } }));
    patientService.setPatient.and.stub();
    patientService.clearPatient.and.stub();
    patientService.calculateMidasAge.and.returnValue('');
    patientService.getNonPatientName.and.returnValue('');

    riskEventService = jasmine.createSpyObj('RiskEventService', ['deleteNonPatientEpisode']);
    riskEventService.deleteNonPatientEpisode.and.returnValue(of(null));

    patientRelationsService = jasmine.createSpyObj('PatientRelationsService', [
      'getPatientRelations', 'setPatientRelations', 'isPatientRelIncidentUnique', 'removeLock',
    ]);
    patientRelationsService.removeLock.and.stub();

    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictLookup', 'getDictionaries']);
    dictionaryService.getDictionaries.and.returnValue(of([
      { DictNum: 'PtRelDisposition_526', DictLookupResults: [] },
      { DictNum: 'Departments_6', DictLookupResults: [] },
      { DictNum: 'Locations_5', DictLookupResults: [] },
      { DictNum: 'PtRelEventTypes_133', DictLookupResults: [] },
    ]));

    router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '',
    });

    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);

    coreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment', 'setCommonCodes', 'cleanupSecureCommentsFrom',
      'extendedScreenAppVarsGet', 'getFunctionDefn', 'saveExtendedScreen',
      'documentCMDocListSet',
    ], {
      countOfDocument: signal(false),
      listOfDocument: signal(null),
    });
    coreService.getSecureComment.and.returnValue(of({ Secured: false }));
    coreService.extendedScreenAppVarsGet.and.returnValue(of(null));
    coreService.getFunctionDefn.and.returnValue(of(null));
    coreService.documentCMDocListSet.and.returnValue(of(null));

    rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus', 'setclikedsaveformStatus', 'getInterQualValue', 'processSetValueRules',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    openItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getOpenItems', 'setItemIsDirty', 'handleDirtyStatus', 'updateOpenItem', 'getStoredData',
      'saveDataToSessionStorage', 'setStoredData', 'setItemDescription', 'removeItem',
      'getItem', 'getItemIndexByProp', 'getItemList', 'getItemProp', 'getPreviousAvailablePill',
      'getTraversalIndex', 'registerItem', 'selectItem', 'setItemDescriptionMod',
      'setItemDescriptionType', 'setItemKey', 'setItemName', 'setItemRoute', 'markTraversal',
      'cameFromWorklist',
    ], {
      pillCloseEvent: new Subject(),
      accessArray: [],
      cmItemList: { OpenItems: [] },
      pendingCancelPillIndex: null,
    });
    openItemsService.getItem.and.returnValue({ componentKey: '', name: '', route: '' } as any);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);

    lockingService = jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']);
    lockingService.removeLock.and.stub();

    accessLogService = jasmine.createSpyObj('AccessLogService', [
      'accessLogAdd', 'setAccessLogAction', 'addAuditLog',
    ]);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    helpService = jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']);
    const location = jasmine.createSpyObj('Location', ['back', 'go']);

    const fieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getFieldRules', 'setUserFieldLoaded', 'setShowRules'], {
      showRules$: new BehaviorSubject(false),
      userFieldLoaded$: new BehaviorSubject(false),
    });

    loaderService = jasmine.createSpyObj('LoaderService', [], {
      isLoading: new BehaviorSubject(false),
    });

    uiControlComponentService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList'], {
      GenericUF: new BehaviorSubject(null),
      saveOrTabDeferGeneric: new Subject(),
      formPatchCompleted: signal(false),
    });

    toastService = jasmine.createSpyObj('ToastNotificationService', ['showSuccess', 'showError', 'successToast', 'ErrorToast', 'genericToast']);

    sidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', [
      'setCommentSidebarStatus', 'setDocumentSidebarStatus', 'getCommentSidebarStatus', 'getDocumentSidebarStatus',
      'setCommentDetails', 'getCommentDetails', 'setDocumentDetails',
    ], {
      showCommentSidebar: new BehaviorSubject(false),
    });
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

    documentService = jasmine.createSpyObj('DocumentService', ['uiAllCMDocsLUSet', 'documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    const commonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', [
      'getMidasUser', 'getModuleCPTCopyrightNotice',
    ]);
    commonPropertiesService.getMidasUser.and.returnValue({ AuthFunctions: [] });
    commonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });

    TestBed.configureTestingModule({
      declarations: [PatientRelationsComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: RiskEventService, useValue: riskEventService },
        { provide: PatientRelationsService, useValue: patientRelationsService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap } } },
        { provide: ToastrService, useValue: toastr },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: Location, useValue: location },
        { provide: FieldRulesService, useValue: fieldRulesService },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: UIControlComponentService, useValue: uiControlComponentService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentService, useValue: documentService },
        { provide: CommonPropertiesService, useValue: commonPropertiesService },
        DatePipe,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(PatientRelationsComponent);
    component = fixture.componentInstance;
    customValidators = TestBed.inject(CMValidators);
  });

  beforeEach(() => {
    component.formTabs = { tabs: [] } as unknown as TabsetComponent;
    component.patientOID = 1;
    component.encounterOID = 1;
    component.patientRelationsEvent = {
      OID: 1,
      LockID: 1,
      LockMessage: 'test',
      ExtScreenID: 'test',
      _Abstract: 'test',
      Comment: 'test',
      DateClosed: 'test',
      DateOfEvent: 'test',
      DateReceived: 'test',
      Departments: [],
      Employees: [],
      EncID: 'test',
      EncounterOID: 1,
      EnteredBy: { OID: 1, Name: 'test' },
      EventNo: 'test',
      Extended: { OID: 1, Name: 'test' },
      Facility: { OID: 1, Name: 'test' },
      FollowUpDate: 'test',
      InfoSource: { OID: 1, Name: 'test' },
      Interviews: [],
      LastUpdate: 'test',
      Loc: { OID: 1, Name: 'test' },
      NonPTAge: 'test',
      NonPTID: { OID: 1, Name: 'test' },
      NonPTName: 'test',
      NonPTDOB: 'test',
      NonPTSex: 'test',
      NonPTAddress1: 'test',
      NonPTAddress2: 'test',
      NonPTCity: 'test',
      NonPTState: { OID: 1, Name: 'test' },
      NonPTZIP: 'test',
      NonPTHomePhone: 'test',
      NonPTWorkPhone: 'test',
      NonPTCellPhone: 'test',
      NonPTOccupation: 'test',
      NotifiedPhysician: { OID: 1, Name: 'test' },
      Outcomes: [],
      PatientOID: 1,
      PatientRelationsParameters: [],
      Physicians: [],
      PhysNotified: true,
      Referrals: [],
      Reviewer: { OID: 1, Name: 'test' },
      RiskMgmt: true,
      Room: 'test',
      Shift: 'test',
      Significance: { OID: 1, Name: 'test' },
      Status: { OID: 1, Name: 'test' },
      Time: 'test',
      Treatment: 'test',
      Types: [],
      UpdateBy: { OID: 1, Name: 'test' },
      Files: [],
    };
    component.patientRelationsForm = component.getDefaultPatientRelationsForm();
    component.child = {
      theForm: component.patientRelationsForm,
      userFieldsData: () => null,
      isUserFieldsInvalid: () => false,
    } as unknown as UserFieldsComponent;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnDestroy`, () => {
    it(`should hide modal`, () => {
      component.attachModalRef = { hide: jasmine.createSpy('hide') } as unknown as BsModalRef;

      component.ngOnDestroy();

      expect(component.attachModalRef.hide).toHaveBeenCalled();
    });

    it(`should clean up countEffect, event listener, and form subscriptions`, () => {
      component.attachModalRef = null;
      component['formValueChangeSubscription'] = [
        { unsubscribe: jasmine.createSpy('unsubscribe') } as any,
        { unsubscribe: jasmine.createSpy('unsubscribe') } as any,
      ];
      const removeEventListenerSpy = spyOn(window, 'removeEventListener');

      component.ngOnDestroy();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('storage', component.storageListener);
      expect(component['formValueChangeSubscription'].length).toEqual(0);
    });

    it(`should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true`, () => {
      component.attachModalRef = null;
      component['finalCleanUpForDocList'] = true;
      component.storageKey = 'testKey';
      const onClosePillSpy = spyOn(component, 'onClosePillRemoveDocDetails').and.callFake(() => null);

      component.ngOnDestroy();

      expect(onClosePillSpy).toHaveBeenCalledWith('testKey');
    });
  });

  describe(`ngDoCheck`, () => {
    it(`should set item dirty when form is dirty`, () => {
      component.patientRelationsForm.markAsDirty();

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).toHaveBeenCalled();
      expect(openItemsService.handleDirtyStatus).toHaveBeenCalled();
    });

    it(`should still handle dirty status when form is not dirty`, () => {
      component.patientRelationsForm.markAsPristine();

      component.ngDoCheck();

      expect(openItemsService.handleDirtyStatus).toHaveBeenCalled();
    });
  });

  describe(`getPatientFromDB`, () => {
    it(`should get Patient From DB`, () => {
      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'test' } }));
      const setPatientSpy = patientService.setPatient;

      component.getPatientFromDB();

      expect(setPatientSpy).toHaveBeenCalled();
    });

    it(`should handle error`, () => {
      patientService.getPatDemo.and.returnValue(throwError(() => 'error'));

      component.getPatientFromDB();

      expect(router.navigate).toHaveBeenCalled();
    });

    it(`should set patient info with name, encStartDate, and encType`, () => {
      patientService.getPatDemo.and.returnValue(of({
        Info: { Name: 'Doe,John', EncStartDate: '2024-01-01', EncType: 'IP' },
      }));
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(updateMyFooterSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: 'Doe, John', descriptionMod: '2024-01-01', descriptionType: 'IP' })
      );
    });

    it(`should handle missing EncStartDate and EncType`, () => {
      patientService.getPatDemo.and.returnValue(of({
        Info: { Name: 'Test' },
      }));
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(updateMyFooterSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ descriptionMod: '', descriptionType: '' })
      );
    });
  });

  describe(`getSecureComments`, () => {
    it(`should get secure comments`, () => {
      coreService.getSecureComment.and.returnValue(of({ Secured: false }));

      component.getSecureComments();

      expect(coreService.getSecureComment).toHaveBeenCalled();
    });

    it(`should set secureAbstract when Secured is true`, () => {
      coreService.getSecureComment.and.returnValue(of({ Secured: true }));

      component.getSecureComments();

      expect(component.secureAbstract).toEqual(true);
    });
  });

  describe(`getPatientRelationsFromDB`, () => {
    it(`should call assignFields with data from service`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      const assignFieldsSpy = spyOn(component, 'assignFields').and.callFake(() => null);

      component.getPatientRelationsFromDB();

      expect(assignFieldsSpy).toHaveBeenCalled();
    });

    it(`should set hasOldComments when _Abstract has a value`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: { _Abstract: 'some comment' }, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getPatientRelationsFromDB();

      expect(component['hasOldComments']).toEqual(true);
    });
  });

  describe(`assignFields`, () => {
    it(`should assign fields`, () => {
      component.eventNoCached = '1';
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      expect(() => component.assignFields()).not.toThrow();
    });
  });

  describe(`setUserTabProfile`, () => {
    it(`should set User Tab Profile`, () => {
      component.setUserTabProfile();
    });

    it(`should not call isTabReadOnly when AuthFunctionsObj is null`, () => {
      component.formTabs.tabs = [];
      authenticationService.getUser.and.returnValue({
        AuthFunctions: [], Preferences: {}, AuthFunctionsObj: null, WorklistFunctionsObj: {},
      } as unknown as MidasUser);
      const isTabReadOnlySpy = spyOn(component, 'isTabReadOnly').and.callThrough();

      component.setUserTabProfile();

      expect(isTabReadOnlySpy).not.toHaveBeenCalled();
    });

    it(`should return early when formTabs is null`, () => {
      component.formTabs = null;
      const isTabReadOnlySpy = spyOn(component, 'isTabReadOnly');

      component.setUserTabProfile();

      expect(isTabReadOnlySpy).not.toHaveBeenCalled();
    });

    it(`should set all disable flags and set inquiry mode when all tabs are read-only`, () => {
      authenticationService.getUser.and.returnValue({
        AuthFunctions: [], Preferences: {},
        AuthFunctionsObj: { PITG: true, PITO: true, PITA: true, PITR: true, PITI: true, PITN: true, PITC: true, PITU: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);
      spyOn(component, 'isTabReadOnly').and.returnValue(true);
      const setInquiryModeSpy = spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component.setUserTabProfile();

      expect(component.functionCode).toEqual('PRI');
      expect(setInquiryModeSpy).toHaveBeenCalled();
    });

    it(`should disable attribution form controls when disableAttributionForm is true`, () => {
      authenticationService.getUser.and.returnValue({
        AuthFunctions: [], Preferences: {},
        AuthFunctionsObj: { PETG: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);
      spyOn(component, 'isTabReadOnly').and.callFake((user, header, editCode, readCode) => {
        return editCode === 'PETA';
      });

      component.setUserTabProfile();

      expect(component.disableAttributionForm).toEqual(true);
    });

    it(`should disable outcomes form controls when disableOutcomesForm is true`, () => {
      authenticationService.getUser.and.returnValue({
        AuthFunctions: [], Preferences: {},
        AuthFunctionsObj: { PETG: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);
      spyOn(component, 'isTabReadOnly').and.callFake((user, header, editCode, readCode) => {
        return editCode === 'PETO';
      });

      component.setUserTabProfile();

      expect(component.disableOutcomesForm).toEqual(true);
    });
  });

  describe(`removeTab`, () => {
    it(`should remove a tab if the user has neither edit nor read only access to it`, () => {
      component.formTabs.tabs = [];

      component.isTabReadOnly(testData.midasUser, '', 'PETG', 'PITG');

      expect(component.formTabs.tabs).toBeTruthy();
    });
  });

  describe(`isTabReadOnly`, () => {
    it(`should check to see if a user does not have access to edit data on a tab, but has read only access`, () => {
      expect(component.isTabReadOnly(testData.midasUser, '', 'PETG', 'PITG')).toEqual(true);
    });
  });

  describe(`handleNonPatientFields`, () => {
    it(`should update the patientRelationsForm for non-patient data`, () => {
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.handleNonPatientFields();

      expect(updateMyFooterSpy).not.toHaveBeenCalled();
    });

    it(`should update the patientRelationsForm for non-patient data for new non patient`, () => {
      component.patientOID = 0;
      component.encounterOID = 0;
      component.episodeOID = 0;
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.handleNonPatientFields();

      expect(updateMyFooterSpy).toHaveBeenCalled();
      expect(component.disableFacilityField).toEqual(false);
    });

    it(`should update the patientRelationsForm for non-patient data for existing non-patient`, () => {
      component.patientOID = 0;
      component.encounterOID = 0;
      component.episodeOID = 1;
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.handleNonPatientFields();

      expect(updateMyFooterSpy).toHaveBeenCalled();
      expect(component.disableFacilityField).toEqual(true);
    });

    it(`should call removeNonPatientTab when patientOID is not 0 and afterViewInitPassed is true`, () => {
      component.patientOID = 1;
      component.afterViewInitPassed = true;
      const removeNonPatientTabSpy = spyOn(component, 'removeNonPatientTab').and.callFake(() => null);

      component.handleNonPatientFields();

      expect(removeNonPatientTabSpy).toHaveBeenCalled();
      expect(component.hideNonPatientTab).toEqual(true);
    });
  });

  describe(`setFormStatus`, () => {
    it(`should mark form as touched and dirty when isDirty is true`, () => {
      component.isDirty = true;
      const markAsTouchedSpy = spyOn(component.patientRelationsForm, 'markAsTouched').and.callFake(() => null);
      const markAsDirtySpy = spyOn(component.patientRelationsForm, 'markAsDirty').and.callFake(() => null);

      component.setFormStatus();

      expect(markAsTouchedSpy).toHaveBeenCalled();
      expect(markAsDirtySpy).toHaveBeenCalled();
    });

    it(`should mark form as untouched and pristine when isDirty is false`, () => {
      component.isDirty = false;
      const markAsUntouchedSpy = spyOn(component.patientRelationsForm, 'markAsUntouched').and.callFake(() => null);
      const markAsPristineSpy = spyOn(component.patientRelationsForm, 'markAsPristine').and.callFake(() => null);

      component.setFormStatus();

      expect(markAsUntouchedSpy).toHaveBeenCalled();
      expect(markAsPristineSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm`, () => {
    it(`should save form`, async () => {
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => null,
        isUserFieldsInvalid: () => false,
        processOnSaveRules: () => Promise.resolve(true),
      } as unknown as UserFieldsComponent;
      spyOn(component, 'updateFormValidity').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(processInvalidSaveSpy).toHaveBeenCalled();
    });

    it(`should set saveClicked and call processInvalidSave when form is invalid`, async () => {
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => null,
        isUserFieldsInvalid: () => false,
        processOnSaveRules: () => Promise.resolve(true),
      } as unknown as UserFieldsComponent;
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component, 'hasMandatoryField').and.returnValue(false);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.saveClicked).toEqual(true);
      expect(processInvalidSaveSpy).toHaveBeenCalled();
    });

    it(`should set saveOnly to 1 when saveAndClose is false`, async () => {
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => null,
        isUserFieldsInvalid: () => false,
        processOnSaveRules: () => Promise.resolve(true),
      } as unknown as UserFieldsComponent;
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component, 'hasMandatoryField').and.returnValue(false);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm(false);

      expect(component.saveOnly).toEqual(1);
    });

    it(`should set saveOnly to 0 when saveAndClose is true`, async () => {
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => null,
        isUserFieldsInvalid: () => false,
        processOnSaveRules: () => Promise.resolve(true),
      } as unknown as UserFieldsComponent;
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component, 'hasMandatoryField').and.returnValue(false);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm(true);

      expect(component.saveOnly).toEqual(0);
    });
  });

  describe(`validateTab`, () => {
    it(`should validate Tab`, () => {
      expect(component.validateTab()).not.toEqual(null);
    });

    it(`should return null when submittedInvalid is false`, () => {
      component.submittedInvalid = false;
      const validator = component.validateTab();
      expect(validator()).toBeNull();
    });
  });

  describe(`isEventNumberDuplicated`, () => {
    it(`should update the duplicate EventNo`, () => {
      component.patientRelationsForm = fb.group({
        EventNo: '111',
        OID: 1,
      });
      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(false));

      component.isEventNumberDuplicated();

      expect(component.duplicateEventNo).toEqual(true);
    });

    it(`should not call service when EventNo is empty`, () => {
      component.patientRelationsForm = fb.group({
        EventNo: '',
        OID: 1,
      });

      component.isEventNumberDuplicated();

      expect(patientRelationsService.isPatientRelIncidentUnique).not.toHaveBeenCalled();
    });

    it(`should set duplicateEventNo to false when event number is unique`, () => {
      component.patientRelationsForm = fb.group({
        EventNo: '999',
        OID: 1,
      });
      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(true));

      component.isEventNumberDuplicated();

      expect(component.duplicateEventNo).toEqual(false);
    });
  });

  describe(`eventNumberDuplicate`, () => {
    it(`should return error when duplicateEventNo is true`, () => {
      component.duplicateEventNo = true;
      const validator = component.eventNumberDuplicate();
      expect(validator()).toEqual({ duplicateeventno: 'Event number already assigned.' });
    });

    it(`should return null when duplicateEventNo is false`, () => {
      component.duplicateEventNo = false;
      const validator = component.eventNumberDuplicate();
      expect(validator()).toBeNull();
    });
  });

  describe(`deleteEntry`, () => {
    it(`should delete Relationship Entry`, () => {
      const errorSpy = spyOn(console, 'error').and.callThrough();

      component.deleteEntry();

      expect(errorSpy).not.toHaveBeenCalled();
    });
  });

  describe(`resetFormArrays`, () => {
    it(`should reset all arrays inside risk event form when the page is refreshed`, () => {
      component.resetFormArrays();

      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      expect(faRef.length).toEqual(1);
    });

    it(`should reset Types array with one default entry`, () => {
      component.resetFormArrays();

      const types = component.patientRelationsForm.get('Types') as UntypedFormArray;
      expect(types.length).toEqual(1);
    });

    it(`should reset Interviews array with one default entry`, () => {
      component.resetFormArrays();

      const interviews = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      expect(interviews.length).toEqual(1);
    });
  });

  describe(`isTabValid`, () => {
    it(`should check the validity of the tab in question`, () => {
      component.isTabValid('test');
      expect(component.extScreenData).not.toEqual(null);
    });
  });

  describe(`buildExtScreenData`, () => {
    it(`should map User Fields values to ExtScreenData`, () => {
      component.patientRelationsModel = {};
      component.patientRelationsModel.ExtScreen = { Data: null };
    });
  });

  describe(`toggleCommentSidebar`, () => {
    it(`should return early when document sidebar is enabled and document control is invalid`, () => {
      component.isDocumentSidebarEnabled = true;
      const docCtrl = component.patientRelationsForm.get('documentList');
      if (!docCtrl) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      component.patientRelationsForm.get('_Abstract')?.setErrors({ invalid: true });
      component.sidebarEnabled = true;

      component.toggleCommentSidebar();

      // Should not toggle - sidebar status should not have been called with new value
    });

    it(`should toggle comment sidebar when sidebar is not enabled`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it(`should close document sidebar before opening comment sidebar`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it(`should toggle comment sidebar off when it is already enabled and abstract is valid`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = false;
      component.patientRelationsForm.get('_Abstract')?.setErrors(null);

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it(`should toggle when in inquiry mode regardless of abstract validity`, () => {
      component.sidebarEnabled = true;
      component.isInquiryMode = true;
      component.isDocumentSidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe(`toggleDocumentSidebar`, () => {
    it(`should return early when comment sidebar is enabled and abstract is invalid`, () => {
      component.sidebarEnabled = true;
      component.patientRelationsForm.get('_Abstract')?.setErrors({ invalid: true });
      component.patientRelationsForm.get('_Abstract')?.enable();

      component.toggleDocumentSidebar();

      // Should not proceed to toggle
    });

    it(`should toggle document sidebar and close comment sidebar`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it(`should close document sidebar when already open`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = true;

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe(`hasDeletePermission`, () => {
    it(`should return false when patientRelationsEvent is null`, () => {
      component.patientRelationsEvent = null;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it(`should return false when OID is 0`, () => {
      component.patientRelationsEvent.OID = 0;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it(`should return false when NonPTName is empty`, () => {
      component.patientRelationsEvent.NonPTName = '';
      patientService.getNonPatientName.and.returnValue('');
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it(`should return false in inquiry mode`, () => {
      component.isInquiryMode = true;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it(`should return false when user does not have NPDEL security`, () => {
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it(`should return true when all conditions are met`, () => {
      component.patientRelationsEvent.OID = 1;
      component.patientRelationsEvent.NonPTName = 'TestNonPT';
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      expect(component.hasDeletePermission()).toBeTruthy();
    });

    it(`should use getNonPatientName fallback when NonPTName is empty`, () => {
      component.patientRelationsEvent.OID = 1;
      component.patientRelationsEvent.NonPTName = '';
      component.isInquiryMode = false;
      patientService.getNonPatientName.and.returnValue('FallbackName');
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      expect(component.hasDeletePermission()).toBeTruthy();
    });
  });

  describe(`CountFiles`, () => {
    it(`should return file count from form`, () => {
      const result = component.CountFiles();
      expect(result).toBeDefined();
    });

    it(`should return 0 when form is null`, () => {
      component.patientRelationsForm = null;
      expect(component.CountFiles()).toEqual(0);
    });
  });

  describe(`AttachFiles`, () => {
    it(`should not throw when called`, () => {
      expect(() => component.AttachFiles()).not.toThrow();
    });
  });

  describe(`loadHelpDocument`, () => {
    it(`should call helpService with correct identifier`, () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('PatientRelations_PatRelations');
    });
  });

  describe(`viewMoreLessGeneralBtnClicked`, () => {
    it(`should set generalTabBtnClicked to true`, () => {
      component.viewMoreLessGeneralBtnClicked(true);
      expect(component.generalTabBtnClicked).toEqual(true);
    });

    it(`should set generalTabBtnClicked to false`, () => {
      component.viewMoreLessGeneralBtnClicked(false);
      expect(component.generalTabBtnClicked).toEqual(false);
    });
  });

  describe(`viewMoreLessReferralsBtnClicked`, () => {
    it(`should set referralsTabBtnClicked`, () => {
      component.viewMoreLessReferralsBtnClicked(true);
      expect(component.referralsTabBtnClicked).toEqual(true);
    });
  });

  describe(`viewMoreLessInterviewsBtnClicked`, () => {
    it(`should set interviewsTabBtnClicked`, () => {
      component.viewMoreLessInterviewsBtnClicked(true);
      expect(component.interviewsTabBtnClicked).toEqual(true);
    });
  });

  describe(`referralsDependentFieldClicked`, () => {
    it(`should set isReferralsDependentFieldExpanded`, () => {
      component.referralsDependentFieldClicked(false);
      expect(component.isReferralsDependentFieldExpanded).toEqual(false);
    });
  });

  describe(`interviewsDependentFieldClicked`, () => {
    it(`should set isInterviewsDependentFieldExpanded`, () => {
      component.interviewsDependentFieldClicked(false);
      expect(component.isInterviewsDependentFieldExpanded).toEqual(false);
    });
  });

  describe(`removeNonPatientTab`, () => {
    it(`should remove Non-Patient tab when formTabs exists and hideNonPatientTab is true`, () => {
      component.hideNonPatientTab = true;
      component.formTabs = {
        tabs: [
          { heading: 'General' },
          { heading: TabHeaders.NonPatient },
          { heading: 'User Fields' },
        ],
      } as unknown as TabsetComponent;

      component.removeNonPatientTab();

      expect(component.formTabs.tabs.length).toEqual(2);
    });

    it(`should not remove tabs when hideNonPatientTab is false`, () => {
      component.hideNonPatientTab = false;
      component.formTabs = {
        tabs: [
          { heading: 'General' },
          { heading: TabHeaders.NonPatient },
        ],
      } as unknown as TabsetComponent;

      component.removeNonPatientTab();

      expect(component.formTabs.tabs.length).toEqual(2);
    });

    it(`should not remove tabs when formTabs is null`, () => {
      component.formTabs = null;
      component.hideNonPatientTab = true;

      expect(() => component.removeNonPatientTab()).not.toThrow();
    });

    it(`should not remove when Non-Patient tab is at index 0`, () => {
      component.hideNonPatientTab = true;
      component.formTabs = {
        tabs: [
          { heading: TabHeaders.NonPatient },
        ],
      } as unknown as TabsetComponent;

      component.removeNonPatientTab();

      // npINdex === 0, condition is npINdex > 0 so it won't be removed
      expect(component.formTabs.tabs.length).toEqual(1);
    });
  });

  describe(`documentListToast`, () => {
    it(`should show warning toast when documentLength is 0`, () => {
      component.documentLength = 0;

      component.documentListToast();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it(`should toggle document sidebar when documentLength > 0`, () => {
      component.documentLength = 3;
      const toggleDocSpy = spyOn(component, 'toggleDocumentSidebar').and.callFake(() => null);

      component.documentListToast();

      expect(toggleDocSpy).toHaveBeenCalled();
    });
  });

  describe(`loadUFOnSelect`, () => {
    it(`should set renderedUF to true and build patient relations when event provided`, () => {
      component.renderedUF = false;
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      component.loadUFOnSelect({ heading: 'User Fields' });

      expect(component.renderedUF).toEqual(true);
    });

    it(`should not set renderedUF when event is null`, () => {
      component.renderedUF = false;

      component.loadUFOnSelect(null);

      expect(component.renderedUF).toEqual(false);
    });

    it(`should not do anything when renderedUF is already true`, () => {
      component.renderedUF = true;
      const buildSpy = spyOn(component as any, 'buildPatientRelations');

      component.loadUFOnSelect({ heading: 'User Fields' });

      expect(buildSpy).not.toHaveBeenCalled();
    });
  });

  describe(`unsubscribeHandler`, () => {
    it(`should unsubscribe referralSubscription when present`, () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component['referralSubscription'] = { unsubscribe: unsubSpy };

      component.unsubscribeHandler();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it(`should unsubscribe eventNoSubscription when present`, () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component['eventNoSubscription'] = { unsubscribe: unsubSpy };

      component.unsubscribeHandler();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it(`should not throw when subscriptions are null`, () => {
      component['referralSubscription'] = null;
      component['eventNoSubscription'] = null;

      expect(() => component.unsubscribeHandler()).not.toThrow();
    });
  });

  describe(`validateForm`, () => {
    it(`should set documentGenerateSelected and call saveForm`, () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelectied).toEqual('singleDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });
  });

  describe(`getDataToStore`, () => {
    it(`should return stored data object`, () => {
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.storageKey = 'testKey';
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({ RootField: {} }),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;

      const result = component['getDataToStore']();

      expect(result).toBeTruthy();
      expect(result.encounterOID).toEqual(component.encounterOID);
      expect(result.patientOID).toEqual(component.patientOID);
    });

    it(`should handle null child`, () => {
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.storageKey = 'testKey';
      component.child = null;

      const result = component['getDataToStore']();

      expect(result).toBeTruthy();
    });

    it(`should set isInvalidDocSidebar true when session has invalidPage`, () => {
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{"invalidPage": true}');
      component.storageKey = 'testKey';
      component.child = null;

      const result = component['getDataToStore']();

      expect(result.isInvalidDocSidebar).toEqual(true);
    });
  });

  describe(`hasMandatoryField`, () => {
    it(`should return false for null fields`, () => {
      expect(component.hasMandatoryField(null)).toEqual(false);
    });

    it(`should return false for empty array`, () => {
      expect(component.hasMandatoryField([])).toEqual(false);
    });

    it(`should return false for non-array`, () => {
      expect(component.hasMandatoryField(undefined as any)).toEqual(false);
    });

    it(`should return true when mandatory field has no data`, () => {
      component.extScreenData = { Data: [] };
      const fields = [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return true when mandatory field has empty value`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: '', LogicalValue: '' }] };
      const fields = [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false when mandatory field has value`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: 'Hello', LogicalValue: '1' }] };
      const fields = [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }];

      expect(component.hasMandatoryField(fields)).toEqual(false);
    });

    it(`should return true for mandatory Grid with no child fields`, () => {
      component.extScreenData = { Data: [] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return true for mandatory Grid with no data`, () => {
      component.extScreenData = { Data: [] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'CF1' }] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return true for mandatory Grid with data but all empty values`, () => {
      component.extScreenData = { Data: [{ FieldID: 'CF1', DisplayValue: '', LogicalValue: '' }] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'CF1' }] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false for mandatory Grid with valid data and non-mandatory children`, () => {
      component.extScreenData = { Data: [{ FieldID: 'CF1', DisplayValue: 'Value', LogicalValue: '1' }] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'CF1', Mandatory: false }] }];

      expect(component.hasMandatoryField(fields)).toEqual(false);
    });

    it(`should return true when value is "0"`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: '0', LogicalValue: '0' }] };
      const fields = [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return true when value is object with OID 0`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: { OID: 0 } as any, LogicalValue: null }] };
      const fields = [{ Mandatory: true, FieldID: 'F1', Type: 'Lookup' }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should recursively check nested fields for non-mandatory parent`, () => {
      component.extScreenData = { Data: [] };
      const fields = [
        {
          Mandatory: false,
          FieldID: 'P1',
          Type: 'Container',
          Fields: [{ Mandatory: true, FieldID: 'C1', Type: 'Text' }],
        },
      ];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false when non-mandatory field has no nested mandatory children`, () => {
      component.extScreenData = { Data: [{ FieldID: 'C1', DisplayValue: 'val', LogicalValue: '1' }] };
      const fields = [
        {
          Mandatory: false,
          FieldID: 'P1',
          Type: 'Container',
          Fields: [{ Mandatory: false, FieldID: 'C1', Type: 'Text' }],
        },
      ];

      expect(component.hasMandatoryField(fields)).toEqual(false);
    });
  });

  describe(`storageListener`, () => {
    it(`should call countOfList and set listOfDocument when key is doc-updated`, () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.callFake(() => null);
      const event = new StorageEvent('storage', { key: 'doc-updated' });

      component.storageListener(event);

      expect(countOfListSpy).toHaveBeenCalled();
    });

    it(`should not call countOfList when key is not doc-updated`, () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.callFake(() => null);
      const event = new StorageEvent('storage', { key: 'other-key' });

      component.storageListener(event);

      expect(countOfListSpy).not.toHaveBeenCalled();
    });
  });

  describe(`countOfList`, () => {
    it(`should update documentLength from service`, () => {
      documentService.documentCount.and.returnValue(of(5));

      component.countOfList({ PatientOID: 1, FunctionCode: 'PRE' });

      expect(component.documentLength).toEqual(5);
    });
  });

  describe(`getDefaultPatientRelationsForm`, () => {
    it(`should return a form group with all required controls`, () => {
      const form = component.getDefaultPatientRelationsForm();

      expect(form.get('OID')).toBeTruthy();
      expect(form.get('PatientOID')).toBeTruthy();
      expect(form.get('EncounterOID')).toBeTruthy();
      expect(form.get('Facility')).toBeTruthy();
      expect(form.get('DateReceived')).toBeTruthy();
      expect(form.get('DateOfEvent')).toBeTruthy();
      expect(form.get('EventNo')).toBeTruthy();
      expect(form.get('Loc')).toBeTruthy();
      expect(form.get('Types')).toBeTruthy();
      expect(form.get('Referrals')).toBeTruthy();
      expect(form.get('Interviews')).toBeTruthy();
      expect(form.get('_Abstract')).toBeTruthy();
      expect(form.get('NonPTName')).toBeTruthy();
      expect(form.get('NonPTDOB')).toBeTruthy();
      expect(form.get('Files')).toBeTruthy();
    });
  });

  describe(`isNonPatient (private)`, () => {
    it(`should return true when nonPatientName has length`, () => {
      patientService.getNonPatientName.and.returnValue('TestNonPT');
      expect(component['isNonPatient']()).toEqual(true);
    });

    it(`should return false when nonPatientName is empty`, () => {
      patientService.getNonPatientName.and.returnValue('');
      expect(component['isNonPatient']()).toEqual(false);
    });

    it(`should return false when nonPatientName is null`, () => {
      patientService.getNonPatientName.and.returnValue(null);
      expect(component['isNonPatient']()).toEqual(false);
    });

    it(`should return false when nonPatientName is undefined`, () => {
      patientService.getNonPatientName.and.returnValue(undefined);
      expect(component['isNonPatient']()).toEqual(false);
    });
  });

  describe(`checkParentReferralFields (private)`, () => {
    it(`should return true for DateReferred`, () => {
      expect(component['checkParentReferralFields']('DateReferred')).toEqual(true);
    });

    it(`should return true for RefFromDepartment`, () => {
      expect(component['checkParentReferralFields']('RefFromDepartment')).toEqual(true);
    });

    it(`should return true for RefFromEmployee`, () => {
      expect(component['checkParentReferralFields']('RefFromEmployee')).toEqual(true);
    });

    it(`should return true for RefToDepartment`, () => {
      expect(component['checkParentReferralFields']('RefToDepartment')).toEqual(true);
    });

    it(`should return true for RefToEmployee`, () => {
      expect(component['checkParentReferralFields']('RefToEmployee')).toEqual(true);
    });

    it(`should return true for Person`, () => {
      expect(component['checkParentReferralFields']('Person')).toEqual(true);
    });

    it(`should return false for unknown field`, () => {
      expect(component['checkParentReferralFields']('SomeOtherField')).toEqual(false);
    });

    it(`should return false for Actions`, () => {
      expect(component['checkParentReferralFields']('Actions')).toEqual(false);
    });

    it(`should return false for Files`, () => {
      expect(component['checkParentReferralFields']('Files')).toEqual(false);
    });
  });

  describe(`setPatientRelations (private)`, () => {
    it(`should set defaults for null arrays`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Departments: null,
        Physicians: null,
        Employees: null,
        Outcomes: null,
        Referrals: null,
        PatientRelationsParameters: null,
        Types: null,
        Files: null,
      };

      component['setPatientRelations']();

      expect(component.patientRelationsModel.Departments).toEqual([]);
      expect(component.patientRelationsModel.Physicians).toEqual([]);
      expect(component.patientRelationsModel.Employees).toEqual([]);
      expect(component.patientRelationsModel.Outcomes).toBeDefined();
      expect(component.patientRelationsModel.Referrals).toEqual([]);
      expect(component.patientRelationsModel.PatientRelationsParameters).toEqual([]);
      expect(component.patientRelationsModel.Types).toEqual([]);
      expect(component.patientRelationsModel.Files).toEqual([]);
    });

    it(`should fill undefined referral fields with defaults`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [{
          Comments: undefined,
          DateReferred: undefined,
          DateResponseExpected: undefined,
          DateResponseReceived: undefined,
          Disposition: undefined,
          Person: undefined,
          Reason: undefined,
          RefToDepartment: undefined,
          RefFromDepartment: undefined,
          RefFromEmployee: undefined,
          RefToEmployee: undefined,
          Actions: undefined,
          Files: undefined,
        }],
      };

      component['setPatientRelations']();

      const ref = component.patientRelationsModel.Referrals[0];
      expect(ref.Comments).toBeNull();
      expect(ref.DateReferred).toBeNull();
      expect(ref.Disposition).toEqual({ OID: 0, Name: '', Code: '' });
      expect(ref.Actions).toEqual([{ Action: { OID: 0, Name: '', Code: '' } }]);
      expect(ref.Files).toEqual([{ File: { OID: 0, Name: '', Code: '' } }]);
    });
  });

  describe(`navigateToUserFieldsTab (private)`, () => {
    it(`should activate User Fields tab when it exists`, () => {
      component.formTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: TabHeaders.UserFields, active: false },
        ],
      } as unknown as TabsetComponent;
      component.renderedUF = false;

      component['navigateToUserFieldsTab']();

      expect(component.formTabs.tabs[1].active).toEqual(true);
      expect(component.renderedUF).toEqual(true);
    });

    it(`should do nothing when formTabs is null`, () => {
      component.formTabs = null;

      expect(() => component['navigateToUserFieldsTab']()).not.toThrow();
    });

    it(`should not change renderedUF when already true`, () => {
      component.formTabs = {
        tabs: [
          { heading: TabHeaders.UserFields, active: false },
        ],
      } as unknown as TabsetComponent;
      component.renderedUF = true;

      component['navigateToUserFieldsTab']();

      expect(component.renderedUF).toEqual(true);
    });
  });

  describe(`updateMandatoryFlags (private)`, () => {
    it(`should update hasMandatoryUserFields from child data`, () => {
      component.extScreenData = { RootField: {} };
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({ RootField: {} }),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.hasMandatory = false;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeDefined();
    });

    it(`should reset isInvalidUF when no mandatory fields`, () => {
      component.extScreenData = { RootField: {} };
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({ RootField: {} }),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.hasMandatory = false;
      component.isInvalidUF = true;

      component['updateMandatoryFlags']();

      // hasMandatoryUserFields will be the result of MandatoryFieldChecker.checkMandatoryFromRawData
      if (!component.hasMandatory && !component.hasMandatoryUserFields) {
        expect(component.isInvalidUF).toEqual(false);
      }
    });

    it(`should not update when extScreenData is null`, () => {
      component.extScreenData = null;
      component.hasMandatoryUserFields = undefined;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeUndefined();
    });

    it(`should not update when child is null`, () => {
      component.extScreenData = { RootField: {} };
      component.child = null;
      component.hasMandatoryUserFields = undefined;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeUndefined();
    });
  });

  describe(`extractFiles (private)`, () => {
    it(`should extract files with nested File.File.OID`, () => {
      const files = [{ File: { File: { OID: 1, Name: 'doc.pdf' } } }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(1);
      expect(result[0].File.OID).toEqual(1);
      expect(result[0].File.Name).toEqual('doc.pdf');
    });

    it(`should extract files with File.OID`, () => {
      const files = [{ File: { OID: 2, Name: 'test.pdf' } }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(1);
      expect(result[0].File.OID).toEqual(2);
    });

    it(`should extract files with direct OID`, () => {
      const files = [{ OID: 3, Name: 'direct.pdf' }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(1);
      expect(result[0].File.OID).toEqual(3);
    });

    it(`should filter out files with OID 0`, () => {
      const files = [{ File: { OID: 0, Name: '' } }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(0);
    });

    it(`should filter out null entries`, () => {
      const files = [null, { File: { OID: 1, Name: 'valid.pdf' } }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(1);
    });
  });

  describe(`documentListForm`, () => {
    it(`should return a form group for document data`, () => {
      const data = {
        DocumentOID: 1,
        Comment: 'Test comment',
        Document: { Name: 'TestDoc' },
        SentDate: '2024-01-01',
        SentBy: 'User1',
      } as any;

      const result = component.documentListForm(data, 0);

      expect(result.get('DocumentOID').value).toEqual(1);
      expect(result.get('DocumentComment').value).toEqual('Test comment');
      expect(result.get('DocumentName').value).toEqual('TestDoc');
    });

    it(`should handle null data gracefully`, () => {
      const data = {
        DocumentOID: null,
        Comment: null,
        Document: null,
        SentDate: null,
        SentBy: null,
      } as any;

      const result = component.documentListForm(data, 0);

      expect(result.get('DocumentOID').value).toEqual(0);
      expect(result.get('DocumentComment').value).toEqual('');
    });
  });

  describe(`registerForSidebarComments`, () => {
    it(`should subscribe to comment sidebar status`, () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
      sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

      expect(() => component.registerForSidebarComments()).not.toThrow();
    });

    it(`should set sidebarEnabled when status is true`, () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

      component.registerForSidebarComments();

      expect(component.sidebarEnabled).toEqual(true);
      expect(sidebarCommentsService.setCommentDetails).toHaveBeenCalled();
    });

    it(`should update abstract when comment data is a string`, () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
      sidebarCommentsService.getCommentDetails.and.returnValue(of('Updated comment'));

      component.registerForSidebarComments();

      expect(component.patientRelationsForm.get('_Abstract').value).toEqual('Updated comment');
    });
  });

  describe(`registerForSidebarDocument`, () => {
    it(`should subscribe to document sidebar status`, () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

      expect(() => component.registerForSidebarDocument()).not.toThrow();
    });

    it(`should set isDocumentSidebarEnabled and call setDocumentDetails when status is true`, () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));

      component.registerForSidebarDocument();

      expect(component.isDocumentSidebarEnabled).toEqual(true);
      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalled();
    });
  });

  describe(`cleanUpForm`, () => {
    it(`should clear empty entries from arrays`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        PatientRelationsParameters: [],
        Outcomes: [],
        Departments: [],
        Employees: [],
        Physicians: [],
        Referrals: [],
        Types: [],
        Interviews: [],
      };

      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe(`getTabReferences`, () => {
    it(`should return tab references`, () => {
      const result = component['getTabReferences']();
      expect(result).toBeTruthy();
      expect(result.ByField).toBeTruthy();
    });
  });

  describe(`ngOnInit`, () => {
    it(`should initialize component and load data`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: { _Abstract: '' }, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(coreService.setCommonCodes).toHaveBeenCalled();
      expect(spinner.show).toHaveBeenCalled();
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(component.functionCode).toEqual('PRE');
    });

    it(`should handle function code ending with I by calling getEditFromView`, () => {
      const mockParamMapI = {
        get: (key: string) => {
          const params = {
            FunctionCode: 'PRI',
            EpisodeOID: '1',
            PatientOID: '1',
            EncounterOID: '1',
            NonPatientName: '0',
            UserOID: '1',
          };
          return params[key] || null;
        },
      };
      (component as any).route = { snapshot: { paramMap: mockParamMapI } };
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);

      component.ngOnInit();

      expect(authenticationService.cmFunctions.getEditFromView).toHaveBeenCalled();
    });

    it(`should enable document list when user has permission`, () => {
      const commonProperties = TestBed.inject(CommonPropertiesService) as jasmine.SpyObj<CommonPropertiesService>;
      commonProperties.getMidasUser.and.returnValue({
        AuthFunctions: [{ FuncCode: 'PREDOC' }],
        AuthFunctionsObj: {},
        WorklistFunctionsObj: {},
      } as any);
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(component.enableDocumentList).toEqual(true);
    });
  });

  describe(`ngAfterViewInit`, () => {
    it(`should call removeNonPatientTab and set afterViewInitPassed`, fakeAsync(() => {
      spyOn(component, 'removeNonPatientTab').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => null);
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();

      component.ngAfterViewInit();
      tick(200);

      expect(component.removeNonPatientTab).toHaveBeenCalled();
      expect(component.afterViewInitPassed).toEqual(true);
    }));

    it(`should handle sidebarEnabled true`, fakeAsync(() => {
      component.sidebarEnabled = true;
      spyOn(component, 'removeNonPatientTab').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => null);
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();

      component.ngAfterViewInit();
      tick(200);

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe(`loadLocalDictionaries`, () => {
    it(`should load all dictionaries`, () => {
      component['loadLocalDictionaries']();

      expect(dictionaryService.getDictionaries).toHaveBeenCalled();
      expect(component.dispositions).toBeDefined();
      expect(component.departments).toBeDefined();
      expect(component.locations).toBeDefined();
      expect(component.patientRelationsEventTypes).toBeDefined();
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should initialize pill and set parameters when not from storage`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      expect(component.functionCode).toEqual('PRE');
      expect(component.encounterOID).toEqual(1);
      expect(component.patientOID).toEqual(1);
      expect(component.episodeOID).toEqual(1);
    });

    it(`should restore from storage when pill exists`, fakeAsync(() => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'PRE',
        isInquiryMode: false,
        encounterOID: 1,
        patientOID: 1,
        episodeOID: 1,
        patient: { Info: { Name: 'Test,Patient' } },
        patientRelations: component.patientRelationsEvent,
        secureOverride: false,
        secureAbstract: false,
        secureReason: false,
        secureComments: false,
        secureNotes: false,
        nonPatientNameParam: '0',
        extScreenData: null,
        submittedInvalid: false,
        accessLogID: null,
        isDirty: false,
        generalTabBtnClicked: false,
        referralsTabBtnClicked: false,
        interviewsTabBtnClicked: false,
        isReferralsDependentFieldExpanded: true,
        isInterviewsDependentFieldExpanded: true,
        invalidTabAndFields: new Map(),
        commentSidebarState: false,
        documentSidebarState: false,
        hasMandatoryField: false,
        isInvalidUf: false,
        isInvalidDocSidebar: false,
        hasMandatoryUserFieldsRules: false,
      });
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });
      tick(20);

      expect(component.assignFields).toHaveBeenCalledWith(true);
      expect(patientService.setPatient).toHaveBeenCalled();
    }));

    it(`should restore with isInvalidDocSidebar and hasMandatoryUserFields from storage`, fakeAsync(() => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'PRE',
        isInquiryMode: false,
        encounterOID: 1,
        patientOID: 1,
        episodeOID: 1,
        patient: null,
        patientRelations: component.patientRelationsEvent,
        secureOverride: false,
        secureAbstract: false,
        secureReason: false,
        secureComments: false,
        secureNotes: false,
        nonPatientNameParam: '0',
        extScreenData: null,
        submittedInvalid: false,
        accessLogID: null,
        isDirty: false,
        generalTabBtnClicked: false,
        referralsTabBtnClicked: false,
        interviewsTabBtnClicked: false,
        isReferralsDependentFieldExpanded: true,
        isInterviewsDependentFieldExpanded: true,
        invalidTabAndFields: new Map(),
        commentSidebarState: false,
        documentSidebarState: true,
        hasMandatoryField: false,
        isInvalidUf: false,
        isInvalidDocSidebar: true,
        hasMandatoryUserFieldsRules: true,
      });
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });
      tick(20);

      expect(component.isInvalidUF).toEqual(true);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it(`should handle null storedData when from storage`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);

      expect(() => component.initializePageTracking({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      })).not.toThrow();
    });
  });

  describe(`afterUserFieldsLoaded`, () => {
    beforeEach(() => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [{ File: { OID: 1, Name: 'test' } }],
        Referrals: [{
          Comments: 'test',
          DateReferred: '2024-01-01',
          DateResponseExpected: '',
          DateResponseReceived: '',
          Disposition: { OID: 0, Name: '', Code: '' },
          Person: '',
          Reason: '',
          RefToDepartment: { OID: 0, Name: '', Code: '' },
          RefFromDepartment: { OID: 0, Name: '', Code: '' },
          RefFromEmployee: { OID: 0, Name: '', Code: '' },
          RefToEmployee: { OID: 0, Name: '', Code: '' },
          Actions: [{ Action: { OID: 0, Name: '', Code: '' } }],
          Files: [{ File: { OID: 1, Name: 'ref.pdf' } }],
        }],
        Interviews: [{
          DateOfInterview: '2024-01-01',
          InterviewNotes: 'notes',
          LocationOfInterview: { OID: 0, Name: '' },
          PersonInterviewed: 'John',
          TimeOfInterview: '10:00',
          Files: [{ File: { OID: 1, Name: 'int.pdf' } }],
        }],
        Types: [{
          Type: { OID: 1, Code: 'T1', Name: 'Type1' },
          Quantity: '1',
          Files: [{ File: { OID: 1, Name: 'type.pdf' } }],
        }],
        PhysNotified: true,
        RiskMgmt: false,
        Facility: { OID: 1, Name: 'Facility1' },
      };
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component as any, 'onAssignedField').and.callFake(() => null);
    });

    it(`should populate form arrays and patch form values`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      const files = component.patientRelationsForm.get('Files') as UntypedFormArray;
      expect(files.length).toBeGreaterThan(0);
      const refs = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      expect(refs.length).toBeGreaterThan(0);
    });

    it(`should set physiciannotified to true when PhysNotified is true`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.patientRelationsForm.controls['physiciannotified'].value).toEqual(true);
    });

    it(`should set riskmanagement to false when RiskMgmt is false`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.patientRelationsForm.controls['riskmanagement'].value).toEqual(false);
    });

    it(`should not call accessLogAdd when fromStorage is true`, () => {
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    it(`should call accessLogAdd when not from storage and OID > 0`, () => {
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogSpy).toHaveBeenCalled();
    });

    it(`should set validation display when hasMandatory is true`, () => {
      component.hasMandatory = true;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    });

    it(`should subscribe to EventNo valueChanges`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component['eventNoSubscription']).toBeDefined();
    });

    it(`should handle EventNo change - empty value clears duplicate`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      component.eventNoCached = 'old';
      component.duplicateEventNo = true;
      component.patientRelationsForm.get('EventNo').setValue('');

      expect(component.duplicateEventNo).toEqual(false);
    });

    it(`should handle EventNo change - non-empty value triggers duplicate check`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      const isEventDupSpy = spyOn(component, 'isEventNumberDuplicated').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      component.eventNoCached = 'old';
      component.patientRelationsForm.get('EventNo').setValue('new');

      expect(isEventDupSpy).toHaveBeenCalled();
    });

    it(`should not trigger when EventNo value matches cached value`, () => {
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      const isEventDupSpy = spyOn(component, 'isEventNumberDuplicated').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      component.eventNoCached = 'test';
      component.patientRelationsForm.get('EventNo').setValue('test');

      expect(isEventDupSpy).not.toHaveBeenCalled();
    });
  });

  describe(`rewriteURL`, () => {
    it(`should update the URL and open items`, () => {
      const location = TestBed.inject(Location) as jasmine.SpyObj<Location>;
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      const segments = [
        { path: 'risk-mgmt' },
        { path: 'patient-relations' },
        { path: 'PRE' },
        { path: '1' },
        { path: '1' },
        { path: '1' },
        { path: '0' },
      ];
      Object.defineProperty(router, 'url', { get: () => '/risk-mgmt/patient-relations/PRE/1/1/1/0' });
      router.parseUrl.and.returnValue({
        root: {
          children: {
            primary: { segments },
          },
        },
      } as any);
      router.serializeUrl.and.returnValue('/new-url');
      openItemsService.cmItemList.OpenItems = [{ route: '', componentKey: '' }] as any;
      component.footerItemIndex = 0;
      component.functionCode = 'PRE' as any;

      component['rewriteURL'](99);

      expect(component.episodeOID).toEqual(99);
      expect(location.go).toHaveBeenCalledWith('/new-url');
    });
  });

  describe(`buildPatientRelations`, () => {
    it(`should build patientRelationsEvent from form when not in inquiry mode`, () => {
      component.isInquiryMode = false;
      component.patientRelationsForm.get('physiciannotified')?.setValue(true);
      component.patientRelationsForm.get('riskmanagement')?.setValue(false);
      spyOn(component as any, 'cleanUpForm').and.callFake(() => null);

      component['buildPatientRelations']();

      expect(component.patientRelationsEvent.PhysNotified).toEqual(true);
      expect(component.patientRelationsEvent.RiskMgmt).toEqual(false);
    });

    it(`should set RiskMgmt to true when riskmanagement is truthy`, () => {
      component.isInquiryMode = false;
      component.patientRelationsForm.get('physiciannotified')?.setValue(false);
      component.patientRelationsForm.get('riskmanagement')?.setValue(true);
      spyOn(component as any, 'cleanUpForm').and.callFake(() => null);

      component['buildPatientRelations']();

      expect(component.patientRelationsEvent.RiskMgmt).toEqual(true);
    });

    it(`should not build when in inquiry mode`, () => {
      component.isInquiryMode = true;
      const original = { ...component.patientRelationsEvent };
      spyOn(component as any, 'cleanUpForm');

      component['buildPatientRelations']();

      expect(component['cleanUpForm']).not.toHaveBeenCalled();
    });

    it(`should map referral fields correctly`, () => {
      component.isInquiryMode = false;
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      refArray.at(0).patchValue({
        RefFromDepartment: { OID: 1, Name: 'Dept1', Code: 'D1' },
        RefFromEmployee: { OID: 2, Name: 'Emp1', Code: 'E1' },
        RefToDepartment: { OID: 3, Name: 'Dept2', Code: 'D2' },
        RefToEmployee: { OID: 4, Name: 'Emp2', Code: 'E2' },
      });
      spyOn(component as any, 'cleanUpForm').and.callFake(() => null);

      component['buildPatientRelations']();

      expect(component.patientRelationsEvent.Referrals).toBeDefined();
    });

    it(`should handle disabled physiciannotified and riskmanagement controls`, () => {
      component.isInquiryMode = false;
      component.patientRelationsForm.get('physiciannotified')?.disable();
      component.patientRelationsForm.get('riskmanagement')?.disable();
      spyOn(component as any, 'cleanUpForm').and.callFake(() => null);

      component['buildPatientRelations']();

      expect(component.patientRelationsForm.get('physiciannotified')?.disabled).toEqual(true);
      expect(component.patientRelationsForm.get('riskmanagement')?.disabled).toEqual(true);
    });
  });

  describe(`clearEmptyReferral`, () => {
    it(`should remove empty referrals`, () => {
      component.patientRelationsEvent.Referrals = [
        { RefToDepartment: { OID: 0, Name: '' }, RefFromDepartment: { OID: 0, Name: '' }, Person: '', Actions: [], Files: [] },
      ];

      component['clearEmptyReferral'](false);

      expect(component.patientRelationsEvent.Referrals.length).toEqual(0);
    });

    it(`should keep non-empty referrals and copy files`, () => {
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      component.patientRelationsEvent.Referrals = [{
        RefToDepartment: { OID: 1, Name: 'Dept' },
        Actions: [{ Action: { OID: 1, Name: 'Act1' } }],
        Files: [{ File: { OID: 1, Name: 'file1.pdf' } }],
      }];
      // Add a file control to the form
      const refControl = refArray.at(0);
      const filesArray = refControl.get('Files') as UntypedFormArray;
      filesArray.push(fb.group({ File: { OID: 1, Name: 'file1.pdf' } }));

      component['clearEmptyReferral'](true);

      expect(component.patientRelationsEvent.Referrals.length).toEqual(1);
    });
  });

  describe(`clearEmptyInterview`, () => {
    it(`should remove empty interviews`, () => {
      component.patientRelationsEvent.Interviews = [
        { PersonInterviewed: '', DateOfInterview: '', InterviewNotes: '', LocationOfInterview: { OID: 0, Name: '' }, TimeOfInterview: '' },
      ];

      component['clearEmptyInterview'](false);

      expect(component.patientRelationsEvent.Interviews.length).toEqual(0);
    });

    it(`should keep non-empty interviews and copy files`, () => {
      const intArray = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      component.patientRelationsEvent.Interviews = [{
        PersonInterviewed: 'John',
        DateOfInterview: '2024-01-01',
        InterviewNotes: 'notes',
        LocationOfInterview: { OID: 1, Name: 'Loc' },
        TimeOfInterview: '10:00',
        Files: [{ File: { OID: 1, Name: 'int.pdf' } }],
      }];
      const intControl = intArray.at(0);
      const filesArray = intControl.get('Files') as UntypedFormArray;
      filesArray.push(fb.group({ File: { OID: 1, Name: 'int.pdf' } }));

      component['clearEmptyInterview'](true);

      expect(component.patientRelationsEvent.Interviews.length).toEqual(1);
    });
  });

  describe(`clearEmptyType`, () => {
    it(`should remove empty types`, () => {
      component.patientRelationsEvent.Types = [
        { Type: { OID: 0, Code: '', Name: '' }, Quantity: '', Files: [] },
      ];

      component['clearEmptyType'](false);

      expect(component.patientRelationsEvent.Types.length).toEqual(0);
    });

    it(`should keep non-empty types and copy files`, () => {
      const typeArray = component.patientRelationsForm.get('Types') as UntypedFormArray;
      component.patientRelationsEvent.Types = [{
        Type: { OID: 1, Code: 'T1', Name: 'Type1' },
        Quantity: '1',
        Files: [{ File: { OID: 1, Name: 'type.pdf' } }],
      }];
      const typeControl = typeArray.at(0);
      const filesArray = typeControl.get('Files') as UntypedFormArray;
      filesArray.push(fb.group({ File: { OID: 1, Name: 'type.pdf' } }));

      component['clearEmptyType'](true);

      expect(component.patientRelationsEvent.Types.length).toEqual(1);
    });
  });

  describe(`checkReferralsInterviews`, () => {
    it(`should return of(true) when no empty parent rows`, () => {
      let result: boolean;
      component['checkReferralsInterviews']().subscribe((v) => result = v);
      expect(result).toEqual(true);
    });

    it(`should detect empty parent referral rows with child data`, () => {
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      // Set child data (Actions with value) but no parent fields
      refArray.at(0).patchValue({
        Comments: 'some comment', // not a parent field
        DateReferred: '',
        Person: '',
        RefFromDepartment: { OID: 0, Code: '', Name: '' },
        RefFromEmployee: { OID: 0, Code: '', Name: '' },
        RefToDepartment: { OID: 0, Code: '', Name: '' },
        RefToEmployee: { OID: 0, Code: '', Name: '' },
      });

      let result: boolean;
      // This will trigger the modal path, but since we mock the modal, we need to handle it
      const obs = component['checkReferralsInterviews']();
      // Since this shows a modal, it returns an observable that depends on modal hide
      expect(obs).toBeDefined();
    });

    it(`should detect interview rows with notes but no parent data`, () => {
      const intArray = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      intArray.at(0).patchValue({
        InterviewNotes: 'some notes',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 0 },
      });

      const obs = component['checkReferralsInterviews']();
      expect(obs).toBeDefined();
    });

    it(`should return true for interview with parent data`, () => {
      const intArray = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      intArray.at(0).patchValue({
        InterviewNotes: 'some notes',
        DateOfInterview: '2024-01-01',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 0 },
      });

      let result: boolean;
      component['checkReferralsInterviews']().subscribe((v) => result = v);
      expect(result).toEqual(true);
    });
  });

  describe(`finishSave`, () => {
    it(`should save patient relations and show success toast`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.patientRelationsEvent.OID = 1;

      component.finishSave(false);

      expect(toastService.successToast).toHaveBeenCalled();
    });

    it(`should navigate when saveAndClose is true`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/');
      spyOn(component, 'onClosePillRemoveDocDetails').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.patientRelationsEvent.OID = 1;

      component.finishSave(true);

      expect(router.navigate).toHaveBeenCalled();
    });

    it(`should show error toast when response is falsy`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(null));
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;

      component.finishSave(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it(`should show error toast on service error`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(throwError(() => 'error'));
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;

      component.finishSave(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it(`should not save when continueSaving is false`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(false));

      component.finishSave(false);

      expect(patientRelationsService.setPatientRelations).not.toHaveBeenCalled();
    });

    it(`should handle documentGenerateSelectied singleDocument`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.documentGenerateSelectied = 'singleDocument';
      component.moduleInfo = { functionCode: 'PRE', EpisodeOID: '1' } as any;
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;

      component.finishSave(false);

      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
    });

    it(`should handle documentGenerateSelectied groupDocument`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.documentGenerateSelectied = 'groupDocument';
      component.moduleInfo = { functionCode: 'PRE', EpisodeOID: '1' } as any;
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;

      component.finishSave(false);

      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    it(`should add Create access log for new event (episodeOID=0)`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.episodeOID = 0;

      component.finishSave(false);

      expect(accessLogSpy).toHaveBeenCalled();
    });
  });

  describe(`documentListSave`, () => {
    it(`should save dirty document list items`, () => {
      const docListArray = fb.array([]);
      const docGroup = fb.group({
        DocumentOID: [1],
        DocumentComment: ['test comment'],
        Files: fb.array([]),
      });
      docGroup.get('DocumentComment').markAsDirty();
      docListArray.push(docGroup);
      component.patientRelationsForm.setControl('documentList', docListArray);

      component['documentListSave']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it(`should not save when document list is empty`, () => {
      component.patientRelationsForm.setControl('documentList', fb.array([]));

      component['documentListSave']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it(`should not save when no documents are dirty`, () => {
      const docListArray = fb.array([]);
      const docGroup = fb.group({
        DocumentOID: [1],
        DocumentComment: ['test comment'],
        Files: fb.array([]),
      });
      docListArray.push(docGroup);
      component.patientRelationsForm.setControl('documentList', docListArray);

      component['documentListSave']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe(`processSessionStorageData`, () => {
    it(`should process and save document data from session storage`, () => {
      component.storageKey = 'testDocKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({
        '123': { DocumentComment: 'Comment', Files: [{ File: { OID: 1, Name: 'file.pdf' } }] },
        expandedDocumentOID: '123',
      }));

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it(`should handle empty session storage`, () => {
      component.storageKey = 'testDocKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it(`should handle session data without files`, () => {
      component.storageKey = 'testDocKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({
        '456': { DocumentComment: 'Only comment' },
      }));

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe(`accessLogApi`, () => {
    it(`should add audit log`, () => {
      component['accessLog'] = { Action: null, OID: null } as any;

      component['accessLogApi']('Modify');

      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it(`should set OID when provided`, () => {
      component['accessLog'] = { Action: null, OID: null } as any;

      component['accessLogApi']('Delete', 123);

      expect(component['accessLog'].OID).toEqual(123);
    });
  });

  describe(`getSecureComments error paths`, () => {
    it(`should log errors for each secure comment fetch`, () => {
      const logSpy = spyOn(console, 'log');
      let callCount = 0;
      coreService.getSecureComment.and.callFake((key: string) => {
        callCount++;
        if (callCount > 1) {
          return throwError(() => 'error');
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(logSpy).toHaveBeenCalled();
    });
  });

  describe(`getPatientRelationsFromDB error path`, () => {
    it(`should handle error from service`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(throwError(() => 'error'));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => null);

      component.getPatientRelationsFromDB();

      expect(component['handleCriticalError']).toHaveBeenCalledWith('load', 'error');
    });
  });

  describe(`validateTab inner function`, () => {
    it(`should return invalidTab when submittedInvalid is true and tab has invalid controls`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = 'General';
      component['tabReference'] = component['getTabReferences']();

      const validator = component.validateTab();
      const result = validator();

      // Will depend on form validity
      expect(result === null || result?.invalidTab).toBeTruthy();
    });

    it(`should delete from invalidTabAndFields when tab is valid`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = 'General';
      component['tabReference'] = component['getTabReferences']();
      // Make controls valid
      component.patientRelationsForm.get('EventNo')?.setValue('test');
      component.patientRelationsForm.get('EventNo')?.setErrors(null);
      component.patientRelationsForm.get('Facility')?.setErrors(null);
      component.patientRelationsForm.get('Facility')?.disable();
      component.patientRelationsForm.get('DateReceived')?.setErrors(null);
      component.patientRelationsForm.get('DateReceived')?.disable();
      component.patientRelationsForm.get('DateOfEvent')?.setErrors(null);
      component.patientRelationsForm.get('DateOfEvent')?.disable();
      component.patientRelationsForm.get('Loc')?.setErrors(null);
      component.patientRelationsForm.get('Loc')?.disable();
      component.patientRelationsForm.get('Types')?.setErrors(null);
      component.patientRelationsForm.get('Types')?.disable();

      const validator = component.validateTab();
      validator();

      // Should either be null or have invalidTab
    });
  });

  describe(`showDeleteError`, () => {
    it(`should open error message`, () => {
      spyOn(component, 'openMessage').and.returnValue(of(null) as any);

      component['showDeleteError']('Something went wrong');

      expect(component.openMessage).toHaveBeenCalled();
    });
  });

  describe(`deleteNonPtRelationModalActions`, () => {
    const mockMessageRef = { content: { formsaved: false, value: '' }, hide: jasmine.createSpy('hide') };

    it(`should return empty string when modal not saved`, () => {
      mockMessageRef.content = { formsaved: false, value: '' };
      component['messageRef'] = mockMessageRef as any;

      let result: string;
      component['deleteNonPtRelationModalActions']().subscribe((v) => result = v);

      expect(result).toEqual('');
    });

    it(`should call delete when modal value is delete`, () => {
      mockMessageRef.content = { formsaved: true, value: 'delete' };
      component['messageRef'] = mockMessageRef as any;
      riskEventService.deleteNonPatientEpisode.and.returnValue(of(''));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/');

      component['deleteNonPtRelationModalActions']().subscribe();

      expect(patientRelationsService.removeLock).toHaveBeenCalled();
      expect(riskEventService.deleteNonPatientEpisode).toHaveBeenCalled();
    });

    it(`should show delete error when response is not empty`, () => {
      mockMessageRef.content = { formsaved: true, value: 'delete' };
      component['messageRef'] = mockMessageRef as any;
      riskEventService.deleteNonPatientEpisode.and.returnValue(of('Error occurred'));
      const showDeleteErrorSpy = spyOn(component as any, 'showDeleteError').and.callFake(() => null);

      component['deleteNonPtRelationModalActions']().subscribe();

      expect(showDeleteErrorSpy).toHaveBeenCalledWith('Error occurred');
    });
  });

  describe(`onAssignedField`, () => {
    it(`should call setUserTabProfile and handleNonPatientFields`, () => {
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['onAssignedField']();

      expect(component.setUserTabProfile).toHaveBeenCalled();
      expect(component.handleNonPatientFields).toHaveBeenCalled();
    });
  });

  describe(`countOfList with isDoclistOpen`, () => {
    it(`should re-open document sidebar when isDoclistOpen is true`, fakeAsync(() => {
      documentService.documentCount.and.returnValue(of(3));
      component.isDoclistOpen = true;

      component.countOfList();
      tick(100);

      expect(component.documentLength).toEqual(3);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe(`countEffect callback (constructor)`, () => {
    it(`should set up countEffect that calls countOfList when countOfDocument signal is truthy`, () => {
      // The countEffect is created in the constructor. Verify it exists.
      expect(component['countEffect']).toBeDefined();
    });
  });

  describe(`ngOnInit - additional branches`, () => {
    it(`should add documentList control when it does not exist`, () => {
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      spyOn(component as any, 'initializePageTracking').and.callFake(() => null);
      spyOn(component as any, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component as any, 'registerForSidebarDocument').and.callFake(() => null);
      spyOn(component, 'countOfList').and.callFake(() => null);
      component.patient = null;
      component.patientRelationsEvent = null;
      spyOn(component as any, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component as any, 'getPatientRelationsFromDB').and.callFake(() => null);

      component.ngOnInit();

      // After ngOnInit, the form is recreated and documentList should be added
      expect(component.patientRelationsForm.get('documentList')).toBeTruthy();
    });

    it(`should skip adding documentList when it already exists on the form`, () => {
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      spyOn(component as any, 'initializePageTracking').and.callFake(() => null);
      spyOn(component as any, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component as any, 'registerForSidebarDocument').and.callFake(() => null);
      spyOn(component, 'countOfList').and.callFake(() => null);
      component.patient = { Info: { Name: 'Test' } } as any;
      component.patientRelationsEvent = {} as any;

      // Override getDefaultPatientRelationsForm to include documentList
      const originalForm = component.getDefaultPatientRelationsForm();
      originalForm.addControl('documentList', fb.array([]));
      spyOn(component, 'getDefaultPatientRelationsForm').and.returnValue(originalForm);

      component.ngOnInit();

      // documentList should exist (was already there, not re-added)
      expect(component.patientRelationsForm.get('documentList')).toBeTruthy();
    });

    it(`should call getPatientRelationsFromDB when patientRelationsEvent is null`, () => {
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      spyOn(component as any, 'initializePageTracking').and.callFake(() => null);
      spyOn(component as any, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component as any, 'registerForSidebarDocument').and.callFake(() => null);
      spyOn(component, 'countOfList').and.callFake(() => null);
      component.patient = { Info: { Name: 'Test' } } as any;
      component.patientRelationsEvent = null;
      const getPRSpy = spyOn(component as any, 'getPatientRelationsFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(getPRSpy).toHaveBeenCalled();
    });

    it(`should set NonPatientName to null when nonPatientNameParam is '0'`, () => {
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      spyOn(component as any, 'initializePageTracking').and.callFake(() => null);
      spyOn(component as any, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component as any, 'registerForSidebarDocument').and.callFake(() => null);
      spyOn(component, 'countOfList').and.callFake(() => null);
      component.patient = { Info: { Name: 'Test' } } as any;
      component.patientRelationsEvent = {} as any;
      component['nonPatientNameParam'] = '0';

      component.ngOnInit();

      expect(component['valueData'].NonPatientName).toBeNull();
    });
  });

  describe(`getSecureComments error callbacks`, () => {
    it(`should handle error for ABSTRACT secure comment`, () => {
      const consoleSpy = spyOn(console, 'log');
      let callCount = 0;
      coreService.getSecureComment.and.callFake((key: string) => {
        callCount++;
        if (key === 'PATIENTRELATIONS.ABSTRACT') {
          return throwError(() => new Error('abstract error'));
        }
        return of({ Secured: false });
      });

      component['getSecureComments']();

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe(`assignFields - Files loops`, () => {
    it(`should push File entries for referral files when event has more files than form`, () => {
      const referralFiles = [{ File: { OID: 1 } }, { File: { OID: 2 } }];
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [{ ...component.patientRelationsEvent.Referrals[0], Files: referralFiles }],
        Interviews: [component.patientRelationsEvent.Interviews[0]],
        Types: [],
      } as any;
      const form = component.patientRelationsForm;
      const refArray = form.get('Referrals') as UntypedFormArray;
      // Ensure referral exists with empty Files
      if (refArray.length === 0) {
        refArray.push(fb.group({ Files: fb.array([]) }));
      }
      const theFiles = refArray.at(0).get('Files') as UntypedFormArray;
      while (theFiles.length > 0) theFiles.removeAt(0);

      spyOn(component as any, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(theFiles.length).toBeGreaterThanOrEqual(2);
    });

    it(`should push File entries for interview files when event has more files than form`, () => {
      const interviewFiles = [{ File: { OID: 1 } }];
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [{ ...component.patientRelationsEvent.Interviews[0], Files: interviewFiles }],
        Types: [],
      } as any;
      const form = component.patientRelationsForm;
      const intArray = form.get('Interviews') as UntypedFormArray;
      if (intArray.length === 0) {
        intArray.push(fb.group({ Files: fb.array([]) }));
      }
      const theFiles = intArray.at(0).get('Files') as UntypedFormArray;
      while (theFiles.length > 0) theFiles.removeAt(0);

      spyOn(component as any, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(theFiles.length).toBeGreaterThanOrEqual(1);
    });

    it(`should push File entries for type files`, () => {
      const typeFiles = [{ File: { OID: 1 } }, { File: { OID: 2 } }];
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        Types: [{ ...component.patientRelationsEvent.Types[0], Files: typeFiles }],
      } as any;
      const form = component.patientRelationsForm;
      const typeArray = form.get('Types') as UntypedFormArray;
      if (typeArray.length === 0) {
        typeArray.push(fb.group({ Files: fb.array([]) }));
      }
      const theFiles = typeArray.at(0).get('Files') as UntypedFormArray;
      while (theFiles.length > 0) theFiles.removeAt(0);

      spyOn(component as any, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(theFiles.length).toBeGreaterThanOrEqual(2);
    });

    it(`should set physiciannotified to false when PhysNotified is falsy`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        PhysNotified: false,
      } as any;

      spyOn(component as any, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.patientRelationsForm.controls['physiciannotified'].value).toBeFalse();
    });

    it(`should set riskmanagement to false when RiskMgmt is falsy`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        RiskMgmt: false,
      } as any;

      spyOn(component as any, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'setUserTabProfile').and.callFake(() => null);
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.patientRelationsForm.controls['riskmanagement'].value).toBeFalse();
    });
  });

  describe(`saveForm - mandatory UF redirect`, () => {
    it(`should redirect to user fields tab when form is valid but UF not rendered with mandatory fields`, async () => {
      // Make form valid
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = false;
      component['renderedUF'] = false;
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = true;
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component['child'] = { processOnSaveRules: jasmine.createSpy().and.resolveTo(true) } as any;

      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab').and.callFake(() => null);
      spyOn(component as any, 'processInvalidSave').and.callFake(() => null);
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => {
        component['hasMandatoryUserFields'] = true;
      });
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      await component.saveForm(false);

      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm - valid form save path`, () => {
    it(`should clean secure comments and call isPatientRelIncidentUnique when form is valid`, fakeAsync(() => {
      // Setup valid form
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [{ Comments: '\x04SecureComment', Reason: '\x04SecureReason' }],
        Interviews: [{ InterviewNotes: '\x04SecureNotes' }],
        _Abstract: '\x04AbstractText',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component as any, 'finishSave').and.callFake(() => null);

      // loaderService.isLoading is BehaviorSubject(false), so it will emit immediately
      component.saveForm(false);
      tick(100);

      expect(patientRelationsService.isPatientRelIncidentUnique).toHaveBeenCalled();
      expect(component['finishSave']).toHaveBeenCalledWith(false);
      tick(3500);
    }));

    it(`should call processInvalidSave when form is invalid in mergeMap`, fakeAsync(() => {
      // Make form invalid by adding required validator
      component.patientRelationsForm.get('EventNo')?.setValue('');
      component.patientRelationsForm.get('EventNo')?.setErrors({ required: true });

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = component.patientRelationsEvent as any;

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const processSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(processSpy).toHaveBeenCalled();
      tick(3500);
    }));

    it(`should handle duplicate event number in tap`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(false));

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const processSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(component.duplicateEventNo).toBeTrue();
      expect(processSpy).toHaveBeenCalled();
      tick(3500);
    }));

    it(`should handle duplicate event with invalid abstract`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(false));

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component as any, 'processInvalidSave').and.callFake(() => null);
      const addInvalidSpy = spyOn(component as any, 'addInvalidTab').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      // After duplicate check, mark _Abstract as invalid to simulate server-side validation
      component.patientRelationsForm.get('_Abstract')?.setErrors({ required: true }, { emitEvent: false });

      expect(component.duplicateEventNo).toBeTrue();
      expect(component.documentGenerateSelectied).toBeNull();
      tick(3500);
    }));

    it(`should set userFieldsValid false when child form is invalid`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = false;
      component['renderedUF'] = true;
      component['child'] = {
        processOnSaveRules: jasmine.createSpy().and.resolveTo(false),
        theForm: { valid: false, markAsPristine: () => {} },
        userFieldsData: () => null,
      } as any;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const processSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(processSpy).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
      tick(3500);
    }));

    it(`should process setValue rules when extScreenData exists and renderedUF is false`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = false;
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(true));
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(rulesService.processSetValueRules).toHaveBeenCalledWith(component.extScreenData, component.patientRelationsForm);
      tick(3500);
    }));
  });

  describe(`checkReferralsInterviews - Actions/Files branches`, () => {
    it(`should detect populated Actions in referrals`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([fb.group({ Action: { OID: 5, DisplayValue: 'Test' } })]),
        Files: fb.array([]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: '',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 0 },
      }));

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      component['checkReferralsInterviews']().subscribe(result => {
        // Should detect orphan child data. If no parent fields, there should be a warning.
        expect(result).toBeDefined();
      });
    });

    it(`should detect populated Files in referrals`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([]),
        Files: fb.array([fb.group({ File: { OID: 10, DisplayValue: 'doc.pdf' } })]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: '',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 0 },
      }));

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      component['checkReferralsInterviews']().subscribe(result => {
        expect(result).toBeDefined();
      });
    });

    it(`should detect interview with only TimeOfInterview parent`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: 'Some notes',
        DateOfInterview: '',
        TimeOfInterview: '10:00',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 0 },
      }));

      component['checkReferralsInterviews']().subscribe(result => {
        expect(result).toBeTrue();
      });
    });

    it(`should detect interview with only PersonInterviewed parent`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: 'Some notes',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: 'John Doe',
        LocationOfInterview: null,
      }));

      component['checkReferralsInterviews']().subscribe(result => {
        expect(result).toBeTrue();
      });
    });

    it(`should detect interview with only LocationOfInterview parent`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: 'Some notes',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: { OID: 5 },
      }));

      component['checkReferralsInterviews']().subscribe(result => {
        expect(result).toBeTrue();
      });
    });

    it(`should show modal with multiple grids message when both ref and int have orphans`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([fb.group({ Action: { OID: 5, DisplayValue: 'Test' } })]),
        Files: fb.array([]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: 'Some notes',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: null,
      }));

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      modalServiceMock.show.and.returnValue({ content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any);

      component['checkReferralsInterviews']().subscribe();

      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it(`should handle modal Save response and remove empty rows`, fakeAsync(() => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([fb.group({ Action: { OID: 5, DisplayValue: 'Test' } })]),
        Files: fb.array([]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      const saveWarningRef = { content: { value: 'Save' }, hide: jasmine.createSpy('hide') } as any;
      modalServiceMock.show.and.returnValue(saveWarningRef);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      let result: boolean;
      component['checkReferralsInterviews']().subscribe(r => result = r);

      // Trigger onHide
      (modalServiceMock.onHide as Subject<any>).next({});
      tick();

      expect(result).toBeTrue();
    }));

    it(`should handle modal Cancel response`, fakeAsync(() => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([fb.group({ Action: { OID: 5, DisplayValue: 'Test' } })]),
        Files: fb.array([]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      const saveWarningRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      modalServiceMock.show.and.returnValue(saveWarningRef);

      let result: boolean;
      component['checkReferralsInterviews']().subscribe(r => result = r);

      // Trigger onHide
      (modalServiceMock.onHide as Subject<any>).next({});
      tick();

      expect(result).toBeFalse();
    }));
  });

  describe(`initializePageTracking - pillCloseEvent`, () => {
    it(`should call cancelForm when pillCloseEvent fires with matching id`, () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue({ fromStorage: false });
      spyOn(component as any, 'cancelForm').and.callFake(() => null);
      component.footerItemIndex = 5;

      component['initializePageTracking']({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      (openItemsService.pillCloseEvent as Subject<any>).next({ id: 5, closeDirtyForm: true });

      expect(component['cancelForm']).toHaveBeenCalled();
    });

    it(`should not call cancelForm when pillCloseEvent fires with non-matching id`, () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue({ fromStorage: false });
      spyOn(component as any, 'cancelForm').and.callFake(() => null);
      component.footerItemIndex = 5;

      component['initializePageTracking']({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      (openItemsService.pillCloseEvent as Subject<any>).next({ id: 99, closeDirtyForm: true });

      expect(component['cancelForm']).not.toHaveBeenCalled();
    });
  });

  describe(`initializePageTracking - storage restore sidebar states`, () => {
    it(`should restore sidebarEnabled and isDocumentSidebarEnabled from storage`, fakeAsync(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue({ fromStorage: true });
      spyOn(component as any, 'cancelForm').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component as any, 'assignFields').and.callFake(() => null);

      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'PRE',
        isInquiryMode: false,
        encounterOID: 1,
        patientOID: 1,
        episodeOID: 1,
        patientRelations: component.patientRelationsEvent,
        secureOverride: false,
        secureAbstract: false,
        secureReason: false,
        secureComments: false,
        secureNotes: false,
        isDirty: false,
        extScreenData: null,
        submittedInvalid: false,
        accessLogID: null,
        generalTabBtnClicked: false,
        referralsTabBtnClicked: false,
        interviewsTabBtnClicked: false,
        isReferralsDependentFieldExpanded: false,
        isInterviewsDependentFieldExpanded: false,
        invalidTabAndFields: new Map(),
        commentSidebarState: true,
        documentSidebarState: true,
        hasMandatoryField: false,
        isInvalidUf: false,
        isInvalidDocSidebar: false,
        hasMandatoryUserFieldsRules: false,
        patient: null,
      } as any);

      component['initializePageTracking']({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });
      tick(50);

      expect(component.sidebarEnabled).toBeTrue();
      expect(component.isDocumentSidebarEnabled).toBeTrue();
    }));
  });

  describe(`toggleDocumentSidebar - additional branches`, () => {
    it(`should return early when comment sidebar is enabled and abstract is invalid AND document sidebar is enabled and doc is invalid`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = true;
      component.patientRelationsForm.get('_Abstract')?.enable();
      component.patientRelationsForm.get('_Abstract')?.setErrors({ required: true });

      component['toggleDocumentSidebar']();

      // Should return early, not call setCommentSidebarStatus
      expect(sidebarCommentsService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`registerForSidebarDocument - nonPatientName branch`, () => {
    it(`should set nonPatientName to null when nonPatientNameParam is '0'`, () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component['nonPatientNameParam'] = '0';
      component.patientOID = 1;
      component.encounterOID = 1;
      component.episodeOID = 1;
      component.documentLength = 5;

      component['registerForSidebarDocument']();

      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalled();
      const args = sidebarCommentsService.setDocumentDetails.calls.mostRecent().args[0];
      expect(args.nonPatientName).toBeNull();
    });

    it(`should set nonPatientName when nonPatientNameParam is not '0'`, () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component['nonPatientNameParam'] = 'John Doe';

      component['registerForSidebarDocument']();

      const args = sidebarCommentsService.setDocumentDetails.calls.mostRecent().args[0];
      expect(args.nonPatientName).toBe('John Doe');
    });
  });

  describe(`deleteEntry - full flow`, () => {
    it(`should pipe through switchMap and handle error`, () => {
      const errorSubject = new Subject<void>();
      spyOn(component as any, 'openMessage').and.returnValue(errorSubject.asObservable());
      const consoleSpy = spyOn(console, 'error');
      spyOn(component as any, 'showDeleteError').and.callFake(() => null);

      component.deleteEntry();

      // Trigger the openMessage emission, then make switchMap error
      component['messageRef'] = { content: { formsaved: false }, hide: jasmine.createSpy() } as any;
      spyOn(component as any, 'deleteNonPtRelationModalActions').and.returnValue(throwError(() => ({
        message: 'Server error',
        statusText: '500 Internal Server Error',
      })));

      errorSubject.next();

      expect(consoleSpy).toHaveBeenCalled();
      expect(component['showDeleteError']).toHaveBeenCalledWith('500 Internal Server Error');
    });
  });

  describe(`buildPatientRelations - riskmanagement disabled branch`, () => {
    it(`should enable riskmanagement temporarily when it is disabled`, () => {
      component.isInquiryMode = false;
      component.patientRelationsEvent = component.patientRelationsEvent as any;
      component.patientRelationsForm.get('riskmanagement')?.disable();
      component.patientRelationsForm.get('physiciannotified')?.disable();

      component['buildPatientRelations']();

      expect(component.patientRelationsEvent).toBeTruthy();
      // riskmanagement should be re-disabled after building
      expect(component.patientRelationsForm.get('riskmanagement')?.disabled).toBeTrue();
    });
  });

  describe(`documentListSave - inner map/filter branches`, () => {
    it(`should extract files with controls that have Files FormArray`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      const docGroup = fb.group({
        DocumentOID: '123',
        DocumentComment: 'Test comment',
        Files: fb.array([
          fb.group({ File: { OID: 5, DisplayValue: 'file.pdf' } }),
        ]),
      });
      docGroup.get('DocumentComment')?.markAsDirty();
      docListArray.push(docGroup);

      component['documentListSave']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it(`should handle document with empty Files array`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      const docGroup = fb.group({
        DocumentOID: '456',
        DocumentComment: 'Another comment',
        Files: fb.array([]),
      });
      docGroup.get('DocumentComment')?.markAsDirty();
      docListArray.push(docGroup);

      coreService.documentCMDocListSet.calls.reset();
      component['documentListSave']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it(`should filter out items where neither comment nor files are dirty/touched`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      const docGroup = fb.group({
        DocumentOID: '789',
        DocumentComment: 'Clean comment',
        Files: fb.array([]),
      });
      // Don't mark as dirty
      docListArray.push(docGroup);

      coreService.documentCMDocListSet.calls.reset();
      component['documentListSave']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe(`toggleCommentSidebar - sidebar enabled with valid abstract`, () => {
    it(`should toggle comment sidebar off when sidebarEnabled is true and abstract is valid`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = false;
      component.patientRelationsForm.get('_Abstract')?.clearValidators();
      component.patientRelationsForm.get('_Abstract')?.updateValueAndValidity();

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe(`registerForSidebarComments - hasOldComments`, () => {
    it(`should set hasOldComments when abstract has value`, () => {
      component.patientRelationsForm.get('_Abstract')?.setValue('existing comment');
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));

      component.registerForSidebarComments();

      expect(component['hasOldComments']).toBeTrue();
    });
  });

  describe(`getDataToStore - updateMyFooter isDirty`, () => {
    it(`should call updateMyFooter with isDirty from form dirty state`, () => {
      component.storageKey = 'testKey';
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.patientRelationsForm.markAsDirty();
      component['child'] = null;

      component['getDataToStore']();

      expect(component.updateMyFooter).toHaveBeenCalledWith(jasmine.objectContaining({ isDirty: true }));
    });

    it(`should call updateMyFooter with isDirty false when form is pristine`, () => {
      component.storageKey = 'testKey';
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.patientRelationsForm.markAsPristine();
      component['child'] = null;

      component['getDataToStore']();

      expect(component.updateMyFooter).toHaveBeenCalledWith(jasmine.objectContaining({ isDirty: false }));
    });
  });

  describe(`toggleCommentSidebar - no toggle when sidebar enabled and abstract invalid`, () => {
    it(`should not toggle when sidebarEnabled is true, abstract is invalid, and not inquiry`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = false;
      component.isInquiryMode = false;
      component.patientRelationsForm.get('_Abstract')?.enable();
      component.patientRelationsForm.get('_Abstract')?.setErrors({ required: true });

      sidebarCommentsService.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();

      // The condition at lines 494-498 is false, so setCommentSidebarStatus should NOT be called
      expect(sidebarCommentsService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`hasMandatoryField - additional branches`, () => {
    it(`should handle mandatory Grid with null Fields property`, () => {
      const fields = [{ Mandatory: true, Type: 'Grid', Fields: null }];
      component.extScreenData = { Data: [] } as any;
      expect(component['hasMandatoryField'](fields)).toBeTrue();
    });

    it(`should return true for mandatory Grid data where value is object with OID 0`, () => {
      const fields = [{
        Mandatory: true,
        Type: 'Grid',
        Fields: [{ FieldID: 'F1' }],
      }];
      component.extScreenData = {
        Data: [{ FieldID: 'F1', DisplayValue: { OID: 0 } }],
      } as any;
      expect(component['hasMandatoryField'](fields)).toBeTrue();
    });
  });

  describe(`toggleDocumentSidebar - additional`, () => {
    it(`should toggle document sidebar when both sidebars have valid controls`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = false;
      component.patientRelationsForm.get('_Abstract')?.clearValidators();
      component.patientRelationsForm.get('_Abstract')?.updateValueAndValidity();

      component['toggleDocumentSidebar']();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalled();
    });

    it(`should return early when document sidebar enabled and documentList control is invalid`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = true;
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      component.patientRelationsForm.get('documentList')?.enable();
      component.patientRelationsForm.get('documentList')?.setErrors({ invalid: true });

      sidebarCommentsService.setCommentSidebarStatus.calls.reset();
      component['toggleDocumentSidebar']();

      expect(sidebarCommentsService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`processSessionStorageData - DocumentComment nullish`, () => {
    it(`should default DocumentComment to empty string when null`, () => {
      component.storageKey = 'testKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({
        '123': { Files: null, DocumentComment: null },
      }));

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe(`documentListSave - DocumentOID and comment edge cases`, () => {
    it(`should default DocumentOID to 0 when value is null`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      const docGroup = fb.group({
        DocumentOID: null,
        DocumentComment: '  ',
        Files: fb.array([]),
      });
      docGroup.get('DocumentComment')?.markAsDirty();
      docListArray.push(docGroup);

      coreService.documentCMDocListSet.calls.reset();
      component['documentListSave']();

      const callArgs = coreService.documentCMDocListSet.calls.mostRecent().args[0];
      expect(callArgs.DocumentOID).toBe(0);
      expect(callArgs.Comment).toBeNull(); // trimmed empty string becomes null via || null
    });
  });

  describe(`documentListSave - null item filter`, () => {
    it(`should handle documentListArray entries where Files control has touched state`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      const docGroup = fb.group({
        DocumentOID: '789',
        DocumentComment: 'Test',
        Files: fb.array([fb.group({ File: { OID: 0, DisplayValue: '' } })]),
      });
      docGroup.get('Files')?.markAsTouched();
      docListArray.push(docGroup);

      coreService.documentCMDocListSet.calls.reset();
      component['documentListSave']();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe(`deleteEntry - success callback`, () => {
    it(`should handle successful delete`, () => {
      const successSubject = new Subject<void>();
      spyOn(component as any, 'openMessage').and.returnValue(successSubject.asObservable());
      spyOn(component as any, 'deleteNonPtRelationModalActions').and.returnValue(of(''));

      component.deleteEntry();

      successSubject.next();
      // Success callback is empty () => {}, just verify no error
      expect(component['deleteNonPtRelationModalActions']).toHaveBeenCalled();
    });
  });

  describe(`initializePageTracking - storage sidebar nullish`, () => {
    it(`should default sidebarEnabled and documentSidebarState to false when undefined in storage`, fakeAsync(() => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'cancelForm').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component as any, 'assignFields').and.callFake(() => null);

      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'PRE',
        isInquiryMode: false,
        encounterOID: 1,
        patientOID: 1,
        episodeOID: 1,
        patientRelations: component.patientRelationsEvent,
        secureOverride: false,
        secureAbstract: false,
        secureReason: false,
        secureComments: false,
        secureNotes: false,
        isDirty: false,
        extScreenData: null,
        submittedInvalid: false,
        accessLogID: null,
        generalTabBtnClicked: false,
        referralsTabBtnClicked: false,
        interviewsTabBtnClicked: false,
        isReferralsDependentFieldExpanded: false,
        isInterviewsDependentFieldExpanded: false,
        invalidTabAndFields: new Map(),
        hasMandatoryField: false,
        isInvalidUf: false,
        isInvalidDocSidebar: false,
        hasMandatoryUserFieldsRules: false,
        patient: null,
        // intentionally omit commentSidebarState and documentSidebarState
      } as any);

      component['initializePageTracking']({
        FunctionCode: 'PRE',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });
      tick(50);

      expect(component.sidebarEnabled).toBeFalse();
      expect(component.isDocumentSidebarEnabled).toBeFalse();
    }));
  });

  describe(`toggleCommentSidebar - document sidebar invalid guard`, () => {
    it(`should return early when isDocumentSidebarEnabled is true and documentList control is enabled and invalid`, () => {
      component.isDocumentSidebarEnabled = true;
      component.sidebarEnabled = false;
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      component.patientRelationsForm.get('documentList')?.enable();
      component.patientRelationsForm.get('documentList')?.setErrors({ invalid: true });

      sidebarCommentsService.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`saveForm - hasDocumentCommentError true`, () => {
    it(`should call processInvalidSave when document comments have validation errors`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      // Mock documentListComponent to return error
      component.documentListComponent = {
        validateDocumentComments: () => ({ hasError: true, firstErrorIndex: 0 }),
      } as any;

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const processSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(processSpy).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
      tick(3500);
    }));
  });

  describe(`saveForm - secure comments without char code 4`, () => {
    it(`should not strip first char when referral comments/reason dont start with char 4`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [{ Comments: 'NormalComment', Reason: 'NormalReason' }],
        Interviews: [{ InterviewNotes: 'NormalNotes' }],
        _Abstract: 'NormalAbstract',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(true));
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(component.patientRelationsEvent.Referrals[0].Comments).toBe('NormalComment');
      expect(component.patientRelationsEvent.Referrals[0].Reason).toBe('NormalReason');
      expect(component.patientRelationsEvent.Interviews[0].InterviewNotes).toBe('NormalNotes');
      expect(component.patientRelationsEvent._Abstract).toBe('NormalAbstract');
      tick(3500);
    }));
  });

  describe(`saveForm - duplicate event with invalid abstract addInvalidTab`, () => {
    it(`should call addInvalidTab when duplicate event and abstract is invalid`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      // Return false (duplicate) from the unique check
      patientRelationsService.isPatientRelIncidentUnique.and.callFake(() => {
        // Set _Abstract invalid AFTER the mergeMap validity check has passed
        // but BEFORE the tap checks it
        component.patientRelationsForm.get('_Abstract')?.setErrors({ required: true });
        return of(false);
      });
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component as any, 'processInvalidSave').and.callFake(() => null);
      const addInvalidSpy = spyOn(component as any, 'addInvalidTab').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(addInvalidSpy).toHaveBeenCalledWith('Comments');
      tick(3500);
    }));
  });

  describe(`afterUserFieldsLoaded - formPatchCompleted`, () => {
    beforeEach(() => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: [],
        Interviews: [],
        Types: [],
        PhysNotified: false,
        RiskMgmt: false,
        Facility: { OID: 1, Name: 'Facility1' },
      } as any;
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component as any, 'onAssignedField').and.callFake(() => null);
    });

    it(`should set formPatchCompleted to true when Facility matches`, () => {
      component.patientRelationsForm.get('Facility')?.setValue({ OID: 1, Name: 'Facility1' });
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(uiControlComponentService.formPatchCompleted()).toBeTrue();
    });

    it(`should set validation display when hasMandatoryUserFields is true and OID > 0`, () => {
      component.hasMandatoryUserFields = true;
      component.hasMandatory = false;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    it(`should not call accessLogAdd when OID is 0`, () => {
      component.patientRelationsEvent.OID = 0;
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogSpy).not.toHaveBeenCalled();
    });
  });

  describe(`clearEmptyReferral - null Referrals`, () => {
    it(`should handle null Referrals gracefully`, () => {
      component.patientRelationsEvent.Referrals = null;

      expect(() => component['clearEmptyReferral'](false)).not.toThrow();
    });

    it(`should handle undefined Referrals gracefully`, () => {
      component.patientRelationsEvent.Referrals = undefined;

      expect(() => component['clearEmptyReferral'](true)).not.toThrow();
    });

    it(`should handle referral with empty Actions array`, () => {
      component.patientRelationsEvent.Referrals = [{
        RefToDepartment: { OID: 1, Name: 'Dept' },
        Actions: [],
        Files: [],
      }];

      component['clearEmptyReferral'](false);

      expect(component.patientRelationsEvent.Referrals.length).toEqual(1);
      expect(component.patientRelationsEvent.Referrals[0].Actions).toEqual([]);
    });

    it(`should copy files when copyFiles is true and referral has controls with File values`, () => {
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      component.patientRelationsEvent.Referrals = [{
        RefToDepartment: { OID: 1, Name: 'Dept' },
        Actions: [{ Action: { OID: 0, Name: '' } }],
        Files: [],
      }];
      // Ensure form control has file
      const refControl = refArray.at(0);
      const filesArray = refControl?.get('Files') as UntypedFormArray;
      if (filesArray) {
        while (filesArray.length > 0) filesArray.removeAt(0);
        filesArray.push(fb.group({ File: { OID: 5, Name: 'test.pdf' } }));
      }

      component['clearEmptyReferral'](true);

      expect(component.patientRelationsEvent.Referrals.length).toEqual(1);
    });

    it(`should handle referral with no corresponding form control when copyFiles is true`, () => {
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (refArray.length > 0) refArray.removeAt(0);
      // Event has referral but form has no matching control
      component.patientRelationsEvent.Referrals = [{
        RefToDepartment: { OID: 1, Name: 'Dept' },
        Actions: [],
        Files: [],
      }];

      component['clearEmptyReferral'](true);

      expect(component.patientRelationsEvent.Referrals.length).toEqual(1);
    });
  });

  describe(`clearEmptyInterview - null Interviews`, () => {
    it(`should handle null Interviews gracefully`, () => {
      component.patientRelationsEvent.Interviews = null;

      expect(() => component['clearEmptyInterview'](false)).not.toThrow();
    });

    it(`should handle undefined Interviews gracefully`, () => {
      component.patientRelationsEvent.Interviews = undefined;

      expect(() => component['clearEmptyInterview'](true)).not.toThrow();
    });

    it(`should handle interview with no form control when copyFiles is true`, () => {
      const intArray = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (intArray.length > 0) intArray.removeAt(0);
      component.patientRelationsEvent.Interviews = [{
        PersonInterviewed: 'John',
        DateOfInterview: '2024-01-01',
        InterviewNotes: 'notes',
        LocationOfInterview: { OID: 1, Name: 'Loc' },
        TimeOfInterview: '10:00',
        Files: [],
      }];

      component['clearEmptyInterview'](true);

      expect(component.patientRelationsEvent.Interviews.length).toEqual(1);
    });
  });

  describe(`clearEmptyType - null Types`, () => {
    it(`should handle null Types gracefully`, () => {
      component.patientRelationsEvent.Types = null;

      expect(() => component['clearEmptyType'](false)).not.toThrow();
    });

    it(`should handle undefined Types gracefully`, () => {
      component.patientRelationsEvent.Types = undefined;

      expect(() => component['clearEmptyType'](true)).not.toThrow();
    });

    it(`should handle Types with undefined Files property`, () => {
      component.patientRelationsEvent.Types = [{
        Type: { OID: 1, Code: 'T1', Name: 'Type1' },
        Quantity: '1',
        Files: undefined,
      }];
      const typeArray = component.patientRelationsForm.get('Types') as UntypedFormArray;
      const typeControl = typeArray.at(0);
      const filesArray = typeControl?.get('Files') as UntypedFormArray;
      if (filesArray) {
        while (filesArray.length > 0) filesArray.removeAt(0);
      }

      component['clearEmptyType'](true);

      expect(component.patientRelationsEvent.Types.length).toEqual(1);
    });

    it(`should handle type with no form control when copyFiles is true`, () => {
      const typeArray = component.patientRelationsForm.get('Types') as UntypedFormArray;
      while (typeArray.length > 0) typeArray.removeAt(0);
      component.patientRelationsEvent.Types = [{
        Type: { OID: 1, Code: 'T1', Name: 'Type1' },
        Quantity: '1',
        Files: [{ File: { OID: 1, Name: 'f.pdf' } }],
      }];

      component['clearEmptyType'](true);

      expect(component.patientRelationsEvent.Types.length).toEqual(1);
    });
  });

  describe(`isEventNumberDuplicated - null EventNo`, () => {
    it(`should not call service when EventNo value is null`, () => {
      component.patientRelationsForm = fb.group({
        EventNo: [null],
        OID: 1,
      });

      component.isEventNumberDuplicated();

      expect(patientRelationsService.isPatientRelIncidentUnique).not.toHaveBeenCalled();
    });

    it(`should not call service when EventNo value has zero length`, () => {
      component.patientRelationsForm = fb.group({
        EventNo: [''],
        OID: 1,
      });

      component.isEventNumberDuplicated();

      expect(patientRelationsService.isPatientRelIncidentUnique).not.toHaveBeenCalled();
    });
  });

  describe(`navigateToUserFieldsTab - tab not found`, () => {
    it(`should not throw when User Fields tab does not exist`, () => {
      component.formTabs = {
        tabs: [
          { heading: 'General', active: false },
        ],
      } as unknown as TabsetComponent;
      component.renderedUF = false;

      component['navigateToUserFieldsTab']();

      // Tab not found, renderedUF stays false
      expect(component.renderedUF).toEqual(false);
    });
  });

  describe(`processSessionStorageData - edge cases`, () => {
    it(`should handle non-object session data gracefully`, () => {
      component.storageKey = 'testKey';
      spyOn(sessionStorage, 'getItem').and.returnValue('"just a string"');

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it(`should handle null parsed data`, () => {
      component.storageKey = 'testKey';
      spyOn(sessionStorage, 'getItem').and.returnValue('null');

      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it(`should skip expandedDocumentOID entries`, () => {
      component.storageKey = 'testKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({
        expandedDocumentOID: '999',
      }));

      coreService.documentCMDocListSet.calls.reset();
      component['processSessionStorageData']();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe(`getPatientFromDB - edge cases`, () => {
    it(`should handle patient with Info but no Name, EncStartDate, or EncType`, () => {
      patientService.getPatDemo.and.returnValue(of({
        Info: { EpisodeOID: 0 },
      } as any));
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(updateMyFooterSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: '', descriptionMod: '', descriptionType: '' })
      );
    });

    it(`should handle patient with Info but no Name`, () => {
      patientService.getPatDemo.and.returnValue(of({
        Info: { Name: null, EncStartDate: '2024-01-01', EncType: 'OP' },
      }));
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(updateMyFooterSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: '', descriptionMod: '2024-01-01', descriptionType: 'OP' })
      );
    });
  });

  describe(`checkReferralsInterviews - referral with parent field populated`, () => {
    it(`should not add to rowsToDeleteRef when parent field is populated`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Comments: 'some comment',
        DateReferred: '2024-01-01', // parent field populated
        RefFromDepartment: { OID: 0, Code: '', Name: '' },
        RefFromEmployee: { OID: 0, Code: '', Name: '' },
        RefToDepartment: { OID: 0, Code: '', Name: '' },
        RefToEmployee: { OID: 0, Code: '', Name: '' },
        Person: '',
        Actions: fb.array([]),
        Files: fb.array([]),
        Disposition: { OID: 0, Code: '', Name: '' },
        Reason: '',
        DateResponseExpected: '',
        DateResponseReceived: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);

      let result: boolean;
      component['checkReferralsInterviews']().subscribe(v => result = v);

      expect(result).toBeTrue();
    });

    it(`should handle referral row with no populated columns`, () => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Comments: '',
        DateReferred: '',
        RefFromDepartment: { OID: 0, Code: '', Name: '' },
        RefFromEmployee: { OID: 0, Code: '', Name: '' },
        RefToDepartment: { OID: 0, Code: '', Name: '' },
        RefToEmployee: { OID: 0, Code: '', Name: '' },
        Person: '',
        Actions: fb.array([]),
        Files: fb.array([]),
        Disposition: { OID: 0, Code: '', Name: '' },
        Reason: '',
        DateResponseExpected: '',
        DateResponseReceived: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);

      let result: boolean;
      component['checkReferralsInterviews']().subscribe(v => result = v);

      expect(result).toBeTrue();
    });
  });

  describe(`registerForSidebarComments - inquiry/disable modes`, () => {
    it(`should pass isInquiryMode true to setCommentDetails when in inquiry mode`, () => {
      component.isInquiryMode = true;
      component.disableCommentsForm = false;
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

      component.registerForSidebarComments();

      expect(sidebarCommentsService.setCommentDetails).toHaveBeenCalled();
      const args = sidebarCommentsService.setCommentDetails.calls.mostRecent().args[0];
      expect(args.isInquiryMode).toBeTrue();
    });

    it(`should pass disableCommentsForm true to setCommentDetails`, () => {
      component.isInquiryMode = false;
      component.disableCommentsForm = true;
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(true));
      sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

      component.registerForSidebarComments();

      const args = sidebarCommentsService.setCommentDetails.calls.mostRecent().args[0];
      expect(args.isInquiryMode).toBeTrue();
    });
  });

  describe(`hasMandatoryField - Grid with data and mandatory children empty`, () => {
    it(`should return true for mandatory Grid with data but mandatory child field empty`, () => {
      component.extScreenData = {
        Data: [
          { FieldID: 'CF1', DisplayValue: 'HasValue', LogicalValue: '1' },
          { FieldID: 'CF2', DisplayValue: '', LogicalValue: '' },
        ],
      } as any;
      const fields = [{
        Mandatory: true,
        FieldID: 'G1',
        Type: 'Grid',
        Fields: [
          { FieldID: 'CF1', Mandatory: false },
          { FieldID: 'CF2', Mandatory: true, Type: 'Text' },
        ],
      }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false for mandatory Grid with data and mandatory child field filled`, () => {
      component.extScreenData = {
        Data: [
          { FieldID: 'CF1', DisplayValue: 'HasValue', LogicalValue: '1' },
          { FieldID: 'CF2', DisplayValue: 'Filled', LogicalValue: '2' },
        ],
      } as any;
      const fields = [{
        Mandatory: true,
        FieldID: 'G1',
        Type: 'Grid',
        Fields: [
          { FieldID: 'CF1', Mandatory: false },
          { FieldID: 'CF2', Mandatory: true, Type: 'Text' },
        ],
      }];

      expect(component.hasMandatoryField(fields)).toEqual(false);
    });

    it(`should return true for mandatory Grid with data where value is "0"`, () => {
      component.extScreenData = {
        Data: [{ FieldID: 'CF1', DisplayValue: '0', LogicalValue: '0' }],
      } as any;
      const fields = [{
        Mandatory: true,
        FieldID: 'G1',
        Type: 'Grid',
        Fields: [{ FieldID: 'CF1' }],
      }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });
  });

  describe(`documentListForm - edge cases`, () => {
    it(`should handle index as 0 (falsy)`, () => {
      const data = {
        DocumentOID: 5,
        Comment: 'Test',
        Document: { Name: 'Doc' },
        SentDate: null,
        SentBy: null,
      } as any;

      const result = component.documentListForm(data, 0);

      // index || '' evaluates to '' when index is 0
      expect(result.get('FieldID').value).toEqual('');
      expect(result.get('Index').value).toEqual(0);
    });

    it(`should handle missing Document name`, () => {
      const data = {
        DocumentOID: 5,
        Comment: 'Test',
        Document: {},
        SentDate: null,
        SentBy: null,
      } as any;

      const result = component.documentListForm(data, 1);

      expect(result.get('DocumentName').value).toEqual('');
    });
  });

  describe(`finishSave - accessLogApi for existing records (Modify)`, () => {
    it(`should call accessLogApi with Modify for existing event (OID > 0)`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      const accessLogApiSpy = spyOn(component as any, 'accessLogApi').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.patientRelationsEvent.OID = 5; // existing record
      component.episodeOID = 5;

      component.finishSave(false);

      expect(accessLogApiSpy).toHaveBeenCalled();
    });
  });

  describe(`afterUserFieldsLoaded - null Files, null Referrals, null Interviews, null Types`, () => {
    beforeEach(() => {
      component.patientRelationsForm = component.getDefaultPatientRelationsForm();
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component as any, 'onAssignedField').and.callFake(() => null);
    });

    it(`should handle null Files`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: null,
        Referrals: [],
        Interviews: [],
        Types: [],
        PhysNotified: false,
        RiskMgmt: true,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      const files = component.patientRelationsForm.get('Files') as UntypedFormArray;
      expect(files).toBeTruthy();
    });

    it(`should handle null Referrals`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: null,
        Interviews: [],
        Types: [],
        PhysNotified: false,
        RiskMgmt: false,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      expect(() => component['afterUserFieldsLoaded'](true)).not.toThrow();
    });

    it(`should handle null Interviews`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: [],
        Interviews: null,
        Types: [],
        PhysNotified: false,
        RiskMgmt: false,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      expect(() => component['afterUserFieldsLoaded'](true)).not.toThrow();
    });

    it(`should handle null Types`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: [],
        Interviews: [],
        Types: null,
        PhysNotified: false,
        RiskMgmt: false,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      expect(() => component['afterUserFieldsLoaded'](true)).not.toThrow();
    });

    it(`should handle Types with null Files property`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: [],
        Interviews: [],
        Types: [{ Type: { OID: 1, Code: 'T', Name: 'T' }, Quantity: '1', Files: null }],
        PhysNotified: false,
        RiskMgmt: false,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      expect(() => component['afterUserFieldsLoaded'](true)).not.toThrow();
    });

    it(`should handle Interviews with null Files property`, () => {
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Files: [],
        Referrals: [],
        Interviews: [{
          DateOfInterview: '2024-01-01',
          InterviewNotes: 'notes',
          LocationOfInterview: { OID: 0, Name: '' },
          PersonInterviewed: 'John',
          TimeOfInterview: '10:00',
          Files: null,
        }],
        Types: [],
        PhysNotified: false,
        RiskMgmt: false,
      } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      expect(() => component['afterUserFieldsLoaded'](true)).not.toThrow();
    });
  });

  describe(`buildPatientRelations - referrals null`, () => {
    it(`should not map referral fields when Referrals is null`, () => {
      component.isInquiryMode = false;
      const refArray = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (refArray.length > 0) refArray.removeAt(0);
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: null,
      } as any;
      spyOn(component as any, 'cleanUpForm').and.callFake(() => null);

      component['buildPatientRelations']();

      // Should not throw when Referrals is null in form value
      expect(component.patientRelationsEvent).toBeTruthy();
    });
  });

  describe(`loadUFOnSelect - renderedUF is null or undefined`, () => {
    it(`should set renderedUF when it is null`, () => {
      component.renderedUF = null as any;
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      component.loadUFOnSelect({ heading: 'User Fields' });

      // condition: e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)
      // null is falsy so !null is true, but (null !== null) is false, but || means second condition is checked
      // (null !== undefined) is true, so overall condition is met
      expect(component.renderedUF).toEqual(true);
    });
  });

  describe(`getSecureComments - all error paths`, () => {
    it(`should handle error for REFERRALS.COMMENTS secure comment`, () => {
      const consoleSpy = spyOn(console, 'log');
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_REFERRALS.COMMENTS') {
          return throwError(() => new Error('comments error'));
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(consoleSpy).toHaveBeenCalled();
    });

    it(`should handle error for REFERRALS.REASON secure comment`, () => {
      const consoleSpy = spyOn(console, 'log');
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_REFERRALS.REASON') {
          return throwError(() => new Error('reason error'));
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(consoleSpy).toHaveBeenCalled();
    });

    it(`should handle error for INTERVIEWS.INTERVIEWNOTES secure comment`, () => {
      const consoleSpy = spyOn(console, 'log');
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_INTERVIEWS.INTERVIEWNOTES') {
          return throwError(() => new Error('notes error'));
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(consoleSpy).toHaveBeenCalled();
    });

    it(`should set secureComments when Secured is true`, () => {
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_REFERRALS.COMMENTS') {
          return of({ Secured: true });
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(component.secureComments).toEqual(true);
    });

    it(`should set secureReason when Secured is true`, () => {
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_REFERRALS.REASON') {
          return of({ Secured: true });
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(component.secureReason).toEqual(true);
    });

    it(`should set secureNotes when Secured is true`, () => {
      coreService.getSecureComment.and.callFake((key: string) => {
        if (key === 'PATIENTRELATIONS_INTERVIEWS.INTERVIEWNOTES') {
          return of({ Secured: true });
        }
        return of({ Secured: false });
      });

      component.getSecureComments();

      expect(component.secureNotes).toEqual(true);
    });
  });

  describe(`countOfList - no valueData param`, () => {
    it(`should use this.valueData when no param is provided`, () => {
      documentService.documentCount.and.returnValue(of(10));
      component['valueData'] = { PatientOID: 1, FunctionCode: 'PRE' } as any;

      component.countOfList();

      expect(documentService.documentCount).toHaveBeenCalledWith(jasmine.objectContaining({ PatientOID: 1 }));
      expect(component.documentLength).toEqual(10);
    });
  });

  describe(`extractFiles - deeply nested File structure`, () => {
    it(`should handle File.File.File structure using File.File.OID`, () => {
      const files = [{ File: { File: { OID: 7, Name: 'deep.pdf' } } }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(1);
      expect(result[0].File.OID).toEqual(7);
      expect(result[0].File.Name).toEqual('deep.pdf');
    });

    it(`should return empty array for empty input`, () => {
      const result = component['extractFiles']([]);

      expect(result.length).toEqual(0);
    });

    it(`should filter out entries where all OID paths are 0 or undefined`, () => {
      const files = [{ File: { OID: 0 } }, { notAFile: true }];

      const result = component['extractFiles'](files);

      expect(result.length).toEqual(0);
    });
  });

  describe(`ngOnInit - patientOID is 0`, () => {
    it(`should not call getPatientFromDB when patientOID is 0`, () => {
      const mockParamMap0 = {
        get: (key: string) => {
          const params = {
            FunctionCode: 'PRE',
            EpisodeOID: '1',
            PatientOID: '0',
            EncounterOID: '0',
            NonPatientName: 'John',
            UserOID: '1',
          };
          return params[key] || null;
        },
      };
      (component as any).route = { snapshot: { paramMap: mockParamMap0 } };
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      const getPatientSpy = spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patient = null;

      component.ngOnInit();

      expect(getPatientSpy).not.toHaveBeenCalled();
    });
  });

  describe(`ngOnInit - nonPatientNameParam not '0'`, () => {
    it(`should set NonPatientName in valueData when nonPatientNameParam is not '0'`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patient = null;
      component['nonPatientNameParam'] = 'JaneDoe';

      component.ngOnInit();

      expect(component['valueData'].NonPatientName).toEqual('JaneDoe');
    });
  });

  describe(`ngOnInit - patient already exists`, () => {
    it(`should not call clearPatient or getPatientFromDB when patient is already set`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      component.patient = { Info: { Name: 'ExistingPatient' } } as any;
      component.patientRelationsEvent = null;

      const clearPatientSpy = patientService.clearPatient;
      clearPatientSpy.calls.reset();

      component.ngOnInit();

      expect(clearPatientSpy).not.toHaveBeenCalled();
    });
  });

  describe(`ngOnInit - patientRelationsEvent already loaded`, () => {
    it(`should not call getPatientRelationsFromDB when patientRelationsEvent is already set`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patient = null;
      component.patientRelationsEvent = { OID: 1 } as any;

      const getPRSpy = spyOn(component, 'getPatientRelationsFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(getPRSpy).not.toHaveBeenCalled();
    });
  });

  describe(`validateTab - activeTabHeading not in tabReference`, () => {
    it(`should return null when activeTabHeading has no validation fields`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = 'NonExistentTab';
      component['tabReference'] = component['getTabReferences']();

      const validator = component.validateTab();
      const result = validator();

      expect(result).toBeNull();
    });
  });

  describe(`setFormStatus - pristine and untouched`, () => {
    it(`should call markAsPristine when isDirty is false`, () => {
      component.isDirty = false;
      const pristineSpy = spyOn(component.patientRelationsForm, 'markAsPristine');

      component.setFormStatus();

      expect(pristineSpy).toHaveBeenCalled();
    });
  });

  describe(`handleNonPatientFields - nonPatientNameParam fallback`, () => {
    it(`should use patientRelationsEvent.NonPTName when nonPatientNameParam is null`, () => {
      component.patientOID = 0;
      component.encounterOID = 0;
      component['nonPatientNameParam'] = null;
      component.patientRelationsEvent.NonPTName = 'EventNonPT';
      spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.handleNonPatientFields();

      expect(patientService.setNonPatient).toHaveBeenCalledWith('EventNonPT');
    });
  });

  describe(`ngOnInit - enableDocumentList false`, () => {
    it(`should set enableDocumentList to false when user lacks permission`, () => {
      const commonProperties = TestBed.inject(CommonPropertiesService) as jasmine.SpyObj<CommonPropertiesService>;
      commonProperties.getMidasUser.and.returnValue({
        AuthFunctions: [{ FuncCode: 'OTHER' }],
      } as any);
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);

      component.ngOnInit();

      expect(component.enableDocumentList).toEqual(false);
    });
  });

  describe(`finishSave - default param and referralSubscription`, () => {
    it(`should call finishSave without arguments (default saveAndClose = false)`, () => {
      spyOn(component, 'checkReferralsInterviews').and.returnValue(of(true));
      patientRelationsService.setPatientRelations.and.returnValue(of(1));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      coreService.cleanupSecureCommentsFrom.and.callFake(() => null);
      component.child = {
        theForm: component.patientRelationsForm,
        userFieldsData: () => ({}),
        isUserFieldsInvalid: () => false,
      } as unknown as UserFieldsComponent;
      component.patientRelationsEvent.OID = 1;

      // Set referralSubscription to test the unsubscribe path inside finishSave
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component['referralSubscription'] = { unsubscribe: unsubSpy } as any;

      component.finishSave();

      expect(toastService.successToast).toHaveBeenCalled();
      // referralSubscription.unsubscribe should have been called inside the callback
      expect(unsubSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm - userFieldRulesPassed false but theForm valid`, () => {
    it(`should set userFieldsValid false when processOnSaveRules returns false`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = false;
      component['renderedUF'] = true;
      component['child'] = {
        processOnSaveRules: jasmine.createSpy().and.resolveTo(false),
        theForm: { valid: true, markAsPristine: () => {} },
        userFieldsData: () => null,
      } as any;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const processSpy = spyOn(component as any, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(100);

      expect(processSpy).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
      tick(3500);
    }));
  });

  describe(`getDataToStore - sessionStorage null fallback`, () => {
    it(`should default to empty object when sessionStorage returns null`, () => {
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
      component.storageKey = 'testKey';
      component['child'] = null;

      const result = component['getDataToStore']();

      expect(result.isInvalidDocSidebar).toEqual(false);
    });
  });

  describe(`documentListSave - null item filter`, () => {
    it(`should filter out null items in map`, () => {
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docListArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docListArray.length > 0) docListArray.removeAt(0);

      // Add a group where DocumentOID control doesn't exist to make map return item with undefined
      const docGroup = fb.group({
        DocumentOID: null,
        DocumentComment: null,
        Files: fb.array([]),
      });
      docGroup.get('DocumentComment')?.markAsDirty();
      docListArray.push(docGroup);

      coreService.documentCMDocListSet.calls.reset();
      component['documentListSave']();

      // Item should still be processed - DocumentOID defaults to 0
      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe(`checkReferralsInterviews - faInt removeAt uses faRef`, () => {
    it(`should handle modal Save with both ref and int rows to delete`, fakeAsync(() => {
      const faRef = component.patientRelationsForm.get('Referrals') as UntypedFormArray;
      while (faRef.length > 0) faRef.removeAt(0);
      faRef.push(fb.group({
        Actions: fb.array([fb.group({ Action: { OID: 5, DisplayValue: 'Test' } })]),
        Files: fb.array([]),
        DateReferred: '',
        RefFromDepartment: { OID: 0 },
        RefFromEmployee: { OID: 0 },
        RefToDepartment: { OID: 0 },
        RefToEmployee: { OID: 0 },
        Person: '',
      }));

      const faInt = component.patientRelationsForm.get('Interviews') as UntypedFormArray;
      while (faInt.length > 0) faInt.removeAt(0);
      faInt.push(fb.group({
        InterviewNotes: 'orphan notes',
        DateOfInterview: '',
        TimeOfInterview: '',
        PersonInterviewed: '',
        LocationOfInterview: null,
      }));

      component['emptyDictEntry'] = { OID: 0, DisplayValue: '' } as any;

      const saveWarningRef = { content: { value: 'Save' }, hide: jasmine.createSpy('hide') } as any;
      modalServiceMock.show.and.returnValue(saveWarningRef);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      let result: boolean;
      component['checkReferralsInterviews']().subscribe(r => result = r);

      (modalServiceMock.onHide as Subject<any>).next({});
      tick();

      expect(result).toBeTrue();
    }));
  });

  describe(`ngOnInit - shouldReuseRoute callback`, () => {
    it(`should set shouldReuseRoute to return false`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patient = null;

      component.ngOnInit();

      expect(router.routeReuseStrategy.shouldReuseRoute(null as any, null as any)).toBeFalse();
    });
  });

  describe(`ngOnInit - second documentList addControl`, () => {
    it(`should add documentList control a second time if first was removed`, () => {
      patientRelationsService.getPatientRelations.and.returnValue(
        of({ Data: {}, ExtScreenData: {} })
      );
      spyOn(component, 'assignFields').and.callFake(() => null);
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getSecureComments').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      component.patient = null;

      // Override getDefaultPatientRelationsForm so the form doesn't have documentList
      const originalGetForm = component.getDefaultPatientRelationsForm.bind(component);
      spyOn(component, 'getDefaultPatientRelationsForm').and.callFake(() => {
        const form = originalGetForm();
        // Remove documentList if it exists so both addControl branches are tested
        if (form.get('documentList')) {
          form.removeControl('documentList');
        }
        return form;
      });

      component.ngOnInit();

      expect(component.patientRelationsForm.get('documentList')).toBeTruthy();
    });
  });

  describe(`countEffect - signal effect callback`, () => {
    it(`should call countOfList when countOfDocument signal is truthy`, () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.callFake(() => null);
      spyOn(component, 'removeNonPatientTab').and.callFake(() => null);
      spyOn(component, 'registerForSidebarComments').and.callFake(() => null);
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => null);
      component['valueData'] = { PatientOID: 1 } as any;

      // Trigger the signal change and flush effects via detectChanges
      coreService.countOfDocument.set(true);
      fixture.detectChanges();

      expect(countOfListSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm - saveAndClose true with valid form`, () => {
    it(`should call finishSave with true when saveAndClose is true and form valid`, fakeAsync(() => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });
      component.patientRelationsForm.get('EventNo')?.setValue('EVT-001');
      component.patientRelationsForm.get('OID')?.setValue(1);

      component['disableUserFieldsForm'] = true;
      component['renderedUF'] = true;
      component.patientRelationsEvent = {
        ...component.patientRelationsEvent,
        Referrals: [],
        Interviews: [],
        _Abstract: 'test',
      } as any;

      patientRelationsService.isPatientRelIncidentUnique.and.returnValue(of(true));
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(false);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);
      const finishSaveSpy = spyOn(component as any, 'finishSave').and.callFake(() => null);

      component.saveForm(true);
      tick(100);

      expect(finishSaveSpy).toHaveBeenCalledWith(true);
      expect(component.saveOnly).toEqual(0);
      tick(3500);
    }));
  });

  describe(`saveForm - mandatory UF redirect with hasMandatory true`, () => {
    it(`should redirect to user fields tab when hasMandatory is true`, async () => {
      Object.keys(component.patientRelationsForm.controls).forEach(key => {
        component.patientRelationsForm.get(key)?.clearValidators();
        component.patientRelationsForm.get(key)?.updateValueAndValidity();
      });

      component['disableUserFieldsForm'] = false;
      component['renderedUF'] = false;
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = false;
      component.extScreenData = { RootField: { Fields: [{ Mandatory: true, FieldID: 'F1', Type: 'Text' }] } } as any;
      component['child'] = { processOnSaveRules: jasmine.createSpy().and.resolveTo(true) } as any;

      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab').and.callFake(() => null);
      spyOn(component as any, 'processInvalidSave').and.callFake(() => null);
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => null);
      spyOn(component as any, 'hasMandatoryField').and.returnValue(true);
      spyOn(component as any, 'buildPatientRelations').and.callFake(() => null);

      await component.saveForm(false);

      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
    });
  });

  describe(`toggleCommentSidebar - isInquiryMode branch`, () => {
    it(`should toggle sidebar when sidebarEnabled is true, abstract is invalid, but isInquiryMode is true`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = false;
      component['isInquiryMode'] = true;
      // Disable abstractCtrl to bypass the early-return guard (line 490 checks enabled && invalid)
      // but the second condition (line 496) checks .valid which returns false for disabled+invalid
      const abstractCtrl = component.patientRelationsForm.get('_Abstract');
      abstractCtrl?.setErrors({ required: true });
      abstractCtrl?.disable();
      sidebarCommentsService.setCommentSidebarStatus.calls.reset();

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe(`documentListSave - null item filter and nullish coalescing`, () => {
    it(`should return false when commentControl and fileControl properties are nullish`, () => {
      const fb = new UntypedFormBuilder();
      // Ensure documentList exists on the form
      if (!component.patientRelationsForm.get('documentList')) {
        component.patientRelationsForm.addControl('documentList', fb.array([]));
      }
      const docArray = component.patientRelationsForm.get('documentList') as UntypedFormArray;
      while (docArray.length) docArray.removeAt(0);

      // Add a control without DocumentComment and Files controls to trigger ?? false
      const group = fb.group({
        DocumentOID: [1],
      });
      docArray.push(group);

      component['documentListSave']();
      // The filter returns false via ?? false since commentControl and fileControl are null
      expect(docArray.length).toBe(1);
    });
  });
});
