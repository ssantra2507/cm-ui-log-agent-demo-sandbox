import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { CommentTemplateDefnComponent } from './comment-template-defn.component';

describe('CommentTemplateDefnComponent', () => {
  let component: CommentTemplateDefnComponent;
  let fixture: ComponentFixture<CommentTemplateDefnComponent>;

  let commentTemplateDetailsSubject: Subject<any>;
  let commentTemplateCodeAssignedSubject: Subject<string>;
  let sidebarCommentsServiceMock: any;
  let modalServiceMock: any;
  let dictionaryServiceMock: any;

  beforeEach(async () => {
    commentTemplateDetailsSubject = new Subject<any>();
    commentTemplateCodeAssignedSubject = new Subject<string>();

    sidebarCommentsServiceMock = {
      getCommentTemplateDetails: jasmine
        .createSpy('getCommentTemplateDetails')
        .and.returnValue(commentTemplateDetailsSubject.asObservable()),
      commentTemplateCodeAssigned$: commentTemplateCodeAssignedSubject.asObservable(),
      requestCommentTemplateCode: jasmine.createSpy('requestCommentTemplateCode'),
      requestCommentTemplateSave: jasmine.createSpy('requestCommentTemplateSave'),
    };

    modalServiceMock = {
      show: jasmine.createSpy('show').and.returnValue({ content: { selectedData: [] } }),
      onHide: new Subject<any>(),
    };

    dictionaryServiceMock = {
      getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('99')),
    };

    await TestBed.configureTestingModule({
      imports: [CommentTemplateDefnComponent],
      providers: [
        { provide: SidebarCommentsService, useValue: sidebarCommentsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        FormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // The drawer's markup is out of scope here, and rendering it would instantiate `cm-text
      // [formControlName]`, which has no value accessor once the element is stubbed out.
      .overrideComponent(CommentTemplateDefnComponent, {
        set: { template: '', imports: [ReactiveFormsModule] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CommentTemplateDefnComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  /**
   * Opens the drawer the way the Comments Template Definition screen does — the screen publishes the
   * template through a replaying subject, and the drawer picks it up on the subscription it opened
   * when it was created.
   */
  const openDrawer = (details: any) => {
    commentTemplateDetailsSubject.next(details);
  };

  it('hands an edited template back to the screen', () => {
    openDrawer({
      mode: 'edit',
      oid: 12,
      name: 'Advance Directives',
      code: '5',
      functions: [{ OID: 7, Name: 'Discharge Planning', Code: 'DP' }],
      prompts: [{ Comments: 'Existing text', Lines: '1' }],
    });

    expect(component.commentTemplateForm.get('Name').value).toBe('Advance Directives');
    expect(component.commentTemplateForm.valid).withContext('form is valid so Save can proceed').toBeTrue();

    component.saveCommentTemplate();

    expect(sidebarCommentsServiceMock.requestCommentTemplateSave).toHaveBeenCalledTimes(1);
    const sent = sidebarCommentsServiceMock.requestCommentTemplateSave.calls.mostRecent().args[0];
    expect(sent.name).toBe('Advance Directives');
    expect(sent.code).toBe('5');
    expect(sent.functions.length).toBe(1);
    expect(sent.prompts).toEqual([{ Comments: 'Existing text', Lines: '1' }]);
  });

  // A prompt that skips no lines is stored as 0, and the Lines field's lower bound is a validator.
  // At a floor of 1 that held the whole form invalid, so Save did nothing at all on a template that
  // looked perfectly filled in.
  it('stays saveable when a stored prompt skips no lines', () => {
    openDrawer({
      mode: 'edit',
      oid: 12,
      name: 'CDI Query',
      code: '9',
      functions: [],
      prompts: [{ Comments: 'Please clarify the documentation.', Lines: '0' }],
    });

    expect(component.commentTemplatePromptsArray.at(0).get('Lines').valid)
      .withContext('0 empty lines is a legitimate stored value')
      .toBeTrue();
    expect(component.commentTemplateForm.valid).toBeTrue();

    component.saveCommentTemplate();

    expect(sidebarCommentsServiceMock.requestCommentTemplateSave).toHaveBeenCalledTimes(1);
    expect(sidebarCommentsServiceMock.requestCommentTemplateSave.calls.mostRecent().args[0].prompts).toEqual([
      { Comments: 'Please clarify the documentation.', Lines: '0' },
    ]);
  });

  // Nothing is raised outside the form on an invalid save — the inline red text under the offending
  // field is the whole of the feedback, and it only shows once the control has been touched.
  it('holds the save and touches the fields when a prompt asks for too many empty lines', () => {
    openDrawer({
      mode: 'edit',
      oid: 12,
      name: 'CDI Query',
      code: '9',
      functions: [],
      prompts: [
        { Comments: 'First', Lines: '1' },
        { Comments: 'Second', Lines: '5000' },
      ],
    });

    // The invalid path flushes the drawer so the inline errors appear; only the guard's decision is
    // under test here.
    spyOn(component['cdr'], 'detectChanges');
    component.saveCommentTemplate();

    expect(sidebarCommentsServiceMock.requestCommentTemplateSave).not.toHaveBeenCalled();
    expect(component.commentTemplatePromptsArray.at(1).get('Lines').touched)
      .withContext('touched is what reveals the inline message')
      .toBeTrue();
  });

  it('hands a new template back to the screen once a name is typed', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });

    component.commentTemplateForm.get('Name').setValue('Brand new');
    component.addCommentTemplatePrompt();
    component.commentTemplatePromptsArray.at(0).get('Comments').setValue('First line');
    component.saveCommentTemplate();

    expect(dictionaryServiceMock.getAutoAssignCode).toHaveBeenCalledTimes(1);
    expect(sidebarCommentsServiceMock.requestCommentTemplateSave).toHaveBeenCalledTimes(1);
    const sent = sidebarCommentsServiceMock.requestCommentTemplateSave.calls.mostRecent().args[0];
    expect(sent.name).toBe('Brand new');
    expect(sent.code).toBe('99');
    expect(sent.prompts).toEqual([{ Comments: 'First line', Lines: '' }]);
  });

  it('asks the screen for a code once a new template is named, and shows what comes back', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
    spyOn(component['cdr'], 'detectChanges');

    component.commentTemplateForm.get('Name').setValue('Brand new');
    component.onCommentTemplateNameBlur();

    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).toHaveBeenCalledTimes(1);

    commentTemplateCodeAssignedSubject.next('42');

    expect(component.commentTemplateForm.get('Code').value).toBe('42');
  });

  it('asks once per drawer open, and again for the next new template', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
    spyOn(component['cdr'], 'detectChanges');

    component.commentTemplateForm.get('Name').setValue('First');
    component.onCommentTemplateNameBlur();
    // Blurring the name again — a typo fixed, say — must not fire a second call at an API that
    // increments a count every time it is asked.
    component.onCommentTemplateNameBlur();

    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).toHaveBeenCalledTimes(1);

    // Reopening for a second new template re-arms the request.
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
    component.commentTemplateForm.get('Name').setValue('Second');
    component.onCommentTemplateNameBlur();

    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).toHaveBeenCalledTimes(2);
  });

  it('re-arms the request when the screen reports it could not assign a code', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });

    component.commentTemplateForm.get('Name').setValue('First');
    component.onCommentTemplateNameBlur();
    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).toHaveBeenCalledTimes(1);

    commentTemplateCodeAssignedSubject.next('');

    expect(component.commentTemplateForm.get('Code').value).toBe('');
    component.onCommentTemplateNameBlur();
    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).toHaveBeenCalledTimes(2);
  });

  it('leaves a typed code alone, and asks for nothing while the name is still blank', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });

    component.onCommentTemplateNameBlur();
    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).not.toHaveBeenCalled();

    component.commentTemplateForm.get('Name').setValue('Brand new');
    component.commentTemplateForm.get('Code').setValue('7');
    component.onCommentTemplateNameBlur();

    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).not.toHaveBeenCalled();

    // A code that arrives late — the request raced a code the user typed — must not overwrite it.
    commentTemplateCodeAssignedSubject.next('42');
    expect(component.commentTemplateForm.get('Code').value).toBe('7');
  });

  it('does not ask for a code when an existing template is renamed', () => {
    openDrawer({ mode: 'edit', oid: 12, name: 'Advance Directives', code: '', functions: [], prompts: [] });

    component.commentTemplateForm.get('Name').setValue('Advance Directives v2');
    component.onCommentTemplateNameBlur();

    expect(sidebarCommentsServiceMock.requestCommentTemplateCode).not.toHaveBeenCalled();
  });

  // ─── CHROME THE SIDEBAR OWNS ─────────────────────────────────────
  // Pop out and close are the sidebar's to carry out, so the drawer only reports that they were asked
  // for. Nothing in here should be reaching for the page-level classes or the drawer's own status.
  it('reports pop out and close rather than acting on them', () => {
    const popOut = jasmine.createSpy('popOut');
    const closed = jasmine.createSpy('closed');
    component.popOutRequested.subscribe(popOut);
    component.closed.subscribe(closed);

    component.popOutPanel();
    component.closePanel();

    expect(popOut).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  // A null is the screen clearing up behind itself on close; blanking the form here wiped a drawer
  // that was still on screen.
  it('ignores a cleared template', () => {
    openDrawer({ mode: 'edit', oid: 12, name: 'Advance Directives', code: '5', functions: [], prompts: [] });

    openDrawer(null);

    expect(component.commentTemplateForm.get('Name').value).toBe('Advance Directives');
  });
});
