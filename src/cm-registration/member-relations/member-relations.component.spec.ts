import { DatePipe, Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  MemberRelTabHeaders,
  MemberRelationsStorageEntity,
  MemberRelationsTabs,
} from 'src/cm-model/member-relations';
import { MidasUser } from 'src/cm-model/user';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { MemberRelationsService } from 'src/cm-services/registration/member-relations.service';
import { MemberRelationsComponent } from './member-relations.component';

/** Container-level specs for Member Relations.  The scope here is the wiring the Alloy-tabs + User Fields work
 * added - tab selection, the deferred extended-screen render, the mandatory-User-Field save gate, the extended
 * screen reaching the save payload, and the storage round-trip.  The General tab's own behaviour is covered by
 * general/general.component.spec.ts.
 */
describe('MemberRelationsComponent', () => {
  let component: MemberRelationsComponent;
  let fixture: ComponentFixture<MemberRelationsComponent>;
  let memberRelationsService: jasmine.SpyObj<MemberRelationsService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let uiControlComponentService: jasmine.SpyObj<UIControlComponentService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let router: jasmine.SpyObj<Router>;

  const mockParamMap = {
    get: (key: string) => {
      const params = { FunctionCode: 'MRELE', EpisodeOID: '1', PatientOID: '1', EncounterOID: '1', UserOID: '1' };
      return params[key] || null;
    },
  };

  /** A minimal UserFieldsComponent stand-in.  Only the four members the container touches are needed. */
  function stubChild(overrides: Partial<Record<string, unknown>> = {}): UserFieldsComponent {
    return {
      theForm: component.memberRelationsForm,
      userFieldsData: () => ({ RootField: { Fields: [] }, Data: [] }),
      isUserFieldsInvalid: () => false,
      processOnSaveRules: () => Promise.resolve(true),
      ...overrides,
    } as unknown as UserFieldsComponent;
  }

  beforeEach(fakeAsync(() => {
    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['logout', 'isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      {
        cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('MRELE') },
        loggedIn: true,
        loggingOut: false,
      }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({
      AuthFunctions: [],
      Preferences: {},
      AuthFunctionsObj: {},
      WorklistFunctionsObj: {},
    } as unknown as MidasUser);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

    const patientService = jasmine.createSpyObj(
      'PatientService',
      ['getPatDemo', 'setPatient', 'clearPatient', 'calculateMidasAge', 'getPatient'],
      { expanded: false }
    );
    patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'test' } }));
    patientService.calculateMidasAge.and.returnValue('');

    memberRelationsService = jasmine.createSpyObj('MemberRelationsService', [
      'getMemberRelations',
      'setMemberRelations',
      'isEventNoUnique',
      'createEvent',
      'removeLock',
    ]);
    memberRelationsService.getMemberRelations.and.returnValue(of({ Data: {}, ExtScreenData: null }));
    memberRelationsService.setMemberRelations.and.returnValue(of(1));
    memberRelationsService.isEventNoUnique.and.returnValue(of(true));
    memberRelationsService.createEvent.and.returnValue(of('MR-001'));
    memberRelationsService.removeLock.and.stub();

    const dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictLookup', 'getDictionaries']);
    dictionaryService.getDictionaries.and.returnValue(of([]));

    router = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl', 'parseUrl', 'serializeUrl'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
      url: '',
    });

    const toastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);

    const coreService = jasmine.createSpyObj(
      'CoreService',
      ['getSecureComment', 'setCommonCodes', 'extendedScreenAppVarsGet', 'getFunctionDefn', 'documentCMDocListSet'],
      { countOfDocument: signal(false), listOfDocument: signal(null) }
    );
    coreService.getSecureComment.and.returnValue(of({ Secured: false }));
    coreService.extendedScreenAppVarsGet.and.returnValue(of(null));
    coreService.getFunctionDefn.and.returnValue(of(null));
    coreService.documentCMDocListSet.and.returnValue(of(null));

    rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'getInterQualValue',
      'processSetValueRules',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getOpenItems',
        'setItemIsDirty',
        'handleDirtyStatus',
        'updateOpenItem',
        'getStoredData',
        'saveDataToSessionStorage',
        'setStoredData',
        'setItemDescription',
        'removeItem',
        'getItem',
        'getItemIndexByProp',
        'getItemList',
        'getItemProp',
        'registerItem',
        'selectItem',
        'setItemKey',
        'setItemName',
        'setItemRoute',
        'markTraversal',
        'cameFromWorklist',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, loadAction: null }
    );
    openItemsService.getItem.and.returnValue({ componentKey: '', name: '', route: '' } as never);
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.cameFromWorklist.and.returnValue(false);

    const lockingService = jasmine.createSpyObj('LockingService', ['lockRecord', 'unlockRecord', 'removeLock']);
    lockingService.removeLock.and.stub();

    const accessLogService = jasmine.createSpyObj('AccessLogService', [
      'accessLogAdd',
      'setAccessLogAction',
      'addAuditLog',
    ]);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null });
    accessLogService.addAuditLog.and.returnValue(of(null));

    const spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    const helpService = jasmine.createSpyObj('HelpService', ['getHelpUrl', 'loadHelpDocument']);
    const location = jasmine.createSpyObj('Location', ['back', 'go']);

    const fieldRulesService = jasmine.createSpyObj(
      'FieldRulesService',
      ['getFieldRules', 'setUserFieldLoaded', 'setShowRules'],
      { showRules$: new BehaviorSubject(false), userFieldLoaded$: new BehaviorSubject(false) }
    );

    const loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });

    uiControlComponentService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList'], {
      GenericUF: new BehaviorSubject(null),
      saveOrTabDeferGeneric: new Subject(),
      formPatchCompleted: signal(false),
    });

    toastService = jasmine.createSpyObj('ToastNotificationService', [
      'showSuccess',
      'showError',
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      [
        'setCommentSidebarStatus',
        'setDocumentSidebarStatus',
        'getCommentSidebarStatus',
        'getDocumentSidebarStatus',
        'setCommentDetails',
        'getCommentDetails',
        'setDocumentDetails',
      ],
      { showCommentSidebar: new BehaviorSubject(false) }
    );
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

    const documentService = jasmine.createSpyObj('DocumentService', ['uiAllCMDocsLUSet', 'documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    const commonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', [
      'getMidasUser',
      'getModuleCPTCopyrightNotice',
    ]);
    commonPropertiesService.getMidasUser.and.returnValue({ AuthFunctions: [] });
    commonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    const modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });

    TestBed.configureTestingModule({
      declarations: [MemberRelationsComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: MemberRelationsService, useValue: memberRelationsService },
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
        ChangeDetectorRef,
        DatePipe,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(MemberRelationsComponent);
    component = fixture.componentInstance;
    component.patientOID = 1;
    component.episodeOID = 1;
    component.memberRelationsForm = component.getDefaultMemberRelationsForm();
    component.memberRelationsEvent = { OID: 1, PatientOID: 1, ExtScreenID: '67295.1' };
    component.child = stubChild();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should declare six tabs, with User Fields last', () => {
    expect(component.TAB_LENGTH).toEqual(6);
    expect(MemberRelationsTabs.UserFields).toEqual(5);
  });

  describe(`selectedTabWithInfo`, () => {
    it(`should convert the 0-based Alloy index to a 1-based selectedTabIndex`, () => {
      component.selectedTabWithInfo({ detail: { index: 1, name: MemberRelTabHeaders.Attribution } });

      expect(component.selectedTabIndex).toEqual(2);
      expect(component.activeTabHeading).toEqual(MemberRelTabHeaders.Attribution);
    });

    it(`should render the deferred User Fields tab the first time it is selected`, () => {
      component.renderedUF = false;
      const deferSpy = spyOn(uiControlComponentService.saveOrTabDeferGeneric, 'next').and.callThrough();

      component.selectedTabWithInfo({ detail: { index: 5, name: MemberRelTabHeaders.UserFields } });

      expect(component.selectedTabIndex).toEqual(6);
      expect(component.renderedUF).toEqual(true);
      expect(deferSpy).toHaveBeenCalledWith(false);
    });

    it(`should not render User Fields when another tab is selected`, () => {
      component.renderedUF = false;

      component.selectedTabWithInfo({ detail: { index: 0, name: MemberRelTabHeaders.General } });

      expect(component.renderedUF).toEqual(false);
    });
  });

  describe(`loadUFOnSelect`, () => {
    it(`should set renderedUF and build the event when an event is supplied`, () => {
      component.renderedUF = false;
      const buildSpy = spyOn(component as any, 'buildMemberRelations').and.callFake(() => null);

      component.loadUFOnSelect({ detail: { name: MemberRelTabHeaders.UserFields } });

      expect(component.renderedUF).toEqual(true);
      expect(buildSpy).toHaveBeenCalled();
    });

    it(`should do nothing when the event is null`, () => {
      component.renderedUF = false;

      component.loadUFOnSelect(null);

      expect(component.renderedUF).toEqual(false);
    });

    it(`should not rebuild once renderedUF is already true`, () => {
      component.renderedUF = true;
      const buildSpy = spyOn(component as any, 'buildMemberRelations');

      component.loadUFOnSelect({ detail: { name: MemberRelTabHeaders.UserFields } });

      expect(buildSpy).not.toHaveBeenCalled();
    });
  });

  describe(`hasMandatoryField`, () => {
    it(`should return false for null, undefined and empty field lists`, () => {
      expect(component.hasMandatoryField(null)).toEqual(false);
      expect(component.hasMandatoryField(undefined)).toEqual(false);
      expect(component.hasMandatoryField([])).toEqual(false);
    });

    it(`should return true when a mandatory field has no data row at all`, () => {
      component.extScreenData = { Data: [] };

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(true);
    });

    it(`should return true when a mandatory field's row is empty`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: '', LogicalValue: '' }] };

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(true);
    });

    it(`should return false when a mandatory field is filled in`, () => {
      component.extScreenData = { Data: [{ FieldID: 'F1', DisplayValue: 'a value' }] };

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Text' }])).toEqual(false);
    });

    it(`should treat '0' and an OID-0 object as empty for the dictionary-backed types`, () => {
      // The generated UserFormFieldData types LogicalValue as string, but a dictionary-backed field arrives as the
      // {OID, Name, Code} object at runtime - which is exactly the OID-0 case hasUserFieldValue() guards.
      component.extScreenData = {
        Data: [
          { FieldID: 'F1', LogicalValue: '0' },
          { FieldID: 'F2', LogicalValue: { OID: 0, Name: '' } as unknown as string },
        ],
      };

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F1', Type: 'Dict' }])).toEqual(true);
      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'F2', Type: 'Dict' }])).toEqual(true);
    });

    it(`should return true for a mandatory Grid with no child fields`, () => {
      component.extScreenData = { Data: [] };

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [] }])).toEqual(
        true
      );
    });

    it(`should return true for a mandatory Grid whose child rows are all empty`, () => {
      component.extScreenData = { Data: [{ FieldID: 'C1', DisplayValue: '' }] };
      const fields = [
        { Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'C1', Type: 'Text' }] },
      ];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false for a mandatory Grid that has a populated row`, () => {
      component.extScreenData = { Data: [{ FieldID: 'C1', DisplayValue: 'row value' }] };
      const fields = [
        { Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'C1', Type: 'Text' }] },
      ];

      expect(component.hasMandatoryField(fields)).toEqual(false);
    });

    it(`should recurse into a non-mandatory parent's children`, () => {
      component.extScreenData = { Data: [] };
      const fields = [{ Mandatory: false, FieldID: 'P1', Fields: [{ Mandatory: true, FieldID: 'C1' }] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });
  });

  describe(`navigateToUserFieldsTab (private)`, () => {
    it(`should select the last tab, flag it invalid and release the deferred render`, () => {
      component.renderedUF = false;
      const selectTabSpy = spyOn(component, 'selectTab').and.callFake(() => null);

      component['navigateToUserFieldsTab']();

      expect(selectTabSpy).toHaveBeenCalledWith(MemberRelationsTabs.UserFields);
      expect(component.selectedTabIndex).toEqual(6);
      expect(component.activeTabHeading).toEqual(MemberRelTabHeaders.UserFields);
      expect(component.invalidTabAndFields.get(MemberRelationsTabs.UserFields.toString())).toBeTruthy();
      expect(component.renderedUF).toEqual(true);
    });

    it(`should not throw when there is no rendered tabset to click`, () => {
      component.cmAlloyTabs = null;

      expect(() => component['navigateToUserFieldsTab']()).not.toThrow();
    });
  });

  describe(`updateMandatoryFlags (private)`, () => {
    it(`should derive hasMandatoryUserFields from the child's live data`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.child = stubChild();

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeDefined();
    });

    it(`should clear isInvalidUF when neither mandatory check trips`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.child = stubChild();
      component.hasMandatory = false;
      component.isInvalidUF = true;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toEqual(false);
      expect(component.isInvalidUF).toEqual(false);
    });

    it(`should not touch the flags when there is no extended screen`, () => {
      component.extScreenData = null;
      component.hasMandatoryUserFields = undefined;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeUndefined();
    });

    it(`should not touch the flags before the child exists`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.child = null;
      component.hasMandatoryUserFields = undefined;

      component['updateMandatoryFlags']();

      expect(component.hasMandatoryUserFields).toBeUndefined();
    });
  });

  describe(`setUserTabProfile`, () => {
    it(`should set every read-only flag, including User Fields, without an ngx-bootstrap tabset`, () => {
      component.formTabs = undefined;
      authenticationService.getUser.and.returnValue({
        AuthFunctionsObj: { MRELI: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);

      component.setUserTabProfile();

      expect(component.disableGeneralForm).toEqual(true);
      expect(component.disableUserFieldsForm).toEqual(true);
    });

    it(`should leave the flags editable when the entry code is granted`, () => {
      authenticationService.getUser.and.returnValue({
        AuthFunctionsObj: { MRELE: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);

      component.setUserTabProfile();

      expect(component.disableGeneralForm).toEqual(false);
      expect(component.disableUserFieldsForm).toEqual(false);
    });
  });

  describe(`saveForm - User Fields gating`, () => {
    let finishSaveSpy: jasmine.Spy;

    beforeEach(() => {
      // finishSave is stubbed for the whole block: it is exercised in its own describe, and letting it run here
      // would drag the document-list save (which needs a rendered child) into every gating assertion.
      finishSaveSpy = spyOn(component, 'finishSave').and.callFake(() => null);
    });

    /** Fills the four required General-tab controls so the main form itself is valid. */
    function makeMainFormValid() {
      component.memberRelationsForm.patchValue({
        DateReceived: '01/01/2020',
        DateOfEvent: '01/01/2020',
        EventNo: 'MR-001',
      });
    }

    it(`should abandon the save and hop to User Fields when a mandatory field is empty on an unrendered tab`, async () => {
      makeMainFormValid();
      component.renderedUF = false;
      component.disableUserFieldsForm = false;
      component.extScreenData = { RootField: { Fields: [{ Mandatory: true, FieldID: 'F1' }] }, Data: [] };
      spyOn(component, 'selectTab').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.isInvalidUF).toEqual(true);
      expect(component.activeTabHeading).toEqual(MemberRelTabHeaders.UserFields);
      expect(processInvalidSaveSpy).toHaveBeenCalled();
      // The save was abandoned before the payload was ever assembled.
      expect(finishSaveSpy).not.toHaveBeenCalled();
    });

    it(`should not abandon the save when the User Fields tab is read-only`, async () => {
      makeMainFormValid();
      component.renderedUF = false;
      component.disableUserFieldsForm = true;
      component.extScreenData = { RootField: { Fields: [{ Mandatory: true, FieldID: 'F1' }] }, Data: [] };
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.isInvalidUF).toEqual(false);
      expect(component.saveClicked).toEqual(true);
    });

    it(`should run setValue rules for an extended screen whose tab was never opened`, async () => {
      makeMainFormValid();
      component.renderedUF = false;
      component.child = null;
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(rulesService.processSetValueRules).toHaveBeenCalled();
    });

    it(`should block the save when the child's own form is invalid`, async () => {
      makeMainFormValid();
      component.renderedUF = true;
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      component.child = stubChild({ theForm: { valid: false } });
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(finishSaveSpy).not.toHaveBeenCalled();
    });

    it(`should block the save when an OnSave rule on the extended screen fails`, async () => {
      makeMainFormValid();
      component.renderedUF = true;
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      component.child = stubChild({ processOnSaveRules: () => Promise.resolve(false) });
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(finishSaveSpy).not.toHaveBeenCalled();
    });

    it(`should save an episode that has no extended screen at all`, async () => {
      makeMainFormValid();
      // No child rendered: the `this.child &&` guard is what keeps this save from being read as invalid.
      component.child = null;
      component.extScreenData = null;
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(finishSaveSpy).toHaveBeenCalled();
    });
  });

  describe(`saveForm - Comments sidebar validation gating`, () => {
    beforeEach(() => {
      spyOn(component, 'finishSave').and.callFake(() => null);
      component.memberRelationsForm.patchValue({
        DateReceived: '01/01/2020',
        DateOfEvent: '01/01/2020',
        EventNo: 'MR-001',
      });
      component.child = null;
      component.extScreenData = null;
    });

    it(`should block the save when the Comments sidebar field contains an invalid cache character`, async () => {
      component.memberRelationsForm.get('Comments').setValue('bad ^ comment');
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.memberRelationsForm.get('Comments').invalid).toEqual(true);
      expect(component.invalidTabAndFields.has('Comments')).toEqual(true);
      expect(processInvalidSaveSpy).toHaveBeenCalled();
    });

    it(`should not block the save when the Comments sidebar field is clean`, async () => {
      component.memberRelationsForm.get('Comments').setValue('a clean comment');
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.invalidTabAndFields.has('Comments')).toEqual(false);
    });
  });

  describe(`finishSave`, () => {
    beforeEach(() => {
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
    });

    it(`should post the child's live extended screen alongside the event`, () => {
      const live = { RootField: { Fields: [] }, Data: [{ FieldID: 'F1', DisplayValue: 'edited' }] };
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      component.child = stubChild({ userFieldsData: () => live });

      component.finishSave();

      expect(memberRelationsService.setMemberRelations).toHaveBeenCalledWith(component.memberRelationsEvent, live);
    });

    it(`should post null for ExtScreenData when there is no extended screen`, () => {
      component.child = null;
      component.extScreenData = {};

      component.finishSave();

      expect(memberRelationsService.setMemberRelations).toHaveBeenCalledWith(component.memberRelationsEvent, null);
    });

    it(`should mark the User Fields form pristine after a successful save`, () => {
      const markAsPristine = jasmine.createSpy('markAsPristine');
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      component.child = stubChild({ theForm: { markAsPristine, valid: true } });

      component.finishSave(false);

      expect(markAsPristine).toHaveBeenCalled();
    });

    it(`should toast an error and not clear the pill when the setter returns a negative OID`, () => {
      memberRelationsService.setMemberRelations.and.returnValue(of(-1));
      component.child = null;

      component.finishSave();

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe(`getDataToStore`, () => {
    beforeEach(() => {
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.storageKey = 'testKey';
    });

    it(`should store the tab selection and the extended-screen verdicts`, () => {
      component.selectedTab = MemberRelTabHeaders.UserFields;
      component.selectedTabIndex = 6;
      component.hasMandatory = true;
      component.isInvalidUF = true;
      component.hasMandatoryUserFields = true;
      const live = { RootField: { Fields: [] }, Data: [{ FieldID: 'F1', DisplayValue: 'edited' }] };
      component.child = stubChild({ userFieldsData: () => live });

      const stored = component['getDataToStore']();

      expect(stored.selectedTab).toEqual(MemberRelTabHeaders.UserFields);
      expect(stored.selectedTabIndex).toEqual(6);
      // The child's copy is what gets stored, so unsaved User Field edits survive a pill switch.
      expect(stored.extScreenData).toEqual(live);
      expect(stored.hasMandatoryField).toEqual(true);
      expect(stored.isInvalidUf).toEqual(true);
      expect(stored.hasMandatoryUserFieldsRules).toEqual(true);
    });

    it(`should fall back to its own copy when the tab has never rendered`, () => {
      component.child = null;
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };

      const stored = component['getDataToStore']();

      expect(stored.extScreenData).toEqual(component.extScreenData);
    });
  });

  describe(`initializePageTracking - pill restore`, () => {
    it(`should restore the tab selection and the extended screen from storage`, () => {
      const storedExtScreen = { RootField: { Fields: [] }, Data: [{ FieldID: 'F1', DisplayValue: 'restored' }] };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        isInquiryMode: false,
        patientOID: 1,
        episodeOID: 1,
        memberRelations: { OID: 1 },
        invalidTabAndFields: new Map(),
        selectedTab: MemberRelTabHeaders.UserFields,
        selectedTabIndex: 6,
        extScreenData: storedExtScreen,
        hasMandatoryField: true,
        isInvalidUf: true,
        hasMandatoryUserFieldsRules: true,
      } as MemberRelationsStorageEntity);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(component.selectedTab).toEqual(MemberRelTabHeaders.UserFields);
      expect(component.selectedTabIndex).toEqual(6);
      expect(component.extScreenData).toEqual(storedExtScreen);
      expect(component.hasMandatory).toEqual(true);
      expect(component.isInvalidUF).toEqual(true);
      expect(component.hasMandatoryUserFields).toEqual(true);
    });

    it(`should default selectedTabIndex to the first tab when storage has none`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        invalidTabAndFields: new Map(),
        selectedTabIndex: 0,
      } as MemberRelationsStorageEntity);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(component.selectedTabIndex).toEqual(1);
      expect(component.extScreenData).toEqual({});
    });
  });

  describe(`validateForm`, () => {
    it(`should record the document choice and trigger the save`, () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelectied).toEqual('singleDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });
  });
});
