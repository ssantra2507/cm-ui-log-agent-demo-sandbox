import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { CommentTemplate, Dictionary, HCMService, IndicatorProfileService } from 'projects/cm-midas-api';
import { CommentsTemplateDefinitionComponent, CommentsTemplateDefinitionStorageEntity } from './comments-template-definition.component';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService, OpenitemsService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { HelpService } from 'src/cm-help/service/help.service';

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
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]) } } },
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
    expect(indicatorProfileService.smartMenuUpdateCount).toHaveBeenCalledWith('HCMCT' as never);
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
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        { provide: SessionStorageService, useValue: sessionStorageService },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]) } } },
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
 * AB#1753173: Tests for Activate/Deactivate button disabled state when template is locked.
 */
describe('CommentsTemplateDefinitionComponent - lock state (AB#1753173)', () => {
  let fixture: ComponentFixture<CommentsTemplateDefinitionComponent>;
  let component: CommentsTemplateDefinitionComponent;

  beforeEach(async () => {
    const hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCmtTemplDefnGet', 'codeCheckDuplicate']);
    const dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: {
          Dict: [
            { OID: 12, Name: 'Unlocked Template', Code: '1' },
            { OID: 13, Name: 'Locked Template', Code: '2' },
          ],
        },
      }) as never
    );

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
          useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']),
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
          },
        },
        { provide: BsModalService, useValue: { show: jasmine.createSpy('show'), onHidden: of(null) } },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate'), url: '/' } },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsValue: () => null,
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map([['FunctionCode', 'HCMCT']]) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTemplateDefinitionComponent);
    component = fixture.componentInstance;
  });

  it('isRowLocked returns false when row has no Detail', () => {
    const row: any = { OID: 12, Name: 'Template', Code: '1' };
    expect(component.isRowLocked(row)).toBe(false);
  });

  it('isRowLocked returns false when LockMessage is empty', () => {
    const row: any = {
      OID: 12,
      Name: 'Template',
      Code: '1',
      Detail: { LockMessage: '' },
    };
    expect(component.isRowLocked(row)).toBe(false);
  });

  it('isRowLocked returns false when LockMessage is whitespace only', () => {
    const row: any = {
      OID: 12,
      Name: 'Template',
      Code: '1',
      Detail: { LockMessage: '   ' },
    };
    expect(component.isRowLocked(row)).toBe(false);
  });

  it('isRowLocked returns true when LockMessage has content', () => {
    const row: any = {
      OID: 12,
      Name: 'Template',
      Code: '1',
      Detail: { LockMessage: 'Record is currently being edited by ADMIN' },
    };
    expect(component.isRowLocked(row)).toBe(true);
  });

  it('isRowLocked handles LockMessage with leading/trailing whitespace', () => {
    const row: any = {
      OID: 12,
      Name: 'Template',
      Code: '1',
      Detail: { LockMessage: '  Locked by USER  ' },
    };
    expect(component.isRowLocked(row)).toBe(true);
  });
});
