import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { CommentTemplate, Dictionary, HCMService, IndicatorProfileService, MidasFunctions, QMService } from 'projects/cm-midas-api';
import { CommentsTemplateDefinitionComponent, CommentsTemplateDefinitionStorageEntity, TemplateModuleConfig } from './comments-template-definition.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService, OpenitemsService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

/** Route-data config for the HCM Comment Templates screen — matches cm-case-management-settings-routing.module.ts. */
const hcmTemplateConfig: TemplateModuleConfig = {
  dictionary: DictionaryEnum.HCMCommentsTemplates,
  title: 'HCM Comment Templates',
  apiService: 'hcm',
  functionCode: MidasFunctions.CMTD,
  multiSelectConfig: {
    type: 'functions',
    label: 'Areas where available',
    gridColumnHeader: 'Areas where available',
    dictionary: DictionaryEnum.CommentsTmplLocations,
  },
};

/** Route-data config for the QM Review Templates screen. */
const qmTemplateConfig: TemplateModuleConfig = {
  dictionary: DictionaryEnum.QMReviewTemplates,
  title: 'QM Review Templates',
  apiService: 'qm',
  functionCode: MidasFunctions.QART,
  multiSelectConfig: {
    type: 'services',
    label: 'Services',
    gridColumnHeader: 'Services',
    dictionary: DictionaryEnum.Services,
    allowAll: true,
  },
};

/** Route-data config for the Blood Review Templates screen — no multi-select section. */
const bloodTemplateConfig: TemplateModuleConfig = {
  dictionary: DictionaryEnum.BloodReviewTemplates,
  title: 'Blood Review Templates',
  apiService: 'blood',
  functionCode: MidasFunctions.BBRT,
  multiSelectConfig: {
    type: 'none',
  },
};

function createLockingServiceSpy() {
  return jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);
}

function createAccessLogServiceSpy() {
  const spy = jasmine.createSpyObj<AccessLogService>('AccessLogService', ['addAuditLog']);
  spy.addAuditLog.and.returnValue(of(null) as never);
  return spy;
}

function createQmServiceSpy() {
  const spy = jasmine.createSpyObj<QMService>('QMService', [
    'getCommentTemplate',
    'setCommentTemplate',
    'getBloodCommentTemplate',
    'setBloodCommentTemplate',
  ]);
  spy.getCommentTemplate.and.returnValue(of({}) as never);
  spy.setCommentTemplate.and.returnValue(of(0) as never);
  spy.getBloodCommentTemplate.and.returnValue(of({}) as never);
  spy.setBloodCommentTemplate.and.returnValue(of(0) as never);
  return spy;
}

/**
 * Walks the drawer round trip the screen relies on: the grid loads, the drawer is opened for a row
 * and the drawer's save request is pushed back through SidebarCommentsService. Asserts the screen
 * turns that request into an HCMCmtTemplDefnSet call carrying what the drawer edited.
 */
describe('CommentsTemplateDefinitionComponent - save wiring', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let sidebarService: SidebarCommentsService;
  let hcmService: jasmine.SpyObj<HCMService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let indicatorProfileService: jasmine.SpyObj<IndicatorProfileService>;

  const detail: CommentTemplate = {
    OID: 12,
    LockID: 99,
    Name: 'Denial',
    Code: '4',
    Functions: [{ CTFunction: { OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' } }],
    Prompts: [{ Comments: 'Existing text', Lines: '0' }],
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMCmtTemplDefnGet',
      'hCMCmtTemplDefnSet',
      'codeCheckDuplicate',
    ]);
    hcmService.hCMCmtTemplDefnGet.and.returnValue(of(detail) as never);
    hcmService.hCMCmtTemplDefnSet.and.returnValue(of(12) as never);
    hcmService.codeCheckDuplicate.and.returnValue(of('') as never);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'genericToast',
      'ErrorToast',
      'successToast',
    ]);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
    ]);
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(true) as never);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: { Dict: [{ OID: 12, Name: 'Denial', Code: '4' }] },
      }) as never
    );
    dictionaryService.getAutoAssignCode.and.returnValue(of('5') as never);

    indicatorProfileService = jasmine.createSpyObj<IndicatorProfileService>('IndicatorProfileService', [
      'smartMenuUpdateCount',
    ]);
    indicatorProfileService.smartMenuUpdateCount.and.returnValue(of(42) as never);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: indicatorProfileService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]), data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
    sidebarService = TestBed.inject(SidebarCommentsService);
  });

  it('sends the drawer edits to HCMCmtTemplDefnSet', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    expect(row).withContext('grid row loaded from the dictionary').toBeTruthy();

    component.openEditPanel(row as never);
    tick();

    expect(component.editingOID()).toBe(12);

    sidebarService.requestCommentTemplateSave({
      name: 'Denial edited',
      code: '4',
      functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }],
      prompts: [{ Comments: 'Changed text', Lines: '2' }],
    });
    tick();

    // The code is unchanged, so the only record it could collide with is the one being saved.
    expect(hcmService.codeCheckDuplicate).not.toHaveBeenCalled();
    expect(hcmService.hCMCmtTemplDefnSet).toHaveBeenCalled();

    const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
    expect(sent.OID).toBe(12);
    expect(sent.Name).toBe('Denial edited');
    expect(sent.LockID).toBe(99);
    expect(sent.Prompts).toEqual([{ Comments: 'Changed text', Lines: '2' }]);
    expect(sent.Functions?.length).toBe(1);
    expect(toastService.genericToast).toHaveBeenCalledWith(
      'Template saved',
      '"Denial edited" has been updated.',
      'success'
    );
  }));

  it('inserts a new template with no OID and no lock', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({
      name: 'New template',
      code: '17',
      functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }],
      // The blank row the drawer opens with must not reach the server as an empty prompt.
      prompts: [{ Comments: 'Line one', Lines: '1' }, { Comments: '', Lines: '' }],
    });
    tick();

    // A typed code on an insert can only be checked against the server.
    expect(hcmService.codeCheckDuplicate).toHaveBeenCalled();
    expect(hcmService.hCMCmtTemplDefnSet).toHaveBeenCalled();

    const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
    expect(sent.OID).toBeUndefined();
    expect(sent.LockID).toBeUndefined();
    expect(sent.Name).toBe('New template');
    expect(sent.Code).toBe('17');
    expect(sent.Prompts).toEqual([{ Comments: 'Line one', Lines: '1' }]);
    expect(toastService.genericToast).toHaveBeenCalledWith(
      'Template created',
      '"New template" has been created.',
      'success'
    );
  }));

  it('has the dictionary assign a code when the field is left blank', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({ name: 'Auto coded', code: '', functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }], prompts: [] });
    tick();

    expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    // Auto-assign reserves the code as it generates it, so checking it would report a clash with itself.
    expect(hcmService.codeCheckDuplicate).not.toHaveBeenCalled();
    expect((hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate).Code).toBe('5');
  }));

  it('fills the drawer Code field from CodeAutoAssign, and refreshes the SmartMenu count', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(of('13') as never);
    fixture.detectChanges();
    tick();

    const assigned: string[] = [];
    sidebarService.commentTemplateCodeAssigned$.subscribe((code) => assigned.push(code));

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateCode();
    tick();

    expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    // functionCode now comes from the route-data templateConfig (MidasFunctions.CMTD for HCM),
    // not the old 'FunctionCode' route param ('HCMCT').
    expect(indicatorProfileService.smartMenuUpdateCount).toHaveBeenCalledWith(MidasFunctions.CMTD as never);
    expect(assigned).toEqual(['13']);
  }));

  /**
   * CodeAutoAssign reserves the code as it hands it over, so the code arrives back on the save looking
   * like the user typed it. Checking it for duplicates would find that reservation and blame the code
   * for clashing with itself.
   */
  it('saves a code it assigned without checking it for duplicates', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(of('13') as never);
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    sidebarService.requestCommentTemplateSave({ name: 'Auto coded', code: '13', functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }], prompts: [] });
    tick();

    expect(hcmService.codeCheckDuplicate).not.toHaveBeenCalled();
    expect((hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate).Code).toBe('13');
    // Saved, so the reservation stands rather than being handed back.
    expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
  }));

  it('hands an assigned code back when the drawer is closed without saving', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(of('13') as never);
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    component.closePanel();
    tick();

    expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '13');
  }));

  it('reports a blank code and says so when CodeAutoAssign fails', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(
      throwError(() => ({ error: { Error: 'Dictionary is locked.' } })) as never
    );
    fixture.detectChanges();
    tick();

    const assigned: string[] = [];
    sidebarService.commentTemplateCodeAssigned$.subscribe((code) => assigned.push(code));

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateCode();
    tick();

    // A blank re-arms the drawer's request rather than leaving the field looking silently broken.
    expect(assigned).toEqual(['']);
    expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to assign a code', 'Dictionary is locked.');
  }));

  it('answers every request, so a second new template is assigned a code of its own', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValues(of('13') as never, of('14') as never);
    fixture.detectChanges();
    tick();

    const assigned: string[] = [];
    sidebarService.commentTemplateCodeAssigned$.subscribe((code) => assigned.push(code));

    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    // Closing releases the first code, so the second open starts clean.
    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledTimes(2);
    expect(assigned).toEqual(['13', '14']);
    // The first code was never used, so it goes back rather than being burnt.
    expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '13');
  }));

  it('names the code and the template holding it when the code is already taken', fakeAsync(() => {
    // CodeCheckDuplicate answers with the name of the offending template and nothing else.
    hcmService.codeCheckDuplicate.and.returnValue(of('Test_Anantha_30)July_12:58PM @') as never);
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({ name: 'qwqw', code: '12', functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }], prompts: [] });
    tick();

    expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    const [header, message] = toastService.ErrorToast.calls.mostRecent().args;
    expect(header).toBe('Unable to save the template');
    expect(message).toContain('Code "12" is already used by the template "Test_Anantha_30)July_12:58PM"');
    expect(message).toContain('clear the Code field');
  }));

  it('reports the wording the server sent back when the save is rejected', fakeAsync(() => {
    hcmService.hCMCmtTemplDefnSet.and.returnValue(
      throwError(() => ({ error: { Error: 'Template is locked by ADMIN.' }, message: 'Http failure response' })) as never
    );
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({ name: 'qwqw', code: '17', functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }], prompts: [] });
    tick();

    expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save the template', 'Template is locked by ADMIN.');
  }));
});

