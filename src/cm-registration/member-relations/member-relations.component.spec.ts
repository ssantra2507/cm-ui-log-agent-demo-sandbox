import { DatePipe, Location } from '@angular/common';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { AccessLogAction } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { MemberRelTabHeaders, MemberRelationsStorageEntity, MemberRelationsTabs } from 'src/cm-model/member-relations';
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
  let patientService: jasmine.SpyObj<PatientService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let documentService: jasmine.SpyObj<DocumentService>;
  let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;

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

    patientService = jasmine.createSpyObj(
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

    coreService = jasmine.createSpyObj(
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
      { pillCloseEvent: new Subject(), accessArray: [], cmItemList: { OpenItems: [] }, pendingCancelPillIndex: null }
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

    sidebarCommentsService = jasmine.createSpyObj(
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

    documentService = jasmine.createSpyObj('DocumentService', ['uiAllCMDocsLUSet', 'documentCount']);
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

  describe('afterUserFieldsLoaded — single-spread referralsExpandedRows fix', () => {
    beforeEach(() => {
      // Seed stored expanded-row state for all three referral grids.
      component.referralsExpandedRows = {
        DepartmentReferrals: { ID: 1, Status: true },
        AgencyReferrals: { ID: 2, Status: false },
        ProviderReferrals: { ID: -1, Status: false },
      };
      // Ensure the event carries empty referral arrays so the grow-loop is a no-op.
      component.memberRelationsEvent = {
        ...component.memberRelationsEvent,
        DepartmentReferrals: [],
        AgencyReferrals: [],
        ProviderReferrals: [],
        fixedRowReferrals: [],
      } as any;
      // Suppress side-effects (model build, patchValue) that are not under test here.
      spyOn<any>(component, 'setMemberRelations').and.stub();
    });

    it('should produce a new referralsExpandedRows object reference after loading', () => {
      const originalRef = component.referralsExpandedRows;

      component['afterUserFieldsLoaded']();

      expect(component.referralsExpandedRows).not.toBe(originalRef);
    });

    it('should give each tab entry a new object reference so Angular detects the change', () => {
      const origDept = component.referralsExpandedRows['DepartmentReferrals'];
      const origAgency = component.referralsExpandedRows['AgencyReferrals'];
      const origProvider = component.referralsExpandedRows['ProviderReferrals'];

      component['afterUserFieldsLoaded']();

      expect(component.referralsExpandedRows['DepartmentReferrals']).not.toBe(origDept);
      expect(component.referralsExpandedRows['AgencyReferrals']).not.toBe(origAgency);
      expect(component.referralsExpandedRows['ProviderReferrals']).not.toBe(origProvider);
    });

    it('should preserve the stored ID and Status values after spreading', () => {
      component['afterUserFieldsLoaded']();

      expect(component.referralsExpandedRows['DepartmentReferrals']).toEqual({ ID: 1, Status: true });
      expect(component.referralsExpandedRows['AgencyReferrals']).toEqual({ ID: 2, Status: false });
      expect(component.referralsExpandedRows['ProviderReferrals']).toEqual({ ID: -1, Status: false });
    });

    it('should include all three tab entries in the final object', () => {
      component['afterUserFieldsLoaded']();

      expect(component.referralsExpandedRows['DepartmentReferrals']).toBeDefined();
      expect(component.referralsExpandedRows['AgencyReferrals']).toBeDefined();
      expect(component.referralsExpandedRows['ProviderReferrals']).toBeDefined();
    });

    it('should write referralsExpandedRows exactly once (single spread, not N per-iteration spreads)', () => {
      let writeCount = 0;
      const original = component.referralsExpandedRows;
      Object.defineProperty(component, 'referralsExpandedRows', {
        get: () => original,
        set: () => {
          writeCount++;
        },
        configurable: true,
      });

      component['afterUserFieldsLoaded']();

      expect(writeCount).toBe(1);
    });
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

    it(`should emit next(true) and skip buildMemberRelations on a pill restore where UF was previously rendered`, () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      const buildSpy = spyOn(component as any, 'buildMemberRelations');
      const deferSpy = spyOn(uiControlComponentService.saveOrTabDeferGeneric, 'next').and.callThrough();

      component.loadUFOnSelect({ detail: { name: MemberRelTabHeaders.UserFields } });

      expect(buildSpy).not.toHaveBeenCalled();
      expect(deferSpy).toHaveBeenCalledWith(true);
    });

    it(`should not emit the restore signal when storedRenderedUf is false`, () => {
      component.renderedUF = true;
      component.storedRenderedUf = false;
      const deferSpy = spyOn(uiControlComponentService.saveOrTabDeferGeneric, 'next').and.callThrough();

      component.loadUFOnSelect({ detail: { name: MemberRelTabHeaders.UserFields } });

      expect(deferSpy).not.toHaveBeenCalled();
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

      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [] }])).toEqual(true);
    });

    it(`should return true for a mandatory Grid whose child rows are all empty`, () => {
      component.extScreenData = { Data: [{ FieldID: 'C1', DisplayValue: '' }] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'C1', Type: 'Text' }] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should return false for a mandatory Grid that has a populated row`, () => {
      component.extScreenData = { Data: [{ FieldID: 'C1', DisplayValue: 'row value' }] };
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'C1', Type: 'Text' }] }];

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
      // finishSave() with no argument defaults saveAndClose to false, so saveOnly (the third arg) is 1 - there
      // is no SaveOnly flag on MemberRelSet (D-10) and setMemberRelations() always takes exactly this shape.
      const live = { RootField: { Fields: [] }, Data: [{ FieldID: 'F1', DisplayValue: 'edited' }] };
      component.extScreenData = { RootField: { Fields: [] }, Data: [] };
      component.child = stubChild({ userFieldsData: () => live });

      component.finishSave();

      expect(memberRelationsService.setMemberRelations).toHaveBeenCalledWith(component.memberRelationsEvent, live, 1);
    });

    it(`should post null for ExtScreenData when there is no extended screen`, () => {
      component.child = null;
      component.extScreenData = {};

      component.finishSave();

      expect(memberRelationsService.setMemberRelations).toHaveBeenCalledWith(component.memberRelationsEvent, null, 1);
    });

    it(`should strip secure-comment markers from the posted ExtScreenData but keep them on the component`, () => {
      const live = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      };
      component.extScreenData = live;
      component.child = stubChild({ userFieldsData: () => live });

      component.finishSave();

      const sentExt = memberRelationsService.setMemberRelations.calls.mostRecent().args[1] as any;
      expect(sentExt.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(sentExt.Data[1].DisplayValue).toBe('plain');
      expect(component.extScreenData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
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

    /** AB#1743521 - cm-app-grid's row-detail header reads `isNew` off the row's own FormGroup to pick
     * "Add ..." vs. "Edit ..." (grid.component.html:263-273). Once a referral row is durably saved it must
     * flip to false, mirroring AvoidableDeniedComponent.isNewValueUpdate()/isNewValueChange().
     */
    describe(`resetIsNewFlags (AB#1743521 - row header stuck on "Add ..." after save)`, () => {
      /** `populated` true fills in a real Person value, matching the ADO repro ("Add a row to grid with
       * SOME DATA"); false leaves every field blank/emptyDictEntry, matching a row an "Add" was opened for
       * and abandoned untouched - the case isEmpty() (and cleanUpForm()) treats as never actually saved.
       */
      function draftRow(prefix: string, keyField: string, isNew: boolean, populated: boolean) {
        return component['fb'].group({
          FieldID: [0],
          isNew: [isNew],
          [keyField]: [component.emptyDictEntry],
          [`${prefix}Person`]: [populated ? 'Jane' : ''],
          [`${prefix}DateReferred`]: [''],
          [`${prefix}DateResponseExpected`]: [''],
          [`${prefix}DateResponseReceived`]: [''],
          [`${prefix}Reason`]: [''],
          [`${prefix}Comments`]: [''],
          [`${prefix}Action`]: [''],
          [`${prefix}Disposition`]: [component.emptyDictEntry],
        });
      }

      it(`should clear isNew on a Department referral row once the save succeeds`, () => {
        (component.referralsArray('DepartmentReferrals') as any).push(draftRow('RefDept', 'RefDepartment', true, true));

        component.finishSave();

        expect(component.referralsArray('DepartmentReferrals').at(0).get('isNew').value).toEqual(false);
      });

      it(`should clear isNew on Agency and Provider referral rows too, in the same save`, () => {
        (component.referralsArray('AgencyReferrals') as any).push(draftRow('RefAgency', 'RefAgency', true, true));
        (component.referralsArray('ProviderReferrals') as any).push(draftRow('RefProv', 'RefProvider', true, true));

        component.finishSave();

        expect(component.referralsArray('AgencyReferrals').at(0).get('isNew').value).toEqual(false);
        expect(component.referralsArray('ProviderReferrals').at(0).get('isNew').value).toEqual(false);
      });

      it(`should leave an already-saved row's isNew (false) untouched`, () => {
        (component.referralsArray('DepartmentReferrals') as any).push(
          draftRow('RefDept', 'RefDepartment', false, true)
        );

        component.finishSave();

        expect(component.referralsArray('DepartmentReferrals').at(0).get('isNew').value).toEqual(false);
      });

      it(`should not reset isNew when the save fails (negative OID)`, () => {
        memberRelationsService.setMemberRelations.and.returnValue(of(-1));
        (component.referralsArray('DepartmentReferrals') as any).push(draftRow('RefDept', 'RefDepartment', true, true));

        component.finishSave();

        expect(component.referralsArray('DepartmentReferrals').at(0).get('isNew').value).toEqual(true);
      });

      it(`should reset isNew on the Generate-Documents early-return success path too`, () => {
        component.moduleInfo = {} as any;
        component.documentGenerateSelectied = 'singleDocument';
        component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('loadSingleDocument') } as any;
        (component.referralsArray('DepartmentReferrals') as any).push(draftRow('RefDept', 'RefDepartment', true, true));

        component.finishSave();

        expect(component.referralsArray('DepartmentReferrals').at(0).get('isNew').value).toEqual(false);
      });

      it(`should leave isNew true on a blank "Add ..." row that was opened and never filled in`, () => {
        // No data was ever entered, so cleanUpForm() drops this row from the payload as empty - it was never
        // actually saved, so its header must keep reading "Add ..." rather than flipping to "Edit ...".
        (component.referralsArray('DepartmentReferrals') as any).push(
          draftRow('RefDept', 'RefDepartment', true, false)
        );

        component.finishSave();

        expect(component.referralsArray('DepartmentReferrals').at(0).get('isNew').value).toEqual(true);
      });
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

    it(`should store renderedUF as userfieldsClicked so a pill restore can pre-set renderedUF`, () => {
      component.renderedUF = true;
      component.child = null;

      const stored = component['getDataToStore']();

      expect(stored.userfieldsClicked).toEqual(true);
    });

    it(`should store userfieldsClicked as false when UF tab was never visited`, () => {
      component.renderedUF = false;
      component.child = null;

      const stored = component['getDataToStore']();

      expect(stored.userfieldsClicked).toEqual(false);
    });
  });

  describe(`getDataToStore - draft referral rows survive the snapshot (Add Department/Agency/Provider bug)`, () => {
    beforeEach(() => {
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      component.storageKey = 'testKey';
    });

    /** The shape cm-app-grid's "Add <tab>" pushes before anything is picked: the key dictionary still holds the
     * empty entry, so isEmpty() (and therefore cleanUpForm()) would treat the whole row as blank - which used to
     * mean it, and the expanded-row state pointing at its position, vanished on a pill/tab navigate-away-and-back.
     */
    function draftRow(prefix: string, keyField: string) {
      return component['fb'].group({
        FieldID: [0],
        isNew: [true],
        [keyField]: [component.emptyDictEntry],
        [`${prefix}Person`]: [''],
        [`${prefix}DateReferred`]: [''],
        [`${prefix}DateResponseExpected`]: [''],
        [`${prefix}DateResponseReceived`]: [''],
        [`${prefix}Reason`]: [''],
        [`${prefix}Comments`]: [''],
        [`${prefix}Action`]: [''],
        [`${prefix}Disposition`]: [component.emptyDictEntry],
      });
    }

    it(`should keep an unpicked "Add Department" row in the stored snapshot rather than dropping it as empty`, () => {
      (component.referralsArray('DepartmentReferrals') as any).push(draftRow('RefDept', 'RefDepartment'));

      const stored = component['getDataToStore']();

      const rows = (stored.memberRelations as any).DepartmentReferrals;
      expect(rows.length).toEqual(1);
      expect(rows[0].FieldID).toEqual(0);
      expect(rows[0].isNew).toEqual(true);
    });

    it(`should do the same for an unpicked "Add agency" and "Add provider" row`, () => {
      (component.referralsArray('AgencyReferrals') as any).push(draftRow('RefAgency', 'RefAgency'));
      (component.referralsArray('ProviderReferrals') as any).push(draftRow('RefProv', 'RefProvider'));

      const stored = component['getDataToStore']();

      expect((stored.memberRelations as any).AgencyReferrals.length).toEqual(1);
      expect((stored.memberRelations as any).ProviderReferrals.length).toEqual(1);
    });

    it(`should still carry a populated row's real edits through the snapshot, not just an empty draft`, () => {
      const row = draftRow('RefDept', 'RefDepartment');
      row.patchValue({ RefDepartment: { OID: 7, Name: 'Cardiology', Code: '' }, RefDeptPerson: 'Jane' });
      (component.referralsArray('DepartmentReferrals') as any).push(row);

      const stored = component['getDataToStore']();

      const stored0 = (stored.memberRelations as any).DepartmentReferrals[0];
      expect(stored0.RefDepartment).toEqual({ OID: 7, Name: 'Cardiology', Code: '' });
      expect(stored0.RefDeptPerson).toEqual('Jane');
    });

    it(`should default a grid referral tab to an empty array when its FormArray is missing`, () => {
      component.memberRelationsForm.removeControl('DepartmentReferrals');

      const stored = component['getDataToStore']();

      expect((stored.memberRelations as any).DepartmentReferrals).toEqual([]);
    });

    it(`should capture that the currently-expanded row was touched, for a pill restore to re-apply`, () => {
      const row = draftRow('RefDept', 'RefDepartment');
      (component.referralsArray('DepartmentReferrals') as any).push(row);
      component.referralsExpandedRows.DepartmentReferrals = { ID: 0, Status: true };
      row.get('RefDeptPerson').markAsTouched();

      const stored = component['getDataToStore']();

      expect(component.referralsTouchedRows.DepartmentReferrals).toEqual(true);
      expect(stored.referralsTouchedRows.DepartmentReferrals).toEqual(true);
    });

    it(`should not report a row touched when no row is expanded on that tab`, () => {
      const row = draftRow('RefDept', 'RefDepartment');
      (component.referralsArray('DepartmentReferrals') as any).push(row);
      component.referralsExpandedRows.DepartmentReferrals = { ID: -1, Status: false };
      row.get('RefDeptPerson').markAsTouched();

      component['getDataToStore']();

      expect(component.referralsTouchedRows.DepartmentReferrals).toEqual(false);
    });

    it(`should not report a row touched when the expanded row was never interacted with`, () => {
      (component.referralsArray('DepartmentReferrals') as any).push(draftRow('RefDept', 'RefDepartment'));
      component.referralsExpandedRows.DepartmentReferrals = { ID: 0, Status: true };

      component['getDataToStore']();

      expect(component.referralsTouchedRows.DepartmentReferrals).toEqual(false);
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

    it(`should restore storedRenderedUf and pre-set renderedUF when UF was rendered in the previous session`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        invalidTabAndFields: new Map(),
        selectedTab: MemberRelTabHeaders.UserFields,
        selectedTabIndex: 6,
        userfieldsClicked: true,
      } as MemberRelationsStorageEntity);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(component.storedRenderedUf).toEqual(true);
      // renderedUF pre-set to true so setActiveTab()'s programmatic click lands in the else-if
      // branch of loadUFOnSelect instead of calling buildMemberRelations() on an empty form.
      expect(component.renderedUF).toEqual(true);
    });

    it(`should leave renderedUF false when UF was not rendered in the previous session`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        invalidTabAndFields: new Map(),
        userfieldsClicked: false,
      } as MemberRelationsStorageEntity);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(component.storedRenderedUf).toEqual(false);
      expect(component.renderedUF).toEqual(false);
    });

    it(`should restore referralsTouchedRows from storage, defaulting a tab storage has none for`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        invalidTabAndFields: new Map(),
        referralsExpandedRows: { DepartmentReferrals: { ID: 0, Status: true } },
        referralsTouchedRows: { DepartmentReferrals: true },
      } as unknown as MemberRelationsStorageEntity);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(component.referralsTouchedRows.DepartmentReferrals).toEqual(true);
      expect(component.referralsTouchedRows.AgencyReferrals).toEqual(false);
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

  describe(`gridReferralTabs / fixedRowReferralTabs`, () => {
    // All three referral tabs are on cm-app-grid, so the fixed-row complement is empty.
    it(`should return all three referral tabs as grid tabs`, () => {
      expect(component.gridReferralTabs.map((t) => t.arrayName)).toEqual([
        'DepartmentReferrals',
        'AgencyReferrals',
        'ProviderReferrals',
      ]);
    });

    it(`should return an empty fixed-row complement`, () => {
      expect(component.fixedRowReferralTabs).toEqual([]);
    });
  });

  describe(`referralsArray`, () => {
    it(`should return the FormArray for a referral tab by name`, () => {
      expect(component.referralsArray('DepartmentReferrals')).toBe(
        component.memberRelationsForm.get('DepartmentReferrals') as any
      );
    });

    it(`should return undefined when the form has not been built`, () => {
      component.memberRelationsForm = null;

      expect(component.referralsArray('DepartmentReferrals')).toBeUndefined();
    });
  });

  describe(`secureReasonFor / secureCommentsFor`, () => {
    beforeEach(() => {
      component.secureDeptReason = true;
      component.secureAgencyReason = false;
      component.secureProvReason = true;
      component.secureDeptComments = false;
      component.secureAgencyComments = true;
      component.secureProvComments = false;
    });

    it(`should return the Department flags for DepartmentReferrals`, () => {
      expect(component.secureReasonFor('DepartmentReferrals')).toEqual(true);
      expect(component.secureCommentsFor('DepartmentReferrals')).toEqual(false);
    });

    it(`should return the Agency flags for AgencyReferrals`, () => {
      expect(component.secureReasonFor('AgencyReferrals')).toEqual(false);
      expect(component.secureCommentsFor('AgencyReferrals')).toEqual(true);
    });

    it(`should fall through to the Provider flags for any other arrayName`, () => {
      expect(component.secureReasonFor('ProviderReferrals')).toEqual(true);
      expect(component.secureCommentsFor('ProviderReferrals')).toEqual(false);
    });
  });

  describe(`referralsRowExpanded / referralsExpandedRow`, () => {
    it(`should store the expanded row reported for a tab`, () => {
      component.referralsRowExpanded('DepartmentReferrals', { ID: 3, Status: true });

      expect(component.referralsExpandedRow('DepartmentReferrals')).toEqual({ ID: 3, Status: true });
    });

    it(`should ignore a falsy expanded row`, () => {
      component.referralsExpandedRows.AgencyReferrals = { ID: 7, Status: true };

      component.referralsRowExpanded('AgencyReferrals', null);

      expect(component.referralsExpandedRow('AgencyReferrals')).toEqual({ ID: 7, Status: true });
    });

    it(`should default an unknown tab to the collapsed sentinel`, () => {
      expect(component.referralsExpandedRow('NoSuchTab')).toEqual({ ID: -1, Status: false });
    });
  });

  describe(`resetFormArrays (protected)`, () => {
    it(`should reset every grid referral tab to an empty FormArray`, () => {
      (component.referralsArray('DepartmentReferrals') as any).push(new UntypedFormControl('row'));

      component['resetFormArrays']();

      expect(component.referralsArray('DepartmentReferrals').length).toEqual(0);
      expect(component.referralsArray('AgencyReferrals').length).toEqual(0);
      expect(component.referralsArray('ProviderReferrals').length).toEqual(0);
    });

    it(`should reset the attribution and event-type arrays too`, () => {
      component['resetFormArrays']();

      expect(component.memberRelationsForm.get('EventTypes').value.length).toEqual(0);
      expect(component.memberRelationsForm.get('AttributionDepartments').value.length).toEqual(0);
    });
  });

  describe(`buildReferralGroup (private, via getDefaultMemberRelationsForm / addNewReferralRow)`, () => {
    // addNewReferralRow subscribes to the shared CmCaseManagementService bus and routes the new row by pTableId -
    // exercised indirectly here since buildReferralGroup itself is private.
    it(`should stamp FieldID and isNew on a row cm-app-grid asks for, routed to the matching tab only`, () => {
      const newRowSubject = new Subject<{ length: number; pTableId: string }>();
      const cmCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow']);
      cmCaseManagementService.getNewRow.and.returnValue(newRowSubject.asObservable());
      component['cmCaseManagementService'] = cmCaseManagementService;
      component['addNewReferralRow']();

      newRowSubject.next({ length: 0, pTableId: 'AgencyReferrals' });

      expect(component.referralsArray('AgencyReferrals').length).toEqual(1);
      expect(component.referralsArray('DepartmentReferrals').length).toEqual(0);
      const row = component.referralsArray('AgencyReferrals').at(0).value;
      expect(row.FieldID).toEqual(0);
      expect(row.isNew).toEqual(true);
    });

    it(`should ignore a row request for a tab that is not on cm-app-grid`, () => {
      const newRowSubject = new Subject<{ length: number; pTableId: string }>();
      const cmCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow']);
      cmCaseManagementService.getNewRow.and.returnValue(newRowSubject.asObservable());
      component['cmCaseManagementService'] = cmCaseManagementService;
      component['addNewReferralRow']();

      expect(() => newRowSubject.next({ length: 0, pTableId: 'NoSuchTab' })).not.toThrow();
      expect(component.referralsArray('DepartmentReferrals').length).toEqual(0);
    });
  });

  describe(`setMemberRelations (private, via afterUserFieldsLoaded)`, () => {
    it(`should default every collection the API may omit`, () => {
      component.memberRelationsEvent = { OID: 0, PatientOID: 1 } as any;
      component.extScreenData = { RootField: { Fields: [] } };

      component['afterUserFieldsLoaded']();

      expect(component.memberRelationsModel.EventTypes).toEqual([]);
      expect(component.memberRelationsModel.AttributionDepartments).toEqual([]);
      expect(component.memberRelationsModel.DepartmentReferrals).toEqual([]);
      expect(component.memberRelationsModel.AgencyReferrals).toEqual([]);
      expect(component.memberRelationsModel.ProviderReferrals).toEqual([]);
    });

    it(`should default missing row fields on a loaded referral row without dropping real values`, () => {
      component.memberRelationsEvent = {
        OID: 0,
        PatientOID: 1,
        DepartmentReferrals: [{ RefDeptPerson: 'Jane' }],
      } as any;
      component.extScreenData = { RootField: { Fields: [] } };

      component['afterUserFieldsLoaded']();

      const row = component.memberRelationsModel.DepartmentReferrals[0] as any;
      expect(row.RefDeptPerson).toEqual('Jane');
      expect(row.RefDepartment).toEqual(component.emptyDictEntry);
      expect(row.RefDeptDisposition).toEqual(component.emptyDictEntry);
      expect(row.RefDeptReason).toBeNull();
    });
  });

  describe(`afterUserFieldsLoaded (protected)`, () => {
    beforeEach(() => {
      component.extScreenData = { RootField: { Fields: [] } };
    });

    it(`should grow a referral array to match the loaded rows and stamp FieldID/isNew`, () => {
      component.memberRelationsEvent = {
        OID: 5,
        PatientOID: 1,
        DepartmentReferrals: [{ RefDeptPerson: 'A' }, { RefDeptPerson: 'B' }],
      } as any;

      component['afterUserFieldsLoaded']();

      const fa = component.referralsArray('DepartmentReferrals');
      expect(fa.length).toEqual(2);
      expect(fa.at(0).value.FieldID).toEqual(0);
      // buildReferralGroup() defaults isNew to '' (falsy) when isNew is not explicitly passed - a loaded row is
      // never "new", so the expansion header falls through to "Edit entry" either way.
      expect(fa.at(0).value.isNew).toBeFalsy();
      expect(fa.at(1).value.FieldID).toEqual(1);
    });

    it(`should leave an array with no loaded rows empty`, () => {
      component.memberRelationsEvent = { OID: 0, PatientOID: 1 } as any;

      component['afterUserFieldsLoaded']();

      expect(component.referralsArray('DepartmentReferrals').length).toEqual(0);
    });

    // clearEmptyRows() only has something to clear when the array already carries a placeholder row before the
    // load - which happens on a page refresh (resetFormArrays() ran first) rather than the first-ever load, where
    // the array starts genuinely empty.
    it(`should clear a pre-existing placeholder row before growing the array to the loaded rows`, () => {
      (component.referralsArray('DepartmentReferrals') as any).push(new UntypedFormControl('placeholder'));
      component.memberRelationsEvent = {
        OID: 5,
        PatientOID: 1,
        DepartmentReferrals: [{ RefDeptPerson: 'A' }],
      } as any;

      component['afterUserFieldsLoaded']();

      const fa = component.referralsArray('DepartmentReferrals');
      expect(fa.length).toEqual(1);
      expect(fa.at(0).value.RefDeptPerson).toEqual('A');
    });

    // The fix for the pill-restore expand/collapse bug: after rows are grown, each grid tab's stored slot is
    // replaced with a fresh object so the [expandedRowIndex] binding sees a new reference and cm-app-grid's
    // ngOnChanges re-runs rowExpand now that the FormArray actually has rows to expand.
    it(`should replace each grid tab's stored expanded-row object with a new reference`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1, DepartmentReferrals: [{ RefDeptPerson: 'A' }] } as any;
      const before = component.referralsExpandedRows.DepartmentReferrals;
      component.referralsExpandedRows.DepartmentReferrals = { ID: 0, Status: true };
      const beforeInner = component.referralsExpandedRows.DepartmentReferrals;

      component['afterUserFieldsLoaded']();

      expect(component.referralsExpandedRows.DepartmentReferrals).not.toBe(beforeInner);
      expect(component.referralsExpandedRows.DepartmentReferrals).toEqual({ ID: 0, Status: true });
      expect(component.referralsExpandedRows as unknown).not.toBe(before as unknown);
    });

    it(`should re-mark the restored expanded row's controls touched when it was touched before leaving`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1, DepartmentReferrals: [{ RefDeptPerson: 'A' }] } as any;
      component.referralsExpandedRows.DepartmentReferrals = { ID: 0, Status: true };
      component.referralsTouchedRows.DepartmentReferrals = true;

      component['afterUserFieldsLoaded']();

      const row = component.referralsArray('DepartmentReferrals').at(0);
      expect(row.touched).toEqual(true);
      expect(row.get('RefDeptPerson').touched).toEqual(true);
    });

    it(`should leave the restored row untouched when it was never touched before leaving`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1, DepartmentReferrals: [{ RefDeptPerson: 'A' }] } as any;
      component.referralsExpandedRows.DepartmentReferrals = { ID: 0, Status: true };
      component.referralsTouchedRows.DepartmentReferrals = false;

      component['afterUserFieldsLoaded']();

      expect(component.referralsArray('DepartmentReferrals').at(0).touched).toEqual(false);
    });

    it(`should disable EventNo once the episode already exists`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;

      component['afterUserFieldsLoaded']();

      expect(component.memberRelationsForm.get('EventNo').disabled).toEqual(true);
    });

    it(`should leave EventNo enabled for a brand-new episode`, () => {
      component.memberRelationsEvent = { OID: 0, PatientOID: 1 } as any;

      component['afterUserFieldsLoaded']();

      expect(component.memberRelationsForm.get('EventNo').disabled).toEqual(false);
    });

    it(`should log access for a loaded episode that is not from storage`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(accessLogSpy).toHaveBeenCalled();
    });

    it(`should not log access when restoring from storage`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    it(`should log access for a brand-new episode when not from storage`, () => {
      component.memberRelationsEvent = { OID: 0, PatientOID: 1 } as any;
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      // Member Relations explicitly logs access for both new and existing episodes (unlike other modules)
      // per the comment in afterUserFieldsLoaded: "needs the open of a blank New Event form itself in the audit trail"
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Access,
        component.accessLog,
        component.functionCode,
        component.memberRelationsEvent
      );
    });
  });

  describe(`stripSecureCommentMarkers (private, via saveForm)`, () => {
    // The marker is charCode(4); asserted by length/substr rather than printing the raw character, since an
    // unprintable control character in a Jasmine failure message crashes the JUnit XML reporter for the whole run.
    it(`should strip the leading secure marker from Comments`, async () => {
      // buildMemberRelations() runs first and spreads the form's own raw value over memberRelationsEvent, so the
      // marked string has to be set on the form control itself - setting it directly on memberRelationsEvent
      // would just be overwritten by the (empty) form value before stripSecureCommentMarkers ever sees it. The
      // per-referral-row stripping runs through the exact same strip() closure, so this exercises the same code.
      const marked = (s: string) => String.fromCharCode(4) + s;
      component.memberRelationsForm.patchValue({
        DateReceived: '01/01/2020',
        DateOfEvent: '01/01/2020',
        Comments: marked('secret note'),
      });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.memberRelationsEvent.Comments.charCodeAt(0)).not.toEqual(4);
      expect(component.memberRelationsEvent.Comments.length).toEqual('secret note'.length);
    });

    it(`should strip the leading secure marker from a referral row's Reason and Comments`, async () => {
      const marked = (s: string) => String.fromCharCode(4) + s;
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      (component.referralsArray('DepartmentReferrals') as any).push(
        component['fb'].group({
          FieldID: [0],
          isNew: [false],
          RefDepartment: [{ OID: 1, Name: 'Cardiology', Code: '' }],
          RefDeptPerson: [''],
          RefDeptDateReferred: [''],
          RefDeptDateResponseExpected: [''],
          RefDeptDateResponseReceived: [''],
          RefDeptReason: [marked('reason text')],
          RefDeptComments: [marked('comment text')],
          RefDeptAction: [''],
          RefDeptDisposition: [{ OID: 0, Name: '', Code: '' }],
        })
      );
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      const row = (component.memberRelationsEvent.DepartmentReferrals as any[])[0];
      expect(row.RefDeptReason.charCodeAt(0)).not.toEqual(4);
      expect(row.RefDeptComments.charCodeAt(0)).not.toEqual(4);
      expect(row.RefDeptReason.length).toEqual('reason text'.length);
      expect(row.RefDeptComments.length).toEqual('comment text'.length);
    });

    it(`should leave an unmarked value unchanged`, async () => {
      component.memberRelationsForm.patchValue({
        DateReceived: '01/01/2020',
        DateOfEvent: '01/01/2020',
        Comments: 'plain text',
      });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.memberRelationsEvent.Comments).toEqual('plain text');
    });

    it(`should tolerate a referral tab with no rows at all`, async () => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await expectAsync(component.saveForm()).not.toBeRejected();
    });
  });

  describe(`cleanUpForm (protected)`, () => {
    it(`should drop wholly empty rows from every referral array and the attribution arrays`, () => {
      component.memberRelationsEvent = {
        OID: 1,
        PatientOID: 1,
        EventTypes: [{ EventType: '', EventTypeName: '' }],
        AttributionDepartments: [{}],
        AttributionAgencies: [],
        AttributionProviders: [],
        DepartmentReferrals: [
          { FieldID: 0, isNew: true, RefDepartment: null, RefDeptPerson: '' },
          { FieldID: 1, isNew: false, RefDepartment: { OID: 1, Name: 'Cardiology' }, RefDeptPerson: 'Jane' },
        ],
      } as any;

      component['cleanUpForm']();

      expect(component.memberRelationsEvent.EventTypes.length).toEqual(0);
      expect(component.memberRelationsEvent.AttributionDepartments.length).toEqual(0);
      expect(component.memberRelationsEvent.DepartmentReferrals.length).toEqual(1);
    });

    it(`should strip FieldID and isNew from the surviving referral rows before they reach the payload`, () => {
      component.memberRelationsEvent = {
        OID: 1,
        PatientOID: 1,
        EventTypes: [],
        AttributionDepartments: [],
        AttributionAgencies: [],
        AttributionProviders: [],
        DepartmentReferrals: [
          { FieldID: 1, isNew: false, RefDepartment: { OID: 1, Name: 'Cardiology' }, RefDeptPerson: 'Jane' },
        ],
      } as any;

      component['cleanUpForm']();

      const row = component.memberRelationsEvent.DepartmentReferrals[0] as any;
      expect(row.FieldID).toBeUndefined();
      expect(row.isNew).toBeUndefined();
      expect(row.RefDeptPerson).toEqual('Jane');
    });

    it(`should default a missing referral array to empty rather than throwing`, () => {
      component.memberRelationsEvent = {
        OID: 1,
        PatientOID: 1,
        EventTypes: [],
        AttributionDepartments: [],
        AttributionAgencies: [],
        AttributionProviders: [],
      } as any;

      expect(() => component['cleanUpForm']()).not.toThrow();
      expect(component.memberRelationsEvent.DepartmentReferrals).toEqual([]);
    });
  });

  describe(`buildMemberRelations (private, via saveForm)`, () => {
    it(`should use getRawValue so a disabled EventNo still reaches the payload`, async () => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-100');
      component.memberRelationsForm.get('EventNo').disable();
      component.isInquiryMode = false;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.memberRelationsEvent.EventNo).toEqual('MR-100');
    });

    it(`should not rebuild the event in inquiry mode`, async () => {
      component.isInquiryMode = true;
      component.memberRelationsEvent = { OID: 1, PatientOID: 1, EventNo: 'ORIGINAL' } as any;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.memberRelationsEvent.EventNo).toEqual('ORIGINAL');
    });

    it(`should drop the UI-only documentList control from the payload`, async () => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-100');
      component.isInquiryMode = false;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect((component.memberRelationsEvent as any).documentList).toBeUndefined();
    });
  });

  describe(`validateTab`, () => {
    beforeEach(() => {
      component['tabReference'] = component['getTabReferences']();
    });

    it(`should return null before a save has been attempted`, () => {
      component.submittedInvalid = false;
      component.activeTabHeading = MemberRelTabHeaders.General;

      expect(component.validateTab()()).toBeNull();
    });

    it(`should flag the active tab invalid once a required field is empty and a save was attempted`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = MemberRelTabHeaders.General;
      component.memberRelationsForm.get('DateReceived').setValue('');

      expect(component.validateTab()()).toEqual({ invalidTab: MemberRelTabHeaders.General });
    });

    it(`should clear the tab from invalidTabAndFields once every field on it is valid`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = MemberRelTabHeaders.General;
      component.invalidTabAndFields.set(MemberRelationsTabs.General.toString(), new Set(['DateReceived']));
      component.memberRelationsForm.patchValue({
        DateReceived: '01/01/2020',
        DateOfEvent: '01/01/2020',
        EventNo: 'MR-001',
      });

      expect(component.validateTab()()).toBeNull();
    });

    it(`should return null when the active tab has no field list`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = 'NotARealTab';

      expect(component.validateTab()()).toBeNull();
    });

    it(`should skip a disabled control rather than reporting it invalid`, () => {
      component.submittedInvalid = true;
      component.activeTabHeading = MemberRelTabHeaders.General;
      component.memberRelationsForm.get('EventNo').disable();
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });

      expect(component.validateTab()()).toBeNull();
    });
  });

  describe(`eventNumberDuplicate / isEventNumberDuplicated`, () => {
    it(`should report a duplicate error once duplicateEventNo is set`, () => {
      component['duplicateEventNo'] = true;

      expect(component.eventNumberDuplicate()()).toEqual({ duplicateeventno: 'Event number already assigned.' });
    });

    it(`should return null when there is no duplicate`, () => {
      component['duplicateEventNo'] = false;

      expect(component.eventNumberDuplicate()()).toBeNull();
    });

    it(`should check uniqueness and update the control once a non-empty EventNo is set`, () => {
      component.memberRelationsForm.get('EventNo').setValue('MR-100');
      memberRelationsService.isEventNoUnique.and.returnValue(of(false));

      component.isEventNumberDuplicated();

      expect(memberRelationsService.isEventNoUnique).toHaveBeenCalledWith(1, 'MR-100');
      expect(component.duplicateEventNo).toEqual(true);
    });

    it(`should not call the service for an empty EventNo`, () => {
      component.memberRelationsForm.get('EventNo').setValue('');

      component.isEventNumberDuplicated();

      expect(memberRelationsService.isEventNoUnique).not.toHaveBeenCalled();
    });
  });

  describe(`getSecureComments`, () => {
    it(`should set secureOverride and every one of the seven secure flags from the response`, () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      coreService.getSecureComment.and.returnValue(of({ Secured: true }));

      component.getSecureComments();

      expect(component.secureOverride).toEqual(true);
      expect(component.secureComments).toEqual(true);
      expect(component.secureDeptReason).toEqual(true);
      expect(component.secureDeptComments).toEqual(true);
      expect(component.secureAgencyReason).toEqual(true);
      expect(component.secureAgencyComments).toEqual(true);
      expect(component.secureProvReason).toEqual(true);
      expect(component.secureProvComments).toEqual(true);
    });

    it(`should leave the flags false when nothing is secured`, () => {
      component.getSecureComments();

      expect(component.secureComments).toEqual(false);
    });

    it(`should log rather than throw when a secure-comment lookup errors`, () => {
      coreService.getSecureComment.and.returnValue(throwError(() => new Error('boom')));
      const logSpy = spyOn(console, 'log');

      expect(() => component.getSecureComments()).not.toThrow();
      expect(logSpy).toHaveBeenCalled();
    });
  });

  describe(`getPatientFromDB`, () => {
    it(`should load the patient and update the footer description`, () => {
      const updateFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(updateFooterSpy).toHaveBeenCalled();
      expect(component.patient.Info.Name).toEqual('test');
    });

    it(`should route a load failure to handleCriticalError`, () => {
      (patientService.getPatDemo as jasmine.Spy).and.returnValue(throwError(() => new Error('boom')));
      const criticalSpy = spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.getPatientFromDB();

      expect(criticalSpy).toHaveBeenCalled();
    });
  });

  describe(`getMemberRelationsFromDB`, () => {
    it(`should assign the loaded event and the extended screen, then call assignFields`, () => {
      const assignFieldsSpy = spyOn(component, 'assignFields').and.callFake(() => null);
      memberRelationsService.getMemberRelations.and.returnValue(
        of({ Data: { OID: 5, PatientOID: 1 }, ExtScreenData: { RootField: { Fields: [] } } })
      );

      component.getMemberRelationsFromDB();

      expect(component.memberRelationsEvent).toEqual({ OID: 5, PatientOID: 1 } as any);
      expect(component.extScreenData).toEqual({ RootField: { Fields: [] } });
      expect(assignFieldsSpy).toHaveBeenCalled();
    });

    it(`should flag old comments when the loaded event carries them`, () => {
      spyOn(component, 'assignFields').and.callFake(() => null);
      memberRelationsService.getMemberRelations.and.returnValue(
        of({ Data: { OID: 5, PatientOID: 1, Comments: 'existing' }, ExtScreenData: null })
      );

      component.getMemberRelationsFromDB();

      expect(component['hasOldComments']).toEqual(true);
    });

    it(`should route a load failure to handleCriticalError`, () => {
      const criticalSpy = spyOn(component, 'handleCriticalError').and.callFake(() => null);
      memberRelationsService.getMemberRelations.and.returnValue(throwError(() => new Error('boom')));

      component.getMemberRelationsFromDB();

      expect(criticalSpy).toHaveBeenCalled();
    });
  });

  describe(`toggleCommentSidebar`, () => {
    it(`should open the comments sidebar and close the document sidebar if it was open`, () => {
      component.sidebarEnabled = false;
      component.isDocumentSidebarEnabled = true;
      const sidebarCommentService = component['sidebarCommentService'];

      component.toggleCommentSidebar();

      expect(component.isDocumentSidebarEnabled).toEqual(false);
      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it(`should refuse to toggle away from an invalid, enabled Comments control`, () => {
      component.sidebarEnabled = true;
      component.isInquiryMode = false;
      component.memberRelationsForm.get('Comments').setErrors({ invalid: true });
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.setCommentSidebarStatus as jasmine.Spy).calls.reset();

      component.toggleCommentSidebar();

      expect(sidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    it(`should allow closing the sidebar in inquiry mode even if the control is disabled and invalid`, () => {
      // The first guard returns early whenever the control is both enabled and invalid, regardless of inquiry
      // mode - inquiry mode only matters once that guard is cleared, e.g. because the control is disabled.
      component.sidebarEnabled = true;
      component.isInquiryMode = true;
      component.memberRelationsForm.get('Comments').setErrors({ invalid: true });
      component.memberRelationsForm.get('Comments').disable();
      const sidebarCommentService = component['sidebarCommentService'];

      component.toggleCommentSidebar();

      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe(`toggleDocumentSidebar`, () => {
    it(`should close the comments sidebar and toggle the document sidebar open`, () => {
      component.sidebarEnabled = true;
      component.isDocumentSidebarEnabled = false;
      const sidebarCommentService = component['sidebarCommentService'];

      component.toggleDocumentSidebar();

      expect(component.sidebarEnabled).toEqual(false);
      expect(sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it(`should refuse to toggle away from an invalid, enabled Comments control`, () => {
      component.sidebarEnabled = true;
      component.memberRelationsForm.get('Comments').setErrors({ invalid: true });
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.setDocumentSidebarStatus as jasmine.Spy).calls.reset();

      component.toggleDocumentSidebar();

      expect(sidebarCommentService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it(`should refuse to toggle away from an invalid, enabled documentList control`, () => {
      component.isDocumentSidebarEnabled = true;
      component.memberRelationsForm.addControl('documentList', new UntypedFormControl(null));
      component.memberRelationsForm.get('documentList').setErrors({ invalid: true });
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.setCommentSidebarStatus as jasmine.Spy).calls.reset();

      component.toggleDocumentSidebar();

      expect(sidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`documentListToast`, () => {
    it(`should show a generic toast when there are no documents`, () => {
      component.documentLength = 0;

      component.documentListToast();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it(`should toggle the document sidebar when documents exist`, () => {
      component.documentLength = 3;
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar').and.callFake(() => null);

      component.documentListToast();

      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe(`registerForSidebarComments`, () => {
    it(`should mark old comments present when Comments already has a value`, () => {
      component.memberRelationsForm.get('Comments').setValue('existing text');

      component.registerForSidebarComments();

      expect(component['hasOldComments']).toEqual(true);
    });

    it(`should publish the comment details once the sidebar opens`, () => {
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.getCommentSidebarStatus as jasmine.Spy).and.returnValue(of(true));

      component.registerForSidebarComments();

      expect(sidebarCommentService.setCommentDetails).toHaveBeenCalled();
    });

    it(`should patch an edited comment back onto the form and mark it dirty`, () => {
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.getCommentDetails as jasmine.Spy).and.returnValue(of('edited comment'));

      component.registerForSidebarComments();

      expect(component.memberRelationsForm.get('Comments').value).toEqual('edited comment');
      expect(component.memberRelationsForm.get('Comments').dirty).toEqual(true);
    });

    it(`should ignore a non-string value from the comment-details stream`, () => {
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.getCommentDetails as jasmine.Spy).and.returnValue(of({ some: 'object' }));
      component.memberRelationsForm.get('Comments').setValue('unchanged');

      component.registerForSidebarComments();

      expect(component.memberRelationsForm.get('Comments').value).toEqual('unchanged');
    });
  });

  describe(`registerForSidebarDocument`, () => {
    it(`should publish the document details once the sidebar opens`, () => {
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.getDocumentSidebarStatus as jasmine.Spy).and.returnValue(of(true));
      component.documentLength = 4;

      component.registerForSidebarDocument();

      expect(sidebarCommentService.setDocumentDetails).toHaveBeenCalled();
      expect(component.isDocumentSidebarEnabled).toEqual(true);
    });

    it(`should update the flag without publishing when the sidebar closes`, () => {
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.getDocumentSidebarStatus as jasmine.Spy).and.returnValue(of(false));

      component.registerForSidebarDocument();

      expect(component.isDocumentSidebarEnabled).toEqual(false);
    });
  });

  describe(`countOfList`, () => {
    it(`should set documentLength from the response and clear the trigger`, () => {
      const documentService = TestBed.inject(DocumentService) as jasmine.SpyObj<DocumentService>;
      (documentService.documentCount as jasmine.Spy).and.returnValue(of(7));

      component.countOfList({ PatientOID: 1 } as any);

      expect(component.documentLength).toEqual(7);
    });

    it(`should fall back to valueData when no argument is passed`, () => {
      const documentService = TestBed.inject(DocumentService) as jasmine.SpyObj<DocumentService>;
      (documentService.documentCount as jasmine.Spy).and.returnValue(of(2));
      component.valueData = { PatientOID: 1 } as any;

      component.countOfList();

      expect(documentService.documentCount).toHaveBeenCalledWith(component.valueData);
    });
  });

  describe(`storageListener`, () => {
    it(`should refresh the document count and flag the list on a doc-updated event`, () => {
      const countSpy = spyOn(component, 'countOfList').and.callFake(() => null);

      component.storageListener({ key: 'doc-updated' } as StorageEvent);

      expect(countSpy).toHaveBeenCalled();
    });

    it(`should ignore an unrelated storage event`, () => {
      const countSpy = spyOn(component, 'countOfList').and.callFake(() => null);

      component.storageListener({ key: 'something-else' } as StorageEvent);

      expect(countSpy).not.toHaveBeenCalled();
    });
  });

  describe(`getDefaultMemberRelationsForm`, () => {
    it(`should build all three referral arrays empty, with no placeholder row`, () => {
      const form = component.getDefaultMemberRelationsForm();

      expect((form.get('DepartmentReferrals') as any).length).toEqual(0);
      expect((form.get('AgencyReferrals') as any).length).toEqual(0);
      expect((form.get('ProviderReferrals') as any).length).toEqual(0);
    });
  });

  describe(`ngOnInit`, () => {
    it(`should read route params, initialize page tracking and request the patient and event`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getMemberRelationsFromDB').and.callFake(() => null);
      component.patient = null;
      component.memberRelationsEvent = null;

      component.ngOnInit();

      expect(component.functionCode).toEqual('MRELE');
      expect(component.getPatientFromDB).toHaveBeenCalled();
      expect(component.getMemberRelationsFromDB).toHaveBeenCalled();
    });

    it(`should not re-fetch the patient or event once they are already present`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      const getPatientSpy = spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      const getEventSpy = spyOn(component, 'getMemberRelationsFromDB').and.callFake(() => null);
      component.patient = { Info: { Name: 'existing' } } as any;
      component.memberRelationsEvent = { OID: 1 } as any;

      component.ngOnInit();

      expect(getPatientSpy).not.toHaveBeenCalled();
      expect(getEventSpy).not.toHaveBeenCalled();
    });
  });

  describe(`ngAfterViewInit / ngOnDestroy / ngDoCheck`, () => {
    it(`should not throw during the AfterViewInit lifecycle`, () => {
      spyOn<any>(component, 'setActiveTab').and.callFake(() => null);

      expect(() => component.ngAfterViewInit()).not.toThrow();
    });

    it(`should register the comment sidebar again when it was enabled at pill restore`, fakeAsync(() => {
      spyOn<any>(component, 'setActiveTab').and.callFake(() => null);
      component.sidebarEnabled = true;
      const registerSpy = spyOn(component, 'registerForSidebarComments').and.callFake(() => null);

      component.ngAfterViewInit();
      tick(150);

      expect(registerSpy).toHaveBeenCalled();
    }));

    it(`should tear down the sidebars, the count effect and the storage listener without error`, () => {
      const removeSpy = spyOn(window, 'removeEventListener').and.callThrough();

      expect(() => component.ngOnDestroy()).not.toThrow();
      expect(removeSpy).toHaveBeenCalledWith('storage', component.storageListener);
    });

    it(`should mark the pill dirty while the form is dirty`, () => {
      component.memberRelationsForm.markAsDirty();

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
    });

    it(`should not mark the pill dirty when the form is pristine`, () => {
      component.memberRelationsForm.markAsPristine();
      (openItemsService.setItemIsDirty as jasmine.Spy).calls.reset();

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });
  });

  describe(`onAssignedField (protected)`, () => {
    // onAssignedField wires the privacy-profile read-only flags and the base class's inquiry-mode gate together;
    // both are exercised by their own describe blocks, so this just confirms the wiring itself runs.
    it(`should set the per-tab read-only flags from the user's privacy profile`, () => {
      authenticationService.getUser.and.returnValue({
        AuthFunctionsObj: { MRELI: true },
        WorklistFunctionsObj: {},
      } as unknown as MidasUser);

      component['onAssignedField']();

      expect(component.disableGeneralForm).toEqual(true);
      expect(component.disableReferralsForm).toEqual(true);
    });

    it(`should set inquiry mode from the function code suffix`, () => {
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      component.functionCode = 'MRELI' as any;

      component['onAssignedField']();

      expect(component.isInquiryMode).toEqual(true);
    });
  });

  describe(`loadHelpDocument`, () => {
    it(`should load the Registration_MemberRelations help document`, () => {
      const helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;

      component.loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Registration_MemberRelations');
    });
  });

  describe(`unsubscribeHandler`, () => {
    // The component's own override unsubscribes eventNoSubscription on top of whatever the base class tears down.
    it(`should unsubscribe eventNoSubscription when it exists`, () => {
      const unsubscribeSpy = jasmine.createSpy('unsubscribe');
      component.eventNoSubscription = { unsubscribe: unsubscribeSpy };

      component.unsubscribeHandler();

      expect(unsubscribeSpy).toHaveBeenCalled();
    });

    it(`should not throw when there is no eventNoSubscription yet`, () => {
      component.eventNoSubscription = undefined;

      expect(() => component.unsubscribeHandler()).not.toThrow();
    });
  });

  describe(`isEventNumberDuplicated (subscribe callback)`, () => {
    it(`should clear duplicateEventNo and revalidate when the number turns out unique`, () => {
      component.memberRelationsForm.get('EventNo').setValue('MR-200');
      memberRelationsService.isEventNoUnique.and.returnValue(of(true));
      const revalidateSpy = spyOn(component.memberRelationsForm.get('EventNo'), 'updateValueAndValidity');

      component.isEventNumberDuplicated();

      expect(component.duplicateEventNo).toEqual(false);
      expect(revalidateSpy).toHaveBeenCalled();
    });
  });

  describe(`initializePageTracking (non-restore path)`, () => {
    // No stored pill: the else branch parses the raw route params instead of restoring from storage.
    it(`should parse the route params directly when there is no stored pill`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '7', EpisodeOID: '9' });

      expect(component.functionCode).toEqual('MRELE');
      expect(component.patientOID).toEqual(7);
      expect(component.episodeOID).toEqual(9);
    });

    it(`should cancel the form when this pill's own close event fires`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      const cancelSpy = spyOn(component, 'cancelForm').and.callFake(() => null);
      component.footerItemIndex = 3;

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '7', EpisodeOID: '9' });
      openItemsService.pillCloseEvent.next({ id: 3, closeDirtyForm: false });

      expect(cancelSpy).toHaveBeenCalled();
    });

    it(`should ignore a pill-close event for a different footer item`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      const cancelSpy = spyOn(component, 'cancelForm').and.callFake(() => null);
      component.footerItemIndex = 3;

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '7', EpisodeOID: '9' });
      openItemsService.pillCloseEvent.next({ id: 99, closeDirtyForm: false });

      expect(cancelSpy).not.toHaveBeenCalled();
    });
  });

  describe(`documentListSave / processSessionStorageData (private, unstubbed)`, () => {
    // Every other describe stubs these two one-liners out; called directly here so their real bodies
    // (sharedDocumentListSave / sharedProcessSessionStorageData on the base class) actually execute.
    it(`should delegate to the base class's document-list save with no documentList rows`, () => {
      component.memberRelationsForm.addControl('documentList', component['fb'].array([]));
      component.theForm = component.memberRelationsForm;

      expect(() => component['documentListSave']()).not.toThrow();
    });

    it(`should delegate to the base class's session-storage processor with nothing stored`, () => {
      component.storageKey = 'no-such-key';
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      expect(() => component['processSessionStorageData']()).not.toThrow();
    });
  });

  describe(`finishSave (documentGenerateSelectied / wasNew / saveAndClose branches)`, () => {
    beforeEach(() => {
      spyOn(component as any, 'processSessionStorageData').and.callFake(() => null);
      spyOn(component as any, 'documentListSave').and.callFake(() => null);
      spyOn(component as any, 'rewriteURL').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.child = null;
      component.extScreenData = {};
    });

    it(`should log a Create (not Modify) audit entry for a brand-new episode`, () => {
      const logSaveModifySpy = spyOn(component as any, 'logSaveModify').and.callFake(() => null);
      component.memberRelationsEvent = { OID: 0, PatientOID: 1 } as any;

      component.finishSave(false);

      expect(logSaveModifySpy).toHaveBeenCalledWith(AccessLogAction.Create);
    });

    it(`should log via logSaveModify (Modify) for an existing episode`, () => {
      const logSaveModifySpy = spyOn(component as any, 'logSaveModify').and.callFake(() => null);
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;

      component.finishSave(false);

      expect(logSaveModifySpy).toHaveBeenCalledWith(AccessLogAction.Modify);
    });

    it(`should navigate away and clean up the pill on Save & Close`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1, LockID: 42 } as any;
      component.moduleInfo = {} as any;
      const cleanupSpy = spyOn(component, 'cleanupPage').and.callFake(() => null);
      const onCloseSpy = spyOn(component, 'onClosePillRemoveDocDetails').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/registration');

      component.finishSave(true);

      expect(cleanupSpy).toHaveBeenCalledWith(42);
      expect(onCloseSpy).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/registration']);
    });

    it(`should rewrite the URL and mark the form pristine on a plain save`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;
      component.moduleInfo = {} as any;

      component.finishSave(false);

      expect(component['rewriteURL']).toHaveBeenCalledWith(1);
      expect(component.memberRelationsForm.pristine).toEqual(true);
    });

    it(`should generate a single document and stop before the normal audit/close path`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;
      component.moduleInfo = {} as any;
      component.documentGenerateSelectied = 'singleDocument';
      component.generateDocumentsComponent = jasmine.createSpyObj('GenerateDocumentsComponent', [
        'loadSingleDocument',
        'loadGroupDocument',
      ]);

      component.finishSave(false);

      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it(`should generate a group document when that option was selected`, () => {
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;
      component.moduleInfo = {} as any;
      component.documentGenerateSelectied = 'groupDocument';
      component.generateDocumentsComponent = jasmine.createSpyObj('GenerateDocumentsComponent', [
        'loadSingleDocument',
        'loadGroupDocument',
      ]);

      component.finishSave(false);

      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    it(`should route a save transport failure to ErrorToast`, () => {
      memberRelationsService.setMemberRelations.and.returnValue(throwError(() => new Error('network down')));
      component.memberRelationsEvent = { OID: 5, PatientOID: 1 } as any;

      component.finishSave(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe(`saveForm (invalid-form and rule paths)`, () => {
    it(`should call processInvalidSave and skip finishSave when the main form is invalid`, async () => {
      component.memberRelationsForm.get('DateReceived').setValue('');
      component.child = null;
      component.extScreenData = null;
      const finishSaveSpy = spyOn(component, 'finishSave').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(finishSaveSpy).not.toHaveBeenCalled();
    });

    it(`should re-flag as duplicate and abandon the save when the async recheck finds a clash`, async () => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      component.child = null;
      component.extScreenData = null;
      memberRelationsService.isEventNoUnique.and.returnValue(of(false));
      const finishSaveSpy = spyOn(component, 'finishSave').and.callFake(() => null);
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await component.saveForm();

      expect(component.duplicateEventNo).toEqual(true);
      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(finishSaveSpy).not.toHaveBeenCalled();
    });

    // saveClicked drives the Save button's disabled/spinner state; it must reset on its own even if nothing else
    // ever flips it back, or a save that never completes would leave the button stuck disabled.
    it(`should clear saveClicked 3.5 seconds after a save attempt`, fakeAsync(() => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      component.child = null;
      component.extScreenData = null;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      void component.saveForm();
      tick(3500);

      expect(component.saveClicked).toEqual(false);
    }));
  });

  describe(`ngOnInit (branch gaps)`, () => {
    // functionCode ending in 'I' (inquiry) reads the entry code back out via getEditFromView, so the document
    // list's permission check runs against the edit code rather than the inquiry code the route carries.
    it(`should resolve the document-list function code from the inquiry suffix`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getMemberRelationsFromDB').and.callFake(() => null);
      component.patient = { Info: { Name: 'x' } } as any;
      component.memberRelationsEvent = { OID: 1 } as any;
      // mockParamMap.get is shared across every test in this describe, so it is stubbed and restored rather than
      // reassigned permanently - otherwise this test would corrupt every test that runs after it.
      const originalGet = mockParamMap.get;
      mockParamMap.get = (key: string) => {
        const params = { FunctionCode: 'MRELI', EpisodeOID: '1', PatientOID: '1', EncounterOID: '1', UserOID: '1' };
        return params[key] || null;
      };

      try {
        component.ngOnInit();

        expect(authenticationService.cmFunctions.getEditFromView).toHaveBeenCalledWith('MRELI');
        expect(component.functionCodeDocumentList).toEqual('MRELE');
      } finally {
        mockParamMap.get = originalGet;
      }
    });

    // shouldReuseRoute is a policy function the Angular router itself invokes on navigation, not something the
    // component ever calls directly - assigned in ngOnInit, so the assignment path is covered by every other
    // ngOnInit test; this confirms what the router would get if it invoked the policy.
    it(`should install a route-reuse policy that always returns false`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getMemberRelationsFromDB').and.callFake(() => null);
      component.patient = { Info: { Name: 'x' } } as any;
      component.memberRelationsEvent = { OID: 1 } as any;

      component.ngOnInit();

      expect(router.routeReuseStrategy.shouldReuseRoute(null, null)).toEqual(false);
    });

    // enableDocumentList is derived from whether the user's AuthFunctions include the form's own permission code -
    // exercising the true side needs a matching FuncCode in the mocked user's function list.
    it(`should enable the document list when the user holds the module's permission code`, () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getMemberRelationsFromDB').and.callFake(() => null);
      component.patient = { Info: { Name: 'x' } } as any;
      component.memberRelationsEvent = { OID: 1 } as any;
      const commonPropertiesService = TestBed.inject(CommonPropertiesService) as jasmine.SpyObj<any>;
      commonPropertiesService.getMidasUser.and.returnValue({ AuthFunctions: [{ FuncCode: 'MRELE' }] });

      component.ngOnInit();

      expect(component.enableDocumentList).toEqual(true);
    });
  });

  describe(`constructor's countOfDocument effect`, () => {
    // The effect subscribes to coreService.countOfDocument() and refreshes the document count whenever it flips
    // to true - the trigger path that keeps the doc-list badge in sync after a document is added elsewhere.
    it(`should refresh the document count when countOfDocument becomes true`, () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.callFake(() => null);

      coreService.countOfDocument.set(true);
      TestBed.flushEffects();

      expect(countOfListSpy).toHaveBeenCalledWith(component.valueData);
    });
  });

  describe(`ngOnDestroy (branch gap)`, () => {
    it(`should remove the doc-list session details when finalCleanUpForDocList is set`, () => {
      const onCloseSpy = spyOn(component, 'onClosePillRemoveDocDetails').and.callFake(() => null);
      component.finalCleanUpForDocList = true;

      component.ngOnDestroy();

      expect(onCloseSpy).toHaveBeenCalledWith(component.storageKey);
    });
  });

  describe(`getPatientFromDB (branch gaps)`, () => {
    it(`should carry the encounter start date and type through to the footer when the API supplies them`, () => {
      const updateFooterSpy = spyOn(component, 'updateMyFooter').and.callFake(() => null);
      patientService.getPatDemo.and.returnValue(
        of({ Info: { Name: 'test', EncStartDate: '01/01/2020', EncType: 'Inpatient' } })
      );

      component.getPatientFromDB();

      expect(updateFooterSpy).toHaveBeenCalledWith({
        description: 'test',
        descriptionMod: '01/01/2020',
        descriptionType: 'Inpatient',
      });
    });
  });

  describe(`setFormStatus (branch gap, via afterUserFieldsLoaded)`, () => {
    it(`should mark the form touched and dirty when isDirty is set`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      component.isDirty = true;

      component['afterUserFieldsLoaded']();

      expect(component.memberRelationsForm.touched).toEqual(true);
      expect(component.memberRelationsForm.dirty).toEqual(true);
    });
  });

  describe(`EventNo.valueChanges subscription (branch gap, via afterUserFieldsLoaded)`, () => {
    it(`should clear the duplicate flag when EventNo is emptied`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      component['afterUserFieldsLoaded']();
      // eventNoCached starts as '' - the subscription only reacts when the incoming value differs from it, so a
      // non-empty value has to land first before clearing back to '' counts as a change.
      component.memberRelationsForm.get('EventNo').setValue('MR-100');
      component.duplicateEventNo = true;

      component.memberRelationsForm.get('EventNo').setValue('');

      expect(component.duplicateEventNo).toEqual(false);
    });

    it(`should re-check uniqueness when EventNo changes to a non-empty value`, () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      component['afterUserFieldsLoaded']();
      const isEventNumberDuplicatedSpy = spyOn(component, 'isEventNumberDuplicated').and.callFake(() => null);

      component.memberRelationsForm.get('EventNo').setValue('MR-500');

      expect(isEventNumberDuplicatedSpy).toHaveBeenCalled();
    });
  });

  describe(`toggleCommentSidebar (branch gap - documentList guard)`, () => {
    it(`should refuse to toggle away from an invalid, enabled documentList control`, () => {
      component.isDocumentSidebarEnabled = true;
      component.memberRelationsForm.addControl('documentList', new UntypedFormControl(null));
      component.memberRelationsForm.get('documentList').setErrors({ invalid: true });
      const sidebarCommentService = component['sidebarCommentService'];
      (sidebarCommentService.setCommentSidebarStatus as jasmine.Spy).calls.reset();

      component.toggleCommentSidebar();

      expect(sidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe(`stripSecureCommentMarkers (branch gap - missing referral array)`, () => {
    it(`should default a referral tab with no array at all to empty rather than throwing`, async () => {
      component.memberRelationsForm.patchValue({ DateReceived: '01/01/2020', DateOfEvent: '01/01/2020' });
      component.memberRelationsForm.get('EventNo').setValue('MR-001');
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      delete (component.memberRelationsEvent as any).DepartmentReferrals;
      spyOn(component, 'finishSave').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      await expectAsync(component.saveForm()).not.toBeRejected();
    });

    // Called directly rather than through saveForm(): buildMemberRelations() always spreads the form's own
    // DepartmentReferrals FormArray value (even an empty array) back onto memberRelationsEvent before this method
    // runs, so the saveForm() path above can never actually observe an undefined array here - only a direct call
    // (mirroring a caller that skips buildMemberRelations, e.g. a future refactor) exercises the `?? []` fallback.
    it(`should tolerate a referral tab whose array is undefined when called directly`, () => {
      component.memberRelationsEvent = { OID: 1, PatientOID: 1 } as any;
      delete (component.memberRelationsEvent as any).DepartmentReferrals;

      expect(() => component['stripSecureCommentMarkers']()).not.toThrow();
    });
  });

  describe(`rewriteURL (private, unstubbed)`, () => {
    it(`should rewrite the pill's stored route and componentKey with the new episode OID`, () => {
      component.footerItemIndex = 0;
      openItemsService.cmItemList.OpenItems = [{ route: '/old', componentKey: 'MRELE|1|0' } as any];
      component.functionCode = 'MRELE' as any;
      component.patientOID = 1;
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      router.parseUrl.and.returnValue({
        root: { children: { primary: { segments: [{ path: '0' }] } } },
      } as any);
      router.serializeUrl.and.returnValue('/registration/member-relations/MRELE/1/9');

      component['rewriteURL'](9);

      expect(component.episodeOID).toEqual(9);
      expect(openItemsService.cmItemList.OpenItems[0].route).toEqual('/registration/member-relations/MRELE/1/9');
      expect(openItemsService.cmItemList.OpenItems[0].componentKey).toEqual('MRELE|1|9');
    });
  });

  describe(`getDataToStore (branch gaps)`, () => {
    beforeEach(() => {
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      component.storageKey = 'testKey';
    });

    it(`should read invalidPage off whatever is already in session storage`, () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ invalidPage: true }));

      const stored = component['getDataToStore']();

      expect(stored.isInvalidDocSidebar).toEqual(true);
    });

    it(`should default to an empty object when session storage has nothing stored yet`, () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      const stored = component['getDataToStore']();

      expect(stored.isInvalidDocSidebar).toEqual(false);
    });
  });

  describe(`initializePageTracking (restore-path branch gaps)`, () => {
    it(`should re-open the document sidebar when the restored pill was left with an invalid doc sidebar`, () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'MRELE',
        invalidTabAndFields: new Map(),
        isInvalidDocSidebar: true,
        patient: { Info: { Name: 'Doe, Jane' } },
      } as any);
      spyOn(component, 'updateMyFooter').and.callFake(() => null);
      spyOn(component, 'assignFields').and.callFake(() => null);
      const sidebarCommentService = component['sidebarCommentService'];

      component.initializePageTracking({ FunctionCode: 'MRELE', PatientOID: '1', EpisodeOID: '1' });

      expect(sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.isDoclistOpen).toEqual(true);
      expect(component.patient.Info.Name).toEqual('Doe, Jane');
    });
  });

  describe(`countOfList (setTimeout branch gap)`, () => {
    it(`should re-open the document sidebar once the count resolves if the doc list was already open`, fakeAsync(() => {
      const documentService = TestBed.inject(DocumentService) as jasmine.SpyObj<DocumentService>;
      (documentService.documentCount as jasmine.Spy).and.returnValue(of(3));
      component.isDoclistOpen = true;
      const sidebarCommentService = component['sidebarCommentService'];

      component.countOfList({ PatientOID: 1 } as any);
      tick();

      expect(sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe(`hasMandatoryField (Grid branch gaps)`, () => {
    it(`should default a Grid field's child list to empty when Fields is missing entirely`, () => {
      component.extScreenData = { Data: [] };

      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid' }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });

    it(`should treat a null extended screen's grid data as absent`, () => {
      component.extScreenData = null;
      const fields = [{ Mandatory: true, FieldID: 'G1', Type: 'Grid', Fields: [{ FieldID: 'C1', Type: 'Text' }] }];

      expect(component.hasMandatoryField(fields)).toEqual(true);
    });
  });
});
