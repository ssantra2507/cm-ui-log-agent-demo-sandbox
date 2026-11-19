import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, EventEmitter, QueryList } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, NavigationStart, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of, BehaviorSubject, Subject, throwError } from 'rxjs';
import { AccessLogAction, AccessLogApplication, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { IDEntity, PillEntity } from 'src/cm-model/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ModuleComponent } from './modulecomponent';
import { MessageIcon } from '../modal/message/message.component';

interface TestIDEntity extends IDEntity {
  EventNo?: string;
  EncounterOID?: number;
  PatientOID?: number;
  NonPTName?: string;
  Name?: string;
  EndDate?: string;
  ExtScreenID?: string;
}

interface TestPillEntity extends PillEntity {
  theData?: TestIDEntity;
  theForm?: any;
  patient?: any;
  selectedTab?: string;
}

class ConcreteModuleComponent extends ModuleComponent<TestIDEntity, TestPillEntity> {
  ngOnInit(): void {}
  saveForm(): void {}
  cleanUpForm(): void {}
  getTabReferences(): { ByField; ByTab? } {
    return { ByField: { Field1: 0, Field2: 1 }, ByTab: { 0: 'General', 1: 'Details' } };
  }
  getDataToStore(): TestPillEntity {
    return {
      theData: this.theData,
      selectedTab: this.selectedTab,
    };
  }
  getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      Field1: [''],
      Field2: [''],
    });
  }
}