/**
 * AB#1749793: Tests for panel state preservation across navigation.
 * When a user opens Add/Edit panel, navigates to another module, and returns,
 * the panel should reopen with all data intact.
 */
describe('CommentsTemplateDefinitionComponent - state preservation (AB#1749793)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let sidebarService: SidebarCommentsService;
  let sessionStorageService: jasmine.SpyObj<SessionStorageService>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  const detail: CommentTemplate = {
    OID: 12,
    LockID: 99,
    Name: 'Denial',
    Code: '4',
    Functions: [{ CTFunction: { OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' } }],
    Prompts: [{ Comments: 'Existing text', Lines: '0' }],
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMCmtTemplDefnGet',
      'hCMCmtTemplDefnSet',
      'codeCheckDuplicate',
    ]);
    hcmService.hCMCmtTemplDefnGet.and.returnValue(of(detail) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
    ]);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: { Dict: [{ OID: 12, Name: 'Denial', Code: '4' }] },
      }) as never
    );
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(true) as never);

    sessionStorageService = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    sessionStorageService.getItemAsValue.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        {
          provide: IndicatorProfileService,
          useValue: { smartMenuUpdateCount: () => of(42) },
        },
        {
          provide: ToastNotificationService,
          useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast', 'successToast']),
        },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        { provide: SessionStorageService, useValue: sessionStorageService },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]), data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
    sidebarService = TestBed.inject(SidebarCommentsService);
  });

  it('saves panel state to session storage when opening new panel', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    expect(sessionStorageService.setItem).toHaveBeenCalled();
    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    expect(savedData.panelOpen).toBe(true);
    expect(savedData.panelMode).toBe('new');
    expect(savedData.editingOID).toBeNull();
  }));

  it('saves panel state to session storage when opening edit panel', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    component.openEditPanel(row as never);
    tick();

    expect(sessionStorageService.setItem).toHaveBeenCalled();
    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    expect(savedData.panelOpen).toBe(true);
    expect(savedData.panelMode).toBe('edit');
    expect(savedData.editingOID).toBe(12);
  }));

  it('restores new panel state from session storage on return', fakeAsync(() => {
    sessionStorageService.getItemAsValue.and.returnValue({
      Title: 'Comments Template Definition',
      panelOpen: true,
      panelMode: 'new',
      editingOID: null,
    });

    fixture.detectChanges();
    tick();

    expect(component.panelOpen()).toBe(true);
    expect(component.panelMode()).toBe('new');
    expect(component.editingOID()).toBeNull();
    // Verify sidebar was reopened
    expect(sidebarService.showCommentTemplateSidebar.value).toBeTruthy();
  }));

  it('restores edit panel state and reopens the template after load', fakeAsync(() => {
    sessionStorageService.getItemAsValue.and.returnValue({
      Title: 'Comments Template Definition',
      panelOpen: true,
      panelMode: 'edit',
      editingOID: 12,
    });

    fixture.detectChanges();
    tick();

    // Panel state signals should be restored
    expect(component.panelOpen()).toBe(true);
    expect(component.panelMode()).toBe('edit');
    expect(component.editingOID()).toBe(12);

    // Template details should have been fetched to reopen the edit panel
    expect(hcmService.hCMCmtTemplDefnGet).toHaveBeenCalledWith(12);
  }));

  it('does not call closePanel when sidebar status becomes false (navigation)', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    const detailsBeforeHide = sidebarService['commentTemplateDetails'].value;

    // Simulate navigation away - sidebar status becomes false
    sidebarService.setCommentTemplateSidebarStatus(false);
    tick();

    // Panel signals should still be set (not cleared)
    expect(component.panelOpen()).toBe(true);
    expect(component.panelMode()).toBe('new');
    // Service details should NOT have been cleared
    expect(sidebarService['commentTemplateDetails'].value).toBe(detailsBeforeHide);
  }));

  it('clears panel state when explicitly calling closePanel', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    component.closePanel();
    tick();

    // Panel signals should be cleared
    expect(component.panelOpen()).toBe(false);
    expect(component.editingOID()).toBeNull();
    // Service details should be cleared
    expect(sidebarService['commentTemplateDetails'].value).toBeNull();
    // Cleared state should be saved
    expect(sessionStorageService.setItem).toHaveBeenCalled();
    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    expect(savedData.panelOpen).toBe(false);
  }));

  it('saves state on ngOnDestroy without clearing panel', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sessionStorageService.setItem.calls.reset();

    component.ngOnDestroy();
    tick();

    // Should have saved state
    expect(sessionStorageService.setItem).toHaveBeenCalled();
    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    // Panel should still be marked as open in saved state
    expect(savedData.panelOpen).toBe(true);
    expect(savedData.panelMode).toBe('new');
  }));

  it('calls saveDataToSessionStorage on pagehide event', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sessionStorageService.setItem.calls.reset();

    // Trigger pagehide handler
    component.pagehideHandler();
    tick();

    expect(sessionStorageService.setItem).toHaveBeenCalled();
  }));

  it('preserves panel state across multiple navigation cycles', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    // Open new panel
    component.openNewPanel();
    tick();
    expect(component.panelOpen()).toBe(true);

    // Navigate away (simulate by destroying and recreating)
    component.ngOnDestroy();
    tick();

    // Get the saved state
    const savedState = sessionStorageService.setItem.calls.mostRecent().args[1];
    sessionStorageService.getItemAsValue.and.returnValue(savedState);

    // Navigate back (recreate component)
    const newFixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    const newComponent = newFixture.componentInstance;
    newFixture.detectChanges();
    tick();

    // Panel should be restored
    expect(newComponent.panelOpen()).toBe(true);
    expect(newComponent.panelMode()).toBe('new');
  }));

  it('does not restore panel when stored state has panelOpen false', fakeAsync(() => {
    sessionStorageService.getItemAsValue.and.returnValue({
      Title: 'Comments Template Definition',
      panelOpen: false,
      panelMode: 'new',
      editingOID: null,
    });

    fixture.detectChanges();
    tick();

    // Panel should NOT be opened
    expect(component.panelOpen()).toBe(false);
    // Sidebar should NOT be opened
    expect(sidebarService.showCommentTemplateSidebar.value).toBeFalsy();
  }));

  // AB#1749793 (reopen fix): Template data, not just panel state, must be preserved
  it('saves and restores template data for new mode', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    // Simulate user typing in the drawer - this publishes to service
    sidebarService.setCommentTemplateDetails({
      mode: 'new',
      name: 'My Typed Template',
      code: 'AUTO',
      functions: [{ OID: 7, Name: 'Discharge Planning', Code: 'DP' }],
      prompts: [{ Comments: 'Draft content here', Lines: '2' }],
    });
    tick();

    // Trigger save to session storage
    component.ngOnDestroy();
    tick();

    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    expect(savedData.templateName).toBe('My Typed Template');
    expect(savedData.templateCode).toBe('AUTO');
    expect(savedData.templateFunctions?.length).toBe(1);
    expect(savedData.templatePrompts?.length).toBe(1);
    expect(savedData.templatePrompts?.[0].Comments).toBe('Draft content here');

    // Restore: create new instance with saved data
    sessionStorageService.getItemAsValue.and.returnValue(savedData);
    const newFixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    const newComponent = newFixture.componentInstance;
    newFixture.detectChanges();
    tick();

    // Panel should reopen with template data
    expect(newComponent.panelOpen()).toBe(true);
    expect(newComponent.panelMode()).toBe('new');

    // Verify service received the restored template data
    const restoredDetails = sidebarService['commentTemplateDetails'].value;
    expect(restoredDetails?.name).toBe('My Typed Template');
    expect(restoredDetails?.code).toBe('AUTO');
    expect(restoredDetails?.functions.length).toBe(1);
    expect(restoredDetails?.prompts[0].Comments).toBe('Draft content here');
  }));

  it('saves and restores template data for edit mode with unsaved edits', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    component.openEditPanel(row as never);
    tick();

    // User edits the template - drawer publishes changes
    sidebarService.setCommentTemplateDetails({
      mode: 'edit',
      name: 'Denial MODIFIED',
      code: '4',
      functions: [{ OID: 7, Name: 'Avoidable/Denied Days', Code: 'AD' }],
      prompts: [{ Comments: 'Modified content', Lines: '3' }],
    });
    tick();

    component.ngOnDestroy();
    tick();

    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    expect(savedData.templateName).toBe('Denial MODIFIED');
    expect(savedData.templatePrompts?.[0].Comments).toBe('Modified content');

    // Restore. The spy is reset here because it is shared across component instances: a fresh
    // fixture legitimately re-runs its own grid load (and so its own visible-details fetch) since
    // its `detailLoaded` cache starts empty — that one call is unavoidable and not what this test
    // is checking. What must NOT happen is the edit-mode restore path (`ngOnInit`'s `pushToSidebar`
    // for a stored `editingOID`) adding a *second*, separate fetch on top of that normal grid load.
    hcmService.hCMCmtTemplDefnGet.calls.reset();
    sessionStorageService.getItemAsValue.and.returnValue(savedData);
    const newFixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    newFixture.detectChanges();
    tick();

    // Unsaved edits should be restored (not re-fetched from server)
    const restoredDetails = sidebarService['commentTemplateDetails'].value;
    expect(restoredDetails?.name).toBe('Denial MODIFIED');
    expect(restoredDetails?.prompts[0].Comments).toBe('Modified content');
    // Only the new fixture's own grid load fetches this row's detail — the restore path itself adds no extra call.
    expect(hcmService.hCMCmtTemplDefnGet.calls.count()).toBe(1);
  }));

  it('uses local cache as fallback when service BehaviorSubject is cleared', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    // User types - drawer publishes to service
    const templateData = {
      mode: 'new' as const,
      name: 'Cache Test',
      code: '',
      functions: [],
      prompts: [{ Comments: 'Content', Lines: '1' }],
    };
    sidebarService.setCommentTemplateDetails(templateData);
    tick();

    // Simulate service being cleared (timing race during navigation)
    sidebarService['commentTemplateDetails'].next(null);

    // Component should still have cached data
    component.ngOnDestroy();
    tick();

    const savedData = sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;
    // Even though service was cleared, local cache should have preserved the data
    expect(savedData.templateName).toBe('Cache Test');
    expect(savedData.templatePrompts?.[0].Comments).toBe('Content');
  }));
});

