import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { CommentTemplate, HCMService } from 'projects/cm-midas-api';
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

    const dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getAutoAssignCode',
    ]);
    dictionaryService.getDictionary.and.returnValue(
      of({
        ColumnHeaders: ['Name', 'Code'],
        Results: { Dict: [{ OID: 12, Name: 'Denial', Code: '4' }] },
      }) as never
    );
    dictionaryService.getAutoAssignCode.and.returnValue(of('5') as never);

    await TestBed.configureTestingModule({
      imports: [CommentsTemplateDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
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
  }));
});
