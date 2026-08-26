import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { CommentTemplate, Dictionary, HCMService, IndicatorProfileService } from 'projects/cm-midas-api';
import { CommentsTemplateDefinitionComponent } from './comments-template-definition.component';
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

    sidebarService.requestCommentTemplateSave({ name: 'Auto coded', code: '', functions: [], prompts: [] });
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

    sidebarService.requestCommentTemplateSave({ name: 'Auto coded', code: '13', functions: [], prompts: [] });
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

    sidebarService.requestCommentTemplateSave({ name: 'qwqw', code: '12', functions: [], prompts: [] });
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

    sidebarService.requestCommentTemplateSave({ name: 'qwqw', code: '17', functions: [], prompts: [] });
    tick();

    expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save the template', 'Template is locked by ADMIN.');
  }));
});