/**
 * AB#1779855: QM Review Templates reuse the same screen, driven entirely by TemplateModuleConfig —
 * reads/writes go through QMService instead of HCMService, the dictionary is QMReviewTemplates178,
 * and the multi-select is "Services" with an "All Services" escape hatch from the required-selection
 * validation.
 */
describe('CommentsTemplateDefinitionComponent - QM Review Templates config (AB#1779855)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let sidebarService: SidebarCommentsService;
  let hcmService: jasmine.SpyObj<HCMService>;
  let qmService: jasmine.SpyObj<QMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  const qmDetail: CommentTemplate = {
    OID: 21,
    LockID: 55,
    Name: 'QM Template',
    Code: 'Q1',
    Services: [{ Service: { OID: 3, Name: 'Cardiology', Code: 'CARD' } }],
    Prompts: [{ Comments: 'QM text', Lines: '0' }],
    AllServices: false,
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCmtTemplDefnGet', 'hCMCmtTemplDefnSet', 'codeCheckDuplicate']);
    // AB#1779855 gap: checkDuplicateCode() always queries the HCM dictionary's codeCheckDuplicate,
    // regardless of config.apiService — see the Remaining Gaps note in the progress file. Mocked
    // here (not on qmService) to match what the code actually calls today.
    hcmService.codeCheckDuplicate.and.returnValue(of('') as never);
    qmService = createQmServiceSpy();
    qmService.getCommentTemplate.and.returnValue(of(qmDetail) as never);
    qmService.setCommentTemplate.and.returnValue(of(21) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
    ]);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: { Dict: [{ OID: 21, Name: 'QM Template', Code: 'Q1' }] },
      }) as never
    );
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(true) as never);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast', 'ErrorToast']);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: qmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: { smartMenuUpdateCount: () => of(42) } },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        {
          provide: Router,
          useValue: { navigate: jasmine.createSpy('navigate'), url: '/case-management-settings/qm-review-templates' },
        },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map(), data: { templateConfig: qmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
    sidebarService = TestBed.inject(SidebarCommentsService);
  });

  // Verifies ngOnInit() reads the title/functionCode straight from route data instead of a
  // 'FunctionCode' route param, and that the QM apiService config is wired in.
  it('sets the title and function code from the QM route-data config', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(component.title).toBe('QM Review Templates');
    expect(component.functionCode).toBe(MidasFunctions.QART);
  }));

  it('fetches template detail through QMService.getCommentTemplate, never HCMService', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    component.openEditPanel(row as never);
    tick();

    expect(qmService.getCommentTemplate).toHaveBeenCalledWith(21);
    expect(hcmService.hCMCmtTemplDefnGet).not.toHaveBeenCalled();
  }));

  it('saves via QMService.setCommentTemplate, mapping the chosen services into both Functions and Services', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({
      name: 'New QM Template',
      code: 'Q2',
      functions: [{ OID: 3, Name: 'Cardiology', Code: 'CARD' }],
      prompts: [{ Comments: 'content', Lines: '1' }],
      allServices: false,
    });
    tick();

    expect(qmService.setCommentTemplate).toHaveBeenCalled();
    expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    const sent = qmService.setCommentTemplate.calls.mostRecent().args[0] as CommentTemplate;
    expect(sent.Services?.[0].Service).toEqual({ OID: 3, Name: 'Cardiology', Code: 'CARD' });
    expect(sent.Functions?.[0].CTFunction).toEqual({ OID: 3, Name: 'Cardiology', Code: 'CARD' });
    expect(sent.AllServices).toBe(false);
  }));

  it('saves with AllServices checked and no services chosen, skipping the services-required validation', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({
      name: 'All Services Template',
      code: 'Q3',
      functions: [],
      prompts: [{ Comments: 'content', Lines: '0' }],
      allServices: true,
    });
    tick();

    expect(toastService.ErrorToast).not.toHaveBeenCalled();
    expect(qmService.setCommentTemplate).toHaveBeenCalled();
    expect((qmService.setCommentTemplate.calls.mostRecent().args[0] as CommentTemplate).AllServices).toBe(true);
  }));

  it('rejects the save when neither "All Services" nor a specific service is chosen', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({
      name: 'No selection',
      code: 'Q4',
      functions: [],
      prompts: [{ Comments: 'content', Lines: '0' }],
      allServices: false,
    });
    tick();

    expect(qmService.setCommentTemplate).not.toHaveBeenCalled();
    expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save the template', jasmine.stringContaining('services'));
  }));

  // AB#1779855 gap (see Remaining Gaps): assignCodeForNewTemplate() and releaseCode() still
  // hardcode Dictionary.HCMCommentsTemplates531 instead of deriving it from this.config.dictionary
  // via getDictionaryId() — the config-driven dictionary lookup is only wired into
  // getAutoAssignCode()/cancelAutoAssignCode() called from closePanel()'s ngOnDestroy path and
  // resolveCode()'s typed-code branch, not the blank-code auto-assign flow. This test documents the
  // CURRENT (buggy) behavior for a QM template's auto-assign/cancel round trip.
  it('reserves an auto-assigned code against the (incorrect, hardcoded) HCM dictionary for a QM template', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(of('99') as never);
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531);

    component.closePanel();
    tick();

    expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '99');
  }));
});

/**
 * AB#1779855: Blood Review Templates — same screen again, this time with multiSelectConfig.type
 * 'none' (no Functions/Services section at all), so the "at least one area/service" validation
 * must not apply.
 */
describe('CommentsTemplateDefinitionComponent - Blood Review Templates config (AB#1779855)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let sidebarService: SidebarCommentsService;
  let qmService: jasmine.SpyObj<QMService>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  const bloodDetail: CommentTemplate = {
    OID: 31,
    LockID: 66,
    Name: 'Blood Template',
    Code: 'B1',
    Prompts: [{ Comments: 'Blood text', Lines: '0' }],
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCmtTemplDefnGet', 'hCMCmtTemplDefnSet', 'codeCheckDuplicate']);
    // AB#1779855 gap: checkDuplicateCode() always queries the HCM dictionary's codeCheckDuplicate,
    // regardless of config.apiService — see Remaining Gaps.
    hcmService.codeCheckDuplicate.and.returnValue(of('') as never);

    qmService = createQmServiceSpy();
    qmService.getBloodCommentTemplate.and.returnValue(of(bloodDetail) as never);
    qmService.setBloodCommentTemplate.and.returnValue(of(31) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
    ]);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: { Dict: [{ OID: 31, Name: 'Blood Template', Code: 'B1' }] },
      }) as never
    );
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(true) as never);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast', 'ErrorToast']);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: qmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: { smartMenuUpdateCount: () => of(42) } },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        {
          provide: Router,
          useValue: { navigate: jasmine.createSpy('navigate'), url: '/case-management-settings/blood-review-templates' },
        },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map(), data: { templateConfig: bloodTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
    sidebarService = TestBed.inject(SidebarCommentsService);
  });

  it('sets the title from the Blood route-data config', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(component.title).toBe('Blood Review Templates');
  }));

  it('reads and saves through the Blood-specific QMService endpoints', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    component.openEditPanel(row as never);
    tick();
    expect(qmService.getBloodCommentTemplate).toHaveBeenCalledWith(31);

    sidebarService.requestCommentTemplateSave({
      name: 'Blood edited',
      code: 'B1',
      functions: [],
      prompts: [{ Comments: 'Changed', Lines: '1' }],
    });
    tick();

    expect(qmService.setBloodCommentTemplate).toHaveBeenCalled();
  }));

  it('saves with no functions/services at all — multiSelectConfig.type "none" skips that validation entirely', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();

    sidebarService.requestCommentTemplateSave({
      name: 'New Blood Template',
      code: 'B2',
      functions: [],
      prompts: [{ Comments: 'content', Lines: '0' }],
    });
    tick();

    expect(toastService.ErrorToast).not.toHaveBeenCalled();
    expect(qmService.setBloodCommentTemplate).toHaveBeenCalled();
  }));

  // AB#1779855 gap (see Remaining Gaps): same hardcoded-HCM-dictionary issue as the QM block above —
  // documents current (buggy) behavior rather than the intended BloodReviewTemplates538 dictionary.
  it('cancels an auto-assigned code against the (incorrect, hardcoded) HCM dictionary for a Blood template', fakeAsync(() => {
    dictionaryService.getAutoAssignCode.and.returnValue(of('7') as never);
    fixture.detectChanges();
    tick();

    component.openNewPanel();
    tick();
    sidebarService.requestCommentTemplateCode();
    tick();

    component.closePanel();
    tick();

    expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '7');
  }));
});

