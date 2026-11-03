import { NO_ERRORS_SCHEMA, ChangeDetectorRef, ElementRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  ModifyPatientTrackingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ModifyPatientTrackingComponent } from './modify-patient-tracking.component';
import { MODIFY_PATIENT_TRACKING_MESSAGES } from './modify-patient-tracking.model';

describe('ModifyPatientTrackingComponent', () => {
  let component: ModifyPatientTrackingComponent;
  let fixture: ComponentFixture<ModifyPatientTrackingComponent>;
  let trackingService: jasmine.SpyObj<ModifyPatientTrackingService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let router: jasmine.SpyObj<Router>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let rulesService: jasmine.SpyObj<RulesService>;

  let mockParamMap: { get: (key: string) => string | null };

  const mockRule = { OID: 10, Code: 'RULE1', Name: 'Rule One' };
  const mockRow1 = { PatientOID: 1, Name: 'Adams, Alice' };
  const mockRow2 = { PatientOID: 2, Name: 'Baker, Bob' };

  beforeEach(() => {
    mockParamMap = {
      get: (key: string) => {
        const params = { FunctionCode: 'STTL' };
        return params[key] || null;
      },
    };

    trackingService = jasmine.createSpyObj('ModifyPatientTrackingService', [
      'load',
      'addPatient',
      'removePatient',
      'save',
      'cancel',
    ]);
    trackingService.load.and.returnValue(of({ LockID: 100, Patients: [mockRow1, mockRow2] } as any));
    trackingService.addPatient.and.returnValue(of({ Patients: [mockRow1] } as any));
    trackingService.removePatient.and.returnValue(of(''));
    trackingService.save.and.returnValue(of(''));
    trackingService.cancel.and.returnValue(of(''));

    patientService = jasmine.createSpyObj('PatientService', ['clearPatient'], {
      patientLookupDetails: new BehaviorSubject(null),
      expanded: false,
    });

    authenticationService = jasmine.createSpyObj('AuthenticationService', ['isUserLoggedIn'], {
      loggedIn: true,
      loggingOut: false,
    });
    authenticationService.isUserLoggedIn.and.returnValue(false);

    router = jasmine.createSpyObj('Router', ['navigate'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
    });

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'setItemIsDirty',
        'getItemList',
        'getItemIndexByProp',
        'getItemProp',
        'getPreviousAvailablePill',
        'getTraversalIndex',
        'registerItem',
        'selectItem',
        'setItemKey',
        'setItemName',
        'setItemRoute',
        'removeItem',
        'markTraversal',
        'cameFromWorklist',
        'getItem',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], pendingCancelPillIndex: null }
    );
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.getTraversalIndex.and.returnValue(-1);
    openItemsService.cameFromWorklist.and.returnValue(false);
    openItemsService.getItem.and.returnValue({ componentKey: 'STTL', name: '', route: '' } as any);

    lockingService = jasmine.createSpyObj('LockingService', ['removeLock']);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    // Echoes the action back onto the accessLog (mirrors the real service) so accessLogAdd's own
    // `accessLog.Action !== null` gate does not silently swallow every call in this spec.
    accessLogService.setAccessLogAction.and.callFake(
      (action: any, _logId: any, accessLog: any) => ({ ...accessLog, Action: action }) as any
    );
    accessLogService.addAuditLog.and.returnValue(of(null));

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'successToast', 'ErrorToast']);

    coreService = jasmine.createSpyObj('CoreService', [], {
      countOfDocument: () => false,
      listOfDocument: { set: jasmine.createSpy('set') },
    });

    rulesService = jasmine.createSpyObj('RulesService', ['getInterQualValue']);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount', 'hide'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });
    modalServiceMock.getModalsCount.and.returnValue(0);
    // addPatient() reads `modalRef.onHidden` off the BsModalRef returned by show(), and ngOnDestroy
    // (inherited from ModuleComponent) calls `messageRef?.hide()` unconditionally on teardown — the
    // default spy return (undefined) would make both of those throw, so every show() call gets a
    // usable ref with both members stubbed.
    modalServiceMock.show.and.returnValue({ onHidden: new Subject(), content: {}, hide: jasmine.createSpy('hide') } as any);

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    documentService.documentCount.and.returnValue(of(0));

    const sidebarCommentsService = jasmine.createSpyObj(
      'SidebarCommentsService',
      ['getDocumentSidebarStatus', 'getCommentSidebarStatus'],
      { showCommentSidebar: new BehaviorSubject(false) }
    );
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));

    const commonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    commonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    // `CmCoreModule`'s `cm-dictionary` control (the Rule field) pulls in the real DictionaryService,
    // which itself injects CoreService — mock it directly rather than relying on the real class to
    // resolve its own dependency from our mocked CoreService.
    const dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictLookup', 'getDictionaries']);
    dictionaryService.getDictionaries.and.returnValue(of([]));

    TestBed.configureTestingModule({
      imports: [ModifyPatientTrackingComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: ModifyPatientTrackingService, useValue: trackingService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: mockParamMap } } },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error']) },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: FieldRulesService, useValue: null },
        { provide: LoaderService, useValue: jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) }) },
        { provide: RulesService, useValue: rulesService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: DocumentService, useValue: documentService },
        { provide: CommonPropertiesService, useValue: commonPropertiesService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
        { provide: ElementRef, useValue: new ElementRef(null) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    // `CmCoreModule` (imported by the component) pulls in ngx-bootstrap's `ModalModule.forRoot()`,
    // which re-registers `BsModalService` at a module-injector level between the standalone
    // component and TestBed's root providers — shadowing the plain `{ provide, useValue }` entry
    // above. `overrideProvider` patches the token wherever it's declared, not just at the root, so
    // the component actually gets our spy instead of a real BsModalService.
    TestBed.overrideProvider(BsModalService, { useValue: modalServiceMock });

    fixture = TestBed.createComponent(ModifyPatientTrackingComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    spyOn(component, 'ngOnDestroy').and.callFake(() => {});
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default rows, selectedRow, ruleLoaded and inquiry', () => {
      expect(component.rows()).toEqual([]);
      expect(component.selectedRow()).toBeNull();
      expect(component.ruleLoaded()).toBeFalse();
      expect(component['inquiry']()).toBeFalse();
    });

    it('should build a reactive form with a required Rule control', () => {
      const form = component['getReactiveForm']();
      expect(form.get('Rule')).toBeTruthy();
      expect(form.get('Rule').valid).toBeFalse();
      form.get('Rule').setValue(mockRule);
      expect(form.get('Rule').valid).toBeTrue();
    });

    it('should return empty tab references (no tabs on this form)', () => {
      expect(component['getTabReferences']()).toEqual({ ByField: {} });
    });

    it('cleanUpForm should be a no-op', () => {
      expect(component['cleanUpForm']()).toBeUndefined();
    });
  });

  describe('COMPUTED SIGNALS', () => {
    it('canAddPatient should be false when no rule is loaded', () => {
      component.ruleLoaded.set(false);
      component['inquiry'].set(false);
      expect(component.canAddPatient()).toBeFalse();
    });

    it('canAddPatient should be false when in inquiry mode even if a rule is loaded', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(true);
      expect(component.canAddPatient()).toBeFalse();
    });

    it('canAddPatient should be true when a rule is loaded and not in inquiry mode', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      expect(component.canAddPatient()).toBeTrue();
    });

    it('canRemoveRow should mirror canAddPatient gating', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(true);
      expect(component.canRemoveRow()).toBeFalse();

      component['inquiry'].set(false);
      expect(component.canRemoveRow()).toBeTrue();
    });

    it('ruleFieldDisabled should always be false', () => {
      expect(component.ruleFieldDisabled()).toBeFalse();
    });

    it('showEmptyMessage should be false before any rule is loaded', () => {
      component.ruleLoaded.set(false);
      component.rows.set([]);
      expect(component.showEmptyMessage()).toBeFalse();
    });

    it('showEmptyMessage should be true once a rule is loaded with zero patients', () => {
      component.ruleLoaded.set(true);
      component.rows.set([]);
      expect(component.showEmptyMessage()).toBeTrue();
    });

    it('showEmptyMessage should be false once a rule is loaded with patients', () => {
      component.ruleLoaded.set(true);
      component.rows.set([mockRow1 as any]);
      expect(component.showEmptyMessage()).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should clear patient context (CF-030)', () => {
      component.ngOnInit();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('should default functionCode to STTL when no route param is present', () => {
      mockParamMap.get = () => null;
      component.ngOnInit();
      expect(component.functionCode).toBe('STTL' as any);
    });

    it('should post an Access log on a fresh launch (not from storage)', () => {
      component.ngOnInit();
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it('should not post an Access log when restored from storage', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue(null);
      component.ngOnInit();
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should resume a dirty session without calling loadRule when stored data is dirty with a held lock', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        SelectedRule: mockRule,
        isDirty: true,
        DataLockID: 55,
        Rows: [mockRow1],
        SelectedPatientOID: 1,
      } as any);

      component.ngOnInit();

      expect(trackingService.load).not.toHaveBeenCalled();
      expect(component.ruleLoaded()).toBeTrue();
      expect(component.rows()).toEqual([mockRow1 as any]);
      expect(component.isDirty).toBeTrue();
    });

    it('should call loadRule when stored data is clean (not dirty)', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        SelectedRule: mockRule,
        isDirty: false,
        DataLockID: 0,
      } as any);

      component.ngOnInit();

      expect(trackingService.load).toHaveBeenCalledWith(mockRule.OID);
    });

    it('should do nothing further when restored from storage with no selected rule', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({} as any);

      expect(() => component.ngOnInit()).not.toThrow();
      expect(trackingService.load).not.toHaveBeenCalled();
    });

    it('should subscribe to pillCloseEvent and call cancelForm when the matching pill closes', () => {
      component.ngOnInit();
      spyOn(component, 'cancelForm').and.callFake(() => {});
      (openItemsService.pillCloseEvent as Subject<any>).next({ id: component.footerItemIndex, closeDirtyForm: true });
      expect(component.cancelForm).toHaveBeenCalled();
    });
  });

  describe('getDataToStore / assignDataFromStorage', () => {
    it('should capture the current Rule, rows and selected patient for storage', () => {
      component.ngOnInit();
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.rows.set([mockRow1 as any]);
      component.selectedRow.set(mockRow1 as any);

      const stored = component['getDataToStore']();

      expect(stored.Title).toBe(MODIFY_PATIENT_TRACKING_MESSAGES.pageTitle);
      expect(stored.SelectedRule).toEqual(mockRule as any);
      expect(stored.Rows).toEqual([mockRow1 as any]);
      expect(stored.SelectedPatientOID).toBe(1);
    });

    it('should restore the Rule control from stored data when SelectedRule is present', () => {
      component.ngOnInit();
      component['assignDataFromStorage']({ SelectedRule: mockRule } as any);
      expect(component.theForm.get('Rule').value).toEqual(mockRule as any);
    });

    it('should do nothing when stored data has no SelectedRule', () => {
      component.ngOnInit();
      const before = component.theForm.get('Rule').value;
      component['assignDataFromStorage']({} as any);
      expect(component.theForm.get('Rule').value).toEqual(before);
    });
  });

  describe('onRuleChanged', () => {
    beforeEach(() => component.ngOnInit());

    it('should return immediately when suppressRuleChangedEvent is set', () => {
      component['suppressRuleChangedEvent'] = true;
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.onRuleChanged();
      expect(trackingService.load).not.toHaveBeenCalled();
    });

    it('should clear the list when the form is clean and no rule is selected', () => {
      component['formDirty'].set(false);
      component.theForm.get('Rule').setValue(null, { emitEvent: false });
      component.onRuleChanged();
      expect(component.ruleLoaded()).toBeFalse();
      expect(component.rows()).toEqual([]);
    });

    it('should load the rule directly when clean, a rule is picked, and no rule was previously loaded', () => {
      component['formDirty'].set(false);
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.onRuleChanged();
      expect(trackingService.load).toHaveBeenCalledWith(mockRule.OID);
    });

    it('should cancel the current rule before loading a new one when clean, loaded, and LockID > 0', () => {
      component['formDirty'].set(false);
      component.ruleLoaded.set(true);
      component.theData = { LockID: 7 } as any;
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });

      component.onRuleChanged();

      expect(trackingService.cancel).toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(7);
      expect(trackingService.load).toHaveBeenCalledWith(mockRule.OID);
    });

    it('should revert the Rule control and open the unsaved-changes modal when dirty', () => {
      const previousRule = { OID: 20, Code: 'PREV', Name: 'Previous' };
      component['loadedRule'] = previousRule as any;
      component['formDirty'].set(true);
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });

      component.onRuleChanged();

      expect(component.theForm.get('Rule').value).toEqual(previousRule as any);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should discard changes and cancel-then-load when the user chooses Discard in the dirty modal', () => {
      const previousRule = { OID: 20, Code: 'PREV', Name: 'Previous' };
      component['loadedRule'] = previousRule as any;
      component['formDirty'].set(true);
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.ruleLoaded.set(true);
      component.theData = { LockID: 3 } as any;

      component.onRuleChanged();
      component.messageRef = { content: { value: 'Discard' }, hide: jasmine.createSpy('hide') } as any;
      (modalServiceMock.onHide as Subject<any>).next(undefined);

      expect(trackingService.cancel).toHaveBeenCalled();
      expect(trackingService.load).toHaveBeenCalledWith(mockRule.OID);
    });

    it('should save-then-switch when the user chooses Save in the dirty modal', () => {
      const previousRule = { OID: 20, Code: 'PREV', Name: 'Previous' };
      component['loadedRule'] = previousRule as any;
      component['formDirty'].set(true);
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });

      spyOn(component, 'saveForm').and.callFake(() => {});
      component.onRuleChanged();
      component.messageRef = { content: { value: 'Save' }, hide: jasmine.createSpy('hide') } as any;
      (modalServiceMock.onHide as Subject<any>).next(undefined);

      expect(component['pendingRuleSwitch']).toEqual(mockRule as any);
      expect(component.saveForm).toHaveBeenCalledWith(false);
    });

    it('should revert the Rule control back when the user chooses Cancel in the dirty modal', () => {
      const previousRule = { OID: 20, Code: 'PREV', Name: 'Previous' };
      component['loadedRule'] = previousRule as any;
      component['formDirty'].set(true);
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });

      component.onRuleChanged();
      component.messageRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      (modalServiceMock.onHide as Subject<any>).next(undefined);

      expect(component.theForm.get('Rule').value).toEqual(previousRule as any);
      expect(trackingService.cancel).not.toHaveBeenCalled();
    });
  });

  describe('addPatient', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing when canAddPatient is false', () => {
      component.ruleLoaded.set(false);
      component.addPatient();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should open the patient lookup modal when canAddPatient is true', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      component.addPatient();
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should stage the selected patient once the lookup emits a real selection', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      component.addPatient();

      (patientService.patientLookupDetails as BehaviorSubject<any>).next(null); // replayed current value, skipped
      (patientService.patientLookupDetails as BehaviorSubject<any>).next({ OID: 1, Name: 'Adams, Alice' });

      expect(trackingService.addPatient).toHaveBeenCalledWith(1);
    });
  });

  describe('removeRow', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing when canRemoveRow is false', () => {
      component.ruleLoaded.set(false);
      component.removeRow(mockRow1 as any);
      expect(trackingService.removePatient).not.toHaveBeenCalled();
    });

    it('should do nothing when the row has no PatientOID', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      component.removeRow({ PatientOID: 0 } as any);
      expect(trackingService.removePatient).not.toHaveBeenCalled();
    });

    it('should remove the row and mark the form dirty on success', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      component.rows.set([mockRow1 as any, mockRow2 as any]);

      component.removeRow(mockRow1 as any);

      expect(trackingService.removePatient).toHaveBeenCalledWith(1);
      expect(component.rows()).toEqual([mockRow2 as any]);
      expect(component['formDirty']()).toBeTrue();
    });

    it('should report an error when the server call fails', () => {
      component.ruleLoaded.set(true);
      component['inquiry'].set(false);
      trackingService.removePatient.and.returnValue(throwError(() => new Error('fail')));

      component.removeRow(mockRow1 as any);

      expect(toastService.genericToast).toHaveBeenCalled();
    });
  });

  describe('onSave', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing when saveAndClose is null (split-button placeholder)', () => {
      spyOn(component, 'saveForm');
      component.onSave(null);
      expect(component.saveForm).not.toHaveBeenCalled();
    });

    it('should delegate to saveForm(true) for Save & close', () => {
      spyOn(component, 'saveForm');
      component.onSave(true);
      expect(component.saveForm).toHaveBeenCalledWith(true);
    });

    it('should delegate to saveForm(false) for a plain Save', () => {
      spyOn(component, 'saveForm');
      component.onSave(false);
      expect(component.saveForm).toHaveBeenCalledWith(false);
    });
  });

  describe('saveForm', () => {
    beforeEach(() => component.ngOnInit());

    it('should block the save and toast an error when the form is invalid', () => {
      component.theForm.get('Rule').setValue(null, { emitEvent: false });
      component.saveForm(false);
      expect(trackingService.save).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('should save and navigate away on Save & close success', () => {
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.theData = { LockID: 100 } as any;

      component.saveForm(true);

      expect(trackingService.save).toHaveBeenCalledWith(mockRule.OID, 100);
      expect(component.theData.LockID).toBe(0);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should re-GET the rule on a plain Save success (not save-and-close)', () => {
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.theData = { LockID: 100 } as any;

      component.saveForm(false);

      expect(trackingService.load).toHaveBeenCalledWith(mockRule.OID);
    });

    it('should load the pending rule switch instead of the saved rule when one is queued', () => {
      const newRule = { OID: 30, Code: 'NEW', Name: 'New Rule' };
      component['pendingRuleSwitch'] = newRule as any;
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.theData = { LockID: 100 } as any;

      component.saveForm(false);

      expect(trackingService.load).toHaveBeenCalledWith(newRule.OID);
      expect(component['pendingRuleSwitch']).toBeNull();
    });

    it('should surface a non-empty server refusal string as an error and not treat the save as successful', () => {
      trackingService.save.and.returnValue(of('Rule is currently locked by another session.'));
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.theData = { LockID: 100 } as any;

      component.saveForm(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should report an error when the save call fails', () => {
      trackingService.save.and.returnValue(throwError(() => new Error('network error')));
      component.theForm.get('Rule').setValue(mockRule, { emitEvent: false });
      component.theData = { LockID: 100 } as any;

      component.saveForm(false);

      expect(toastService.genericToast).toHaveBeenCalled();
      expect(component.saveClicked).toBeFalse();
    });
  });

  describe('leavePage', () => {
    beforeEach(() => component.ngOnInit());

    it('should leave immediately when already discarded', () => {
      component['discarded'] = true;
      component.leavePage({ LockID: 10 } as any, component.accessLog);
      expect(trackingService.cancel).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should leave immediately when there is no held lock', () => {
      component['discarded'] = false;
      component.leavePage({ LockID: 0 } as any, component.accessLog);
      expect(trackingService.cancel).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should cancel the staged scratch before leaving when a lock is held', () => {
      component['discarded'] = false;
      component.leavePage({ LockID: 10 } as any, component.accessLog);
      expect(trackingService.cancel).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should still leave the page when cancel errors', () => {
      trackingService.cancel.and.returnValue(throwError(() => new Error('fail')));
      component['discarded'] = false;
      component.leavePage({ LockID: 10 } as any, component.accessLog);
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('onHelpRequested', () => {
    it('should load the help index for the empty help key', () => {
      component['onHelpRequested']();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('showRecordLockedOnLoadMessage', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing when there is no LockMessage', () => {
      component['showRecordLockedOnLoadMessage']({ LockMessage: '' } as any);
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should open the locked-record modal and stay when the user chooses Open as Read-Only', () => {
      spyOn(component, 'leavePage');
      component['showRecordLockedOnLoadMessage']({ LockMessage: 'Locked by Jane' } as any);
      component.messageRef = { content: { value: 'oaro' }, hide: jasmine.createSpy('hide') } as any;
      (modalServiceMock.onHide as Subject<any>).next(undefined);
      expect(component.leavePage).not.toHaveBeenCalled();
    });

    it('should leave the page when the user chooses Cancel', () => {
      spyOn(component, 'leavePage');
      component['showRecordLockedOnLoadMessage']({ LockMessage: 'Locked by Jane' } as any);
      component.messageRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      (modalServiceMock.onHide as Subject<any>).next(undefined);
      expect(component.leavePage).toHaveBeenCalled();
    });
  });

  describe('loadRule', () => {
    beforeEach(() => component.ngOnInit());

    it('should sort patients ascending by Name and select the first row by default', () => {
      trackingService.load.and.returnValue(
        of({ LockID: 50, Patients: [mockRow2, mockRow1] } as any)
      );
      component['loadRule'](mockRule as any);
      expect(component.rows()).toEqual([mockRow1 as any, mockRow2 as any]);
      expect(component.selectedRow()).toEqual(mockRow1 as any);
    });

    it('should restore the previously-selected row when a restoreSelectedOID is given', () => {
      trackingService.load.and.returnValue(
        of({ LockID: 50, Patients: [mockRow1, mockRow2] } as any)
      );
      component['loadRule'](mockRule as any, 2);
      expect(component.selectedRow()).toEqual(mockRow2 as any);
    });

    it('should fall back to an empty patients list when the response omits Patients', () => {
      trackingService.load.and.returnValue(of({ LockID: 50 } as any));
      component['loadRule'](mockRule as any);
      expect(component.rows()).toEqual([]);
      expect(component.selectedRow()).toBeNull();
    });

    it('should set inquiry mode and re-enable the Rule control when LockID is 0 (locked)', () => {
      trackingService.load.and.returnValue(of({ LockID: 0, Patients: [] } as any));
      component['loadRule'](mockRule as any);
      expect(component['inquiry']()).toBeTrue();
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.get('Rule').enabled).toBeTrue();
    });

    it('should clear inquiry mode and enable the full form when unlocked', () => {
      trackingService.load.and.returnValue(of({ LockID: 10, Patients: [] } as any));
      component['loadRule'](mockRule as any);
      expect(component['inquiry']()).toBeFalse();
      expect(component.isInquiryMode).toBeFalse();
      expect(component.theForm.enabled).toBeTrue();
    });

    it('should mark the form pristine and clean after a successful load', () => {
      trackingService.load.and.returnValue(of({ LockID: 10, Patients: [] } as any));
      component['loadRule'](mockRule as any);
      expect(component.theForm.pristine).toBeTrue();
      expect(component['formDirty']()).toBeFalse();
    });

    it('should clear state and report an error when the load fails', () => {
      trackingService.load.and.returnValue(throwError(() => new Error('fail')));
      component.rows.set([mockRow1 as any]);

      component['loadRule'](mockRule as any);

      expect(component.rows()).toEqual([]);
      expect(toastService.genericToast).toHaveBeenCalled();
    });
  });

  describe('stagePatient', () => {
    beforeEach(() => component.ngOnInit());

    it('should do nothing when patientOID is falsy', () => {
      component['stagePatient'](0);
      expect(trackingService.addPatient).not.toHaveBeenCalled();
    });

    it('should show the rejection toast and leave the form clean when AlreadyOnList is returned', () => {
      trackingService.addPatient.and.returnValue(of({ AlreadyOnList: 'Already on this rule.' } as any));
      component['stagePatient'](1);
      expect(toastService.genericToast).toHaveBeenCalledWith('Already on this rule.', '', 'warning');
      expect(component['formDirty']()).toBeFalse();
    });

    it('should append the added patient and mark the form dirty on success', () => {
      trackingService.addPatient.and.returnValue(of({ Patients: [mockRow1] } as any));
      component.rows.set([mockRow2 as any]);

      component['stagePatient'](1);

      expect(component.rows()).toEqual([mockRow2 as any, mockRow1 as any]);
      expect(component['formDirty']()).toBeTrue();
    });

    it('should report an error when the add call fails', () => {
      trackingService.addPatient.and.returnValue(throwError(() => new Error('fail')));
      component['stagePatient'](1);
      expect(toastService.genericToast).toHaveBeenCalled();
    });
  });

  describe('cleanupLockOnly', () => {
    it('should remove the lock when lockId is greater than 0', () => {
      component.theData = { LockID: 42 } as any;
      component['cleanupLockOnly'](42);
      expect(lockingService.removeLock).toHaveBeenCalledWith(42);
      expect(component.theData.LockID).toBe(0);
    });

    it('should skip removeLock when lockId is 0', () => {
      component.theData = { LockID: 0 } as any;
      component['cleanupLockOnly'](0);
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(component.theData.LockID).toBe(0);
    });
  });

  describe('onSelectionChange', () => {
    it('should update the selected row when given a real row', () => {
      component.onSelectionChange(mockRow1 as any);
      expect(component.selectedRow()).toEqual(mockRow1 as any);
    });

    it('should ignore a null/undefined deselect event', () => {
      component.selectedRow.set(mockRow1 as any);
      component.onSelectionChange(null);
      expect(component.selectedRow()).toEqual(mockRow1 as any);
    });
  });

  describe('clearList', () => {
    beforeEach(() => component.ngOnInit());

    it('should reset rows, selection, ruleLoaded and dirty state', () => {
      component.rows.set([mockRow1 as any]);
      component.selectedRow.set(mockRow1 as any);
      component.ruleLoaded.set(true);
      component['formDirty'].set(true);

      component['clearList']();

      expect(component.rows()).toEqual([]);
      expect(component.selectedRow()).toBeNull();
      expect(component.ruleLoaded()).toBeFalse();
      expect(component['formDirty']()).toBeFalse();
      expect(component.theForm.enabled).toBeTrue();
    });
  });
});
