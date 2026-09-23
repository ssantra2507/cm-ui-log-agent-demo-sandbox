import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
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
      setCommentTemplateDetails: jasmine.createSpy('setCommentTemplateDetails'),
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

  // The panel body scrolls, so the red text under an invalid field can be off screen: without something
  // raised outside the form, Save looked like a button that did nothing at all.
  it('says why the save was held when the form is invalid', () => {
    const toastService = TestBed.inject(ToastNotificationService);
    const errorToast = spyOn(toastService, 'ErrorToast');
    openDrawer({
      mode: 'edit',
      oid: 12,
      name: 'CDI Query',
      code: '9',
      functions: [],
      prompts: [{ Comments: 'Contains ~ which Cache rejects', Lines: '1' }],
    });

    component.saveCommentTemplate();

    expect(sidebarCommentsServiceMock.requestCommentTemplateSave).not.toHaveBeenCalled();
    expect(errorToast).toHaveBeenCalledTimes(1);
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
  // Close is the sidebar's to carry out, so the drawer only reports that it was asked for. Nothing in
  // here should be reaching for the page-level classes or the drawer's own status.
  it('reports close rather than acting on it', () => {
    const closed = jasmine.createSpy('closed');
    component.closed.subscribe(closed);

    component.closePanel();

    expect(closed).toHaveBeenCalledTimes(1);
  });

  // A null is the screen clearing up behind itself on close; blanking the form here wiped a drawer
  // that was still on screen.
  it('ignores a cleared template', () => {
    openDrawer({ mode: 'edit', oid: 12, name: 'Advance Directives', code: '5', functions: [], prompts: [] });

    openDrawer(null);

    expect(component.commentTemplateForm.get('Name').value).toBe('Advance Directives');
  });

  // ─── AB#1749793: CONTINUOUS STATE SYNCHRONIZATION ───────────────────
  // The drawer must publish its form state back to the service as the user types, not just on
  // destroy. This ensures unsaved edits are captured when pill-switching happens.
  it('publishes form state back to service when user types (debounced)', fakeAsync(() => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [{ Comments: '', Lines: '' }] });

    // Type into the name field
    component.commentTemplateForm.get('Name').setValue('My New Template');

    // Debounce is 300ms, so nothing published yet
    tick(250);
    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).not.toHaveBeenCalled();

    // After debounce period, state is published
    tick(100);
    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalled();
    const published = sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0];
    expect(published.name).toBe('My New Template');
    expect(published.mode).toBe('new');
  }));

  it('publishes form state immediately when function (area) is added', () => {
    openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
    sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

    component.commentTemplateFunctions = [{ OID: 7, Name: 'Discharge Planning', Code: 'DP' }];
    // publishCurrentStateToService is called after functions change (via openCommentTemplateAreasLookup)
    component['publishCurrentStateToService']();

    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalled();
    const published = sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0];
    expect(published.functions.length).toBe(1);
    expect(published.functions[0].OID).toBe(7);
  });

  it('publishes form state immediately when function (area) is removed', () => {
    openDrawer({
      mode: 'edit',
      oid: 12,
      name: 'Template',
      code: '5',
      functions: [
        { OID: 7, Name: 'Discharge Planning', Code: 'DP' },
        { OID: 8, Name: 'CDI', Code: 'CDI' },
      ],
      prompts: [],
    });
    sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

    // Remove one function
    component.removeCommentTemplateFunction(7);

    // Should publish immediately (not debounced)
    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalled();
    const published = sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0];
    expect(published.functions.length).toBe(1);
    expect(published.functions[0].OID).toBe(8);
  });

  it('publishes form state on destroy as final safeguard', () => {
    openDrawer({ mode: 'new', oid: null, name: 'Typed but not saved', code: '', functions: [], prompts: [] });
    sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

    component.ngOnDestroy();

    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalled();
    const published = sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0];
    expect(published.name).toBe('Typed but not saved');
  });

  it('publishes complete state including prompts when user edits content', fakeAsync(() => {
    openDrawer({ mode: 'new', oid: null, name: 'Template', code: '', functions: [], prompts: [{ Comments: '', Lines: '' }] });
    sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

    // Edit a prompt
    component.commentTemplatePromptsArray.at(0).get('Comments').setValue('New content here');
    component.commentTemplatePromptsArray.at(0).get('Lines').setValue('3');

    tick(350); // Wait for debounce

    expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalled();
    const published = sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0];
    expect(published.prompts.length).toBe(1);
    expect(published.prompts[0].Comments).toBe('New content here');
    expect(published.prompts[0].Lines).toBe('3');
  }));

  // Cache rejects ~ ^ \ wherever they are typed, and Code was the one field left without the check —
  // the save went through and failed at the back end instead of saying so under the box.
  describe('invalid characters in Code', () => {
    it('holds the save and reports what was typed', () => {
      openDrawer({ mode: 'new', oid: null, name: 'Advance Directives', code: '', functions: [], prompts: [] });
      const codeControl = component.commentTemplateForm.get('Code');
      codeControl.setValue('AD^1');

      component.saveCommentTemplate();

      expect(codeControl.errors['invalidCacheCharacters']).toBe('^');
      expect(codeControl.touched).withContext('touched is what the inline message is gated on').toBeTrue();
      expect(sidebarCommentsServiceMock.requestCommentTemplateSave).not.toHaveBeenCalled();
      expect(dictionaryServiceMock.getAutoAssignCode)
        .withContext('an invalid code is not blank, so nothing is auto-assigned over it')
        .not.toHaveBeenCalled();
    });

    // The message names the offending characters, so all three are reported rather than only the first.
    it('names every invalid character in the message', () => {
      openDrawer({ mode: 'new', oid: null, name: 'Advance Directives', code: '', functions: [], prompts: [] });
      component.commentTemplateForm.get('Code').setValue('A^B~C\\D');

      expect(component.commentTemplateForm.get('Code').errors['invalidCacheCharacters']).toBe('^, ~, or \\');
    });

    it('leaves an ordinary code alone and saves it', () => {
      openDrawer({ mode: 'edit', oid: 12, name: 'Advance Directives', code: 'AD-1', functions: [], prompts: [] });

      expect(component.commentTemplateForm.get('Code').valid).toBeTrue();

      component.saveCommentTemplate();

      expect(sidebarCommentsServiceMock.requestCommentTemplateSave.calls.mostRecent().args[0].code).toBe('AD-1');
    });

    it('accepts the code the screen assigns for a new template', () => {
      openDrawer({ mode: 'new', oid: null, name: 'Advance Directives', code: '', functions: [], prompts: [] });
      component.onCommentTemplateNameBlur();

      commentTemplateCodeAssignedSubject.next('99');

      expect(component.commentTemplateForm.get('Code').value).toBe('99');
      expect(component.commentTemplateForm.valid).withContext('an assigned code never trips the check').toBeTrue();
    });
  });

  // The subscription used to be added to the SubSink on every emission, so a drawer reopened for another
  // template left the previous form's subscription alive alongside the live one.
  describe('the form-changes subscription', () => {
    it('follows the form built for the template now on screen', fakeAsync(() => {
      openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
      openDrawer({ mode: 'edit', oid: 12, name: 'CDI Query', code: '9', functions: [], prompts: [] });
      sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

      component.commentTemplateForm.get('Name').setValue('CDI Query revised');
      tick(350);

      expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalledTimes(1);
      expect(sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0].name).toBe(
        'CDI Query revised'
      );
    }));

    it('is dropped with the drawer, so a torn-down form publishes nothing more', fakeAsync(() => {
      openDrawer({ mode: 'new', oid: null, name: 'Typed but not saved', code: '', functions: [], prompts: [] });
      const nameControl = component.commentTemplateForm.get('Name');

      component.ngOnDestroy();
      sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

      nameControl.setValue('Typed after the drawer went away');
      tick(350);

      expect(sidebarCommentsServiceMock.setCommentTemplateDetails).not.toHaveBeenCalled();
    }));
  });

  // ─── The state published above comes straight back out of the service's replaying subject. Acting on
  // that echo rebuilt the form under the user: the control they were typing into was replaced, so the
  // input lost focus and `touched` reset, taking the inline invalid-character message with it. ───
  describe('its own state echoing back through the service', () => {
    /** The service is a BehaviorSubject, so whatever the drawer publishes is handed straight back to it. */
    const echoLastPublish = () => {
      commentTemplateDetailsSubject.next(sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0]);
    };

    it('keeps the invalid-character error on screen', fakeAsync(() => {
      openDrawer({ mode: 'edit', oid: 12, name: 'Advance Directives', code: '5', functions: [], prompts: [] });
      const nameControl = component.commentTemplateForm.get('Name');
      nameControl.setValue('Advance ~ Directives');
      nameControl.markAsTouched();
      tick(350);

      echoLastPublish();

      expect(component.commentTemplateForm.get('Name'))
        .withContext('same control instance, so the input it is bound to is undisturbed')
        .toBe(nameControl);
      expect(nameControl.touched).withContext('touched is what the inline message is gated on').toBeTrue();
      expect(nameControl.errors['invalidCacheCharacters']).toBe('~');
    }));

    it('leaves the form group and its prompts in place, so a typed field keeps focus', fakeAsync(() => {
      openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [{ Comments: '', Lines: '' }] });
      const form = component.commentTemplateForm;
      const promptControl = component.commentTemplatePromptsArray.at(0).get('Comments');
      promptControl.setValue('Half a sen');
      tick(350);

      echoLastPublish();

      expect(component.commentTemplateForm).toBe(form);
      expect(component.commentTemplatePromptsArray.at(0).get('Comments')).toBe(promptControl);
      expect(promptControl.value).toBe('Half a sen');
    }));

    it('goes on publishing what is typed afterwards', fakeAsync(() => {
      openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
      component.commentTemplateForm.get('Name').setValue('First');
      tick(350);
      echoLastPublish();
      sidebarCommentsServiceMock.setCommentTemplateDetails.calls.reset();

      component.commentTemplateForm.get('Name').setValue('Second');
      tick(350);

      expect(sidebarCommentsServiceMock.setCommentTemplateDetails).toHaveBeenCalledTimes(1);
      expect(sidebarCommentsServiceMock.setCommentTemplateDetails.calls.mostRecent().args[0].name).toBe('Second');
    }));

    // The echo overwrites `commentTemplateDetails`, which is where the heading, the Save label and the
    // read-only gate all read the mode from — a publish that dropped it would unlock a locked template.
    it('keeps a locked template read-only', () => {
      openDrawer({ mode: 'readonly', oid: 12, name: 'Advance Directives', code: '5', functions: [], prompts: [] });
      component['publishCurrentStateToService']();

      echoLastPublish();

      expect(component.commentTemplateIsReadOnly).toBeTrue();
      expect(component.commentTemplateForm.disabled).toBeTrue();
    });

    it('still builds the form for the next template opened', fakeAsync(() => {
      openDrawer({ mode: 'new', oid: null, name: '', code: '', functions: [], prompts: [] });
      component.commentTemplateForm.get('Name').setValue('Abandoned');
      tick(350);
      echoLastPublish();

      openDrawer({ mode: 'edit', oid: 12, name: 'CDI Query', code: '9', functions: [], prompts: [] });

      expect(component.commentTemplateForm.get('Name').value).toBe('CDI Query');
      expect(component.commentTemplateIsNew).toBeFalse();
    }));
  });

  it('does not crash when publishing state before form is built', () => {
    // Before openDrawer is called, form doesn't exist yet
    expect(() => {
      component['publishCurrentStateToService']();
    }).not.toThrow();
  });
});