/**
 * AB#1753173 / AB#1779855: Record locking replaced the old isRowLocked()/activationLabel() helpers —
 * the drawer now holds the row's LockID (editLockID) for the duration of the edit and releases it
 * through LockingService on every exit path (cancel, row switch, destroy, read-only, preview fetch).
 */
describe('CommentsTemplateDefinitionComponent - record lock lifecycle (AB#1753173)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let hcmService: jasmine.SpyObj<HCMService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  const unlockedRow: CommentTemplate = {
    OID: 12,
    LockID: 77,
    Name: 'Unlocked Template',
    Code: '1',
    Functions: [],
    Prompts: [{ Comments: 'text', Lines: '0' }],
  };
  const otherRow: CommentTemplate = {
    OID: 13,
    LockID: 88,
    Name: 'Other Template',
    Code: '2',
    Functions: [],
    Prompts: [{ Comments: 'text', Lines: '0' }],
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCmtTemplDefnGet', 'hCMCmtTemplDefnSet', 'codeCheckDuplicate']);
    hcmService.hCMCmtTemplDefnGet.and.callFake((oid: number) => of(oid === 12 ? unlockedRow : otherRow) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: {
          Dict: [
            { OID: 12, Name: 'Unlocked Template', Code: '1' },
            { OID: 13, Name: 'Other Template', Code: '2' },
          ],
        },
      }) as never
    );

    lockingService = createLockingServiceSpy();

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: { smartMenuUpdateCount: () => of(42) } },
        { provide: ToastNotificationService, useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']) },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: LockingService, useValue: lockingService },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]), data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
  });

  it('tracks the fetched row LockID while the edit panel is open', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates().find((r) => r.OID === 12);
    component.openEditPanel(row as never);
    tick();

    expect((component as never)['editLockID']).toBe(77);
  }));

  it('releases the lock when the edit panel is cancelled with nothing dirty', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates().find((r) => r.OID === 12);
    component.openEditPanel(row as never);
    tick();

    component.cancelForm();
    tick();

    expect(lockingService.removeLock).toHaveBeenCalledWith(77);
    expect((component as never)['editLockID']).toBeNull();
  }));

  it('releases the previous row\'s lock before tracking the next one when switching rows directly', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row12 = component.templates().find((r) => r.OID === 12);
    const row13 = component.templates().find((r) => r.OID === 13);

    component.openEditPanel(row12 as never);
    tick();
    expect((component as never)['editLockID']).toBe(77);

    component.openEditPanel(row13 as never);
    tick();

    expect(lockingService.removeLock).toHaveBeenCalledWith(77);
    expect((component as never)['editLockID']).toBe(88);
  }));

  it('releases a held lock on ngOnDestroy, since that can fire on exit paths that skip closePanel()', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates().find((r) => r.OID === 12);
    component.openEditPanel(row as never);
    tick();

    component.ngOnDestroy();

    expect(lockingService.removeLock).toHaveBeenCalledWith(77);
  }));

  it('hands back every preview-fetch lock immediately, since loading grid detail for display never edits the row', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    // The initial grid load's loadVisibleDetails() fetches detail (and so a LockID) for every
    // visible row purely to populate the grid - nobody is editing, so each lock must be released.
    expect(lockingService.removeLock).toHaveBeenCalledWith(77);
    expect(lockingService.removeLock).toHaveBeenCalledWith(88);
  }));
});

/**
 * AB#1779855: toggleStatus() replaced a plain row-action button — deactivating still confirms via
 * the activation modal, but re-activating happens immediately with no confirmation.
 */
describe('CommentsTemplateDefinitionComponent - toggleStatus (AB#1779855)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let hcmService: jasmine.SpyObj<HCMService>;
  let modalService: jasmine.SpyObj<BsModalService>;

  const activeRow: CommentTemplate = { OID: 12, Name: 'Active Template', Code: '1', Deactivated: false } as never;

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMCmtTemplDefnGet',
      'hCMCmtTemplDefnSet',
      'codeCheckDuplicate',
    ]);
    hcmService.hCMCmtTemplDefnGet.and.returnValue(of({ OID: 12, Name: 'Active Template', Code: '1', Prompts: [] }) as never);
    hcmService.hCMCmtTemplDefnSet.and.returnValue(of(12) as never);

    const dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(
      of({ ColumnHeaders: ['Name', 'Code'], Results: { Dict: [{ OID: 12, Name: 'Active Template', Code: '1' }] } }) as never
    );

    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: {} } as never);
    (modalService as unknown as { onHidden: unknown })['onHidden'] = of(null);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: { smartMenuUpdateCount: () => of(42) } },
        { provide: ToastNotificationService, useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']) },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: modalService },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]), data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
  });

  // BsModalService is also provided by CmCoreModule's ModalModule.forRoot() (pulled in via the
  // component's standalone imports), so the real modal renders here rather than our TestBed spy —
  // asserting on modalService.show directly is unreliable in this harness. Instead this asserts the
  // behavioral contract: deactivating waits on the (real, unconfirmed) modal before persisting.
  it('does not persist a deactivation until the confirmation modal resolves', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = component.templates()[0];
    component.toggleStatus(row as never, { stopPropagation: jasmine.createSpy('stopPropagation') } as never);
    tick();

    expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
  }));

  it('activates a deactivated row immediately, with no confirmation modal', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    const row = { ...component.templates()[0], Deactivated: true };
    component.toggleStatus(row as never, { stopPropagation: jasmine.createSpy('stopPropagation') } as never);
    tick();

    expect(modalService.show).not.toHaveBeenCalled();
    expect(hcmService.hCMCmtTemplDefnSet).toHaveBeenCalled();
  }));

  it('stops the row-click event from also opening the edit panel', () => {
    fixture.detectChanges();

    const row = component.templates()[0];
    const event = { stopPropagation: jasmine.createSpy('stopPropagation') };
    component.toggleStatus(row as never, event as never);

    expect(event.stopPropagation).toHaveBeenCalled();
  });
});

/**
 * AB#1779855: Status filter (All / Active / Deactivated) added alongside the search box, and the
 * grid search match no longer strips the "@" deactivation marker before comparing — a template
 * whose real name contains "@" must be findable.
 */
describe('CommentsTemplateDefinitionComponent - status filter and search (AB#1779855)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;

  beforeEach(async () => {
    const hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCmtTemplDefnGet', 'codeCheckDuplicate']);
    // loadVisibleDetails() fetches detail for every visible row right after the grid loads.
    hcmService.hCMCmtTemplDefnGet.and.returnValue(of({ OID: 0, Name: '', Code: '', Prompts: [] }) as never);
    const dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: {
          Dict: [
            { OID: 1, Name: 'Active One', Code: 'A1' },
            { OID: 2, Name: 'Deactivated One@', Code: 'A2' },
            { OID: 3, Name: 'user@example.com', Code: 'A3' },
          ],
        },
      }) as never
    );

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: { smartMenuUpdateCount: () => of(42) } },
        { provide: ToastNotificationService, useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']) },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        {
          provide: AuthenticationService,
          useValue: { getSideBarState: () => true, setSideBarState: jasmine.createSpy('setSideBarState') },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: of(null),
            accessArray: [],
            getItemList: () => [{ name: 'Home' }],
            getItemIndexByProp: () => 0,
            registerItem: () => 0,
            selectItem: jasmine.createSpy('selectItem'),
            setItemRoute: jasmine.createSpy('setItemRoute'),
            removeItem: jasmine.createSpy('removeItem'),
            setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
            getTraversalIndex: () => 0,
            getPreviousAvailablePill: () => 0,
            getItemProp: () => '/',
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            getItemAsString: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]), data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
  });

  it('defaults statusFilter to "All"', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(component.statusFilter()).toBe('All');
  }));

  it('onStatusFilterChange sets the filter, resets to page 1, and clears the open overflow callout', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    component.currentPage.set(3);
    component.overflowOID.set(99);

    component.onStatusFilterChange('Active');
    tick();

    expect(component.statusFilter()).toBe('Active');
    expect(component.currentPage()).toBe(1);
    expect(component.overflowOID()).toBeNull();
  }));

  it('filteredTemplates excludes deactivated rows when the status filter is "Active"', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    component.onStatusFilterChange('Active');
    tick();

    expect(component.filteredTemplates().some((row) => row.Deactivated)).toBe(false);
  }));

  it('filteredTemplates returns only deactivated rows when the status filter is "Deactivated"', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    component.onStatusFilterChange('Deactivated');
    tick();

    expect(component.filteredTemplates().every((row) => row.Deactivated)).toBe(true);
    expect(component.filteredTemplates().length).toBeGreaterThan(0);
  }));

  it('search matches a template whose real Name legitimately contains "@" instead of stripping it as a deactivation marker', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    component.search.set('user@example.com');

    const matches = component.filteredTemplates();
    expect(matches.some((row) => row.Name === 'user@example.com')).toBe(true);
  }));
});