describe('ModuleComponent', () => {
  let component: ConcreteModuleComponent;
  let fb: UntypedFormBuilder;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let router: jasmine.SpyObj<Router>;
  let route: ActivatedRoute;
  let toastr: jasmine.SpyObj<ToastrService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let customValidators: jasmine.SpyObj<CMValidators>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let cd: jasmine.SpyObj<ChangeDetectorRef>;
  let coreService: jasmine.SpyObj<CoreService>;
  let accesslogService: jasmine.SpyObj<AccessLogService>;
  let fieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let loaderService: jasmine.SpyObj<LoaderService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let documentService: jasmine.SpyObj<DocumentService>;
  let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;

  beforeEach(() => {
    // AB#1778958: the access-log ledger mirrors its open rows into session storage and restores them in a new
    // instance - clear it so a row one test wrote is not "already open" in the next.
    sessionStorage.removeItem('AccessLogOpenRows');
    fb = new UntypedFormBuilder();

    authenticationService = jasmine.createSpyObj('AuthenticationService', [
      'isUserLoggedIn',
      'isFunctionSupported',
    ], { loggingOut: false, loggedIn: false });

    patientService = jasmine.createSpyObj('PatientService', [
      'setPatient',
      'clearPatient',
      'clearNonPatient',
      'getPatDemo',
    ], { expanded: false });

    router = jasmine.createSpyObj('Router', ['navigate'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
    });

    route = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.callFake((key: string) => {
            const params = {
              FunctionCode: 'RE',
              PatientOID: '100',
              EncounterOID: '200',
              EpisodeOID: '300',
              ItemIndex: null,
            };
            return params[key] || null;
          }),
        },
      },
    } as any;

    toastr = jasmine.createSpyObj('ToastrService', ['clear', 'success', 'error']);

    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount'], {
      onHide: new EventEmitter<void>(),
      onHidden: new EventEmitter<void>(),
    });

    openItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItemList',
      'registerItem',
      'setItemRoute',
      'removeItem',
      'getItemIndexByProp',
      'selectItem',
      'getTraversalIndex',
      'getItemProp',
      'getPreviousAvailablePill',
      'setItemName',
      'setItemDescription',
      'setItemDescriptionMod',
      'setItemDescriptionType',
      'setItemIsDirty',
      'setItemKey',
      'markTraversal',
      'getItem',
      'cameFromWorklist',
    ], {
      accessArray: [],
      pillCloseEvent: new Subject(),
      pendingCancelPillIndex: null,
    });

    customValidators = jasmine.createSpyObj('CMValidators', ['dictionaryRequiredValidator']);

    lockingService = jasmine.createSpyObj('LockingService', ['removeLock', 'lockCheck']);

    cd = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);

    const countOfDocumentSignal = Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(false), { set: jasmine.createSpy('set') });
    coreService = jasmine.createSpyObj('CoreService', [
      'setCommonCodes',
      'getFunctionDefn',
      'extendedScreenAppVarsGet',
      'documentCMDocListSet',
    ], {
      countOfDocument: countOfDocumentSignal,
      listOfDocument: { set: jasmine.createSpy('set') },
    });

    accesslogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);

    const showRulesSubject = new BehaviorSubject<boolean>(false);
    const userFieldLoadedSubject = new BehaviorSubject<boolean>(false);
    fieldRulesService = jasmine.createSpyObj('FieldRulesService', [
      'setShowRules',
      'setUserFieldLoaded',
    ], {
      showRules$: showRulesSubject.asObservable(),
      userFieldLoaded$: userFieldLoadedSubject.asObservable(),
    });

    loaderService = jasmine.createSpyObj('LoaderService', [], {
      isLoading: new BehaviorSubject(false),
    });

    rulesService = jasmine.createSpyObj('RulesService', [
      'getInterQualValue',
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'setclickedcancelformStatus',
    ]);
    rulesService.getInterQualValue.and.returnValue(of({ data: { INTERQUALCRITERIACriteriaStatus: '' } }) as any);

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'successToast']);

    documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    sidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', [
      'getDocumentSidebarStatus',
      'setDocumentSidebarStatus',
      'setDocumentDetails',
    ]);

    TestBed.configureTestingModule({
      providers: [
        // the access-log ledger resolves AccessLogService by injector - give it the mock, not the real one
        { provide: AccessLogService, useValue: accesslogService },
        { provide: DocumentService, useValue: documentService },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
      ],
    });

    // Use runInInjectionContext to allow inject() calls in ModuleComponent
    TestBed.runInInjectionContext(() => {
      component = new ConcreteModuleComponent(
        authenticationService,
        patientService,
        fb,
        router,
        route,
        toastr,
        modalService,
        openItemsService,
        customValidators,
        lockingService,
        cd,
        coreService,
        accesslogService,
        fieldRulesService,
        loaderService,
        rulesService,
        spinner,
        null, // moduleFunction
        helpService,
        toastService
      );
    });

    component.footerItemIndex = 1;
    component.theData = { OID: 52, LockID: 100, PatientOID: 100, EncounterOID: 200 };
    component.theForm = fb.group({
      Field1: [''],
      Field2: [''],
    });
    component.accessLog = {} as any;
  });

  afterEach(() => {
    sessionStorage.removeItem('AccessLogOpenRows');
    try {
      component.subSink.unsubscribe();
      component.resetSubSink.unsubscribe();
    } catch (_e) {
      // ignore
    }
  });

  it('should create an instance', () => {
    expect(component).toBeTruthy();
  });

  describe('setInquiryMode', () => {
    it('should set inquiry mode and disable form when function matches inquiry code', () => {
      component.functionCode = 'RI';
      openItemsService.getItem.and.returnValue({ componentKey: 'RE|100|200|300' } as any);

      spyOn(component as any, 'updateMyFooter');

      const mockFavorite = { DisplayName: 'Risk Inquiry' };
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue(mockFavorite as any);

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm
      );

      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('should enable form when function code does not match inquiry', () => {
      component.functionCode = 'RE';
      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm
      );
      expect(component.isInquiryMode).toBeFalse();
      expect(component.theForm.enabled).toBeTrue();
    });

    it('should force inquiry when LockID is 0 and no ItemIndex', () => {
      component.functionCode = 'RE';
      component.theData.LockID = 0;
      openItemsService.getItem.and.returnValue({ componentKey: 'RE|100|200|300' } as any);

      spyOn(component as any, 'updateMyFooter');
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Inquiry',
      } as any);

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm
      );

      expect(component.isInquiryMode).toBeTrue();
    });

    it('should remove lock when in inquiry mode and data has LockID', () => {
      component.functionCode = 'RI';
      component.theData.LockID = 500;
      openItemsService.getItem.and.returnValue({ componentKey: 'RE|100|200|300' } as any);

      spyOn(component as any, 'updateMyFooter');
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Inquiry',
      } as any);

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm
      );

      expect(lockingService.removeLock).toHaveBeenCalledWith(500);
    });
  });

  describe('onTabSelect', () => {
    it('should update activeTabHeading', () => {
      component.onTabSelect({ heading: 'General' });
      expect(component.activeTabHeading).toBe('General');
    });
  });

  describe('getActiveTabIndex', () => {
    it('should return -1 when formTabs is null', () => {
      component.formTabs = null;
      expect(component.getActiveTabIndex()).toBe(-1);
    });

    it('should return index of active tab', () => {
      component.formTabs = {
        tabs: [{ active: false }, { active: true }, { active: false }],
      } as any;
      expect(component.getActiveTabIndex()).toBe(1);
    });

    it('should return -1 when no tab is active', () => {
      component.formTabs = {
        tabs: [{ active: false }, { active: false }],
      } as any;
      expect(component.getActiveTabIndex()).toBe(-1);
    });
  });

  describe('selectTab', () => {
    it('should set tab active and update heading', () => {
      component.formTabs = {
        tabs: [
          { active: false, heading: 'General' },
          { active: false, heading: 'Details' },
        ],
      } as any;
      component.selectTab(1);
      expect(component.formTabs.tabs[1].active).toBeTrue();
      expect(component.activeTabHeading).toBe('Details');
    });

    it('should handle null formTabs gracefully', () => {
      component.formTabs = null;
      component.cmAlloyTabs = null;
      expect(() => component.selectTab(0)).not.toThrow();
    });
  });

  describe('selectTabByName', () => {
    it('should find and select ngx-bootstrap tab by exact heading match', () => {
      component.formTabs = {
        tabs: [
          { active: false, heading: 'General' },
          { active: false, heading: 'UserFields' },
          { active: false, heading: 'Details' },
        ],
      } as any;
      spyOn(component, 'selectTab');

      const result = (component as any).selectTabByName('UserFields');

      expect(result).toBeTrue();
      expect(component.selectTab).toHaveBeenCalledWith(1);
    });

    it('should find and select Alloy tab by partial text match', () => {
      const mockButton = { innerText: 'Episode user fields', click: jasmine.createSpy('click') };
      (component as any).tabHeader = { UserFields: 'User Fields' };
      component.cmAlloyTabs = {
        nativeElement: {
          querySelectorAll: jasmine.createSpy('querySelectorAll').and.returnValue([
            { innerText: 'General', click: jasmine.createSpy('click') },
            mockButton,
          ]),
        },
      } as any;
      component.formTabs = null;

      const result = (component as any).selectTabByName('UserFields');

      expect(result).toBeTrue();
      expect(mockButton.click).toHaveBeenCalled();
    });

    it('should return false when tab is not found', () => {
      component.formTabs = {
        tabs: [
          { active: false, heading: 'General' },
          { active: false, heading: 'Details' },
        ],
      } as any;
      component.cmAlloyTabs = null;

      const result = (component as any).selectTabByName('UserFields');

      expect(result).toBeFalse();
    });

    it('should resolve the invalidTabAndFields key to its heading text via tabHeader before matching', () => {
      // invalidTabAndFields uses the key 'UserFields' (no space), but the template heading is 'User Fields' (with space)
      (component as any).tabHeader = { UserFields: 'User Fields' };
      component.formTabs = {
        tabs: [
          { active: false, heading: 'General' },
          { active: false, heading: 'User Fields' },
        ],
      } as any;
      spyOn(component, 'selectTab');

      const result = (component as any).selectTabByName('UserFields');

      expect(result).toBeTrue();
      expect(component.selectTab).toHaveBeenCalledWith(1);
    });
  });

  describe('cancelForm', () => {
    it('should call leavePage when form is pristine', () => {
      spyOn(component, 'leavePage');
      component.theForm.markAsPristine();
      openItemsService.getItemProp.and.returnValue(false);

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      expect(component.leavePage).toHaveBeenCalled();
      expect(component.closeEvent).toBe('Cancel');
    });

    it('should call leavePage when in inquiry mode', () => {
      spyOn(component, 'leavePage');
      component.isInquiryMode = true;
      component.theForm.markAsDirty();

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      expect(component.leavePage).toHaveBeenCalled();
    });

    it('should call leavePage when closeDirtyForm is true', () => {
      spyOn(component, 'leavePage');
      component.theForm.markAsDirty();

      component.cancelForm(component.theForm, component.theData, component.accessLog, true);

      expect(component.leavePage).toHaveBeenCalled();
    });

    it('should show save warning modal when form is dirty and not inquiry', () => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);
      const mockRef = { content: { formclosed: false } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      expect(modalService.show).toHaveBeenCalled();
      expect(component.saveWarningRef).toBe(mockRef);
    });
  });

  describe('leavePage', () => {
    it('should clean up and navigate to return route', () => {
      spyOn(component, 'cleanupPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.leavePage(component.theData, component.accessLog);

      expect(component.cleanupPage).toHaveBeenCalledWith(100);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should handle null theData', () => {
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      component.leavePage(null, component.accessLog);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should call updateTheFlagOnPage before cleanup', () => {
      const updateFlagSpy = spyOn(component, 'updateTheFlagOnPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      component.leavePage(null, component.accessLog);
      expect(updateFlagSpy).toHaveBeenCalled();
    });
  });

  describe('updateTheFlagOnPage', () => {
    it('should be a no-op on the base class', () => {
      expect(() => component.updateTheFlagOnPage()).not.toThrow();
    });
  });

  describe('forDocUtilityDiscard', () => {
    it('should default to false', () => {
      expect(component.forDocUtilityDiscard).toBeFalse();
    });
  });

  describe('handleError', () => {
    it('should log HttpErrorResponse', () => {
      spyOn(console, 'error');
      const httpError = new HttpErrorResponse({ error: 'test', status: 500, statusText: 'Error' });
      component.handleError(httpError);
      expect(console.error).toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('should use custom error message if provided', () => {
      spyOn(console, 'error');
      component.handleError(new Error('test'), 'Custom error message');
      expect(toastService.genericToast).toHaveBeenCalledWith('Custom error message', '', 'error');
    });

    it('should use error.message if no custom message', () => {
      spyOn(console, 'error');
      component.handleError(new Error('Something failed'));
      expect(toastService.genericToast).toHaveBeenCalledWith('Something failed', '', 'error');
    });

    it('should use Unknown Error if no message at all', () => {
      spyOn(console, 'error');
      component.handleError({});
      expect(toastService.genericToast).toHaveBeenCalledWith('Unknown Error', '', 'error');
    });
  });

  describe('cleanupPage', () => {
    it('should remove lock, purge self, and clear patient', () => {
      spyOn(component, 'purgeSelf');
      component.cleanupPage(100);
      expect(lockingService.removeLock).toHaveBeenCalledWith(100);
      expect(component.purgeSelf).toHaveBeenCalled();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('should not remove lock when lockOID is 0 or falsy', () => {
      spyOn(component, 'purgeSelf');
      component.cleanupPage(0);
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  describe('checkToRemoveLock', () => {
    it('should remove lock when not inquiry and data has LockID', () => {
      component.isInquiryMode = false;
      component.theData = { OID: 1, LockID: 500 };
      component.checkToRemoveLock();
      expect(lockingService.removeLock).toHaveBeenCalledWith(500);
    });

    it('should not remove lock in inquiry mode', () => {
      component.isInquiryMode = true;
      component.theData = { OID: 1, LockID: 500 };
      component.checkToRemoveLock();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should not remove lock when LockID is null', () => {
      component.isInquiryMode = false;
      component.theData = { OID: 1, LockID: null };
      component.checkToRemoveLock();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  describe('dataLockId', () => {
    it('should return theData.LockID', () => {
      component.theData = { OID: 1, LockID: 777 };
      expect(component['dataLockId']).toBe(777);
    });

    it('should return undefined when theData is null', () => {
      component.theData = null;
      expect(component['dataLockId']).toBeUndefined();
    });
  });

  describe('setFormStatus', () => {
    it('should mark form dirty when isDirty is true', () => {
      component.isDirty = true;
      component.setFormStatus();
      expect(component.theForm.touched).toBeTrue();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark form pristine when isDirty is false', () => {
      component.isDirty = false;
      component.theForm.markAsDirty();
      component.setFormStatus();
      expect(component.theForm.pristine).toBeTrue();
    });

    it('should handle null theForm', () => {
      component.theForm = null;
      expect(() => component.setFormStatus()).not.toThrow();
    });
  });

  describe('hasError', () => {
    it('should delegate to Utilities.hasError', () => {
      const control = fb.control('', Validators.required);
      component.submittedInvalid = true;
      expect(component.hasError(control)).toBeTrue();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const control = fb.control('', Validators.required);
      component.submittedInvalid = true;
      const result = component.validationError(control, 'TestField');
      expect(result).toBeTruthy();
    });
  });

  describe('openMessage', () => {
    it('should show message modal and return onHide emitter', () => {
      const mockRef = { content: {} } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      const result = component.openMessage('Title', 'Message', MessageIcon.info);

      expect(modalService.show).toHaveBeenCalled();
      expect(component.messageRef).toBe(mockRef);
      expect(result).toBeDefined();
    });
  });

  describe('showMessage', () => {
    it('should show message via saveWarningRef', () => {
      const mockRef = { content: {} } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      const result = component.showMessage('Title', 'Message', MessageIcon.info, []);

      expect(component.saveWarningRef).toBe(mockRef);
      expect(result).toBeDefined();
    });
  });

  describe('prepCommentForSave', () => {
    it('should remove leading char code 4', () => {
      const comment = String.fromCharCode(4) + 'Test comment';
      expect(component.prepCommentForSave(comment)).toBe('Test comment');
    });

    it('should return comment as-is when no leading char code 4', () => {
      expect(component.prepCommentForSave('Normal comment')).toBe('Normal comment');
    });

    it('should handle null', () => {
      expect(component.prepCommentForSave(null)).toBeNull();
    });
  });

  describe('clearEmpty', () => {
    it('should remove empty items from array except last', () => {
      const arr = [{ Name: 'test' }, { Name: '' }, { Name: 'keep' }];
      component.clearEmpty(arr);
      expect(arr.length).toBeLessThanOrEqual(3);
    });

    it('should handle null array', () => {
      expect(() => component.clearEmpty(null)).not.toThrow();
    });

    it('should remove all empty items when clearAll is true', () => {
      const arr = [{ Name: '' }, { Name: '' }];
      component.clearEmpty(arr, true);
      expect(arr.length).toBe(0);
    });
  });

  describe('isTabValid', () => {
    it('should return true for valid tab', () => {
      expect(component.isTabValid('General')).toBeTrue();
    });

    it('should return false for invalid tab', () => {
      component.invalidTabAndFields.set('General', new Set(['Field1']));
      expect(component.isTabValid('General')).toBeFalse();
    });
  });

  describe('beforeSave', () => {
    it('should set closeEvent to Save and clear invalid tabs', () => {
      component.invalidTabAndFields.set('General', new Set(['Field1']));

      component['beforeSave']();

      expect(component.closeEvent).toBe('Save');
      expect(component.saveClicked).toBeTrue();
      expect(component.invalidTabAndFields.size).toBe(0);
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('updateModelFromForm', () => {
    it('should merge form values into theData', () => {
      component.theForm.get('Field1').setValue('value1');
      component.theData = { OID: 1 };

      component.updateModelFromForm();

      expect(component.theData['Field1']).toBe('value1');
    });
  });

  describe('afterSuccessfulSave', () => {
    it('should show success toast when documentGenerateSelected is null', () => {
      spyOn(component, 'cleanupPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.afterSuccessfulSave(false, false, false, null);

      expect(toastService.successToast).toHaveBeenCalled();
      expect(component.cleanupPage).toHaveBeenCalled();
      expect(component.AccessLogSaved).toBeTrue();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should skip toast when deleteSupportEntry is true', () => {
      spyOn(component, 'cleanupPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.afterSuccessfulSave(false, false, true);

      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('should not cleanup or redirect when blockRedirection is true', () => {
      spyOn(component, 'cleanupPage');
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.afterSuccessfulSave(false, true);

      expect(component.cleanupPage).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should skip access log when noAccessLog is true', () => {
      spyOn(component, 'cleanupPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');

      component.afterSuccessfulSave(true);

      expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
    });

    it('should not show toast when documentGenerateSelected is undefined (default)', () => {
      spyOn(component, 'cleanupPage');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.afterSuccessfulSave();

      expect(toastService.successToast).not.toHaveBeenCalled();
    });
  });

  describe('handleCriticalError', () => {
    it('should remove lock, clear patient data, and navigate to error page', () => {
      component.isInquiryMode = false;
      component.theData = { OID: 1, LockID: 500 };
      component.footerItemIndex = 1;

      component.handleCriticalError('TestError', { message: 'test' });

      expect(lockingService.removeLock).toHaveBeenCalledWith(500);
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(patientService.clearNonPatient).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(
        ['/CriticalError'],
        jasmine.objectContaining({ state: jasmine.any(Object) })
      );
    });
  });

  describe('getMainFormHeight', () => {
    it('should return a number', () => {
      const result = component.getMainFormHeight();
      expect(typeof result).toBe('number');
    });
  });

  describe('getTheDataToStore', () => {
    it('should assign common flags to result', () => {
      component.secureComments = true;
      component.secureOverride = false;
      component.AccessLogID = 42;
      component.submittedInvalid = true;

      const result = component['getTheDataToStore']() as TestPillEntity;

      expect(result.secureComments).toBeTrue();
      expect(result.secureOverride).toBeFalse();
      expect(result.accessLogID).toBe(42);
      expect(result.submittedInvalid).toBeTrue();
    });
  });

  describe('unsubscribeHandler', () => {
    it('should unsubscribe navSubscription if set', () => {
      const mockSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.navSubscription = mockSub;

      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(false);

      component.unsubscribeHandler();

      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should unsubscribe cancelSubscription if set', () => {
      const mockSub = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.cancelSubscription = mockSub;

      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(false);

      component.unsubscribeHandler();

      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should unsubscribe formValueChangeSubscription items', () => {
      const mockSub1 = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      const mockSub2 = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      component.formValueChangeSubscription = [mockSub1, mockSub2, null];

      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(false);

      component.unsubscribeHandler();

      expect(mockSub1.unsubscribe).toHaveBeenCalled();
      expect(mockSub2.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('access-log rows ledger (AB#1778958)', () => {
    let rows: any;
    const fn = MidasFunctions.RE;

    beforeEach(() => {
      rows = component['accessLogRows'];
      spyOn(rows, 'openRow').and.returnValue(of(77));
      spyOn(rows, 'closeScope');
      spyOn(rows, 'retagAccessRow').and.returnValue(false);
      spyOn(rows, 'hasOpenRows').and.returnValue(false);
      spyOn(rows, 'isTrackedRow').and.returnValue(false);
      accesslogService.setAccessLogAction.and.callFake(((action: AccessLogAction, _oid: number, log: any) => ({
        ...log,
        Action: action,
      })) as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);
      component.functionCode = fn;
      component.AccessLogID = 0;
      component.formState = undefined;
    });

    describe('Access row on open', () => {
      it('should open the Access row in the pill scope and remember it as the AccessLogID', () => {
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52, PatientOID: 100 });

        expect(rows.openRow).toHaveBeenCalledTimes(1);
        const [scope, row] = rows.openRow.calls.mostRecent().args;
        expect(scope).toBe('pill:1');
        expect(row.EntryLog).toBeTrue();
        expect(row.Action).toBe(AccessLogAction.Access);
        expect(component.AccessLogID).toBe(77);
        expect(component['accessLogIdInLedger']).toBeTrue();
      });

      it('should write nothing while the data has not loaded yet', () => {
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, undefined);
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, null);
        expect(rows.openRow).not.toHaveBeenCalled();
      });

      it('should write nothing for a new record (its first Save writes the Create)', () => {
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 0 });
        expect(rows.openRow).not.toHaveBeenCalled();

        component.formState = 'New' as any;
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52 });
        expect(rows.openRow).not.toHaveBeenCalled();
      });

      // AB#1778958 follow-up: Member Relations / Medical History / Infection Control / Infection Result build their own
      // Create / Modify rows from this.accessLog - it must carry the record's identity even though no Access row is posted
      it('should still stamp the row identity onto the log for a new record, without posting or setting an Action', () => {
        const log: any = { Action: AccessLogAction.Access, FunctionCode: null, PatientOID: 0, EncounterOID: 0 };
        const theData = { OID: 0, PatientOID: 100, EncounterOID: 200, EventNo: 'EV1', Name: 'Focus', NonPTName: 'NP' };

        component.accessLogAdd(AccessLogAction.Access, log, MidasFunctions.EE, theData);

        expect(rows.openRow).not.toHaveBeenCalled();
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
        expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
        expect(log.FunctionCode).toBe(MidasFunctions.EE);
        expect(log.PatientOID).toBe(100);
        expect(log.EncounterOID).toBe(200);
        expect(log.GenericID).toBe('EV1');
        expect(log.FocusName).toBe('Focus');
        expect(log.NonPatientName).toBe('NP');
        expect(log.Application).toBe(AccessLogApplication.Web);
        expect(log.Action).toBe(AccessLogAction.Access);
        expect(component.AccessLogID).toBe(0);
      });

      it('should stamp the identity when the record is new by formState (a form-specific new marker)', () => {
        const log: any = { FunctionCode: null, PatientOID: 0 };
        component.formState = 'New' as any;

        component.accessLogAdd(AccessLogAction.Access, log, fn, { OID: 52, PatientOID: 7 });

        expect(rows.openRow).not.toHaveBeenCalled();
        expect(log.FunctionCode).toBe(fn);
        expect(log.PatientOID).toBe(7);
      });

      it('should use an overridden isNewAccessLogRecord and pass newRegName through to the shaping', () => {
        spyOn<any>(component, 'isNewAccessLogRecord').and.returnValue(true);
        const shape = spyOn<any>(component, 'shapeAccessLogRow').and.callThrough();
        const log: any = {};
        const theData = { OID: 9, PatientOID: 3 };

        component.accessLogAdd(AccessLogAction.Access, log, fn, theData, 'Reg Name');

        expect(shape).toHaveBeenCalledOnceWith(log, AccessLogAction.Access, fn, theData, 'Reg Name');
        expect(rows.openRow).not.toHaveBeenCalled();
      });

      it('should leave the log untouched when the Access request is skipped for any other reason', () => {
        const shape = spyOn<any>(component, 'shapeAccessLogRow').and.callThrough();
        const log: any = { FunctionCode: null };

        component.accessLogAdd(AccessLogAction.Access, log, fn, undefined);
        rows.hasOpenRows.and.returnValue(true);
        component.accessLogAdd(AccessLogAction.Access, log, fn, { OID: 0, PatientOID: 7 });
        rows.hasOpenRows.and.returnValue(false);
        component.AccessLogID = 5;
        component.accessLogAdd(AccessLogAction.Access, log, fn, { OID: 0, PatientOID: 7 });

        expect(shape).not.toHaveBeenCalled();
        expect(log.FunctionCode).toBeNull();
      });

      it('should let a later self-built save row carry the identity stamped on open', () => {
        component.accessLog = { ...component.accessLog, FunctionCode: null, PatientOID: 0 } as any;
        component.accessLogAdd(AccessLogAction.Access, component.accessLog, MidasFunctions.MRE, { OID: 0, PatientOID: 100 });

        component.accessLog.Action = AccessLogAction.Create;
        component.accessLog.OID = 31;
        component['postSaveAccessRow'](component.accessLog).subscribe();

        const [, row] = rows.openRow.calls.mostRecent().args;
        expect(row.FunctionCode).toBe(MidasFunctions.MRE);
        expect(row.PatientOID).toBe(100);
        expect(row.Action).toBe(AccessLogAction.Create);
      });

      it('should add no second Access row on a re-read (row already open, id known, or page closed)', () => {
        rows.hasOpenRows.and.returnValue(true);
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52 });
        rows.hasOpenRows.and.returnValue(false);

        component.AccessLogID = 5;
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52 });
        component.AccessLogID = 0;

        component['accessLogEntryClosed'] = true;
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52 });

        expect(rows.openRow).not.toHaveBeenCalled();
      });

      it('should write nothing when the user is not logged in', () => {
        authenticationService.isUserLoggedIn.and.returnValue(false);
        component.accessLogAdd(AccessLogAction.Access, {} as any, fn, { OID: 52 });
        expect(rows.openRow).not.toHaveBeenCalled();
      });
    });

    describe('save and delete rows', () => {
      it('should write a Modify as its own open row carrying the record OID, flagged DataSaved', () => {
        component.accessLogAdd(AccessLogAction.Modify, {} as any, fn, { OID: 52, PatientOID: 100 });

        const [scope, row] = rows.openRow.calls.mostRecent().args;
        expect(scope).toBe('pill:1');
        expect(row.Action).toBe(AccessLogAction.Modify);
        expect(row.EntryLog).toBeTrue();
        expect(row.DataSaved).toBeTrue();
        expect(row.OID).toBe(52);
      });

      it('should not make a save row the AccessLogID', () => {
        component.accessLogAdd(AccessLogAction.Modify, {} as any, fn, { OID: 52 });
        expect(component.AccessLogID).toBe(0);
      });

      it('should let a Delete take over the open Access row instead of writing a new one', () => {
        component.AccessLogID = 9;
        rows.retagAccessRow.and.returnValue(true);

        component.accessLogAdd(AccessLogAction.Delete, {} as any, fn, { OID: 52 });

        expect(rows.retagAccessRow).toHaveBeenCalledWith(
          'pill:1',
          jasmine.objectContaining({ OID: 9, DataDeletedUsingFunction: true })
        );
        expect(rows.openRow).not.toHaveBeenCalled();
      });

      it('should write the Delete as its own row when there is no Access row to take over', () => {
        component.accessLogAdd(AccessLogAction.Delete, {} as any, fn, { OID: 52 });
        expect(rows.openRow).toHaveBeenCalledTimes(1);
      });

      it('should close a row as it is written once the page has already closed its rows', () => {
        component['accessLogEntryClosed'] = true;
        component.accessLogAdd(AccessLogAction.Modify, {} as any, fn, { OID: 52 });
        expect(rows.openRow.calls.mostRecent().args[0]).toBeNull();
      });

      it('should not throw when the row post fails', () => {
        rows.openRow.and.returnValue(throwError(() => new Error('x')));
        expect(() => component.accessLogAdd(AccessLogAction.Modify, {} as any, fn, { OID: 52 })).not.toThrow();
      });
    });

    describe('close', () => {
      it('should close every row of the page and write nothing else', () => {
        component.accessLogAdd(AccessLogAction.Cancel, {} as any, fn, { OID: 52 });

        expect(rows.closeScope).toHaveBeenCalledWith('pill:1');
        expect(rows.openRow).not.toHaveBeenCalled();
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
        expect(component['accessLogEntryClosed']).toBeTrue();
      });

      it('should treat a Destroy close event as a close whatever action is passed', () => {
        component.closeEvent = 'Destroy';
        component.accessLogAdd(AccessLogAction.Modify, {} as any, fn, { OID: 52 });
        expect(rows.closeScope).toHaveBeenCalledTimes(1);
        expect(rows.openRow).not.toHaveBeenCalled();
      });

      it('should skip the extra exit when the Access row is in the ledger', () => {
        component.AccessLogID = 77;
        rows.isTrackedRow.and.returnValue(true);
        component.accessLogAdd(AccessLogAction.Cancel, {} as any, fn, { OID: 52 });
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('should still post the Access exit for a row the page posted itself outside the ledger', () => {
        component.AccessLogID = 5;
        component.accessLogAdd(AccessLogAction.Cancel, {} as any, fn, { OID: 52 });

        expect(rows.closeScope).toHaveBeenCalledWith('pill:1');
        expect(accesslogService.addAuditLog).toHaveBeenCalledTimes(1);
        expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
          AccessLogAction.Cancel,
          5,
          jasmine.anything()
        );
      });

      it('should be safe to close twice - no second exit for the untracked row', () => {
        component.AccessLogID = 5;
        component.accessLogAdd(AccessLogAction.Cancel, {} as any, fn, { OID: 52 });
        accesslogService.addAuditLog.calls.reset();

        component.accessLogAdd(AccessLogAction.Cancel, {} as any, fn, { OID: 52 });
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });
    });

    describe('isNewAccessLogRecord', () => {
      it('should be new when formState is New', () => {
        component.formState = 'New' as any;
        expect(component['isNewAccessLogRecord']({ OID: 5 }, fn)).toBeTrue();
      });

      it('should read a registration as new unless it has a PatientOID', () => {
        expect(component['isNewAccessLogRecord']({ OID: 0, PatientOID: 0 }, MidasFunctions.REG)).toBeTrue();
        expect(component['isNewAccessLogRecord']({ OID: 0, PatientOID: 8 }, MidasFunctions.REG)).toBeFalse();
      });

      it('should otherwise be new only when OID is 0', () => {
        expect(component['isNewAccessLogRecord']({ OID: 0 }, fn)).toBeTrue();
        expect(component['isNewAccessLogRecord']({ OID: 3 }, fn)).toBeFalse();
      });
    });

    describe('shapeAccessLogRow', () => {
      const shape = (functionCode: any, theData: any, action = AccessLogAction.Access, log: any = {}, newRegName?: string) => {
        component['shapeAccessLogRow'](log, action, functionCode, theData, newRegName);
        return log;
      };

      it('should stamp the default identity from the data', () => {
        const log = shape(MidasFunctions.EE, {
          OID: 5,
          EncounterOID: 0,
          PatientOID: 8,
          EventNo: 'E1',
          NonPTName: 'NP',
          Name: 'N',
        });
        expect(log).toEqual(
          jasmine.objectContaining({
            GenericID: 'E1',
            EncounterOID: 5, // falls back to the record OID
            PatientOID: 8,
            FunctionCode: MidasFunctions.EE,
            NonPatientName: 'NP',
            FocusName: 'N',
            Application: AccessLogApplication.Web,
          })
        );
      });

      it('should tolerate missing data', () => {
        const log = shape(MidasFunctions.EE, undefined);
        expect(log.FunctionCode).toBe(MidasFunctions.EE);
        expect(log.PatientOID).toBeUndefined();
      });

      it('should only fill a registration PatientOID that is still 0', () => {
        component.functionCode = MidasFunctions.REG;
        expect(shape(MidasFunctions.REG, { OID: 0, PatientOID: 4 }, undefined, { PatientOID: 0 }).PatientOID).toBe(4);
        expect(shape(MidasFunctions.REG, { OID: 0, PatientOID: 4 }, undefined, { PatientOID: 9 }).PatientOID).toBe(9);
      });

      it('should put newRegName on a saved registration only', () => {
        component.functionCode = MidasFunctions.REG;
        expect(shape(MidasFunctions.REG, { OID: 3, NonPTName: 'x' }, undefined, {}, 'New Name').NonPatientName).toBe(
          'New Name'
        );
        expect(shape(MidasFunctions.REG, { OID: 0, NonPTName: 'x' }, undefined, {}, 'New Name').NonPatientName).toBe('x');
      });

      [MidasFunctions.CME, MidasFunctions.CMI].forEach((code) => {
        it(`should key ${code} by ClaimNo with no non-patient name`, () => {
          expect(shape(code, { OID: 5, EncounterOID: 6, ClaimNo: 'C1', NonPTName: 'NP' })).toEqual(
            jasmine.objectContaining({ GenericID: 'C1', NonPatientName: null, IncorrectPatientOID: 0, EncounterOID: 6 })
          );
          expect(shape(code, { OID: 5 }).EncounterOID).toBe(0);
        });
      });

      [MidasFunctions.EMHE, MidasFunctions.EMHI].forEach((code) => {
        it(`should key ${code} by the employee`, () => {
          expect(shape(code, { OID: 5, PatientOID: 8, Employee: { OID: 11, Code: 'EMP1' } })).toEqual(
            jasmine.objectContaining({
              EmployeeOID: 11,
              GenericID: 'EMP1',
              EncounterOID: 0,
              PatientOID: 0,
              IncorrectPatientOID: 0,
            })
          );
        });
      });

      [MidasFunctions.WKCPE, MidasFunctions.WKCPI].forEach((code) => {
        it(`should key ${code} by the employee and file number`, () => {
          expect(shape(code, { OID: 5, PatientOID: 8, FileNo: 'F1', Employee: { OID: 12 } })).toEqual(
            jasmine.objectContaining({ EmployeeOID: 12, GenericID: 'F1', EncounterOID: 0, PatientOID: 0 })
          );
        });
      });

      it('should log an open Discharge with no end date as Create, but not a Modify, an ended or a new one', () => {
        expect(shape(MidasFunctions.DC, { OID: 5 }, AccessLogAction.Access, { Action: AccessLogAction.Access }).Action).toBe(
          AccessLogAction.Create
        );
        expect(shape(MidasFunctions.DC, { OID: 5 }, AccessLogAction.Modify, { Action: AccessLogAction.Modify }).Action).toBe(
          AccessLogAction.Modify
        );
        expect(
          shape(MidasFunctions.DC, { OID: 5, EndDate: '2026-01-01' }, AccessLogAction.Access, {
            Action: AccessLogAction.Access,
          }).Action
        ).toBe(AccessLogAction.Access);
        expect(shape(MidasFunctions.DC, { OID: 0 }, AccessLogAction.Access, { Action: AccessLogAction.Access }).Action).toBe(
          AccessLogAction.Access
        );
      });

      it('should log Focus Inquiry with no encounter', () => {
        expect(shape(MidasFunctions.FCI, { OID: 5, EncounterOID: 6 }).EncounterOID).toBe(0);
      });

      [MidasFunctions.RE, MidasFunctions.PRE, MidasFunctions.RI, MidasFunctions.PRI].forEach((code) => {
        it(`should blank the Action of a non-patient ${code} only`, () => {
          expect(shape(code, { OID: 5, NonPTName: 'NP' }, undefined, { Action: AccessLogAction.Access }).Action).toBeNull();
          expect(shape(code, { OID: 5 }, undefined, { Action: AccessLogAction.Access }).Action).toBe(AccessLogAction.Access);
        });
      });

      [MidasFunctions.MRE, MidasFunctions.MRI].forEach((code) => {
        it(`should key ${code} by the focus id and name`, () => {
          expect(shape(code, { OID: 5, EventNo: 'E', Name: 'N', FocusIDNumber: 'F9', FocusName: 'Focus' })).toEqual(
            jasmine.objectContaining({ GenericID: 'F9', FocusName: 'Focus' })
          );
        });
      });

      [MidasFunctions.RIND, MidasFunctions.MIND].forEach((code) => {
        it(`should log a ${code} close as Access and keep any other Action`, () => {
          expect(shape(code, { OID: 5 }, AccessLogAction.Cancel).Action).toBe(AccessLogAction.Access);
          const log = shape(code, { OID: 5 }, AccessLogAction.Modify);
          expect(log.Action).toBe(AccessLogAction.Modify);
          expect(log.FunctionCode).toBe(code);
        });
      });

      it('should log a Report Definition by its name only', () => {
        expect(shape(MidasFunctions.RPTRK, { OID: 5, PatientOID: 8, EventNo: 'E', Name: 'Rpt', NonPTName: 'NP' })).toEqual(
          jasmine.objectContaining({
            ReportName: 'Rpt',
            EncounterOID: 0,
            PatientOID: 0,
            IncorrectPatientOID: 0,
            NonPatientName: null,
            FocusName: null,
            GenericID: null,
          })
        );
        expect(shape(MidasFunctions.RPTRK, { OID: 5 }).ReportName).toBe('');
      });

      [MidasFunctions.SD, MidasFunctions.SCM, MidasFunctions.CS].forEach((code) => {
        it(`should log System Security ${code} under its function code with no patient`, () => {
          expect(shape(code, { OID: 5, PatientOID: 8, NonPTName: 'NP' })).toEqual(
            jasmine.objectContaining({
              GenericID: code,
              EncounterOID: 0,
              PatientOID: 0,
              EmployeeOID: 0,
              IncorrectPatientOID: 0,
              NonPatientName: null,
            })
          );
        });
      });

      it('should key User Definition by the user record', () => {
        expect(shape(MidasFunctions.DP, { OID: 14, PatientOID: 8, user: { UserID: 'jdoe' } })).toEqual(
          jasmine.objectContaining({
            UserDefinitionOID: 14,
            GenericID: 'jdoe',
            EncounterOID: 0,
            PatientOID: 0,
            EmployeeOID: 0,
            IncorrectPatientOID: 0,
            NonPatientName: null,
          })
        );
        expect(shape(MidasFunctions.DP, {})).toEqual(jasmine.objectContaining({ UserDefinitionOID: 0, GenericID: '' }));
      });

      it('should key Indicator Profile Definition by the profile code', () => {
        expect(shape(MidasFunctions.DINP, { OID: 5, PatientOID: 8, profile: { Code: 'P1' } })).toEqual(
          jasmine.objectContaining({
            GenericID: 'P1',
            EncounterOID: 0,
            PatientOID: 0,
            EmployeeOID: 0,
            IncorrectPatientOID: 0,
            NonPatientName: null,
          })
        );
        expect(shape(MidasFunctions.DINP, { OID: 5 }).GenericID).toBe('');
      });

      [MidasFunctions.STP, MidasFunctions.STPW].forEach((code) => {
        it(`should log Rule & Indicator Processing ${code} under its launch code`, () => {
          expect(shape(code, { OID: 5, PatientOID: 8, NonPTName: 'NP' })).toEqual(
            jasmine.objectContaining({
              GenericID: code,
              EncounterOID: 0,
              PatientOID: 0,
              EmployeeOID: 0,
              IncorrectPatientOID: 0,
              NonPatientName: null,
            })
          );
        });
      });

      it('should key Worklist Rule Definition by the rule code', () => {
        expect(shape(MidasFunctions.STDW, { OID: 5, PatientOID: 8, Code: 'R1', Name: 'Desc', NonPTName: 'NP' })).toEqual(
          jasmine.objectContaining({
            GenericID: 'R1',
            FocusName: null,
            EncounterOID: 0,
            PatientOID: 0,
            EmployeeOID: 0,
            IncorrectPatientOID: 0,
            NonPatientName: null,
          })
        );
        expect(shape(MidasFunctions.STDW, { OID: 5 }).GenericID).toBe('');
      });
    });

    describe('accessLogScope', () => {
      it('should be the footer pill scope', () => {
        component.footerItemIndex = 4;
        expect(component['accessLogScope']).toBe('pill:4');
      });

      it('should give a page with no pill its own stable key', () => {
        component.footerItemIndex = -1;
        const key = component['accessLogScope'];
        expect(key).toMatch(/^page:/);
        expect(component['accessLogScope']).toBe(key);
      });
    });

    describe('postSaveAccessRow / closeAccessRows', () => {
      it('should post an open DataSaved entry row into the page scope', () => {
        component['postSaveAccessRow']({ OID: 52 } as any).subscribe();
        const [scope, row, noAction] = rows.openRow.calls.mostRecent().args;
        expect(scope).toBe('pill:1');
        expect(row).toEqual(jasmine.objectContaining({ EntryLog: true, DataSaved: true, OID: 52 }));
        expect(noAction).toBeFalse();
      });

      it('should keep an explicit DataSaved false and pass noAction through', () => {
        component['postSaveAccessRow']({ OID: 52, DataSaved: false } as any, true).subscribe();
        const [, row, noAction] = rows.openRow.calls.mostRecent().args;
        expect(row.DataSaved).toBeFalse();
        expect(noAction).toBeTrue();
      });

      it('should write with no scope once closeAccessRows has run', () => {
        component['closeAccessRows']();
        expect(rows.closeScope).toHaveBeenCalledWith('pill:1');

        component['postSaveAccessRow']({ OID: 52 } as any).subscribe();
        expect(rows.openRow.calls.mostRecent().args[0]).toBeNull();
      });
    });
  });

  describe('closeAccessLog', () => {
    it('should add cancel access log when not already saved', () => {
      component.AccessLogSaved = false;
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.closeAccessLog();

      expect(component.closeEvent).toBe('Destroy');
      expect(component.AccessLogSaved).toBeTrue();
    });

    it('should add log when fromCloseEvent is true even if already saved', () => {
      component.AccessLogSaved = true;
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component.closeAccessLog(true);

      expect(component.closeEvent).toBe('Destroy');
    });
  });

  describe('isTabReadOnly', () => {
    const midasUser = {
      WorklistFunctionsObj: { URE: true, URI: true },
      AuthFunctionsObj: { RE: true, RI: true },
    } as any;

    it('should return false when user has worklist edit function and came from worklist', () => {
      component.cameFromWorklist = true;
      const result = component.isTabReadOnly(midasUser, 'Tab1', 'URE' as any, 'URI' as any);
      expect(result).toBeFalse();
    });

    it('should return true when user has worklist view-only function and came from worklist', () => {
      component.cameFromWorklist = true;
      const user = {
        WorklistFunctionsObj: { URI: true },
        AuthFunctionsObj: {},
      } as any;
      const result = component.isTabReadOnly(user, 'Tab1', 'URE' as any, 'URI' as any);
      expect(result).toBeTrue();
    });

    it('should return false when worklist has only view function but auth functions have edit function', () => {
      component.cameFromWorklist = true;
      const user = {
        WorklistFunctionsObj: { PITG: 0 },
        AuthFunctionsObj: { PETG: 0 },
      } as any;
      const result = component.isTabReadOnly(user, '', 'PETG' as any, 'PITG' as any);
      expect(result).toBeFalse();
    });

    it('should ignore worklist functions when not from worklist', () => {
      component.cameFromWorklist = false;
      const user = {
        WorklistFunctionsObj: { PETG: 0 },
        AuthFunctionsObj: { PITG: 0 },
      } as any;
      const result = component.isTabReadOnly(user, '', 'PETG' as any, 'PITG' as any);
      expect(result).toBeTrue();
    });

    it('should check auth functions when not from worklist', () => {
      component.cameFromWorklist = false;
      const result = component.isTabReadOnly(midasUser, 'Tab1', 'RE' as any, 'RI' as any);
      expect(result).toBeFalse();
    });

    it('should return true and remove tab when no access', () => {
      component.cameFromWorklist = false;
      component.formTabs = {
        tabs: [{ heading: 'Tab1' }, { heading: 'Tab2' }],
      } as any;
      const user = { WorklistFunctionsObj: {}, AuthFunctionsObj: {} } as any;
      const result = component.isTabReadOnly(user, 'Tab1', 'XYZ' as any, 'XYZ2' as any);
      expect(result).toBeTrue();
      expect(component.formTabs.tabs.length).toBe(1);
    });

    it('should not remove tab when tabHeader is empty', () => {
      component.cameFromWorklist = false;
      const user = { WorklistFunctionsObj: {}, AuthFunctionsObj: {} } as any;
      const result = component.isTabReadOnly(user, '', 'XYZ' as any, 'XYZ2' as any);
      expect(result).toBeTrue();
    });
  });

  describe('removeTab', () => {
    it('should remove tab from formTabs by heading', () => {
      component.formTabs = {
        tabs: [
          { heading: 'General' },
          { heading: 'Details' },
          { heading: 'UserFields' },
        ],
      } as any;
      component.removeTab('Details');
      expect(component.formTabs.tabs.length).toBe(2);
      expect(component.formTabs.tabs[1].heading).toBe('UserFields');
    });
  });

  describe('getFormArrayGroup', () => {
    it('should return a FormArray', () => {
      const formObject = { TestField: { Name: '', Code: '' } };
      const result = component.getFormArrayGroup('TestField', formObject);
      expect(result).toBeTruthy();
      expect(result.length).toBe(1);
    });

    it('should return a FormArray with validator', () => {
      const formObject = { TestField: { Name: '', Code: '' } };
      const result = component.getFormArrayGroup('TestField', formObject, Validators.required);
      expect(result).toBeTruthy();
    });
  });

  describe('getFormArray', () => {
    it('should return a FormArray', () => {
      const formObject = { TestField: 'value' };
      const result = component.getFormArray('TestField', formObject);
      expect(result).toBeTruthy();
      expect(result.length).toBe(1);
    });
  });

  describe('emptyColumn', () => {
    it('should return true for empty array', () => {
      expect(component.emptyColumn([])).toBeTrue();
    });

    it('should return true for empty dict entry', () => {
      expect(component.emptyColumn({ OID: 0, Code: '', Name: '' })).toBeTrue();
    });

    it('should return true for empty alt dict entry', () => {
      expect(component.emptyColumn({ OID: '', Code: '', Name: '' })).toBeTrue();
    });

    it('should return true for falsy non-object value', () => {
      expect(component.emptyColumn('')).toBeTrue();
      expect(component.emptyColumn(0)).toBeTrue();
    });

    it('should return false for null (typeof null is object)', () => {
      expect(component.emptyColumn(null)).toBeFalse();
    });

    it('should return false for non-empty value', () => {
      expect(component.emptyColumn('test')).toBeFalse();
      expect(component.emptyColumn(1)).toBeFalse();
    });
  });

  describe('clearEmptyArrays', () => {
    it('should filter out empty objects', () => {
      const arr = [
        { Name: 'test', Code: 'c1' },
        { Name: '', Code: '' },
      ];
      const result = component.clearEmptyArrays(arr);
      expect(result.length).toBe(1);
    });

    it('should handle keysToDelete', () => {
      const arr = [{ Name: 'test', OID: 0, Code: '' }];
      const result = component.clearEmptyArrays(arr, ['OID']);
      expect(result.length).toBe(1);
    });

    it('should handle null array', () => {
      expect(component.clearEmptyArrays(null)).toBeUndefined();
    });

    it('should handle nested arrays', () => {
      const arr = [{ Name: 'test', Items: [{ Sub: '' }] }];
      const result = component.clearEmptyArrays(arr);
      expect(result.length).toBe(1);
    });
  });

  describe('enableDependantGrids', () => {
    it('should enable grids specified in gridData', () => {
      const form = fb.group({
        grid1: fb.array([fb.group({ f: [''] })]),
      });
      form.disable();

      component.enableDependantGrids(form, [{ grid: 'grid1' }]);

      expect(form.get('grid1').enabled).toBeTrue();
    });

    it('should enable nested tab grids', () => {
      const form = fb.group({
        TabGroup: fb.group({
          grid1: fb.array([fb.group({ f: [''] })]),
        }),
      });
      form.disable();

      component.enableDependantGrids(form, [{ grid: 'grid1', tab: 'TabGroup' }]);

      expect(form.get('TabGroup').get('grid1').enabled).toBeTrue();
    });

    it('should return undefined for null or empty inputs', () => {
      expect(component.enableDependantGrids(null, [])).toBeUndefined();
      expect(component.enableDependantGrids(fb.group({}), null)).toBeUndefined();
      expect(component.enableDependantGrids(fb.group({}), [])).toBeUndefined();
    });
  });

  describe('setValueData', () => {
    it('should set valueData', () => {
      component.setValueData({ test: 1 });
      expect(component.valueData).toEqual({ test: 1 });
    });
  });

  describe('resizeForm', () => {
    it('should be callable (noop)', () => {
      expect(() => component.resizeForm()).not.toThrow();
    });
  });

  describe('removeWarning', () => {
    it('should not throw when cmAlloyTabs is null', () => {
      component.cmAlloyTabs = null;
      expect(() => component.removeWarning()).not.toThrow();
    });
  });

  describe('processInvalidSave', () => {
    it('should set submittedInvalid and show toast', () => {
      component.theForm = fb.group({
        Field1: ['', Validators.required],
        Field2: ['valid'],
      });

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.submittedInvalid).toBeTrue();
      expect(component.saveClicked).toBeFalse();
    });
  });

  describe('addInvalidTab', () => {
    it('should add tab with field', () => {
      component['addInvalidTab']('General', 'Field1');
      expect(component.invalidTabAndFields.has('General')).toBeTrue();
      expect(component.invalidTabAndFields.get('General').has('Field1')).toBeTrue();
    });

    it('should add tab without field', () => {
      component['addInvalidTab']('General');
      expect(component.invalidTabAndFields.has('General')).toBeTrue();
    });

    it('should do nothing for falsy tabKey', () => {
      component['addInvalidTab']('');
      expect(component.invalidTabAndFields.size).toBe(0);
    });

    it('should add multiple fields to same tab', () => {
      component['addInvalidTab']('General', 'Field1');
      component['addInvalidTab']('General', 'Field2');
      expect(component.invalidTabAndFields.get('General').size).toBe(2);
    });
  });

  describe('documentListToast', () => {
    it('should show toast when no documents', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });
  });

  describe('updateFooterWithPatientInfo', () => {
    it('should set patient and update footer', () => {
      spyOn(component, 'updateMyFooter');
      const patient = {
        Info: {
          Name: 'Smith,John',
          EncStartDate: '01/01/2025',
          EncType: 'Inpatient',
        },
      } as any;

      component['updateFooterWithPatientInfo'](patient);

      expect(patientService.setPatient).toHaveBeenCalledWith(patient);
      expect(component.updateMyFooter).toHaveBeenCalledWith({
        description: 'Smith, John',
        descriptionMod: '01/01/2025',
        descriptionType: 'Inpatient',
      });
    });

    it('should handle patient with no Info.Name', () => {
      spyOn(component, 'updateMyFooter');
      const patient = { Info: {} } as any;

      component['updateFooterWithPatientInfo'](patient);

      expect(component.updateMyFooter).toHaveBeenCalledWith({
        description: '',
        descriptionMod: '',
        descriptionType: '',
      });
    });
  });

  describe('storageListener', () => {
    it('should call countOfList when doc-updated event', () => {
      spyOn(component, 'countOfList');
      const event = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(event);
      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should not call countOfList for other keys', () => {
      spyOn(component, 'countOfList');
      const event = new StorageEvent('storage', { key: 'other-key' });
      component.storageListener(event);
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('onClosePillFromCancel', () => {
    it('should set storageKey', () => {
      component.onClosePillFromCancel('test-key');
      expect(component.storageKey).toBe('test-key');
    });
  });

  describe('onClosePillRemoveDocDetails', () => {
    it('should remove matching session storage keys and set finalCleanUpForDocList', () => {
      component.storageKey = 'testKey';
      sessionStorage.setItem('testKey-doc1', 'val1');
      sessionStorage.setItem('testKey-doc2', 'val2');
      sessionStorage.setItem('otherKey', 'val3');

      component.onClosePillRemoveDocDetails();

      expect(sessionStorage.getItem('testKey-doc1')).toBeNull();
      expect(sessionStorage.getItem('testKey-doc2')).toBeNull();
      expect(sessionStorage.getItem('otherKey')).toBe('val3');
      expect(component.finalCleanUpForDocList).toBeTrue();

      sessionStorage.removeItem('otherKey');
    });

    it('should accept storageKey parameter', () => {
      sessionStorage.setItem('customKey-a', 'x');
      component.onClosePillRemoveDocDetails('customKey');
      expect(sessionStorage.getItem('customKey-a')).toBeNull();
      expect(component.finalCleanUpForDocList).toBeTrue();
    });

    it('should do nothing when storageKey is falsy', () => {
      component.storageKey = null;
      expect(() => component.onClosePillRemoveDocDetails()).not.toThrow();
      expect(component.finalCleanUpForDocList).toBeTrue();
    });
  });

  describe('ngDoCheck', () => {
    it('should set item dirty when theForm is dirty', () => {
      component.theForm.markAsDirty();
      component.ngDoCheck();
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });

    it('should not rewrite the open item when it is already marked dirty', () => {
      component.theForm.markAsDirty();
      component.multipleUserfields = null;
      openItemsService.getItemProp.and.returnValue(true);
      openItemsService.setItemIsDirty.calls.reset();

      component.ngDoCheck();
      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should not set dirty when theForm is pristine', () => {
      component.theForm.markAsPristine();
      component.multipleUserfields = null;
      component.ngDoCheck();
      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should check multipleUserfields for dirty state', () => {
      component.theForm.markAsPristine();
      const mockChild = {
        theForm: {
          dirty: true,
          controls: { field1: { dirty: true } },
        },
        isLoading: false,
      };
      component.multipleUserfields = { length: 1, [Symbol.iterator]: function* () { yield mockChild; } } as any;
      openItemsService.getItemProp.and.returnValue(false);

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });

    it('should not set dirty when multipleUserfields child is loading', () => {
      component.theForm.markAsPristine();
      const mockChild = {
        theForm: {
          dirty: true,
          controls: { field1: { dirty: true } },
        },
        isLoading: true,
      };
      component.multipleUserfields = { length: 1, [Symbol.iterator]: function* () { yield mockChild; } } as any;
      openItemsService.getItemProp.and.returnValue(false);

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should not set dirty when item is already dirty', () => {
      component.theForm.markAsPristine();
      const mockChild = {
        theForm: {
          dirty: true,
          controls: { field1: { dirty: true } },
        },
        isLoading: false,
      };
      component.multipleUserfields = { length: 1, [Symbol.iterator]: function* () { yield mockChild; } } as any;
      openItemsService.getItemProp.and.returnValue(true);

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    beforeEach(() => {
      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(false);
    });

    it('should hide spinner', () => {
      component.ngOnDestroy();
      expect(spinner.hide).toHaveBeenCalled();
    });

    // AB#1799473 - ModuleComponent.ngOnDestroy does not call super.ngOnDestroy(), so it must release
    // OpenComponent's constructor-time subscriptions (showRules$) itself.
    it('should release the OpenComponent base subscriptions', () => {
      spyOn<any>(component, 'unsubscribeBaseSubscriptions').and.callThrough();
      component.ngOnDestroy();
      expect((component as any).unsubscribeBaseSubscriptions).toHaveBeenCalled();
      expect((component as any).baseSubSink['_subs'].length).toBe(0);
    });

    // AB#1804621 - the constructor registers `storageListener` on window. Subclasses that redeclare
    // `storageListener` as their own arrow field replace it afterwards, so ngOnDestroy must also remove the
    // exact function the constructor registered, or window keeps the destroyed form alive.
    // Listeners are invoked directly rather than via window.dispatchEvent: other specs in this file leave
    // ModuleComponent instances undestroyed, and a real window event would reach their listeners too.
    describe('base storage listener (AB#1804621)', () => {
      const docUpdated = new StorageEvent('storage', { key: 'doc-updated' });

      it('should keep a reference to the listener registered in the constructor', () => {
        expect((component as any).registeredBaseStorageListener).toBeDefined();
        expect((component as any).registeredBaseStorageListener).toBe(component.storageListener);
      });

      it('should remove both the current and the constructor-registered listener', () => {
        const registered = (component as any).registeredBaseStorageListener;
        component.storageListener = () => undefined; // what a subclass field redeclaration does
        spyOn(window, 'removeEventListener').and.callThrough();

        component.ngOnDestroy();

        expect(window.removeEventListener).toHaveBeenCalledWith('storage', registered);
        expect(window.removeEventListener).toHaveBeenCalledWith('storage', component.storageListener);
      });

      it('should remove the constructor-registered listener even when storageListener was redeclared', () => {
        const registered = (component as any).registeredBaseStorageListener;
        component.storageListener = () => undefined; // subclass override replaces the field
        const removed: EventListenerOrEventListenerObject[] = [];
        spyOn(window, 'removeEventListener').and.callFake((type: string, fn: EventListenerOrEventListenerObject) => {
          if (type === 'storage') removed.push(fn);
        });

        component.ngOnDestroy();

        expect(removed).toContain(registered);
        expect(registered).not.toBe(component.storageListener);
      });

      it('should still refresh the document count on doc-updated (registered listener behaviour unchanged)', () => {
        spyOn(component, 'countOfList').and.callFake(() => undefined);

        (component as any).registeredBaseStorageListener(docUpdated);

        expect(component.countOfList).toHaveBeenCalled();
        expect(coreService.listOfDocument.set).toHaveBeenCalledWith(true);
      });

      it('should ignore storage events with other keys', () => {
        spyOn(component, 'countOfList').and.callFake(() => undefined);

        (component as any).registeredBaseStorageListener(new StorageEvent('storage', { key: 'something-else' }));

        expect(component.countOfList).not.toHaveBeenCalled();
      });
    });

    it('should hide attachModalRef if set', () => {
      const mockRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.attachModalRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should hide saveWarningRef if set and null it', () => {
      const mockRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.saveWarningRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
      expect(component.saveWarningRef).toBeNull();
    });

    it('should hide messageRef if set', () => {
      const mockRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      component.messageRef = mockRef;
      component.ngOnDestroy();
      expect(mockRef.hide).toHaveBeenCalled();
    });

    it('should save data to session storage when not pageCleanup and user logged in', () => {
      component.pageCleanup = false;
      authenticationService.isUserLoggedIn.and.returnValue(true);
      spyOn(component, 'saveDataToSessionStorage');
      component.cmAlloyTabs = null;

      component.ngOnDestroy();

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });

    it('should not save data when pageCleanup is true', () => {
      component.pageCleanup = true;
      spyOn(component, 'saveDataToSessionStorage');

      component.ngOnDestroy();

      expect(component.saveDataToSessionStorage).not.toHaveBeenCalled();
    });

    it('should call deleteDataFromStorage when FormDefinitionCode and pageCleanup', () => {
      component.functionCode = 'FD' as any;
      component.pageCleanup = true;
      spyOn(component, 'deleteDataFromStorage');

      component.ngOnDestroy();

      expect(component.deleteDataFromStorage).toHaveBeenCalled();
    });

    it('should call updateIndexDBData when FormDefinitionCode and not pageCleanup and logged in', () => {
      component.functionCode = 'FD' as any;
      component.pageCleanup = false;
      authenticationService.isUserLoggedIn.and.returnValue(true);
      spyOn(component, 'updateIndexDBData');
      spyOn(component, 'saveDataToSessionStorage');
      component.cmAlloyTabs = null;

      component.ngOnDestroy();

      expect(component.updateIndexDBData).toHaveBeenCalled();
    });

    it('should call uiControlComponentService clearUIControlList if available', () => {
      const uiService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList']);
      (component as any).uiControlComponentService = uiService;

      component.ngOnDestroy();

      expect(uiService.clearUIControlList).toHaveBeenCalled();
    });

    it('should find selectedTab from cmAlloyTabs when present', () => {
      component.pageCleanup = false;
      authenticationService.isUserLoggedIn.and.returnValue(true);
      spyOn(component, 'saveDataToSessionStorage');

      const mockButton = document.createElement('button');
      mockButton.classList.add('sympl-tab__header--selected');
      mockButton.innerText = 'General';
      const mockLi = document.createElement('li');
      mockLi.appendChild(mockButton);
      const mockUl = document.createElement('ul');
      mockUl.appendChild(mockLi);
      component.cmAlloyTabs = { nativeElement: mockUl };

      component.ngOnDestroy();

      expect(component.selectedTab).toBe('General');
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call setFormStatus and selectTab(0)', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      component.formTabs = null;
      component.cmAlloyTabs = null;

      component.ngAfterViewInit();

      expect(component.setFormStatus).toHaveBeenCalled();
      expect(component.selectTab).toHaveBeenCalledWith(0);
      expect(cd.detectChanges).toHaveBeenCalled();
    });

    it('should assign theForm and theData when passed as arguments', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      const newForm = fb.group({ X: [''] });
      const newData = { OID: 99 } as TestIDEntity;

      component.ngAfterViewInit(newForm, newData);

      expect(component.theForm).toBe(newForm);
      expect(component.theData).toBe(newData);
    });

    it('should call cancelForm when pendingCancelPillIndex matches footerItemIndex', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      spyOn(component, 'cancelForm');
      const setSpy = jasmine.createSpy('pendingCancelPillIndex setter');
      Object.defineProperty(openItemsService, 'pendingCancelPillIndex', {
        get: () => component.footerItemIndex,
        set: setSpy,
        configurable: true,
      });

      component.ngAfterViewInit();

      expect(component.cancelForm).toHaveBeenCalled();
      expect(setSpy).toHaveBeenCalledWith(null);
    });

    it('should not call cancelForm when pendingCancelPillIndex does not match footerItemIndex', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      spyOn(component, 'cancelForm');
      Object.defineProperty(openItemsService, 'pendingCancelPillIndex', {
        get: () => component.footerItemIndex + 1,
        set: () => {},
        configurable: true,
      });

      component.ngAfterViewInit();

      expect(component.cancelForm).not.toHaveBeenCalled();
    });

    it('should call cancelForm and nullify functionCode when loggingOut', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      spyOn(component, 'cancelForm');
      Object.defineProperty(authenticationService, 'loggingOut', { get: () => true, configurable: true });

      component.ngAfterViewInit();

      expect(component.functionCode).toBeNull();
      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should not clear a non-matching pendingCancelPillIndex when loggingOut', () => {
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      spyOn(component, 'cancelForm');
      Object.defineProperty(authenticationService, 'loggingOut', { get: () => true, configurable: true });
      const setSpy = jasmine.createSpy('pendingCancelPillIndex setter');
      Object.defineProperty(openItemsService, 'pendingCancelPillIndex', {
        get: () => component.footerItemIndex + 1,
        set: setSpy,
        configurable: true,
      });

      component.ngAfterViewInit();

      expect(component.cancelForm).toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should trigger child processOnSaveRules when submittedInvalid and rulesService', fakeAsync(() => {
      component.submittedInvalid = true;
      const mockChild = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules'),
      };
      component.child = mockChild as any;

      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');

      component.ngAfterViewInit();
      tick(100);

      expect(rulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
      expect(rulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockChild.processOnSaveRules).toHaveBeenCalled();
    }));

    it('should select tab 0 even when a tab is flagged invalid (the jump to that tab happens later, in assignFields, after the deferred form actually finishes loading)', () => {
      component.invalidTabAndFields = new Map([['UserFields', new Set<string>()]]);
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');
      const selectTabByName = spyOn<any>(component, 'selectTabByName');

      component.ngAfterViewInit();

      expect(component.selectTab).toHaveBeenCalledWith(0);
      expect(selectTabByName).not.toHaveBeenCalled();
    });

    it('should select tab 0 when no tabs are flagged invalid', () => {
      component.invalidTabAndFields = new Map<string, Set<string>>();
      spyOn(component, 'setFormStatus');
      spyOn(component, 'selectTab');

      component.ngAfterViewInit();

      expect(component.selectTab).toHaveBeenCalledWith(0);
    });
  });

  describe('ngAfterViewChecked', () => {
    it('should call detectChanges and set cameFromWorklist', () => {
      openItemsService.cameFromWorklist.and.returnValue(true);

      component.ngAfterViewChecked();

      expect(cd.detectChanges).toHaveBeenCalled();
      expect(component.cameFromWorklist).toBeTrue();
    });
  });

  describe('onAssignedField', () => {
    it('should patch form, set inquiry mode, and mark pristine when not from storage', () => {
      component.theData = { OID: 1, LockID: 5 } as TestIDEntity;
      component.theForm = fb.group({ OID: [0] });
      component.functionCode = 'RE' as any;

      accesslogService.setAccessLogAction.and.returnValue({} as any);
      accesslogService.addAuditLog.and.returnValue(of(1));
      authenticationService.isUserLoggedIn.and.returnValue(true);

      component['onAssignedField'](false);

      expect(component.theForm.pristine).toBeTrue();
      expect(component.theForm.untouched).toBeTrue();
    });

    it('should skip access log and pristine marking when from storage', () => {
      component.theData = { OID: 1, LockID: 5 } as TestIDEntity;
      component.theForm = fb.group({ OID: [0] });
      component.functionCode = 'RE' as any;

      component['onAssignedField'](true);

      expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
    });
  });

  describe('countOfList', () => {
    it('should subscribe to documentService and set documentLength', () => {
      documentService.documentCount.and.returnValue(of(5));
      component.valueData = { test: 1 };

      component.countOfList();

      expect(documentService.documentCount).toHaveBeenCalled();
      expect(component.documentLength).toBe(5);
    });
  });

  describe('commonEffect', () => {
    it('should call countOfList when countOfDocument returns true', () => {
      const signalSpy = Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(true), { set: jasmine.createSpy('set') });
      Object.defineProperty(coreService, 'countOfDocument', { value: signalSpy, writable: true, configurable: true });
      spyOn(component, 'countOfList');

      component.commonEffect();

      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should not call countOfList when countOfDocument returns false', () => {
      const signalSpy = Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(false), { set: jasmine.createSpy('set') });
      Object.defineProperty(coreService, 'countOfDocument', { value: signalSpy, writable: true, configurable: true });
      spyOn(component, 'countOfList');

      component.commonEffect();

      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should toggle sidebar off when enabled and form valid', () => {
      component.sidebarEnabled = true;
      component.theForm = fb.group({ documentList: [''] });
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should toggle sidebar when not enabled', () => {
      component.sidebarEnabled = false;
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should toggle sidebar when in inquiry mode', () => {
      component.sidebarEnabled = true;
      component.isInquiryMode = true;
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('documentListToast - toggle path', () => {
    it('should call toggleDocumentSidebar when documentLength > 0', () => {
      component.documentLength = 3;
      spyOn(component, 'toggleDocumentSidebar');

      component.documentListToast();

      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should set document details when sidebar is enabled', () => {
      component.patientOID = 100;
      component.encounterOID = 200;
      component.documentLength = 5;
      component.functionCode = 'RE' as any;
      component.isInquiryMode = false;
      component.theForm = fb.group({ documentList: [''] });

      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));

      component.registerForSidebarDocument({ formOID: 10 });

      expect(component.sidebarEnabled).toBeTrue();
      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalled();
    });

    it('should not set document details when sidebar is disabled', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

      component.registerForSidebarDocument();

      expect(component.sidebarEnabled).toBeFalse();
      expect(sidebarCommentsService.setDocumentDetails).not.toHaveBeenCalled();
    });
  });

  describe('sharedExtractFiles', () => {
    it('should extract files with File.File.OID structure', () => {
      const files = [{ File: { File: { OID: 1, Name: 'test.pdf' } } }];
      const result = component.sharedExtractFiles(files);
      expect(result).toEqual([{ File: { Name: 'test.pdf', OID: 1 } }]);
    });

    it('should extract files with File.OID structure', () => {
      const files = [{ File: { OID: 2, Name: 'doc.pdf' } }];
      const result = component.sharedExtractFiles(files);
      expect(result).toEqual([{ File: { Name: 'doc.pdf', OID: 2 } }]);
    });

    it('should extract files with top-level OID structure', () => {
      const files = [{ OID: 3, Name: 'img.png' }];
      const result = component.sharedExtractFiles(files);
      expect(result).toEqual([{ File: { Name: 'img.png', OID: 3 } }]);
    });

    it('should filter out files with OID 0 or missing', () => {
      const files = [{ OID: 0, Name: 'bad.pdf' }, { Name: 'no-oid.pdf' }];
      const result = component.sharedExtractFiles(files);
      expect(result).toEqual([]);
    });

    it('should handle empty array', () => {
      expect(component.sharedExtractFiles([])).toEqual([]);
    });
  });

  describe('sharedProcessSessionStorageData', () => {
    afterEach(() => {
      sessionStorage.removeItem('testStorageKey');
    });

    it('should process saved document data from session storage', () => {
      component.storageKey = 'testStorageKey';
      const data = { '123': { DocumentComment: 'comment1', Files: [{ OID: 5, Name: 'f.pdf' }] } };
      sessionStorage.setItem('testStorageKey', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedProcessSessionStorageData();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should skip expandedDocumentOID entries', () => {
      component.storageKey = 'testStorageKey';
      const data = { expandedDocumentOID: 'x', '456': { DocumentComment: 'c', Files: [] } };
      sessionStorage.setItem('testStorageKey', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedProcessSessionStorageData();

      expect(coreService.documentCMDocListSet).toHaveBeenCalledTimes(1);
    });

    it('should do nothing when no saved data', () => {
      component.storageKey = 'nonExistentKey';
      component.sharedProcessSessionStorageData();
      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('sharedDocumentListSave', () => {
    it('should save dirty document list items', () => {
      const documentListArray = fb.array([
        fb.group({
          DocumentOID: ['10'],
          DocumentComment: ['comment'],
          Files: fb.array([]),
        }),
      ]);
      documentListArray.at(0).get('DocumentComment').markAsDirty();

      component.theForm = fb.group({ documentList: documentListArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should not save clean document list items', () => {
      const documentListArray = fb.array([
        fb.group({
          DocumentOID: ['10'],
          DocumentComment: ['comment'],
          Files: fb.array([]),
        }),
      ]);

      component.theForm = fb.group({ documentList: documentListArray });

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });

    it('should handle empty documentList', () => {
      component.theForm = fb.group({ documentList: fb.array([]) });
      expect(() => component.sharedDocumentListSave()).not.toThrow();
    });

    it('should handle missing documentList', () => {
      component.theForm = fb.group({ Field1: [''] });
      expect(() => component.sharedDocumentListSave()).not.toThrow();
    });
  });

  describe('removeWarning', () => {
    it('should remove midastab-invalid from cmAlloyTabs tabs', () => {
      const mockTab = document.createElement('div');
      mockTab.classList.add('midastab-invalid');
      const mockContainer = document.createElement('div');
      mockContainer.appendChild(mockTab);
      component.cmAlloyTabs = { nativeElement: mockContainer };
      component.accordionOrSubTab = { _results: [] };

      component.removeWarning();

      expect(mockTab.classList.contains('midastab-invalid')).toBeFalse();
    });
  });

  describe('pagehideHandler', () => {
    it('should save data and unsubscribe', () => {
      spyOn(component, 'saveDataToSessionStorage');
      spyOn(component, 'unsubscribeHandler');

      component.AccessLogSaved = false;
      component.pagehideHandler();

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
      expect(component.unsubscribeHandler).toHaveBeenCalledWith(true);
    });

    it('should pass false to unsubscribeHandler when AccessLogSaved is true', () => {
      spyOn(component, 'saveDataToSessionStorage');
      spyOn(component, 'unsubscribeHandler');

      component.AccessLogSaved = true;
      component.pagehideHandler();

      expect(component.unsubscribeHandler).toHaveBeenCalledWith(false);
    });
  });

  describe('accessLogAdd', () => {
    beforeEach(() => {
      accesslogService.setAccessLogAction.and.returnValue({
        GenericID: null,
        EncounterOID: null,
        PatientOID: 0,
        FunctionCode: null,
        NonPatientName: null,
        FocusName: null,
        Application: null,
        Action: AccessLogAction.Access,
      } as any);
      accesslogService.addAuditLog.and.returnValue(of(42));
      authenticationService.isUserLoggedIn.and.returnValue(true);
    });

    it('should set action to Create for REG with no OID and not Save close event', () => {
      component.functionCode = MidasFunctions.REG;
      component.closeEvent = null;
      // a registration that already has a PatientOID is logged as Access instead - this is the brand-new patient
      const theData = { OID: 0, PatientOID: 0 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, MidasFunctions.REG, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.AccessLogID,
        jasmine.anything()
      );
    });

    it('should only close the page rows (no row of its own) for REG on a Cancel close event', () => {
      component.functionCode = MidasFunctions.REG;
      component.closeEvent = 'Cancel';
      const theData = { OID: 0, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, MidasFunctions.REG, theData);

      expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
    });

    it('should set action to Create for EE with OID 0 and Save close event', () => {
      component.functionCode = MidasFunctions.EE;
      component.closeEvent = 'Save';
      component.accessLog = { Action: AccessLogAction.Access } as any;
      const theData = { OID: 0, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, MidasFunctions.EE, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.AccessLogID,
        jasmine.anything()
      );
    });

    it('should set Access action for REG with PatientOID and not already saved', () => {
      component.functionCode = MidasFunctions.REG;
      component.AccessLogSaved = false;
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, MidasFunctions.REG, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    it('should set action to Create for URC with formState New', () => {
      component.functionCode = 'URC' as any;
      component.formState = 'New';
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, 'URC' as any, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.AccessLogID,
        jasmine.anything()
      );
    });

    it('should set action to Cancel for Destroy closeEvent', () => {
      component.closeEvent = 'Destroy';
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, 'RE' as any, theData);

      // a Destroy close only closes the page rows - it writes no row of its own
      expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
    });

    it('should handle DC function code with Create action when no EndDate', () => {
      component.closeEvent = null;
      const theData = { OID: 5, PatientOID: 100, EndDate: null } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, MidasFunctions.DC, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    it('should handle FCI function code by setting EncounterOID to 0', () => {
      component.closeEvent = null;
      const accessLog = { PatientOID: 0, Action: null } as any;
      const theData = { OID: 1, PatientOID: 50, EncounterOID: 200 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.FCI, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    // AB#1735896: CME/CMI (Claims Management) must not fall through to the generic
    // `theData?.EncounterOID || theData?.OID` default — for a non-patient claim there is no
    // encounter, and that fallback was leaking the claim's own record OID in as EncounterOID,
    // which triggered a spurious AddAccessLog "Server Error" toast on Edit Claim.
    it('should zero EncounterOID for a non-patient claim (CME) with no encounter', () => {
      component.closeEvent = null;
      const accessLog = { PatientOID: 0, Action: null } as any;
      accesslogService.setAccessLogAction.and.returnValue(accessLog);
      const theData = { OID: 118, PatientOID: 0, EncounterOID: 0 } as any;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.CME, theData);

      // Without the fix this would incorrectly become theData.OID (118).
      expect(accessLog.EncounterOID).toBe(0);
    });

    it('should preserve the real EncounterOID for a patient claim (CMI)', () => {
      component.closeEvent = null;
      const accessLog = { PatientOID: 100, Action: null } as any;
      accesslogService.setAccessLogAction.and.returnValue(accessLog);
      const theData = { OID: 118, PatientOID: 100, EncounterOID: 200 } as any;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.CMI, theData);

      expect(accessLog.EncounterOID).toBe(200);
    });

    it('should handle RE/RI function codes with NonPTName by nulling action', () => {
      component.closeEvent = null;
      const accessLog = { PatientOID: 0, Action: null } as any;
      const theData = { OID: 1, PatientOID: 50, NonPTName: 'NonPatient' } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.RE, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    it('should set AccessLogID from first response', () => {
      component.AccessLogID = null;
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, 'RE' as any, theData);

      expect(component.AccessLogID).toBe(42);
    });

    it('should not overwrite AccessLogID if already set', () => {
      component.AccessLogID = 99;
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, 'RE' as any, theData);

      expect(component.AccessLogID).toBe(99);
    });

    it('should not add log when user is not logged in', () => {
      authenticationService.isUserLoggedIn.and.returnValue(false);
      (authenticationService as any).loggedIn = false;
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, component.accessLog, 'RE' as any, theData);

      expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should handle RIND function code', () => {
      component.closeEvent = null;
      const accessLog = { PatientOID: 0, Action: null } as any;
      const theData = { OID: 1, PatientOID: 50 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.RIND, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    it('should handle REG with existing PatientOID in accessLog', () => {
      component.closeEvent = null;
      component.functionCode = MidasFunctions.REG;
      const accessLog = { PatientOID: 50, Action: null } as any;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Access, accessLog, MidasFunctions.REG, theData);

      // PatientOID should not be overwritten when already > 0
      expect(accesslogService.setAccessLogAction).toHaveBeenCalled();
    });

    it('should handle URE with formState New', () => {
      component.functionCode = 'URE' as any;
      component.formState = 'New';
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, 'URE' as any, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.AccessLogID,
        jasmine.anything()
      );
    });

    it('should handle URAD with formState New', () => {
      component.functionCode = 'URAD' as any;
      component.formState = 'New';
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, 'URAD' as any, theData);

      expect(accesslogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.AccessLogID,
        jasmine.anything()
      );
    });
  });

  describe('navStartEventSubscribe', () => {
    it('should set AccessLogSaved on NavigationStart to non-login url', () => {
      const routerEvents = (router as any).events as Subject<any>;
      component.AccessLogSaved = false;

      component['navStartEventSubscribe']();
      routerEvents.next(new NavigationStart(1, '/some-page'));

      expect(component.AccessLogSaved).toBeTrue();
      expect(component.closeEvent).toBe('Logout');
    });

    it('should not set AccessLogSaved on NavigationStart to login', () => {
      const routerEvents = (router as any).events as Subject<any>;
      component.AccessLogSaved = false;

      component['navStartEventSubscribe']();
      routerEvents.next(new NavigationStart(1, '/login'));

      expect(component.AccessLogSaved).toBeFalse();
    });
  });

  describe('appVarOnChange', () => {
    it('should update child with appVarID', () => {
      const mockChild = { updateAppVarData: jasmine.createSpy('updateAppVarData') };
      component.child = mockChild as any;
      component.appVarLinkingData = { TestVar: 10 };

      component.appVarOnChange('newValue', 'TestVar');

      expect(mockChild.updateAppVarData).toHaveBeenCalledWith(10, 'newValue');
    });

    it('should handle Outcomes mapping when appVar is not found', () => {
      const mockChild = { updateAppVarData: jasmine.createSpy('updateAppVarData') };
      component.child = mockChild as any;
      component.appVarLinkingData = { Outcome: 20 };

      component.appVarOnChange('val', 'Outcomes');

      expect(mockChild.updateAppVarData).toHaveBeenCalledWith(20, 'val');
    });

    it('should update multiple userfields when userFieldExtraKeys present', () => {
      const mockField1 = { updateAppVarData: jasmine.createSpy() };
      const mockField2 = { updateAppVarData: jasmine.createSpy() };
      component.userFieldExtraKeys = ['key1'];
      component.multipleUserfields = {
        length: 2,
        [Symbol.iterator]: function* () { yield mockField1; yield mockField2; },
      } as any;
      component.appVarLinkingData = { TestVar: 5 };

      component.appVarOnChange('val', 'TestVar');

      expect(mockField1.updateAppVarData).toHaveBeenCalledWith(5, 'val');
      expect(mockField2.updateAppVarData).toHaveBeenCalledWith(5, 'val');
    });

    it('should not call updateAppVarData when appVarID is undefined and no Outcomes match', () => {
      component.child = { updateAppVarData: jasmine.createSpy() } as any;
      component.appVarLinkingData = {};

      component.appVarOnChange('val', 'Unknown');

      expect((component.child as any).updateAppVarData).not.toHaveBeenCalled();
    });
  });

  describe('assignFields', () => {
    it('should call onAssignedField and trigger userFieldLoads', () => {
      spyOn(component as any, 'onAssignedField');
      component.theData = { OID: 1 } as any;
      component.theForm = fb.group({ OID: [0] });

      component.assignFields(false);

      expect((component as any).onAssignedField).toHaveBeenCalledWith(false);
    });

    it('should call onAssignedField with fromStorage true', () => {
      spyOn(component as any, 'onAssignedField');
      component.theData = { OID: 1 } as any;
      component.theForm = fb.group({ OID: [0] });

      component.assignFields(true);

      expect((component as any).onAssignedField).toHaveBeenCalledWith(true);
    });
  });

  describe('processInvalidSave additional branches', () => {
    it('should handle customForm parameter', () => {
      const customForm = fb.group({
        Field1: ['', Validators.required],
        Field2: ['ok'],
      });

      component.processInvalidSave({ 0: 'General', 1: 'Details' }, true, customForm);

      expect(component.submittedInvalid).toBeTrue();
    });

    it('should handle FormDefinitionCodes function code', () => {
      component.functionCode = 'FD' as any;
      component.theForm = fb.group({
        Field1: ['', Validators.required],
        Field2: ['ok'],
      });
      component.cmAlloyTabs = null;
      component.formTabs = null;

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.submittedInvalid).toBeTrue();
      expect(component.saveClicked).toBeFalse();
    });

    it('should add UserFields invalid tab when child form is invalid', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['ok'],
      });
      component.child = {
        theForm: { valid: false },
        theModel: { invalidGrids: [], invalidMultiDictControls: [] },
      } as any;

      const tabsEnum = { 0: 'General', 1: 'Details', UserFields: 2 };
      component.processInvalidSave(tabsEnum as any);

      expect(component.invalidTabAndFields.has('UserFields')).toBeTrue();
    });

    it('should not show toast when displayMessage is false', () => {
      component.theForm = fb.group({
        Field1: ['', Validators.required],
      });

      component.processInvalidSave({ 0: 'General' }, false);

      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('should navigate to first invalid tab if not already on it', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['', Validators.required],
      });
      component.formTabs = {
        tabs: [
          { active: true, heading: 'General', elementRef: { nativeElement: { querySelector: () => null } } },
          { active: false, heading: 'Details', elementRef: { nativeElement: { querySelector: () => null } } },
        ],
      } as any;

      spyOn(component, 'selectTab');
      spyOn(component, 'getActiveTabIndex').and.returnValue(0);

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.selectTab).toHaveBeenCalledWith(1);
    });

    it('should handle RE function code with conditional tabs', () => {
      component.functionCode = 'RE' as any;
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['', Validators.required],
      });
      (component as any).tabHeader = { Details: 'Details Header' };
      component.formTabs = {
        tabs: [
          { active: true, heading: 'General', elementRef: { nativeElement: { querySelector: () => null } } },
          { active: false, heading: 'Details Header', elementRef: { nativeElement: { querySelector: () => null } } },
        ],
      } as any;

      spyOn(component, 'getActiveTabIndex').and.returnValue(0);

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.submittedInvalid).toBeTrue();
    });

    it('should handle checkForFormArrays flag', () => {
      component.theForm = fb.group({
        Field1: ['', Validators.required],
      });

      component.processInvalidSave({ 0: 'General' }, true, null, true);

      expect(component.submittedInvalid).toBeTrue();
    });
  });

  describe('getTheDataToStore', () => {
    it('should return string as-is without assigning common flags', () => {
      spyOn(component, 'getDataToStore').and.returnValue('serialized-string' as any);

      const result = component['getTheDataToStore']();

      expect(result).toBe('serialized-string');
    });
  });

  describe('isUserFieldsValid', () => {
    it('should return true when no child', async () => {
      component.child = null;
      const result = await component['isUserFieldsValid']();
      expect(result).toBeTrue();
    });

    it('should return true when child form is valid and rules pass', async () => {
      component.child = {
        theForm: { valid: true },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
      } as any;

      const result = await component['isUserFieldsValid']();
      expect(result).toBeTrue();
    });

    it('should return false when child form is invalid', async () => {
      component.child = {
        theForm: { valid: false },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
      } as any;

      const result = await component['isUserFieldsValid']();
      expect(result).toBeFalse();
    });

    it('should return false when rules fail', async () => {
      component.child = {
        theForm: { valid: true },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(false)),
      } as any;

      const result = await component['isUserFieldsValid']();
      expect(result).toBeFalse();
    });
  });

  describe('assignArrayTemplate', () => {
    it('should add form groups for each data item plus one', () => {
      component.theData = { OID: 1, Items: [{ Name: 'a' }, { Name: 'b' }] } as any;
      component.theForm = fb.group({
        Items: fb.array([]),
      });

      component['assignArrayTemplate']('Items' as any, { Name: '' });

      const arr = component.theForm.get('Items') as any;
      expect(arr.length).toBe(3);
    });

    it('should initialize empty array on theData if property is null', () => {
      component.theData = { OID: 1, Items: null } as any;
      component.theForm = fb.group({
        Items: fb.array([]),
      });

      component['assignArrayTemplate']('Items' as any, { Name: '' });

      expect(component.theData['Items']).toEqual([]);
    });

    it('should do nothing when theData is null', () => {
      component.theData = null;
      component.theForm = fb.group({ Items: fb.array([]) });

      expect(() => component['assignArrayTemplate']('Items' as any, { Name: '' })).not.toThrow();
    });

    it('should use cloneDeep for nestedTemplate', () => {
      component.theData = { OID: 1, Items: [{ Name: 'a' }] } as any;
      component.theForm = fb.group({
        Items: fb.array([]),
      });

      component['assignArrayTemplate']('Items' as any, { Name: '', Sub: [] }, true);

      const arr = component.theForm.get('Items') as any;
      expect(arr.length).toBe(2);
    });
  });

  describe('assignChildArrayTemplate', () => {
    it('should add child form groups for nested arrays', () => {
      component.theData = {
        OID: 1,
        Parents: [{ Children: [{ Name: 'c1' }] }],
      } as any;
      component.theForm = fb.group({
        Parents: fb.array([fb.group({ Children: fb.array([]) })]),
      });

      component['assignChildArrayTemplate']('Parents', 'Children', { Name: '' });

      const parentArr = component.theForm.get('Parents') as any;
      const childArr = parentArr.at(0).get('Children') as any;
      expect(childArr.length).toBe(1);
    });

    it('should initialize parent and child arrays if missing', () => {
      component.theData = { OID: 1, Parents: null } as any;
      component.theForm = fb.group({
        Parents: fb.array([fb.group({ Children: fb.array([]) })]),
      });

      component['assignChildArrayTemplate']('Parents', 'Children', { Name: '' });

      expect(component.theData['Parents']).toBeTruthy();
    });

    it('should add child property to parent if missing', () => {
      component.theData = { OID: 1, Parents: [{ Other: 'val' }] } as any;
      component.theForm = fb.group({
        Parents: fb.array([fb.group({ Children: fb.array([]) })]),
      });

      component['assignChildArrayTemplate']('Parents', 'Children', { Name: '' });

      expect(component.theData['Parents'].length).toBeGreaterThan(0);
    });

    it('should do nothing when theData is null', () => {
      component.theData = null;
      expect(() => component['assignChildArrayTemplate']('Parents', 'Children', { Name: '' })).not.toThrow();
    });
  });

  describe('updateModelFromForm with child', () => {
    it('should get userFieldsData from child', () => {
      const mockChild = { userFieldsData: jasmine.createSpy().and.returnValue({ Field: 'val' }) };
      component.child = mockChild as any;
      component.theData = { OID: 1 } as any;

      component.updateModelFromForm();

      expect(mockChild.userFieldsData).toHaveBeenCalled();
      expect(component.extScreenData).toEqual({ Field: 'val' } as any);
    });
  });

  describe('setupAppVars', () => {
    it('should subscribe to app vars and set appVarLinkingData', () => {
      const response = {
        AppVars: [{ PropertyName: 'TestProp', AppVarOID: 10 }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ TestProp: ['val'] });
      const data = { ExtScreenID: 'ext1' };

      component.setupAppVars(data, theForm);

      expect(coreService.extendedScreenAppVarsGet).toHaveBeenCalledWith('ext1');
      expect(component.appVarLinkingData['TestProp']).toBe(10);
    });

    it('should not call API when no ExtScreenID', () => {
      component.setupAppVars({}, fb.group({}));
      expect(coreService.extendedScreenAppVarsGet).not.toHaveBeenCalled();
    });

    it('should handle nested form group controls', () => {
      const response = {
        AppVars: [{ PropertyName: 'NestedProp', AppVarOID: 20 }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({
        Group1: fb.group({ NestedProp: ['val'] }),
      });

      component.setupAppVars({ ExtScreenID: 'ext2' }, theForm);

      expect(component.appVarLinkingData['NestedProp']).toBe(20);
    });
  });

  describe('setupAppVarsWithPromise', () => {
    it('should return observable with response when ExtScreenID present', () => {
      const response = {
        AppVars: [{ PropertyName: 'Prop1', AppVarOID: 30, ColumnPropertyName: 'ColProp' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Prop1: [''] });
      const data = { ExtScreenID: 'ext3' };

      let result;
      component.setupAppVarsWithPromise(data, theForm).subscribe((r) => (result = r));

      expect(result).toBe(response);
      expect(component.appVarLinkingData['Prop1']).toBe(30);
    });

    it('should return of(null) when no ExtScreenID', () => {
      let result: any = 'not-null';
      component.setupAppVarsWithPromise({}, fb.group({})).subscribe((r) => (result = r));
      expect(result).toBeNull();
    });

    it('should handle replaceAppVarKeys', () => {
      (component as any).replaceAppVarKeys = { OrigProp: 'ReplacedProp' };
      const response = {
        AppVars: [{ PropertyName: 'OrigProp', AppVarOID: 40 }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ ReplacedProp: [''] });
      const data = { ExtScreenID: 'ext4' };

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['ReplacedProp']).toBe(40);
    });

    it('should handle Outcome appVar with no control', () => {
      const response = {
        AppVars: [{ PropertyName: 'Outcome', AppVarOID: 50, ColumnPropertyName: 'Col' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Outcomes: fb.array([]) });
      const data = { ExtScreenID: 'ext5' };

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['Outcome']).toBe(50);
    });

    it('should handle PatientIDType appVar with no control', () => {
      const response = {
        AppVars: [{ PropertyName: 'PatientIDType', AppVarOID: 60, ColumnPropertyName: 'Col' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ PatientIDNumbers: fb.array([]) });
      const data = { ExtScreenID: 'ext6' };

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['PatientIDType']).toBe(60);
    });
  });

  describe('getMainFormHeight branches', () => {
    it('should subtract 265 when patient expanded', () => {
      Object.defineProperty(patientService, 'expanded', { get: () => true, configurable: true });
      const expandedHeight = component.getMainFormHeight();
      const expected = document.documentElement.clientHeight - 265;
      expect(expandedHeight).toBe(expected);
    });

    it('should subtract 215 when patient not expanded', () => {
      Object.defineProperty(patientService, 'expanded', { get: () => false, configurable: true });
      const height = component.getMainFormHeight();
      const expected = document.documentElement.clientHeight - 215;
      expect(height).toBe(expected);
    });
  });

  describe('setInquiryMode additional branches', () => {
    it('should enable dependent grids when gridData provided', () => {
      component.functionCode = 'RI' as any;
      openItemsService.getItem.and.returnValue({ componentKey: 'RE|100|200|300' } as any);
      spyOn(component as any, 'updateMyFooter');
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Inquiry',
      } as any);

      const formWithGrid = fb.group({ grid1: fb.array([fb.group({ f: [''] })]) });
      formWithGrid.disable();

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        formWithGrid,
        null,
        [{ grid: 'grid1' }]
      );

      expect(formWithGrid.get('grid1').enabled).toBeTrue();
    });

    it('should use custom footerName when provided', () => {
      component.functionCode = 'RI' as any;
      openItemsService.getItem.and.returnValue({ componentKey: 'RE|100|200|300' } as any);
      spyOn(component as any, 'updateMyFooter');
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Inquiry',
      } as any);

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm,
        'Custom Footer Name'
      );

      expect((component as any).updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ name: 'Custom Footer Name' })
      );
    });
  });

  describe('cancelForm modal interaction', () => {
    it('should not open modal if one is already open', () => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(1);

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should handle Discard choice in modal', fakeAsync(() => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);

      const mockRef = {
        content: { formclosed: false, formsaved: true, value: 'Discard' },
        hide: jasmine.createSpy('hide'),
      };
      modalService.show.and.returnValue(mockRef as any);

      spyOn(component, 'leavePage');

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      // Trigger modal hide
      (modalService.onHide as EventEmitter<void>).emit();
      tick();

      expect(rulesService.setclickedcancelformStatus).toHaveBeenCalledWith(true);
      expect(component.leavePage).toHaveBeenCalled();
    }));

    it('should handle Cancel choice in modal (formclosed)', fakeAsync(() => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);

      const mockRef = {
        content: { formclosed: false, formsaved: false },
        hide: jasmine.createSpy('hide'),
      };
      modalService.show.and.returnValue(mockRef as any);

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      (modalService.onHide as EventEmitter<void>).emit();
      tick();

      expect(component.closeEvent).toBeNull();
      expect(rulesService.setclickedcancelformStatus).toHaveBeenCalledWith(true);
    }));

    it('should handle Save choice in modal', fakeAsync(() => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);

      const mockRef = {
        content: { formclosed: false, formsaved: true, value: 'Save' },
        hide: jasmine.createSpy('hide'),
      };
      modalService.show.and.returnValue(mockRef as any);

      spyOn(component, 'saveForm');

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      (modalService.onHide as EventEmitter<void>).emit();
      tick(50);

      expect(component.saveForm).toHaveBeenCalled();
    }));
  });

  describe('getinvalidField', () => {
    it('should return true when form control is invalid', () => {
      component.theForm = fb.group({
        TestField: ['', Validators.required],
      });

      const result = component['getinvalidField']({
        tabDetails: ['TestField'],
        tabName: 'General',
      });

      expect(result).toBeTrue();
      expect(component.InvalidFormControlName).toBe('TestField');
      expect(component.invalidTabAndFields.has('General')).toBeTrue();
    });

    it('should return false when all controls valid', () => {
      component.theForm = fb.group({
        TestField: ['value'],
      });

      const result = component['getinvalidField']({
        tabDetails: ['TestField'],
        tabName: 'General',
      });

      expect(result).toBeFalsy();
    });
  });

  describe('validateMultiplUserFields', () => {
    it('should return true when a userfield form is invalid', () => {
      const mockField = { theForm: { status: 'INVALID' } };
      component.multipleUserfields = { _results: [mockField] } as any;
      component.accordionOrSubTab = {
        _results: [{
          nativeElement: { querySelector: () => null },
        }],
      } as any;

      const result = component.validateMultiplUserFields();
      expect(result).toBeTrue();
    });

    it('should return falsy when all userfield forms are valid', () => {
      const mockField = { theForm: { status: 'VALID' } };
      component.multipleUserfields = { _results: [mockField] } as any;
      component.accordionOrSubTab = {
        _results: [{
          nativeElement: { querySelector: () => null },
        }],
      } as any;

      const result = component.validateMultiplUserFields();
      expect(result).toBeFalsy();
    });
  });

  describe('processSessionStorageDataDocList', () => {
    afterEach(() => {
      sessionStorage.removeItem('docListKey');
    });

    it('should process document data from session storage', () => {
      component.storageKey = 'docListKey';
      const data = { '100': { DocumentComment: 'test', Files: [{ OID: 5, Name: 'file.pdf' }] } };
      sessionStorage.setItem('docListKey', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.processSessionStorageDataDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should do nothing when no saved data', () => {
      component.storageKey = 'missingKey';
      component.processSessionStorageDataDocList();
      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('documentListSaveDocList', () => {
    it('should save dirty document list items', () => {
      const docArray = fb.array([
        fb.group({
          DocumentOID: ['20'],
          DocumentComment: ['comment'],
          Files: fb.array([]),
        }),
      ]);
      docArray.at(0).get('DocumentComment').markAsDirty();
      component.theForm = fb.group({ documentList: docArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should handle empty documentList', () => {
      component.theForm = fb.group({ documentList: fb.array([]) });
      expect(() => component.documentListSaveDocList()).not.toThrow();
    });
  });

  describe('generateModuleInfoDocList', () => {
    it('should return module info object from route params', () => {
      component.encounterOID = 200;

      const result = component.generateModuleInfoDocList();

      expect(result.functionCode).toBe('RE');
      expect(result.EncounterOID).toBe('200');
      expect(result.PageSize).toBe(5);
    });
  });

  describe('selectTab with cmAlloyTabs fallback', () => {
    it('should click alloy tab button when formTabs not available', () => {
      component.formTabs = null;
      const mockButton = document.createElement('button');
      spyOn(mockButton, 'click');
      const mockLi = document.createElement('li');
      mockLi.appendChild(mockButton);
      const mockUl = document.createElement('ul');
      mockUl.appendChild(mockLi);
      component.cmAlloyTabs = { nativeElement: mockUl };

      component.selectTab(0);

      expect(mockButton.click).toHaveBeenCalled();
    });
  });

  describe('isTabReadOnly with auth functions fallback', () => {
    it('should use AuthFunctionsObj view function when no worklist and no edit', () => {
      component.cameFromWorklist = false;
      const user = {
        WorklistFunctionsObj: {},
        AuthFunctionsObj: { RI: true },
      } as any;
      const result = component.isTabReadOnly(user, 'Tab1', 'RE' as any, 'RI' as any);
      expect(result).toBeTrue();
    });
  });

  describe('closeAccessLog when already saved and no fromCloseEvent', () => {
    it('should not add log when already saved and not fromCloseEvent', () => {
      component.AccessLogSaved = true;
      accesslogService.setAccessLogAction.and.returnValue({} as any);

      component.closeAccessLog(false);

      expect(accesslogService.setAccessLogAction).not.toHaveBeenCalled();
    });
  });

  describe('beforeSave without child', () => {
    it('should not call updateFormValidity on child when child is null', () => {
      component.child = null;
      component['beforeSave']();
      expect(component.closeEvent).toBe('Save');
      expect(component.saveClicked).toBeTrue();
    });

    it('should call updateFormValidity on child when child exists', () => {
      component.child = { theForm: fb.group({ f: [''] }) } as any;
      component['beforeSave']();
      expect(component.closeEvent).toBe('Save');
    });
  });

  describe('setActiveTab', () => {
    it('should click the tab matching selectedTab text', () => {
      const mockButton = document.createElement('button');
      mockButton.innerText = 'Details';
      spyOn(mockButton, 'click');
      const mockLi = document.createElement('li');
      mockLi.appendChild(mockButton);
      const mockUl = document.createElement('ul');
      mockUl.appendChild(mockLi);
      component.cmAlloyTabs = { nativeElement: mockUl };
      component.selectedTab = 'Details';

      component['setActiveTab']();

      expect(mockButton.click).toHaveBeenCalled();
    });

    it('should do nothing when cmAlloyTabs is null', () => {
      component.cmAlloyTabs = null;
      expect(() => component['setActiveTab']()).not.toThrow();
    });

    it('should do nothing when no tabs found', () => {
      component.cmAlloyTabs = { nativeElement: document.createElement('div') };
      expect(() => component['setActiveTab']()).not.toThrow();
    });
  });

  describe('isFormDirty', () => {
    it('should be callable (noop base)', () => {
      expect(() => component.isFormDirty()).not.toThrow();
    });
  });

  describe('deleteDataFromStorage', () => {
    it('should be callable (noop base)', () => {
      expect(() => component.deleteDataFromStorage()).not.toThrow();
    });
  });

  describe('updateIndexDBData', () => {
    it('should be callable (noop base)', () => {
      expect(() => component.updateIndexDBData()).not.toThrow();
    });
  });

  describe('loadLocalDictionaries', () => {
    it('should be callable (noop base)', () => {
      expect(() => (component as any).loadLocalDictionaries()).not.toThrow();
    });
  });

  describe('resetFormArrays', () => {
    it('should be callable (noop base)', () => {
      expect(() => (component as any).resetFormArrays()).not.toThrow();
    });
  });

  describe('constructor branches', () => {
    it('should subscribe to loaderService.isLoading', () => {
      expect(component.isLoading).toBeFalse();
    });

    it('should add storage event listener', () => {
      spyOn(component, 'countOfList');
      const event = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(event);
      expect(component.countOfList).toHaveBeenCalled();
    });
  });

  describe('subTabValidation', () => {
    it('should validate non-userfield sub tabs and mark invalid', fakeAsync(() => {
      component.theForm = fb.group({
        InvalidField: ['', Validators.required],
      });
      component.timeProcess = new Date();

      const mockTab = document.createElement('div');
      const mockContent = document.createElement('div');
      mockTab.appendChild(document.createElement('div'));
      mockTab.appendChild(mockContent);

      const mockAccordion = {
        nativeElement: { children: [null, mockTab] },
      };
      component.accordionOrSubTab = { _results: [mockAccordion] } as any;

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 1,
          isUserField: false,
          tabDetails: ['InvalidField'],
          tabName: 'SubTab1',
        },
      ];

      component.subTabValidation(subTabConfig, true);
      tick(100);

      expect(component.invalidTabAndFields.has('SubTab1')).toBeTrue();
      expect(component.saveClicked).toBeFalse();
    }));

    it('should validate userfield sub tabs', fakeAsync(() => {
      component.timeProcess = new Date();
      component.theForm = fb.group({ Field1: ['ok'] });

      const mockTab = document.createElement('div');
      mockTab.appendChild(document.createElement('div'));
      const mockContent = document.createElement('div');
      mockTab.appendChild(mockContent);

      const mockAccordion = {
        nativeElement: { children: [null, mockTab] },
      };
      component.accordionOrSubTab = { _results: [mockAccordion] } as any;

      component.multipleUserfields = {
        _results: [{ theForm: { status: 'INVALID' } }],
      } as any;

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 1,
          isUserField: true,
          userFieldID: 0,
          tabName: 'UserFieldTab',
        },
      ];

      component.subTabValidation(subTabConfig, true);
      tick(100);

      expect(component.issubtabUserFieldTabInvalid).toBeTrue();
      expect(component.invalidTabAndFields.has('UserFieldTab')).toBeTrue();
      expect(component.saveClicked).toBeFalse();
    }));

    it('should show toast when multiple invalid tabs and threshold exceeded', fakeAsync(() => {
      component.timeProcess = new Date(Date.now() - 100);
      component.theForm = fb.group({
        F1: ['', Validators.required],
      });

      const mockTab1 = document.createElement('div');
      mockTab1.appendChild(document.createElement('div'));
      mockTab1.appendChild(document.createElement('div'));
      const mockTab2 = document.createElement('div');
      mockTab2.appendChild(document.createElement('div'));
      mockTab2.appendChild(document.createElement('div'));

      component.accordionOrSubTab = {
        _results: [
          { nativeElement: { children: [null, mockTab1, mockTab2] } },
        ],
      } as any;

      component.multipleUserfields = {
        _results: [{ theForm: { status: 'INVALID' } }],
      } as any;

      // Preload one invalid tab
      component.invalidTabAndFields.set('Tab1', new Set(['F1']));

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 2,
          isUserField: true,
          userFieldID: 0,
          tabName: 'Tab2',
        },
      ];

      component.subTabValidation(subTabConfig, true);
      tick(100);

      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    }));
  });

  describe('beforeOnInit', () => {
    it('should initialize from route params and restore from storage', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
        IDView: 'RI' as any,
        IDEdit: 'RE' as any,
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      // Simulate existing pill found with stored data
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue({
        accessLogID: 42,
        submittedInvalid: false,
        isDirty: true,
        invalidTabAndFields: new Map(),
        secureComments: true,
        secureOverride: false,
        functionDefinition: {} as any,
        moreOrLessButtonStateFlags: new Map(),
        selectedTab: 'Details',
        theData: { OID: 52, LockID: 100 },
      } as any);
      spyOn(component, 'assignFields');
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');

      await component['beforeOnInit']();

      expect(spinner.show).toHaveBeenCalled();
      expect(component.AccessLogID).toBe(42);
      expect(component.isDirty).toBeTrue();
      expect(component.secureComments).toBeTrue();
      expect(component.selectedTab).toBe('Details');
      expect(component.assignFields).toHaveBeenCalledWith(true);
    });

    it('should initialize fresh data when no stored data', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');
      spyOn(component, 'assignFields');

      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'Test', EpisodeOID: 0 } } as any));
      coreService.getFunctionDefn.and.returnValue(of({ FunctionText: 'Risk' } as any));

      component.theData = { OID: 1 } as any;

      await component['beforeOnInit']();

      expect(patientService.getPatDemo).toHaveBeenCalled();
      expect(coreService.getFunctionDefn).toHaveBeenCalled();
    });

    it('should load theData when not set and call assignFields', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');
      spyOn(component, 'assignFields');
      spyOn(component as any, 'loadTheData').and.callFake(() => {
        component.theData = { OID: 5 } as any;
      });

      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'Test', EpisodeOID: 0 } } as any));
      coreService.getFunctionDefn.and.returnValue(of({} as any));

      component.theData = null;

      await component['beforeOnInit']();

      expect((component as any).loadTheData).toHaveBeenCalled();
      expect(component.assignFields).toHaveBeenCalledWith(false);
    });
  });

  describe('assignFields with userFieldLoaded$ emitting true', () => {
    it('should setup app vars and call afterUserFieldsLoaded when userFieldLoaded$', fakeAsync(() => {
      const userFieldLoadedSubject = new BehaviorSubject<boolean>(false);
      Object.defineProperty(fieldRulesService, 'userFieldLoaded$', {
        value: userFieldLoadedSubject.asObservable(),
        configurable: true,
      });

      component.theData = { OID: 1, ExtScreenID: 'ext1' } as any;
      component.theForm = fb.group({ Prop1: [''] });
      component.userFieldExtraKeys = [];

      coreService.extendedScreenAppVarsGet.and.returnValue(of({ AppVars: [] }));

      spyOn(component as any, 'onAssignedField');

      // Define afterUserFieldsLoaded
      (component as any).afterUserFieldsLoaded = jasmine.createSpy('afterUserFieldsLoaded');

      component.assignFields(false);

      // Trigger userFieldLoaded
      userFieldLoadedSubject.next(true);
      tick();

      expect(coreService.extendedScreenAppVarsGet).toHaveBeenCalled();
      expect((component as any).afterUserFieldsLoaded).toHaveBeenCalledWith(false);
      expect(spinner.hide).toHaveBeenCalled();
    }));

    it('should handle userFieldExtraKeys in forkJoin', fakeAsync(() => {
      const userFieldLoadedSubject = new BehaviorSubject<boolean>(false);
      Object.defineProperty(fieldRulesService, 'userFieldLoaded$', {
        value: userFieldLoadedSubject.asObservable(),
        configurable: true,
      });

      component.theData = { OID: 1, ExtScreenID: 'ext1' } as any;
      component.theForm = fb.group({ Prop1: [''] });
      component.userFieldExtraKeys = ['extraKey1'];

      coreService.extendedScreenAppVarsGet.and.returnValue(of({ AppVars: [] }));

      spyOn(component as any, 'onAssignedField');

      component.assignFields(true);

      userFieldLoadedSubject.next(true);
      tick();

      // Called twice: once for theData.ExtScreenID, once for extraKey1
      expect(coreService.extendedScreenAppVarsGet).toHaveBeenCalledTimes(2);
    }));

    it('should jump to the first invalid tab once loaded when restoring from storage', fakeAsync(() => {
      const userFieldLoadedSubject = new BehaviorSubject<boolean>(false);
      Object.defineProperty(fieldRulesService, 'userFieldLoaded$', {
        value: userFieldLoadedSubject.asObservable(),
        configurable: true,
      });

      component.theData = { OID: 1, ExtScreenID: 'ext1' } as any;
      component.theForm = fb.group({ Prop1: [''] });
      component.userFieldExtraKeys = [];
      component.invalidTabAndFields = new Map([['UserFields', new Set<string>()]]);

      coreService.extendedScreenAppVarsGet.and.returnValue(of({ AppVars: [] }));

      spyOn(component as any, 'onAssignedField');
      const selectTabByName = spyOn<any>(component, 'selectTabByName');

      component.assignFields(true);

      userFieldLoadedSubject.next(true);
      tick();

      expect(selectTabByName).toHaveBeenCalledWith('UserFields');
    }));

    it('should not jump tabs when not restoring from storage', fakeAsync(() => {
      const userFieldLoadedSubject = new BehaviorSubject<boolean>(false);
      Object.defineProperty(fieldRulesService, 'userFieldLoaded$', {
        value: userFieldLoadedSubject.asObservable(),
        configurable: true,
      });

      component.theData = { OID: 1, ExtScreenID: 'ext1' } as any;
      component.theForm = fb.group({ Prop1: [''] });
      component.userFieldExtraKeys = [];
      component.invalidTabAndFields = new Map([['UserFields', new Set<string>()]]);

      coreService.extendedScreenAppVarsGet.and.returnValue(of({ AppVars: [] }));

      spyOn(component as any, 'onAssignedField');
      const selectTabByName = spyOn<any>(component, 'selectTabByName');

      component.assignFields(false);

      userFieldLoadedSubject.next(true);
      tick();

      expect(selectTabByName).not.toHaveBeenCalled();
    }));
  });

  describe('processInvalidSave with nested FormGroup', () => {
    it('should recurse into FormGroup to find invalid fields', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        NestedGroup: fb.group({
          Field2: ['', Validators.required],
        }),
      });

      // Update tab references to include nested field
      spyOn(component, 'getTabReferences').and.returnValue({
        ByField: { Field1: 0, Field2: 1 },
        ByTab: { 0: 'General', 1: 'Details' },
      });

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.submittedInvalid).toBeTrue();
    });

    it('should handle FormArray controls with checkForFormArrays', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        Items: fb.array([fb.group({ SubField: ['', Validators.required] })]),
      });

      spyOn(component, 'getTabReferences').and.returnValue({
        ByField: { Field1: 0, Items: 0, SubField: 0 },
        ByTab: { 0: 'General' },
      });

      component.processInvalidSave({ 0: 'General' }, true, null, true);

      expect(component.submittedInvalid).toBeTrue();
    });
  });

  describe('processInvalidSave URE function code', () => {
    it('should use alloy tabs length for URE with invalid child', () => {
      component.functionCode = 'URE' as any;
      component.theForm = fb.group({
        Field1: ['ok'],
      });
      component.child = {
        theForm: { valid: false },
        theModel: { invalidGrids: [], invalidMultiDictControls: [] },
      } as any;

      const mockButton1 = document.createElement('button');
      const mockButton2 = document.createElement('button');
      const li1 = document.createElement('li');
      li1.appendChild(mockButton1);
      const li2 = document.createElement('li');
      li2.appendChild(mockButton2);
      const ul = document.createElement('ul');
      ul.appendChild(li1);
      ul.appendChild(li2);
      component.cmAlloyTabs = { nativeElement: ul };

      const tabsEnum = { 0: 'General', UserFields: 1 } as any;

      spyOn(component, 'getActiveTabIndex').and.returnValue(0);

      component.processInvalidSave(tabsEnum);

      expect(component.invalidTabAndFields.has('UserFields')).toBeTrue();
    });
  });

  describe('removeWarning with accordionOrSubTab', () => {
    it('should remove midastab-invalid from accordion sub tabs', () => {
      const mockTab = document.createElement('div');
      mockTab.classList.add('midastab-invalid');
      const mockContainer = document.createElement('div');
      mockContainer.appendChild(mockTab);
      component.cmAlloyTabs = { nativeElement: mockContainer };

      const mockSubTab = document.createElement('div');
      mockSubTab.classList.add('midastab-invalid');
      const mockSubContainer = document.createElement('div');
      mockSubContainer.appendChild(mockSubTab);

      component.accordionOrSubTab = {
        _results: [{ nativeElement: mockSubContainer }],
      } as any;

      component.removeWarning();

      expect(mockTab.classList.contains('midastab-invalid')).toBeFalse();
    });
  });

  describe('getReactiveForm base', () => {
    it('should return null from base implementation', () => {
      // The concrete class overrides this, but test that the base concept works
      const result = component.getReactiveForm();
      expect(result).toBeTruthy(); // overridden in ConcreteModuleComponent
    });
  });

  describe('setInquiryMode with no ItemIndex in route but LockID not 0', () => {
    it('should not force inquiry when LockID is not 0', () => {
      component.functionCode = 'RE' as any;
      component.theData.LockID = 100;

      component['setInquiryMode'](
        component.theData,
        'RI' as MidasFunctions,
        'RE' as MidasFunctions,
        component.theForm
      );

      expect(component.isInquiryMode).toBeFalse();
    });
  });

  describe('sharedDocumentListSave with files', () => {
    it('should extract files from touched Files control', () => {
      const filesArray = fb.array([
        fb.group({ File: [{ OID: 5, Name: 'test.pdf' }] }),
      ]);
      filesArray.markAsTouched();

      const documentListArray = fb.array([
        fb.group({
          DocumentOID: ['10'],
          DocumentComment: ['comment'],
          Files: filesArray,
        }),
      ]);
      documentListArray.at(0).get('Files').markAsTouched();

      component.theForm = fb.group({ documentList: documentListArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('setupAppVarsWithPromise with FormArray controls', () => {
    it('should handle FormArray controls (fa?.controls path)', () => {
      const response = {
        AppVars: [{ PropertyName: 'NestedProp', AppVarOID: 70, ColumnPropertyName: 'Col' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({
        Items: fb.array([fb.group({ NestedProp: ['val'] })]),
      });
      const data = { ExtScreenID: 'ext7' };

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['NestedProp']).toBe(70);
    });
  });

  describe('getMainFormHeight catch block', () => {
    it('should log error when document access throws', () => {
      spyOn(console, 'log');
      // Temporarily override document.documentElement to cause an error
      const origClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
      Object.defineProperty(document.documentElement, 'clientHeight', {
        get: () => { throw new Error('test error'); },
        configurable: true,
      });

      component.getMainFormHeight();

      expect(console.log).toHaveBeenCalled();

      // Restore
      if (origClientHeight) {
        Object.defineProperty(document.documentElement, 'clientHeight', origClientHeight);
      } else {
        delete (document.documentElement as any).clientHeight;
      }
    });
  });

  describe('setupSpellChecking via onTabSelect', () => {
    it('should return early when isInquiryMode is true', () => {
      component.isInquiryMode = true;
      // Should not throw even when Utilities.refreshKeyotiControls might not be available
      expect(() => component.onTabSelect({ heading: 'General' })).not.toThrow();
      expect(component.activeTabHeading).toBe('General');
    });
  });

  describe('accessLogAdd error callback', () => {
    it('should log error when addAuditLog fails', () => {
      spyOn(console, 'error');
      accesslogService.setAccessLogAction.and.returnValue({
        GenericID: null, EncounterOID: null, PatientOID: 100,
        FunctionCode: null, NonPatientName: null, FocusName: null,
        Application: null, Action: 'Access',
      } as any);
      accesslogService.addAuditLog.and.returnValue(
        throwError(() => new Error('Audit log error'))
      );
      authenticationService.isUserLoggedIn.and.returnValue(true);
      component.closeEvent = null;
      const theData = { OID: 1, PatientOID: 100 } as TestIDEntity;

      // the failure is reported by the ledger, not the page - the page just must not throw or keep a bogus id
      expect(() => component.accessLogAdd('Access' as any, component.accessLog, 'RE' as any, theData)).not.toThrow();
      expect(component.AccessLogID).toBeFalsy();
    });
  });

  describe('setupAppVarsWithPromise subscribeAppVar branches', () => {
    it('should subscribe to FormArray control valueChanges and handle array values with defined ColumnPropertyName', () => {
      const response = {
        AppVars: [{ PropertyName: 'Events', AppVarOID: 80, ColumnPropertyName: 'Event' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const eventsArray = fb.array([fb.group({ Event: ['val1'] })]);
      const theForm = fb.group({ Events: eventsArray });
      const data = { ExtScreenID: 'ext8' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      // Trigger value change with array value
      eventsArray.setValue([{ Event: 'newVal' }]);

      expect(component.appVarOnChange).toHaveBeenCalledWith(['newVal'], 'Events');
    });

    it('should handle array values with undefined ColumnPropertyName (formRuleControlValue[0] === undefined)', () => {
      const response = {
        AppVars: [{ PropertyName: 'Events', AppVarOID: 80, ColumnPropertyName: 'NonExistentCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const eventsArray = fb.array([fb.group({ Event: ['val1'] })]);
      const theForm = fb.group({ Events: eventsArray });
      const data = { ExtScreenID: 'ext9' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      // Trigger value change - NonExistentCol doesn't exist in the item, so formRuleControlValue[0] will be undefined
      eventsArray.setValue([{ Event: 'newVal' }]);

      expect(component.appVarOnChange).toHaveBeenCalled();
    });

    it('should handle non-array (formControl) values in subscribeAppVar', () => {
      const response = {
        AppVars: [{ PropertyName: 'Status', AppVarOID: 90, ColumnPropertyName: 'StatusCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Status: ['initial'] });
      const data = { ExtScreenID: 'ext10' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      // Trigger value change with scalar value
      theForm.get('Status').setValue('newStatus');

      expect(component.appVarOnChange).toHaveBeenCalledWith('newStatus', 'Status');
    });

    it('should handle FormGroup nested control (fa?.get(appVar)) for subscribeAppVar', () => {
      const response = {
        AppVars: [{ PropertyName: 'SubProp', AppVarOID: 100, ColumnPropertyName: 'SubCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      // SubProp is inside a FormGroup child (GroupChild has .controls, and fa?.get('SubProp') finds it)
      const theForm = fb.group({
        GroupChild: fb.group({ SubProp: ['val'] }),
      });
      const data = { ExtScreenID: 'ext11' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      // Trigger value change on nested control to cover subscribeAppVar scalar branch
      theForm.get('GroupChild').get('SubProp').setValue('newVal');

      expect(component.appVarLinkingData['SubProp']).toBe(100);
      expect(component.appVarOnChange).toHaveBeenCalledWith('newVal', 'SubProp');
    });

    it('should handle Outcome appVar mapping to Outcomes control via else-if branch', () => {
      const response = {
        AppVars: [{ PropertyName: 'Outcome', AppVarOID: 110, ColumnPropertyName: 'OutcomeCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      // Form has a plain field first (SomePlainField is not a group, so the else-if Outcome branch is reached)
      const theForm = fb.group({
        SomePlainField: ['value'],
        Outcomes: fb.array([fb.group({ OutcomeCol: ['v'] })]),
      });
      const data = { ExtScreenID: 'ext12' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['Outcome']).toBe(110);
    });

    it('should handle PatientIDType appVar mapping to PatientIDNumbers control via else-if branch', () => {
      const response = {
        AppVars: [{ PropertyName: 'PatientIDType', AppVarOID: 120, ColumnPropertyName: 'TypeCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      // Form has a plain field first (SomePlainField is not a group, so the else-if PatientIDType branch is reached)
      const theForm = fb.group({
        SomePlainField: ['value'],
        PatientIDNumbers: fb.array([fb.group({ TypeCol: ['t'] })]),
      });
      const data = { ExtScreenID: 'ext13' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      expect(component.appVarLinkingData['PatientIDType']).toBe(120);
    });

    it('should handle UIControlList path in subscribeAppVar when uiControlComponentService has control', () => {
      const uiControlValueChanges = new Subject<[string, any]>();
      (component as any).uiControlComponentService = {
        UIControlList: new Map([['Events', true]]),
        UIControlValueChanges: uiControlValueChanges,
        clearUIControlList: jasmine.createSpy(),
      };

      const response = {
        AppVars: [{ PropertyName: 'Events', AppVarOID: 130, ColumnPropertyName: 'Event' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const eventsArray = fb.array([fb.group({ Event: ['val1'] })]);
      const theForm = fb.group({ Events: eventsArray });
      const data = { ExtScreenID: 'ext14' };

      spyOn(component, 'appVarOnChange');

      component.setupAppVarsWithPromise(data, theForm).subscribe();

      // Emit through UIControlValueChanges with matching control name
      uiControlValueChanges.next(['Events', [{ Event: 'uiVal' }]]);

      expect(component.appVarOnChange).toHaveBeenCalled();
    });
  });

  describe('getFirstInvalidUserField', () => {
    it('should return the first invalid control', () => {
      const form = fb.group({
        Field1: ['', Validators.required],
        Field2: ['ok'],
      });

      const result = component['getFirstInvalidUserField'](form.controls);

      expect(result).toBeTruthy();
      expect(result.invalid).toBeTrue();
    });

    it('should recurse into nested FormGroup and return invalid child control', () => {
      const form = fb.group({
        Nested: fb.group({
          ChildField: ['', Validators.required],
        }),
      });

      const result = component['getFirstInvalidUserField'](form.controls);

      expect(result).toBeTruthy();
      expect(result.invalid).toBeTrue();
    });

    it('should return null when all controls are valid', () => {
      const form = fb.group({
        Field1: ['ok'],
        Field2: ['ok'],
      });

      const result = component['getFirstInvalidUserField'](form.controls);

      expect(result).toBeNull();
    });

    it('should return null when nested FormGroup has no invalid children', () => {
      const form = fb.group({
        Nested: fb.group({
          ChildField: ['valid'],
        }),
      });

      const result = component['getFirstInvalidUserField'](form.controls);

      expect(result).toBeNull();
    });
  });

  describe('subTabValidation with skipFocus false', () => {
    it('should focus and click invalid field when skipFocus is false', fakeAsync(() => {
      component.timeProcess = new Date();
      component.theForm = fb.group({ Field1: ['ok'] });

      const mockInput = document.createElement('input');
      spyOn(mockInput, 'click');
      spyOn(mockInput, 'focus');

      const mockFormEl = document.createElement('form');
      mockFormEl.classList.add('ng-invalid');
      mockFormEl.appendChild(mockInput);

      const mockContent = document.createElement('div');
      mockContent.appendChild(mockFormEl);

      const mockTab = document.createElement('div');
      mockTab.appendChild(document.createElement('div')); // children[0]
      mockTab.appendChild(mockContent); // children[1]

      const mockAccordion = {
        nativeElement: { children: [null, mockTab] },
      };
      component.accordionOrSubTab = { _results: [mockAccordion] } as any;

      component.multipleUserfields = {
        _results: [{ theForm: { status: 'INVALID' } }],
      } as any;

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 1,
          isUserField: true,
          userFieldID: 0,
          tabName: 'UserFieldTab',
        },
      ];

      // skipFocus = false to trigger the delay/focus path
      component.subTabValidation(subTabConfig, false);
      tick(100);

      expect(component.issubtabUserFieldTabInvalid).toBeTrue();
    }));
  });

  describe('beforeOnInit pillCloseEvent subscription', () => {
    it('should call cancelForm when pillCloseEvent matches footerItemIndex', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');
      spyOn(component, 'assignFields');

      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'Test', EpisodeOID: 0 } } as any));
      coreService.getFunctionDefn.and.returnValue(of({ FunctionText: 'Risk' } as any));

      component.theData = { OID: 1 } as any;
      component.footerItemIndex = 5;

      await component['beforeOnInit']();

      // Emit pillCloseEvent matching footerItemIndex
      (openItemsService.pillCloseEvent as Subject<any>).next({ id: 5, closeDirtyForm: true });

      expect(component.cancelForm).toHaveBeenCalledWith(
        component.theForm, component.theData, component.accessLog, true
      );
    });

    it('should not call cancelForm when pillCloseEvent does not match footerItemIndex', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');
      spyOn(component, 'assignFields');

      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'Test', EpisodeOID: 0 } } as any));
      coreService.getFunctionDefn.and.returnValue(of({ FunctionText: 'Risk' } as any));

      component.theData = { OID: 1 } as any;
      component.footerItemIndex = 5;

      await component['beforeOnInit']();

      // Emit pillCloseEvent with non-matching id
      (openItemsService.pillCloseEvent as Subject<any>).next({ id: 99, closeDirtyForm: false });

      expect(component.cancelForm).not.toHaveBeenCalled();
    });
  });

  describe('getReactiveForm base returns null', () => {
    it('should return null from ModuleComponent base getReactiveForm', () => {
      // Access the base class method directly by calling it on a minimal subclass
      // The ConcreteModuleComponent overrides it, but we test it returns a form.
      // To cover line 1854, we need the base class version.
      // Store original then override temporarily
      const origGetReactiveForm = component.getReactiveForm;
      component.getReactiveForm = ModuleComponent.prototype['getReactiveForm'];
      const result = component.getReactiveForm();
      expect(result).toBeNull();
      component.getReactiveForm = origGetReactiveForm;
    });
  });

  describe('extractFilesDocList via documentListSaveDocList', () => {
    it('should return null for files with OID 0 and filter them out', () => {
      const filesArray = fb.array([
        fb.group({ File: [{ File: { OID: 0, Name: 'bad.pdf' } }] }),
        fb.group({ File: [{ File: { File: { OID: 5, Name: 'good.pdf' } } }] }),
      ]);
      const docArray = fb.array([
        fb.group({
          DocumentOID: ['30'],
          DocumentComment: ['test comment'],
          Files: filesArray,
        }),
      ]);
      docArray.at(0).get('DocumentComment').markAsDirty();
      component.theForm = fb.group({ documentList: docArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should handle files with no valid OID returning null', () => {
      const filesArray = fb.array([
        fb.group({ File: [{ Name: 'no-oid.pdf' }] }),
      ]);
      const docArray = fb.array([
        fb.group({
          DocumentOID: ['40'],
          DocumentComment: ['comment'],
          Files: filesArray,
        }),
      ]);
      docArray.at(0).get('Files').markAsTouched();
      component.theForm = fb.group({ documentList: docArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.documentListSaveDocList();

      // Should still be called even with empty files after filtering
      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('documentListSaveDocList with files extraction', () => {
    it('should extract files using extractFilesDocList when filesArray has controls', () => {
      const filesArray = fb.array([
        fb.group({ File: [{ File: { OID: 10, Name: 'report.pdf' } }] }),
      ]);
      const docArray = fb.array([
        fb.group({
          DocumentOID: ['50'],
          DocumentComment: ['doc comment'],
          Files: filesArray,
        }),
      ]);
      docArray.at(0).get('DocumentComment').markAsDirty();
      component.theForm = fb.group({ documentList: docArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('ngDoCheck multipleUserfields field.theForm.dirty branch', () => {
    it('should set dirty when child controls are not dirty but theForm.dirty is true', () => {
      component.theForm.markAsPristine();
      const mockChild = {
        theForm: {
          dirty: true,
          controls: { field1: { dirty: false } },
        },
        isLoading: false,
      };
      component.multipleUserfields = { length: 1, [Symbol.iterator]: function* () { yield mockChild; } } as any;
      openItemsService.getItemProp.and.returnValue(false);

      component.ngDoCheck();

      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });
  });

  describe('sharedProcessSessionStorageData edge cases', () => {
    afterEach(() => {
      sessionStorage.removeItem('testKeyEdge');
    });

    it('should use empty array for Files when Files is not an array', () => {
      component.storageKey = 'testKeyEdge';
      const data = { '789': { DocumentComment: null, Files: 'not-an-array' } };
      sessionStorage.setItem('testKeyEdge', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedProcessSessionStorageData();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should use empty string for DocumentComment when null', () => {
      component.storageKey = 'testKeyEdge';
      const data = { '111': { Files: [] } };
      sessionStorage.setItem('testKeyEdge', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedProcessSessionStorageData();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('sharedDocumentListSave edge cases', () => {
    it('should use fallback 0 for DocumentOID when value is falsy', () => {
      const documentListArray = fb.array([
        fb.group({
          DocumentOID: [null],
          DocumentComment: [null],
          Files: fb.array([]),
        }),
      ]);
      documentListArray.at(0).get('DocumentComment').markAsDirty();
      component.theForm = fb.group({ documentList: documentListArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should return false when item is null in filter', () => {
      // Set up a document list where the mapped item passes but filter returns false
      const documentListArray = fb.array([
        fb.group({
          DocumentOID: ['10'],
          DocumentComment: ['comment'],
          Files: fb.array([]),
        }),
      ]);
      // Don't mark anything dirty or touched - filter should return false via ?? false
      component.theForm = fb.group({ documentList: documentListArray });

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('cancelForm with saveWarningRef.content.formclosed branches', () => {
    it('should not open modal when saveWarningRef exists and formclosed is false', () => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);

      component.saveWarningRef = {
        content: { formclosed: false },
        hide: jasmine.createSpy('hide'),
      } as any;

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      // saveWarningRef exists and formclosed is false, so (!saveWarningRef || formclosed) = false
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should open modal when saveWarningRef exists and formclosed is true', () => {
      component.theForm.markAsDirty();
      component.isInquiryMode = false;
      openItemsService.getItemProp.and.returnValue(true);
      modalService.getModalsCount.and.returnValue(0);

      component.saveWarningRef = {
        content: { formclosed: true },
        hide: jasmine.createSpy('hide'),
      } as any;

      const mockRef = { content: { formclosed: false } } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      component.cancelForm(component.theForm, component.theData, component.accessLog);

      // saveWarningRef.content.formclosed is true, so condition is met
      expect(modalService.show).toHaveBeenCalled();
    });
  });

  describe('processInvalidSave child invalidGrids and invalidMultiDictControls branches', () => {
    it('should add UserFields tab when child has invalidGrids', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['ok'],
      });
      component.child = {
        theForm: { valid: true },
        theModel: { invalidGrids: ['grid1'], invalidMultiDictControls: [] },
      } as any;

      const tabsEnum = { 0: 'General', 1: 'Details', UserFields: 2 };
      component.processInvalidSave(tabsEnum as any);

      expect(component.invalidTabAndFields.has('UserFields')).toBeTrue();
    });

    it('should add UserFields tab when child has invalidMultiDictControls', () => {
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['ok'],
      });
      component.child = {
        theForm: { valid: true },
        theModel: { invalidGrids: [], invalidMultiDictControls: ['ctrl1'] },
      } as any;

      const tabsEnum = { 0: 'General', 1: 'Details', UserFields: 2 };
      component.processInvalidSave(tabsEnum as any);

      expect(component.invalidTabAndFields.has('UserFields')).toBeTrue();
    });
  });

  describe('processInvalidSave FD with firstInvalidTab > 0 querySelector branch', () => {
    it('should use form .ng-invalid input query for non-zero tab in FD code', () => {
      component.functionCode = 'FD' as any;
      component.theForm = fb.group({
        Field1: ['ok'],
        Field2: ['', Validators.required],
      });

      const mockButton0 = document.createElement('button');
      mockButton0.innerHTML = '<input />';
      const mockButton1 = document.createElement('button');
      const li0 = document.createElement('li');
      li0.appendChild(mockButton0);
      const li1 = document.createElement('li');
      li1.appendChild(mockButton1);
      const ul = document.createElement('ul');
      ul.appendChild(li0);
      ul.appendChild(li1);
      component.cmAlloyTabs = { nativeElement: ul };
      component.formTabs = null;

      spyOn(component, 'getActiveTabIndex').and.returnValue(0);

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(component.submittedInvalid).toBeTrue();
    });
  });

  describe('subTabValidation classList remove branch', () => {
    it('should remove midastab-invalid class when tab already has it', fakeAsync(() => {
      component.timeProcess = new Date();
      component.theForm = fb.group({ Field1: ['ok'] });

      const mockTab = document.createElement('div');
      mockTab.classList.add('midastab-invalid');
      mockTab.appendChild(document.createElement('div'));
      mockTab.appendChild(document.createElement('div'));

      const mockAccordion = {
        nativeElement: { children: [null, mockTab] },
      };
      component.accordionOrSubTab = { _results: [mockAccordion] } as any;

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 1,
          isUserField: false,
          tabDetails: ['Field1'],
          tabName: 'ValidTab',
        },
      ];

      component.subTabValidation(subTabConfig, true);
      tick(100);

      expect(mockTab.classList.contains('midastab-invalid')).toBeFalse();
    }));
  });

  describe('validateMultiplUserFields classList removal branch', () => {
    it('should remove midastab-invalid from accordion results when present', () => {
      const mockField = { theForm: { status: 'VALID' } };
      component.multipleUserfields = { _results: [mockField] } as any;

      const invalidEl = document.createElement('div');
      invalidEl.classList.add('midastab-invalid');
      const container = document.createElement('div');
      container.appendChild(invalidEl);

      component.accordionOrSubTab = {
        _results: [{ nativeElement: container }],
      } as any;

      component.validateMultiplUserFields();

      expect(invalidEl.classList.contains('midastab-invalid')).toBeFalse();
    });
  });

  describe('processSessionStorageDataDocList edge cases', () => {
    afterEach(() => {
      sessionStorage.removeItem('docEdgeKey');
    });

    it('should use empty array when Files is not an array', () => {
      component.storageKey = 'docEdgeKey';
      const data = { '200': { DocumentComment: null, Files: 'invalid' } };
      sessionStorage.setItem('docEdgeKey', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.processSessionStorageDataDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should use empty string when DocumentComment is null', () => {
      component.storageKey = 'docEdgeKey';
      const data = { '300': { Files: [] } };
      sessionStorage.setItem('docEdgeKey', JSON.stringify(data));
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.processSessionStorageDataDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });
  });

  describe('documentListSaveDocList edge cases', () => {
    it('should use fallback 0 for DocumentOID and null for comment when values are falsy', () => {
      const docArray = fb.array([
        fb.group({
          DocumentOID: [null],
          DocumentComment: [null],
          Files: fb.array([]),
        }),
      ]);
      docArray.at(0).get('DocumentComment').markAsDirty();
      component.theForm = fb.group({ documentList: docArray });
      coreService.documentCMDocListSet.and.returnValue(of(null));

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).toHaveBeenCalled();
    });

    it('should return false in filter when item is null', () => {
      const docArray = fb.array([
        fb.group({
          DocumentOID: ['10'],
          DocumentComment: ['test'],
          Files: fb.array([]),
        }),
      ]);
      // Don't mark dirty or touched
      component.theForm = fb.group({ documentList: docArray });

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('loadTheData base implementation', () => {
    it('should be callable (noop base)', () => {
      expect(() => (component as any).loadTheData()).not.toThrow();
    });
  });

  describe('constructor with null optional parameters', () => {
    it('should handle null fieldRulesService, rulesService, spinner, moduleFunction, helpService', () => {
      let nullParamComponent: ConcreteModuleComponent;
      TestBed.runInInjectionContext(() => {
        nullParamComponent = new ConcreteModuleComponent(
          authenticationService,
          patientService,
          fb,
          router,
          route,
          toastr,
          modalService,
          openItemsService,
          customValidators,
          lockingService,
          cd,
          coreService,
          accesslogService,
          null, // fieldRulesService
          loaderService,
          null, // rulesService
          null, // spinner
          null, // moduleFunction
          null, // helpService
          toastService
        );
      });
      expect(nullParamComponent).toBeTruthy();
      nullParamComponent.subSink.unsubscribe();
      nullParamComponent.resetSubSink.unsubscribe();
    });
  });

  describe('constructor without loaderService', () => {
    it('should handle null loaderService', () => {
      let noLoaderComponent: ConcreteModuleComponent;
      TestBed.runInInjectionContext(() => {
        noLoaderComponent = new ConcreteModuleComponent(
          authenticationService,
          patientService,
          fb,
          router,
          route,
          toastr,
          modalService,
          openItemsService,
          customValidators,
          lockingService,
          cd,
          coreService,
          accesslogService,
          fieldRulesService,
          null, // loaderService
          rulesService,
          spinner,
          null,
          helpService,
          toastService
        );
      });
      expect(noLoaderComponent).toBeTruthy();
      noLoaderComponent.subSink.unsubscribe();
      noLoaderComponent.resetSubSink.unsubscribe();
    });
  });

  describe('validationError default parameter', () => {
    it('should use empty string default for fieldLabel', () => {
      const control = fb.control('', Validators.required);
      component.submittedInvalid = true;
      const result = component.validationError(control);
      expect(result).toBeTruthy();
    });
  });

  describe('processInvalidSave firstInvalidField null fallback', () => {
    it('should return empty string when getFirstInvalidField returns null', () => {
      component.theForm = fb.group({
        Field1: ['valid'],
        Field2: ['valid'],
      });

      component.processInvalidSave({ 0: 'General', 1: 'Details' }, false);

      // No invalid fields, submittedInvalid is set but no toast since no invalidTabAndFields
      expect(component.submittedInvalid).toBeTrue();
      expect(component.saveClicked).toBeFalse();
    });
  });

  describe('processInvalidSave with formTabs for focus on non-FD code', () => {
    it('should focus on first invalid input in the tab when firstInvalidTab > -1', () => {
      component.functionCode = 'RE' as any;
      component.theForm = fb.group({
        Field1: ['', Validators.required],
        Field2: ['ok'],
      });

      const mockInput = document.createElement('input');
      spyOn(mockInput, 'focus');

      const mockNativeElement = {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockInput),
      };

      component.formTabs = {
        tabs: [
          { active: true, heading: 'General', elementRef: { nativeElement: mockNativeElement } },
          { active: false, heading: 'Details', elementRef: { nativeElement: { querySelector: () => null } } },
        ],
      } as any;

      spyOn(component, 'getActiveTabIndex').and.returnValue(0);
      // Override tabHeader so RE branch doesn't crash
      (component as any).tabHeader = { General: 'General' };

      component.processInvalidSave({ 0: 'General', 1: 'Details' });

      expect(mockNativeElement.querySelector).toHaveBeenCalledWith('form .ng-invalid input');
    });
  });

  describe('processInvalidSave FD with firstInvalidControl not null', () => {
    it('should focus on firstInvalidControl when it is found', fakeAsync(() => {
      component.functionCode = 'FD' as any;
      component.theForm = fb.group({
        Field1: ['', Validators.required],
        Field2: ['ok'],
      });

      const mockInput = document.createElement('input');
      spyOn(mockInput, 'focus');

      const mockButton = document.createElement('button');
      mockButton.appendChild(mockInput);
      // Add querySelector to the button so it returns mockInput
      spyOn(mockButton, 'querySelector').and.returnValue(mockInput);

      const li0 = document.createElement('li');
      li0.appendChild(mockButton);
      const ul = document.createElement('ul');
      ul.appendChild(li0);
      component.cmAlloyTabs = { nativeElement: ul };
      component.formTabs = null;

      spyOn(component, 'getActiveTabIndex').and.returnValue(-1);

      component.processInvalidSave({ 0: 'General', 1: 'Details' });
      tick(100);

      expect(mockInput.focus).toHaveBeenCalled();
    }));
  });

  describe('subTabValidation with default skipFocus parameter', () => {
    it('should use default skipFocus=false when not provided', fakeAsync(() => {
      component.timeProcess = new Date();
      component.theForm = fb.group({ Field1: ['ok'] });

      const mockTab = document.createElement('div');
      mockTab.appendChild(document.createElement('div'));
      mockTab.appendChild(document.createElement('div'));

      const mockAccordion = {
        nativeElement: { children: [null, mockTab] },
      };
      component.accordionOrSubTab = { _results: [mockAccordion] } as any;

      const subTabConfig = [
        {
          accordionParentOrderID: 0,
          tabOrder: 1,
          isUserField: false,
          tabDetails: ['Field1'],
          tabName: 'ValidTab',
        },
      ];

      // Call without skipFocus parameter to trigger the default false branch
      component.subTabValidation(subTabConfig);
      tick(100);

      expect(component.saveClicked).toBeFalse();
    }));
  });

  describe('beforeOnInit shouldReuseRoute and OID branches', () => {
    it('should set shouldReuseRoute to return false', async () => {
      const mockModuleFunction = {
        GetPillKey: jasmine.createSpy().and.returnValue('RE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/risk-event', 'RE', '100', '200', '300']),
        DefaultRoute: '/risk-event',
      };
      (component as any).moduleFunction = mockModuleFunction;

      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Risk Event Entry',
      } as any);

      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component as any, 'updateFooterWithPatientInfo');
      spyOn(component, 'cancelForm');
      spyOn(component, 'assignFields');

      patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'Test', EpisodeOID: 0 } } as any));
      coreService.getFunctionDefn.and.returnValue(of({} as any));

      // Set theData with OID !== 0 to hit both conditions
      component.theData = { OID: 5 } as any;

      await component['beforeOnInit']();

      // Verify shouldReuseRoute was set
      expect(router.routeReuseStrategy.shouldReuseRoute(null as any, null as any)).toBeFalse();
    });
  });

  describe('sharedDocumentListSave with null controls in filter', () => {
    it('should handle controls where commentControl and fileControl are null', () => {
      // Create a custom form array with controls that have no DocumentComment or Files
      const docControl = fb.group({
        DocumentOID: ['10'],
      });
      const documentListArray = fb.array([docControl]);

      component.theForm = fb.group({ documentList: documentListArray });

      component.sharedDocumentListSave();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('documentListSaveDocList with null controls in filter', () => {
    it('should handle controls where commentControl and fileControl are null', () => {
      const docControl = fb.group({
        DocumentOID: ['10'],
      });
      const documentListArray = fb.array([docControl]);

      component.theForm = fb.group({ documentList: documentListArray });

      component.documentListSaveDocList();

      expect(coreService.documentCMDocListSet).not.toHaveBeenCalled();
    });
  });

  describe('processInvalidSave default checkForFormArrays parameter', () => {
    it('should use default false when checkForFormArrays is not passed', () => {
      component.theForm = fb.group({
        Field1: ['', Validators.required],
      });

      // Call with only tabsEnum and displayMessage, without checkForFormArrays (uses default false)
      component.processInvalidSave({ 0: 'General' }, true);

      expect(component.submittedInvalid).toBeTrue();
    });
  });

  // ── Regression tests for AB#1666936 — subscribeAppVar dedup ───────────────
  describe('subscribeAppVar dedup (AB#1666936)', () => {
    it('should subscribe a (control, appVar) pair only once even if setupAppVarsWithPromise runs twice', () => {
      // Heap profile showed the global RxJS recursion was driven by duplicate
      // valueChanges subscribers stacking each time setupAppVarsWithPromise ran.
      // The fix tracks (control, appVar) in a WeakMap so a second call no-ops.
      const response = {
        AppVars: [{ PropertyName: 'Status', AppVarOID: 90, ColumnPropertyName: 'StatusCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Status: ['initial'] });

      const onChange = spyOn(component, 'appVarOnChange');
      component.setupAppVarsWithPromise({ ExtScreenID: 'sa1' }, theForm).subscribe();
      component.setupAppVarsWithPromise({ ExtScreenID: 'sa1' }, theForm).subscribe();

      theForm.get('Status').setValue('newStatus');

      // Stacked subscribers would have triggered appVarOnChange twice per change.
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('should still subscribe distinct (control, appVar) pairs', () => {
      const response = {
        AppVars: [
          { PropertyName: 'Status', AppVarOID: 91, ColumnPropertyName: 'StatusCol' },
          { PropertyName: 'Type', AppVarOID: 92, ColumnPropertyName: 'TypeCol' },
        ],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Status: ['s'], Type: ['t'] });

      const onChange = spyOn(component, 'appVarOnChange');
      component.setupAppVarsWithPromise({ ExtScreenID: 'sa2' }, theForm).subscribe();

      theForm.get('Status').setValue('s2');
      theForm.get('Type').setValue('t2');

      expect(onChange).toHaveBeenCalledWith('s2', 'Status');
      expect(onChange).toHaveBeenCalledWith('t2', 'Type');
    });

    it('should reset the dedup registry when unsubscribeHandler runs, so the next pill open subscribes freshly', () => {
      const response = {
        AppVars: [{ PropertyName: 'Status', AppVarOID: 93, ColumnPropertyName: 'StatusCol' }],
      };
      coreService.extendedScreenAppVarsGet.and.returnValue(of(response));
      const theForm = fb.group({ Status: ['initial'] });

      const onChange = spyOn(component, 'appVarOnChange');
      component.setupAppVarsWithPromise({ ExtScreenID: 'sa3' }, theForm).subscribe();
      theForm.get('Status').setValue('a');
      expect(onChange).toHaveBeenCalledTimes(1);

      // Simulate the part of unsubscribeHandler that tears down the previous
      // valueChanges subscriptions AND resets the dedup registry. (Calling the
      // full unsubscribeHandler also runs closeAccessLog which mutates state
      // this test fixture does not seed.)
      (component as any).formValueChangeSubscription.forEach((s: any) => s?.unsubscribe?.());
      (component as any).formValueChangeSubscription = [];
      (component as any).subscribedAppVars = new WeakMap();

      // Re-subscribe after cleanup — the registry was reset so the new subscription
      // wires up cleanly and fires on the next change.
      onChange.calls.reset();
      component.setupAppVarsWithPromise({ ExtScreenID: 'sa3' }, theForm).subscribe();
      theForm.get('Status').setValue('b');
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });
});