/**
 * Broad coverage of the grid, the drawer hand-off, activation and loading paths, driven directly
 * through the component API (ngOnInit is called explicitly so the template never renders).
 */
describe('CommentsTemplateDefinitionComponent - coverage', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;
  let sidebarService: SidebarCommentsService;
  let hcmService: jasmine.SpyObj<HCMService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let indicatorProfileService: jasmine.SpyObj<IndicatorProfileService>;
  let sessionStorageService: jasmine.SpyObj<SessionStorageService>;
  let authService: { getSideBarState: jasmine.Spy; setSideBarState: jasmine.Spy };
  let modalService: { show: jasmine.Spy; onHidden: Subject<unknown> };
  let openItems: Record<string, unknown> & { pillCloseEvent: Subject<{ id: number } | null> };
  let router: { navigate: jasmine.Spy; url: string };
  let helpService: { loadHelpDocument: jasmine.Spy };
  let routeParams: Map<string, string>;

  const area = (oid: number): { OID: number; Name: string; Code: string } => ({
    OID: oid,
    Name: `Area ${oid}`,
    Code: `A${oid}`,
  });

  const detailFor = (oid: number, over: Partial<CommentTemplate> = {}): CommentTemplate => ({
    OID: oid,
    LockID: 90 + oid,
    Name: `Template ${oid}`,
    Code: `${oid}`,
    Functions: [{ CTFunction: area(7) }],
    Prompts: [{ Comments: 'Text', Lines: '1' }],
    ...over,
  });

  const dictResponse = (dict: unknown[]): unknown => ({ ColumnHeaders: ['Name', 'Code'], Results: { Dict: dict } });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const row = (over: Record<string, unknown> = {}): any => ({
    OID: 1,
    Name: 'Row',
    Code: 'R',
    Deactivated: false,
    Functions: [],
    Prompts: [],
    detailLoaded: true,
    ...over,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const priv = (): any => component as any;

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMCmtTemplDefnGet',
      'hCMCmtTemplDefnSet',
      'codeCheckDuplicate',
    ]);
    hcmService.hCMCmtTemplDefnGet.and.callFake(((oid: number) => of(detailFor(oid))) as never);
    hcmService.hCMCmtTemplDefnSet.and.returnValue(of(12) as never);
    hcmService.codeCheckDuplicate.and.returnValue(of('') as never);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'genericToast',
      'ErrorToast',
      'successToast',
    ]);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
    ]);
    dictionaryService.cancelAutoAssignCode.and.returnValue(of(true) as never);
    dictionaryService.getDictionary.and.returnValue(
      of(
        dictResponse([
          { OID: 12, Name: 'Denial', Code: '4' },
          { OID: 13, Name: 'Bravo@', Code: '5' },
        ])
      ) as never
    );
    dictionaryService.getAutoAssignCode.and.returnValue(of('5') as never);

    indicatorProfileService = jasmine.createSpyObj<IndicatorProfileService>('IndicatorProfileService', [
      'smartMenuUpdateCount',
    ]);
    indicatorProfileService.smartMenuUpdateCount.and.returnValue(of(42) as never);

    sessionStorageService = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    sessionStorageService.getItemAsValue.and.returnValue(null);

    authService = {
      getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(true),
      setSideBarState: jasmine.createSpy('setSideBarState'),
    };
    modalService = { show: jasmine.createSpy('show'), onHidden: new Subject() };
    openItems = {
      pillCloseEvent: new Subject<{ id: number } | null>(),
      accessArray: [],
      getItemList: () => [{ name: 'Home' }],
      getItemIndexByProp: () => 0,
      registerItem: () => 0,
      selectItem: jasmine.createSpy('selectItem'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getTraversalIndex: () => 0,
      getPreviousAvailablePill: () => 0,
      getItemProp: () => '/home',
    };
    router = { navigate: jasmine.createSpy('navigate'), url: '/' };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
    routeParams = new Map([['FunctionCode', 'HCMCT']]);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: QMService, useValue: createQmServiceSpy() },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorProfileService, useValue: indicatorProfileService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: helpService },
        { provide: AuthenticationService, useValue: authService },
        { provide: OpenitemsService, useValue: openItems },
        { provide: BsModalService, useValue: modalService },
        { provide: Router, useValue: router },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        { provide: SessionStorageService, useValue: sessionStorageService },
        { provide: LockingService, useValue: createLockingServiceSpy() },
        { provide: AccessLogService, useValue: createAccessLogServiceSpy() },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: routeParams, data: { templateConfig: hcmTemplateConfig } } },
        },
      ],
    })
      // CmCoreModule (imported by the standalone component) supplies its own BsModalService
      .overrideProvider(BsModalService, { useValue: modalService })
      .compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
    sidebarService = TestBed.inject(SidebarCommentsService);
  });

  const init = (): void => component.ngOnInit();

  const lastStored = (): CommentsTemplateDefinitionStorageEntity =>
    sessionStorageService.setItem.calls.mostRecent().args[1] as CommentsTemplateDefinitionStorageEntity;

  describe('ngOnInit / restore', () => {
    it('keeps the config title when nothing is stored', () => {
      init();
      expect(component.title).toBe(hcmTemplateConfig.title);
      expect(component.functionCode).toBe(MidasFunctions.CMTD as never);
      expect(component.templates().length).toBe(2);
    });

    it('uses the stored title when present', () => {
      sessionStorageService.getItemAsValue.and.returnValue({ Title: 'Stored title' });
      init();
      expect(component.title).toBe('Stored title');
      expect(component.panelOpen()).toBeFalse();
    });

    it('does not read stored data when the pill is new', () => {
      openItems['getItemIndexByProp'] = () => -1;
      openItems['registerItem'] = () => 3;
      sessionStorageService.getItemAsValue.and.returnValue({ Title: 'Stored title', panelOpen: true });
      init();
      expect(component.title).toBe(hcmTemplateConfig.title);
      expect(component.panelOpen()).toBeFalse();
    });

    it('restores an edit panel with defaults when panelMode and template data are missing', () => {
      sessionStorageService.getItemAsValue.and.returnValue({ Title: 'T', panelOpen: true, editingOID: 12 });
      init();
      expect(component.panelOpen()).toBeTrue();
      expect(component.panelMode()).toBe('new');
      expect(component.editingOID()).toBe(12);
      const details = sidebarService.commentTemplateDetails.value;
      expect(details?.mode).toBe('edit');
      expect(details?.name).toBe('');
      expect(details?.code).toBe('');
      expect(details?.functions).toEqual([]);
      expect(details?.prompts).toEqual([{ Comments: '', Lines: '' }]);
      expect(priv().panelTarget).toEqual({ oid: 12, isNew: false });
    });

    it('restores the panel signals only for an edit panel without an OID', () => {
      sessionStorageService.getItemAsValue.and.returnValue({ Title: 'T', panelOpen: true, panelMode: 'edit' });
      init();
      expect(component.panelOpen()).toBeTrue();
      expect(component.editingOID()).toBeNull();
      expect(sidebarService.commentTemplateDetails.value).toBeNull();
      expect(priv().panelTarget).toEqual({ oid: null, isNew: false });
    });

    it('restores a new panel with the stored template data', () => {
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'T',
        panelOpen: true,
        panelMode: 'new',
        templateName: 'N',
        templateCode: 'C',
        templateFunctions: [area(1)],
        templatePrompts: [{ Comments: 'x', Lines: '1' }],
      });
      init();
      const details = sidebarService.commentTemplateDetails.value;
      expect(details?.mode).toBe('new');
      expect(details?.name).toBe('N');
      expect(details?.code).toBe('C');
      expect(details?.functions.length).toBe(1);
    });

    // AB#1789377: a Save already attempted and failed must survive a pill switch, same round trip
    // as templateName/templateCode above, or the drawer's inline messages silently disappear.
    it('restores the validation-failed flag onto the pushed template details (new-template branch)', () => {
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'T',
        panelOpen: true,
        panelMode: 'new',
        templateName: '',
        showValidationErrors: true,
      });
      init();
      expect(sidebarService.commentTemplateDetails.value?.showValidationErrors).toBeTrue();
    });

    it('restores the validation-failed flag onto the pushed template details (edit-mode branch)', () => {
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'T',
        panelOpen: true,
        panelMode: 'edit',
        editingOID: 12,
        showValidationErrors: true,
      });
      init();
      expect(sidebarService.commentTemplateDetails.value?.showValidationErrors).toBeTrue();
    });

    it('leaves the validation-failed flag unset when no Save was previously attempted', () => {
      sessionStorageService.getItemAsValue.and.returnValue({
        Title: 'T',
        panelOpen: true,
        panelMode: 'new',
        templateName: 'N',
      });
      init();
      expect(sidebarService.commentTemplateDetails.value?.showValidationErrors).toBeFalsy();
    });

    it('cancels the form when its own pill is closed', () => {
      init();
      openItems.pillCloseEvent.next({ id: 99 });
      expect(router.navigate).not.toHaveBeenCalled();
      openItems.pillCloseEvent.next(null);
      expect(router.navigate).not.toHaveBeenCalled();
      openItems.pillCloseEvent.next({ id: component.footerItemIndex });
      expect(openItems['removeItem']).toHaveBeenCalledWith(component.footerItemIndex);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('loadHelpDocument delegates to the help service', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('ngOnDestroy', () => {
    it('hands back an unsaved reserved code', () => {
      init();
      priv().assignedCode = '77';
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '77');
      expect(priv().assignedCode).toBe('');
    });

    it('does not cancel anything when no code is reserved', () => {
      init();
      component.ngOnDestroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });
  });

  describe('sidebar subscriptions', () => {
    it('saves when the sidebar closes while the panel is open', () => {
      init();
      component.openNewPanel();
      expect(priv().sidebarEnabled).toBeTrue();
      sessionStorageService.setItem.calls.reset();
      sidebarService.setCommentTemplateSidebarStatus(false);
      expect(sessionStorageService.setItem).toHaveBeenCalled();
      expect(priv().sidebarEnabled).toBeFalse();
    });

    it('does not save when the sidebar closes with no panel open', () => {
      init();
      sidebarService.setCommentTemplateSidebarStatus(true);
      sessionStorageService.setItem.calls.reset();
      sidebarService.setCommentTemplateSidebarStatus(false);
      expect(sessionStorageService.setItem).not.toHaveBeenCalled();
    });

    it('ignores drawer details while the panel is closed', () => {
      init();
      sidebarService.setCommentTemplateDetails({ mode: 'new', name: 'x', code: '', functions: [], prompts: [] });
      expect(priv().lastKnownTemplateData).toBeNull();
    });

    it('marks the pill dirty only when the drawer differs from the initial state', () => {
      init();
      component.openNewPanel();
      const setDirty = openItems['setItemIsDirty'] as jasmine.Spy;
      setDirty.calls.reset();
      sidebarService.setCommentTemplateDetails({
        mode: 'new',
        name: 'changed',
        code: '',
        functions: [],
        prompts: [{ Comments: '', Lines: '' }],
        showMultiSelect: true,
        multiSelectLabel: 'Areas where available',
        allServices: false,
      });
      expect(setDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
      expect(priv().isDirty()).toBeTrue();

      // Matches the shape the drawer initialized with (openNewPanel's newTemplateState), so this is
      // the one payload that round-trips back to "no changes" rather than staying dirty.
      sidebarService.setCommentTemplateDetails({
        mode: 'new',
        name: '',
        code: '',
        functions: [],
        prompts: [{ Comments: '', Lines: '' }],
        showMultiSelect: true,
        multiSelectLabel: 'Areas where available',
        allServices: false,
      });
      expect(setDirty).toHaveBeenCalledWith(component.footerItemIndex, false);
      expect(priv().isDirty()).toBeFalse();
    });

    it('does not touch the dirty flag without an initial state', () => {
      init();
      component.panelOpen.set(true);
      const setDirty = openItems['setItemIsDirty'] as jasmine.Spy;
      setDirty.calls.reset();
      sidebarService.setCommentTemplateDetails({ mode: 'new', name: 'x', code: '', functions: [], prompts: [] });
      expect(priv().lastKnownTemplateData?.name).toBe('x');
      expect(setDirty).not.toHaveBeenCalled();
    });
  });

  describe('assignCodeForNewTemplate', () => {
    it('always refreshes the SmartMenu count, since functionCode now comes from the route-data templateConfig', () => {
      routeParams.delete('FunctionCode');
      init();
      sidebarService.requestCommentTemplateCode();
      expect(indicatorProfileService.smartMenuUpdateCount).toHaveBeenCalledWith(MidasFunctions.CMTD as never);
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    });

    it('swallows a SmartMenu count failure', () => {
      indicatorProfileService.smartMenuUpdateCount.and.returnValue(throwError(() => new Error('x')) as never);
      init();
      expect(() => sidebarService.requestCommentTemplateCode()).not.toThrow();
      expect(toastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('answers a null code with a blank', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of(null) as never);
      init();
      const assigned: string[] = [];
      sidebarService.commentTemplateCodeAssigned$.subscribe((code) => assigned.push(code));
      sidebarService.requestCommentTemplateCode();
      expect(assigned).toEqual(['']);
      expect(priv().assignedCode).toBe('');
    });

    it('does not release a held code that comes back unchanged', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of(' 9 ') as never);
      init();
      priv().assignedCode = '9';
      sidebarService.requestCommentTemplateCode();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
      expect(priv().assignedCode).toBe('9');
    });

    it('falls back to the client message when the error carries no server wording', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(throwError(() => ({ message: 'Http failure' })) as never);
      init();
      sidebarService.requestCommentTemplateCode();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to assign a code', 'Http failure');
    });

    it('falls back to the default hint when the error is empty', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(throwError(() => null) as never);
      init();
      sidebarService.requestCommentTemplateCode();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to assign a code',
        'Enter a code, or leave it blank to have one assigned on save.'
      );
    });
  });

  describe('grid', () => {
    beforeEach(() => {
      dictionaryService.getDictionary.and.returnValue(
        of(
          dictResponse([
            { OID: 1, Name: 'Charlie', Code: 'ZZ' },
            { OID: 2, Name: 'Al@pha', Code: 'C2' },
            { OID: 3, Name: 'Bravo', Code: 'C3' },
            { OID: null, Name: 'No OID', Code: 'X' },
          ])
        ) as never
      );
      init();
    });

    it('drops terms without an OID and sorts on the stripped name', () => {
      expect(component.templates().length).toBe(3);
      expect(component.filteredTemplates().map((r) => r.OID)).toEqual([2, 3, 1]);
      expect(component.templates().find((r) => r.OID === 2)?.Deactivated).toBeTrue();
    });

    it('filters by name or code and resets the page', () => {
      component.currentPage.set(3);
      // Codes are refreshed from the fetched detail (detailFor uses the OID as code)
      component.onSearchChange('  3 ');
      expect(component.filteredTemplates().map((r) => r.OID)).toEqual([3]);
      expect(component.currentPage()).toBe(1);
      // Search matches the raw Name (the "@" is never stripped before comparing, so this has to
      // be a substring that survives on either side of the embedded "@" in "Al@pha").
      component.onSearchChange('pha');
      expect(component.filteredTemplates().map((r) => r.OID)).toEqual([2]);
    });

    it('treats a null search as empty and a null code as no match', () => {
      component.templates.update((rows) => rows.map((r) => ({ ...r, Code: null as unknown as string })));
      component.onSearchChange('c2');
      expect(component.totalCount()).toBe(0);
      component.onSearchChange(null);
      expect(component.search()).toBe('');
      expect(component.totalCount()).toBe(3);
    });

    it('toggleSort flips direction and resets paging', () => {
      component.currentPage.set(2);
      component.overflowOID.set(1);
      component.toggleSort();
      expect(component.sortAscending()).toBeFalse();
      expect(component.currentPage()).toBe(1);
      expect(component.overflowOID()).toBeNull();
      expect(component.filteredTemplates().map((r) => r.OID)).toEqual([1, 3, 2]);
    });

    it('toggleSort does nothing for an empty grid', () => {
      component.onSearchChange('no such template');
      component.toggleSort();
      expect(component.sortAscending()).toBeTrue();
    });

    it('onPageChange reads page, then current, then falls back to 1', () => {
      component.onPageChange({ detail: { page: 2 } } as never);
      expect(component.currentPage()).toBe(2);
      component.onPageChange({ detail: { current: 3 } } as never);
      expect(component.currentPage()).toBe(3);
      component.onPageChange({ detail: {} } as never);
      expect(component.currentPage()).toBe(1);
      component.onPageChange(null);
      expect(component.currentPage()).toBe(1);
      expect(component.panelOpen()).toBeFalse();
    });

    it('splits areas into visible and overflow', () => {
      const r = row({ Functions: [area(1), area(2), area(3), area(4), area(5)] });
      expect(component.visibleAreas(r).length).toBe(3);
      expect(component.overflowAreas(r).map((a) => a.OID)).toEqual([4, 5]);
    });

    it('toggleOverflow opens and closes the callout and stops propagation', () => {
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component.toggleOverflow(row({ OID: 5 }), event);
      expect(component.overflowOID()).toBe(5);
      expect(event.stopPropagation).toHaveBeenCalled();
      component.toggleOverflow(row({ OID: 5 }), event);
      expect(component.overflowOID()).toBeNull();
    });

    it('closeOverflow clears an open callout and leaves a closed one alone', () => {
      component.closeOverflow();
      expect(component.overflowOID()).toBeNull();
      component.overflowOID.set(4);
      component.closeOverflow();
      expect(component.overflowOID()).toBeNull();
    });

    it('displayName reflects the row', () => {
      expect(component.displayName(row({ Name: 'A @' }))).toBe('A @');
    });
  });

  describe('openEditPanel', () => {
    beforeEach(() => init());

    it('does nothing when the detail cannot be fetched', () => {
      hcmService.hCMCmtTemplDefnGet.and.returnValue(throwError(() => new Error('x')) as never);
      component.openEditPanel(row({ OID: 12, detailLoaded: false }));
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load template', 'Please try again.');
      expect(component.panelOpen()).toBeFalse();
    });

    it('returns null when the fetched row is no longer in the grid', () => {
      hcmService.hCMCmtTemplDefnGet.and.returnValue(of(detailFor(500)) as never);
      component.openEditPanel(row({ OID: 500, detailLoaded: false }));
      expect(component.panelOpen()).toBeFalse();
    });

    it('re-fetches detail even for an already-loaded row, to pick up a fresh lock', () => {
      hcmService.hCMCmtTemplDefnGet.calls.reset();
      // OID 12 is one of the rows loadVisibleDetails() already merged detail into (detailLoaded
      // true) — ensureDetail() still re-fetches it rather than trusting the cached copy.
      component.openEditPanel(row({ OID: 12, Name: 'Loaded', Prompts: [{ Comments: 'a', Lines: '1' }] }));
      expect(hcmService.hCMCmtTemplDefnGet).toHaveBeenCalledWith(12);
      expect(component.panelMode()).toBe('edit');
      expect(component.editingOID()).toBe(12);
      // mergeDetails() never overwrites Name — it keeps whatever the grid (dictionary) already
      // has for this OID ('Denial'), regardless of the row argument's own Name or the fetched detail's.
      expect(sidebarService.commentTemplateDetails.value?.name).toBe('Denial');
    });

    describe('locked record', () => {
      // ensureDetail() re-fetches from the server rather than trusting the row argument, so the
      // lock has to come back from hCMCmtTemplDefnGet for an OID the grid actually loaded (12).
      beforeEach(() => {
        hcmService.hCMCmtTemplDefnGet.and.callFake(
          ((oid: number) => of(detailFor(oid, { LockMessage: '  Locked by ADMIN ' }))) as never
        );
      });

      const lockedRow = (): unknown => row({ OID: 12, Name: 'Locked', Functions: [area(1)] });

      it('shows the locked modal and opens read-only on request', () => {
        modalService.show.and.returnValue({ content: { formclosed: true, value: 'oaro' } });
        component.openEditPanel(lockedRow() as never);
        expect(modalService.show).toHaveBeenCalled();
        const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
        expect(options.initialState.message).toBe('Locked by ADMIN');
        modalService.onHidden.next(null);
        expect(component.panelOpen()).toBeTrue();
        expect(component.editingOID()).toBe(12);
        expect(sidebarService.commentTemplateDetails.value?.mode).toBe('readonly');
      });

      it('leaves the drawer closed when cancelled', () => {
        modalService.show.and.returnValue({ content: { formclosed: true, value: 'Cancel' } });
        component.openEditPanel(lockedRow() as never);
        modalService.onHidden.next(null);
        expect(component.panelOpen()).toBeFalse();
      });

      it('leaves the drawer closed when the modal was dismissed', () => {
        modalService.show.and.returnValue({ content: { formclosed: false, value: 'oaro' } });
        component.openEditPanel(lockedRow() as never);
        modalService.onHidden.next(null);
        expect(component.panelOpen()).toBeFalse();
      });
    });
  });

  describe('pushToSidebar', () => {
    it('opens the sidebar container when it is collapsed', () => {
      authService.getSideBarState.and.returnValue(false);
      init();
      component.openNewPanel();
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, false);
    });

    it('does not re-announce the status when the drawer is already open', () => {
      init();
      component.openNewPanel();
      const spy = spyOn(sidebarService, 'setCommentTemplateSidebarStatus').and.callThrough();
      component.openNewPanel();
      expect(spy).not.toHaveBeenCalled();
      expect(authService.setSideBarState).not.toHaveBeenCalled();
    });
  });

  describe('savePanel', () => {
    const save = (over: Record<string, unknown> = {}): void =>
      sidebarService.requestCommentTemplateSave({
        name: 'Name',
        code: '17',
        functions: [area(7)],
        prompts: [],
        ...over,
      } as never);

    beforeEach(() => init());

    it('refuses a blank name', () => {
      component.openNewPanel();
      save({ name: '   ' });
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to save the template',
        'Enter a template name before saving.'
      );
      save({ name: undefined });
      expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    });

    it('refuses a template without applicable areas', () => {
      component.openNewPanel();
      save({ functions: [] });
      save({ functions: undefined });
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to save the template',
        'You must either select "All Services" or choose at least one areas where available before data can be saved.'
      );
      expect(toastService.ErrorToast).toHaveBeenCalledTimes(2);
      expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    });

    it('falls back to the panel signals when the target was cleared (insert)', () => {
      component.panelMode.set('new');
      priv().panelTarget = null;
      save({ prompts: [{ Comments: undefined, Lines: '1' }, { Comments: 'kept', Lines: '1' }] });
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.OID).toBeUndefined();
      expect(sent.AllServices).toBeFalse();
      expect(sent.Prompts).toEqual([{ Comments: 'kept', Lines: '1' }]);
      expect(hcmService.codeCheckDuplicate).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '17', undefined);
      expect(toastService.genericToast).toHaveBeenCalledWith('Template created', '"Name" has been created.', 'success');
    });

    it('falls back to the panel signals when the target was cleared (update)', () => {
      component.panelMode.set('edit');
      component.editingOID.set(12);
      priv().panelTarget = null;
      save({ code: 'NEWCODE' });
      expect(hcmService.codeCheckDuplicate).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, 'NEWCODE', 12);
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.OID).toBe(12);
      expect(toastService.genericToast).toHaveBeenCalledWith('Template saved', '"Name" has been updated.', 'success');
    });

    it('treats a whitespace-only duplicate answer as no conflict', () => {
      hcmService.codeCheckDuplicate.and.returnValue(of('   ') as never);
      component.openNewPanel();
      save();
      expect(hcmService.hCMCmtTemplDefnSet).toHaveBeenCalled();
    });

    it('treats a null duplicate answer as no conflict', () => {
      hcmService.codeCheckDuplicate.and.returnValue(of(null) as never);
      component.openNewPanel();
      save();
      expect(hcmService.hCMCmtTemplDefnSet).toHaveBeenCalled();
    });

    it('releases an auto-assigned code when the save fails, with a default message', () => {
      hcmService.hCMCmtTemplDefnSet.and.returnValue(throwError(() => ({})) as never);
      dictionaryService.getAutoAssignCode.and.returnValue(of('55') as never);
      component.openNewPanel();
      save({ code: '' });
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '55');
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save the template', 'Please try again.');
    });

    it('forgets the drawer-held code once a failing save releases it', () => {
      dictionaryService.getAutoAssignCode.and.returnValue(of('13') as never);
      hcmService.hCMCmtTemplDefnSet.and.returnValue(throwError(() => ({ message: 'nope' })) as never);
      component.openNewPanel();
      sidebarService.requestCommentTemplateCode();
      expect(priv().assignedCode).toBe('13');
      save({ code: '13' });
      expect(priv().assignedCode).toBe('');
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '13');
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save the template', 'nope');
    });

    it('keeps the drawer-held code when a different auto code fails', () => {
      dictionaryService.getAutoAssignCode.and.returnValues(of('13') as never, of('14') as never);
      hcmService.hCMCmtTemplDefnSet.and.returnValue(throwError(() => ({ message: 'nope' })) as never);
      component.openNewPanel();
      sidebarService.requestCommentTemplateCode();
      save({ code: '' });
      expect(priv().assignedCode).toBe('13');
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.HCMCommentsTemplates531, '14');
    });

    it('reloads the saved OID, falling back to the edited OID when the API returns none', () => {
      hcmService.hCMCmtTemplDefnSet.and.returnValue(of(null) as never);
      const edited = component.templates()[0];
      component.openEditPanel(edited as never);
      const loads = dictionaryService.getDictionary.calls.count();
      save({ code: edited.Code });
      expect(hcmService.codeCheckDuplicate).not.toHaveBeenCalled();
      expect(dictionaryService.getDictionary.calls.count()).toBe(loads + 1);
      expect(component.panelOpen()).toBeFalse();
    });
  });

  describe('persist', () => {
    beforeEach(() => init());

    it('uses the LockID from the cached detail when the row has none', () => {
      component.templates.set([row({ OID: 30, LockID: undefined, Detail: { LockID: 555, LockMessage: 'x' } })]);
      priv().pendingFunctions = [area(1)];
      priv().pendingPrompts = [];
      priv().persist(30, 'Name', 'C').subscribe();
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.LockID).toBe(555);
      expect(sent.LockMessage).toBeUndefined();
      expect(sent.Functions).toEqual([{ CTFunction: area(1) }]);
    });

    it('sends no OID and no lock when inserting', () => {
      hcmService.hCMCmtTemplDefnSet.and.returnValue(of(undefined) as never);
      priv().pendingFunctions = [];
      priv().pendingPrompts = [];
      priv().persist(null, 'Name', 'C').subscribe();
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.OID).toBeUndefined();
      expect(sent.LockID).toBeUndefined();
    });
  });

  describe('activation', () => {
    const click = (): Event => jasmine.createSpyObj<Event>('Event', ['stopPropagation']);

    beforeEach(() => init());

    it('deactivates a row after confirmation, appending a single marker', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } });
      const target = row({ OID: 12, Name: 'Denial', Code: '4', Functions: [area(7)], Prompts: [] });
      component.confirmActivationChange(target, click());
      const options = modalService.show.calls.mostRecent().args[1] as {
        initialState: { title: string };
        ignoreBackdropClick: boolean;
      };
      expect(options.initialState.title).toBe('Deactivate Template');
      expect(options.ignoreBackdropClick).toBeTrue();
      modalService.onHidden.next(null);
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.Name).toBe('Denial@');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Template deactivated',
        '"Denial" has been deactivated.',
        'success'
      );
    });

    it('activates a row, stripping every marker, and closes the drawer editing it', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } });
      component.editingOID.set(13);
      component.panelOpen.set(true);
      // confirmActivationChange() only reads Deactivated off the row argument — ensureDetail()
      // re-resolves the row (and its Name) from the loaded grid by OID, so the multi-marker name
      // has to be set there instead of on the argument passed in.
      component.templates.update((rows) => rows.map((r) => (r.OID === 13 ? { ...r, Name: 'Br@vo  @' } : r)));
      const target = row({ OID: 13, Name: 'Br@vo  @', Deactivated: true });
      component.confirmActivationChange(target, click());
      expect((modalService.show.calls.mostRecent().args[1] as { initialState: { title: string } }).initialState.title).toBe(
        'Activate Template'
      );
      modalService.onHidden.next(null);
      const sent = hcmService.hCMCmtTemplDefnSet.calls.mostRecent().args[0] as CommentTemplate;
      expect(sent.Name).toBe('Brvo');
      expect(toastService.genericToast).toHaveBeenCalledWith('Template activated', '"Brvo" is now active.', 'success');
      expect(component.panelOpen()).toBeFalse();
    });

    it('does nothing when cancelled', () => {
      modalService.show.and.returnValue({ content: { value: 'Cancel' } });
      component.confirmActivationChange(row(), click());
      modalService.onHidden.next(null);
      expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    });

    it('does nothing when the modal has no content', () => {
      modalService.show.and.returnValue({});
      component.confirmActivationChange(row(), click());
      modalService.onHidden.next(null);
      expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    });

    it('does nothing when the detail cannot be loaded', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } });
      hcmService.hCMCmtTemplDefnGet.and.returnValue(of(null) as never);
      component.confirmActivationChange(row({ OID: 12, detailLoaded: false }), click());
      modalService.onHidden.next(null);
      expect(hcmService.hCMCmtTemplDefnSet).not.toHaveBeenCalled();
    });

    it('reports a failed deactivation with the server wording', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } });
      hcmService.hCMCmtTemplDefnSet.and.returnValue(throwError(() => ({ error: { Error: ' Locked ' } })) as never);
      // ensureDetail() resolves the row from the loaded grid by OID, so this must be one of the
      // rows the default dictionary mock actually loaded (OID 12, 'Denial').
      component.confirmActivationChange(row({ OID: 12 }), click());
      modalService.onHidden.next(null);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to deactivate the template', 'Locked');
    });

    it('reports a failed activation with the default wording', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } });
      hcmService.hCMCmtTemplDefnSet.and.returnValue(throwError(() => ({ error: { Error: '  ' } })) as never);
      component.confirmActivationChange(row({ OID: 13, Deactivated: true, Name: 'X@' }), click());
      modalService.onHidden.next(null);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to activate the template', 'Please try again.');
    });
  });

  describe('loading', () => {
    it('reports a failed dictionary load and shows an empty grid', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('x')) as never);
      init();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load templates', 'Please try again.');
      expect(component.templates()).toEqual([]);
    });

    it('defaults a missing name and code, and keeps already-loaded detail across a reload', () => {
      dictionaryService.getDictionary.and.returnValue(of(dictResponse([{ OID: 8, Name: '' }, { OID: 9, Name: 'Nine' }])) as never);
      init();
      const eight = component.templates().find((r) => r.OID === 8);
      expect(eight?.Code).toBe('8');
      expect(eight?.detailLoaded).toBeTrue();
      hcmService.hCMCmtTemplDefnGet.calls.reset();
      priv().loadTemplates();
      expect(hcmService.hCMCmtTemplDefnGet).not.toHaveBeenCalled();
      priv().loadTemplates(9);
      expect(hcmService.hCMCmtTemplDefnGet).toHaveBeenCalledWith(9);
    });

    it('builds a row with blank name and code from a bare term', () => {
      const built = priv().toRow({ OID: '4' });
      expect(built.OID).toBe(4);
      expect(built.Name).toBe('');
      expect(built.Code).toBe('');
      expect(built.Deactivated).toBeFalse();
      expect(built.detailLoaded).toBeFalse();
    });

    it('reopens the edit panel after load when flagged for restore', () => {
      init();
      priv().restorePanelAfterLoad = true;
      component.editingOID.set(12);
      priv().loadTemplates();
      expect(priv().restorePanelAfterLoad).toBeFalse();
      expect(component.panelMode()).toBe('edit');
      expect(component.panelOpen()).toBeTrue();
    });

    it('skips the restore when the edited row is gone', () => {
      init();
      priv().restorePanelAfterLoad = true;
      component.editingOID.set(999);
      priv().loadTemplates();
      expect(priv().restorePanelAfterLoad).toBeFalse();
      expect(component.panelOpen()).toBeFalse();
    });

    it('keeps the restore flag while there is no OID to restore', () => {
      init();
      priv().restorePanelAfterLoad = true;
      priv().loadTemplates();
      expect(priv().restorePanelAfterLoad).toBeTrue();
    });

    it('clamps the page when the reload has fewer rows', () => {
      init();
      component.currentPage.set(5);
      priv().loadTemplates();
      expect(component.currentPage()).toBe(1);
    });
  });

  describe('mergeDetails', () => {
    beforeEach(() => init());

    it('ignores details without an OID', () => {
      const before = component.templates();
      priv().mergeDetails([null, { Name: 'x' }]);
      expect(component.templates()).toBe(before);
    });

    it('defaults missing detail fields and drops areas without an OID', () => {
      const previousCode = component.templates().find((t) => t.OID === 12)?.Code;
      priv().mergeDetails([{ OID: 12, Code: null, Functions: null, Prompts: null }]);
      let r = component.templates().find((t) => t.OID === 12);
      expect(r?.Code).toBe(previousCode);
      expect(r?.Functions).toEqual([]);
      expect(r?.Prompts).toEqual([]);

      priv().mergeDetails([
        {
          OID: 12,
          Code: 'NEW',
          Functions: [null, { CTFunction: null }, { CTFunction: { Name: 'no oid' } }, { CTFunction: area(3) }],
          Prompts: [null, { Comments: null, Lines: null }, { Comments: 'c', Lines: '2' }],
        },
      ]);
      r = component.templates().find((t) => t.OID === 12);
      expect(r?.Code).toBe('NEW');
      expect(r?.Functions).toEqual([area(3)]);
      expect(r?.Prompts).toEqual([
        { Comments: '', Lines: '' },
        { Comments: '', Lines: '' },
        { Comments: 'c', Lines: '2' },
      ]);
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => init());

    it('stores only panel state when the panel is closed', () => {
      const entity = priv().getDataToStore();
      expect(entity.panelOpen).toBeFalse();
      expect(entity.templateName).toBeUndefined();
    });

    it('stores no template data when the panel is open but nothing is known', () => {
      component.panelOpen.set(true);
      sidebarService.commentTemplateDetails.next(null);
      priv().lastKnownTemplateData = null;
      const entity = priv().getDataToStore();
      expect(entity.panelOpen).toBeTrue();
      expect(entity.templateName).toBeUndefined();
    });

    it('stores the cached template data when the service has none', () => {
      component.openNewPanel();
      priv().lastKnownTemplateData = { mode: 'new', name: 'cached', code: 'c', functions: [], prompts: [] };
      sidebarService.commentTemplateDetails.next(null);
      component.pagehideHandler();
      expect(lastStored().templateName).toBe('cached');
    });

    // AB#1789377: the drawer's "already attempted and invalid" flag has to ride along with the rest
    // of the restored template data, or the inline messages are lost on the next pill restore.
    it('includes showValidationErrors from the current sidebar details when the panel is open', () => {
      component.openNewPanel();
      sidebarService.commentTemplateDetails.next({
        mode: 'new',
        name: '',
        code: '',
        functions: [],
        prompts: [],
        showValidationErrors: true,
      });
      const entity = priv().getDataToStore();
      expect(entity.showValidationErrors).toBeTrue();
    });

    it('omits showValidationErrors when the current sidebar details never failed a Save', () => {
      component.openNewPanel();
      sidebarService.commentTemplateDetails.next({ mode: 'new', name: 'N', code: '', functions: [], prompts: [] });
      const entity = priv().getDataToStore();
      expect(entity.showValidationErrors).toBeFalsy();
    });
  });
});
