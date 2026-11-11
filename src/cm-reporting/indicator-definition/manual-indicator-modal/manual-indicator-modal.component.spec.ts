import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of, Subject, throwError } from 'rxjs';

import {
  DictTerm,
  Dictionary,
  IndicatorDefinitionService,
  MidasFunctions,
  SmarTrackDisplayWhere,
  SmarTrackRules,
  SmarTrackRulesSaveResponse,
  SmarTrackRuleType,
  SPCGoodDirection,
} from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LockingService } from 'src/cm-services/public-api';
import { ManualIndicatorDraft } from 'src/cm-model/indicator-definition';
import { SMARTRACK_HEADER_MSG as HEADER_MSG } from 'src/cm-core/classes/smartrack-definition-header-checks';
import { ManualIndicatorModalComponent } from './manual-indicator-modal.component';
import { ManualIndicatorModalTestIds } from './manual-indicator-modal.testids';

interface FakeModalRef {
  content: { value?: string };
  onHidden: Observable<unknown>;
  hide: jasmine.Spy;
}

describe('ManualIndicatorModalComponent', () => {
  let component: ManualIndicatorModalComponent;
  let fixture: ComponentFixture<ManualIndicatorModalComponent>;

  /** Button values the next message boxes answer with, in order. */
  let answers: string[];
  /** When true, the next message box stays open (its onHidden never fires). */
  let keepNextOpen: boolean;
  /** When true, the next message box closes with no content at all. */
  let nullNextContent: boolean;
  let shownRefs: FakeModalRef[];
  let closed: boolean[];
  let dirtyChanges: boolean[];

  let indicatorService: {
    indicatorDefnNameCheck: jasmine.Spy;
    indicatorDefnCodeCheck: jasmine.Spy;
    indicatorDefnTitleCheck: jasmine.Spy;
    indicatorDefnSet: jasmine.Spy;
    indicatorDefnDelete: jasmine.Spy;
    indicatorDefnGet: jasmine.Spy;
  };
  let dictionaryService: { getAutoAssignCode: jasmine.Spy; cancelAutoAssignCode: jasmine.Spy };
  let modalService: { show: jasmine.Spy };
  let toastService: { successToast: jasmine.Spy; genericToast: jasmine.Spy };
  let accessLogService: { addAuditLog: jasmine.Spy };
  let authenticationService: { isUserLoggedIn: jasmine.Spy };
  let helpService: { loadHelpDocument: jasmine.Spy };
  let lockingService: jasmine.SpyObj<LockingService>;

  const call = <T = unknown>(name: string, ...args: unknown[]): T =>
    (component as unknown as Record<string, (...a: unknown[]) => T>)[name](...args);
  const control = (path: string) => component['form'].get(path);

  /** Fills a valid header: enters the name and leaves it, so the auto code is allocated into Code. */
  const fillValid = (name = 'Falls rate'): void => {
    control('Header.Name').setValue(name);
    call('onNameBlur');
  };

  const create = (draft: ManualIndicatorDraft | null = null, oid = 0): void => {
    fixture = TestBed.createComponent(ManualIndicatorModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('functionCode', MidasFunctions.STDF);
    fixture.componentRef.setInput('draft', draft);
    fixture.componentRef.setInput('oid', oid);
    closed = [];
    component.closed.subscribe((saved) => closed.push(saved));
    dirtyChanges = [];
    component.dirtyChange.subscribe((dirty) => dirtyChanges.push(dirty));
    fixture.detectChanges();
  };

  const lastShown = (): { title: string; message: string; ignoreBackdropClick: boolean; buttons: string[] } => {
    const options = modalService.show.calls.mostRecent().args[1] as {
      initialState: { title: string; message: string; responseButtons: { value: string }[] };
      ignoreBackdropClick: boolean;
    };
    return {
      title: options.initialState.title,
      message: options.initialState.message,
      ignoreBackdropClick: options.ignoreBackdropClick,
      buttons: options.initialState.responseButtons.map((b) => b.value),
    };
  };

  beforeEach(async () => {
    answers = [];
    keepNextOpen = false;
    nullNextContent = false;
    shownRefs = [];

    indicatorService = {
      indicatorDefnNameCheck: jasmine.createSpy('indicatorDefnNameCheck').and.returnValue(of('')),
      indicatorDefnCodeCheck: jasmine.createSpy('indicatorDefnCodeCheck').and.returnValue(of('')),
      indicatorDefnTitleCheck: jasmine.createSpy('indicatorDefnTitleCheck').and.returnValue(of(false)),
      indicatorDefnSet: jasmine.createSpy('indicatorDefnSet').and.returnValue(of({ OID: 42 })),
      indicatorDefnDelete: jasmine.createSpy('indicatorDefnDelete').and.returnValue(of({ OID: 42 })),
      indicatorDefnGet: jasmine.createSpy('indicatorDefnGet').and.returnValue(of(null)),
    };
    dictionaryService = {
      getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('IND-001')),
      cancelAutoAssignCode: jasmine.createSpy('cancelAutoAssignCode').and.returnValue(of(null)),
    };
    modalService = {
      show: jasmine.createSpy('show').and.callFake(() => {
        const ref: FakeModalRef = {
          content: nullNextContent ? null : { value: answers.shift() ?? '' },
          onHidden: keepNextOpen ? new Subject<unknown>() : of(undefined),
          hide: jasmine.createSpy('hide'),
        };
        keepNextOpen = false;
        nullNextContent = false;
        shownRefs.push(ref);
        return ref;
      }),
    };
    toastService = {
      successToast: jasmine.createSpy('successToast'),
      genericToast: jasmine.createSpy('genericToast'),
    };
    accessLogService = { addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)) };
    authenticationService = { isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true) };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };
    lockingService = jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);

    await TestBed.configureTestingModule({
      imports: [ManualIndicatorModalComponent],
      providers: [
        { provide: IndicatorDefinitionService, useValue: indicatorService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: HelpService, useValue: helpService },
        { provide: LockingService, useValue: lockingService },
      ],
    })
      // The dialog is covered by its own spec; here it is an unknown element.
      .overrideComponent(ManualIndicatorModalComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } })
      .compileComponents();
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------

  describe('fresh open', () => {
    beforeEach(() => create());

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose its test ids and tag the dialog host', () => {
      expect(component.testIds).toEqual(ManualIndicatorModalTestIds);
      expect(fixture.nativeElement.querySelector(`[data-testid="${ManualIndicatorModalTestIds.dialog}"]`)).not.toBeNull();
    });

    it('should title the dialog for a new Manual Entry indicator', () => {
      expect(component['title']()).toBe('New Manual Entry Indicator');
      expect(component['typeLabel']).toBe('Manual Entry');
    });

    it('should not allocate a code before a name is entered, as the other indicator types do', () => {
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(control('Header.Code').value).toBe('');
      expect(component['checks'].pendingAutoCode).toBe('');
    });

    it('should not allocate a code when a blank name is left', () => {
      call('onNameBlur');
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(control('Header.Code').value).toBe('');
    });

    it('should allocate a code once the name is accepted and fill it in, pristine', () => {
      fillValid();
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalledOnceWith(Dictionary.SmarTrackRules136);
      expect(control('Header.Code').value).toBe('IND-001');
      expect(control('Header.Code').pristine).toBeTrue();
      expect(component['checks'].pendingAutoCode).toBe('IND-001');
    });

    it('should start with defaults', () => {
      expect(component['restrictions']()).toEqual([]);
      expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.After);
      expect(component['saving']()).toBeFalse();
      expect(component['focusInvalid']()).toBeFalse();
      expect(control('Body.DisplaySymbolWhere').value).toBe(SmarTrackDisplayWhere.After);
      expect(component['form'].dirty).toBeFalse();
    });

    it('should offer Delete disabled, as a new indicator cannot be deleted', () => {
      expect(component['canDelete']()).toBeFalse();
    });

    it('should open the Indicator Definition help topic', () => {
      call('onHelp');
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('SmarTrackReporting_IndicatorRuleDefn');
    });

    it('should open help when the dialog asks for it', () => {
      fixture.nativeElement.querySelector('cm-manual-indicator-dialog').dispatchEvent(new CustomEvent('help'));
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('SmarTrackReporting_IndicatorRuleDefn');
    });

    it('should render the dialog element', () => {
      expect(fixture.nativeElement.querySelector('cm-manual-indicator-dialog')).not.toBeNull();
    });
  });

  it('should leave Code blank when no code could be allocated', () => {
    dictionaryService.getAutoAssignCode.and.returnValue(of(''));
    create();
    fillValid();
    expect(control('Header.Code').value).toBe('');
    expect(component['checks'].pendingAutoCode).toBe('');
  });

  it('should leave Code blank when the allocation fails', () => {
    dictionaryService.getAutoAssignCode.and.returnValue(throwError(() => new Error('x')));
    create();
    fillValid();
    expect(control('Header.Code').value).toBe('');
  });

  // ---------------------------------------------------------------------------
  // DRAFT RESTORE / SNAPSHOT
  // ---------------------------------------------------------------------------

  describe('draft restore', () => {
    const draft = (overrides: Partial<ManualIndicatorDraft> = {}): ManualIndicatorDraft => ({
      formValue: {
        Header: { Name: 'Falls', Code: 'IND-007', Title: 'Falls title' },
        Body: { DisplaySymbol: 'days', DisplaySymbolWhere: SmarTrackDisplayWhere.Before, Notes: 'note' },
      },
      restrictions: [{ IndicatorRestrictions: { OID: 9, Name: 'Nine' } }],
      displayWhere: SmarTrackDisplayWhere.Before,
      submitted: true,
      dirty: true,
      pendingAutoCode: 'IND-007',
      lastName: 'Falls',
      lastCode: 'IND-007',
      lastTitle: 'Falls title',
      ...overrides,
    });

    it('should restore the values, restrictions and checks without allocating a new code', () => {
      create(draft());
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(control('Header.Name').value).toBe('Falls');
      expect(control('Header.Code').value).toBe('IND-007');
      expect(control('Body.Notes').value).toBe('note');
      expect(component['restrictions']()).toEqual([{ IndicatorRestrictions: { OID: 9, Name: 'Nine' } }]);
      expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.Before);
      expect(component['checks'].pendingAutoCode).toBe('IND-007');
      expect(component['checks'].lastName).toBe('Falls');
      expect(component['submitted']).toBeTrue();
      expect(component['form'].dirty).toBeTrue();
    });

    it('should stay pristine for a draft that was not dirty', () => {
      create(draft({ dirty: false }));
      expect(component['form'].dirty).toBeFalse();
    });

    it('should not count as submitted unless the draft says so', () => {
      create(draft({ submitted: undefined }));
      expect(component['submitted']).toBeFalse();
    });

    it('should fall back to defaults for missing draft members', () => {
      create({ formValue: { Header: { Name: 'A', Code: 'C-1', Title: '' } } });
      expect(component['restrictions']()).toEqual([]);
      expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.After);
      expect(component['checks'].pendingAutoCode).toBe('');
    });

    it('should tolerate a draft without a form value', () => {
      create({});
      expect(control('Header.Name').value).toBe('');
    });

    it('should allocate a code when the draft has none and none is pending', () => {
      create(draft({ formValue: { Header: { Name: 'Falls', Code: '', Title: '' } }, pendingAutoCode: '' }));
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
      expect(control('Header.Code').value).toBe('IND-001');
    });

    it('should not allocate when the draft name was never accepted', () => {
      create(draft({ formValue: { Header: { Name: 'Falls', Code: '', Title: '' } }, pendingAutoCode: '', lastName: '' }));
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
      expect(control('Header.Code').value).toBe('');
    });

    it('should not allocate when the draft has no name', () => {
      create(draft({ formValue: { Header: { Name: '', Code: '', Title: '' } }, pendingAutoCode: '', lastName: '' }));
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should not allocate when Code is blank but a code is still pending', () => {
      create(draft({ formValue: { Header: { Name: 'Falls', Code: '', Title: '' } }, pendingAutoCode: 'IND-007' }));
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should allocate when the draft Code is null', () => {
      create(draft({ formValue: { Header: { Name: 'Falls', Code: null, Title: '' } }, pendingAutoCode: '' }));
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    });

    it('should allocate when the draft Code holds only whitespace', () => {
      create(draft({ formValue: { Header: { Name: 'Falls', Code: '   ', Title: '' } }, pendingAutoCode: '' }));
      expect(dictionaryService.getAutoAssignCode).toHaveBeenCalled();
    });

    it('should report a dirty draft so the host can flag its pill', () => {
      create(draft());
      expect(dirtyChanges).toEqual([true]);
    });

    it('should report nothing for a draft that was not dirty', () => {
      create(draft({ dirty: false }));
      expect(dirtyChanges).toEqual([]);
    });
  });

  describe('dirtyChange', () => {
    beforeEach(() => create());

    it('should not report the allocated code as a change', () => {
      fillValid();
      expect(control('Header.Code').value).toBe('IND-001');
      expect(dirtyChanges).toEqual([]);
    });

    it('should report once when the form first becomes dirty', () => {
      control('Header.Name').markAsDirty();
      control('Body.Notes').markAsDirty();
      expect(dirtyChanges).toEqual([true]);
    });

    it('should report dirty for a restriction added', () => {
      call('onRestrictionAdded', { OID: 5, Name: 'Five' } as DictTerm);
      expect(dirtyChanges).toEqual([true]);
    });

    it('should report clean again when the form is reset to pristine', () => {
      component['form'].markAsDirty();
      component['form'].markAsPristine();
      expect(dirtyChanges).toEqual([true, false]);
    });
  });

  describe('snapshot', () => {
    beforeEach(() => create());

    it('should capture everything needed to restore the modal', () => {
      fillValid('Falls');
      call('onRestrictionAdded', { OID: 3, Name: 'Three' } as DictTerm);
      call('onDisplayWhereChange', SmarTrackDisplayWhere.Before);
      component['submitted'] = true;

      const snap = component.snapshot();

      expect(snap.formValue).toEqual(component['form'].getRawValue());
      expect(snap.restrictions).toEqual([{ IndicatorRestrictions: { OID: 3, Name: 'Three' } }]);
      expect(snap.displayWhere).toBe(SmarTrackDisplayWhere.Before);
      expect(snap.submitted).toBeTrue();
      expect(snap.dirty).toBeTrue();
      expect(snap.pendingAutoCode).toBe('IND-001');
    });

    it('should round-trip through a new modal', () => {
      fillValid('Falls');
      call('onRestrictionAdded', { OID: 3, Name: 'Three' } as DictTerm);
      const snap = component.snapshot();

      dictionaryService.getAutoAssignCode.calls.reset();
      create(snap);

      expect(control('Header.Name').value).toBe('Falls');
      expect(control('Header.Code').value).toBe('IND-001');
      expect(component['restrictions']().length).toBe(1);
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // DISCARD / CANCEL
  // ---------------------------------------------------------------------------

  describe('discard', () => {
    beforeEach(() => create());

    it('should release the allocated code and report an abandon', () => {
      fillValid();
      component.discard();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-001');
      expect(closed).toEqual([false]);
      expect(component['finished']).toBeTrue();
    });

    it('should not release anything when no code is pending', () => {
      component['checks'].pendingAutoCode = '';
      component.discard();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
      expect(closed).toEqual([false]);
    });
  });

  describe('confirmClose', () => {
    beforeEach(() => create());

    it('should do nothing while a save is in flight', () => {
      component['saving'].set(true);
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      expect(closed).toEqual([]);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should discard straight away when nothing changed', () => {
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeTrue();
      expect(closed).toEqual([false]);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should ask about unsaved changes, ignoring backdrop clicks', () => {
      component['form'].markAsDirty();
      answers = ['Cancel'];
      component.confirmClose().subscribe();
      const shown = lastShown();
      expect(shown.title).toBe('Unsaved Changes');
      expect(shown.ignoreBackdropClick).toBeTrue();
      expect(shown.buttons).toEqual(['Cancel', 'Discard', 'Save']);
    });

    it('should discard on Discard Changes', () => {
      fillValid();
      component['form'].markAsDirty();
      answers = ['Discard'];
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeTrue();
      expect(closed).toEqual([false]);
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalled();
    });

    it('should stay open on Cancel', () => {
      component['form'].markAsDirty();
      answers = ['Cancel'];
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      expect(closed).toEqual([]);
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should stay open when the prompt closes with no content', () => {
      component['form'].markAsDirty();
      nullNextContent = true;
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      expect(closed).toEqual([]);
    });

    it('should stay open when the prompt is dismissed without a choice', () => {
      component['form'].markAsDirty();
      answers = [''];
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      expect(closed).toEqual([]);
    });

    it('should save on Save Changes and report false (the save closes it)', () => {
      fillValid();
      component['form'].markAsDirty();
      answers = ['Save'];
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      expect(indicatorService.indicatorDefnSet).toHaveBeenCalled();
      expect(closed).toEqual([true]);
    });
  });

  it('onCancel should run the close flow', () => {
    create();
    call('onCancel');
    expect(closed).toEqual([false]);
  });

  // ---------------------------------------------------------------------------
  // HEADER CHECKS (blur)
  // ---------------------------------------------------------------------------

  describe('header blur checks', () => {
    beforeEach(() => create());

    it('should check the name and repaint', () => {
      const spy = spyOn(component['cd'], 'markForCheck');
      control('Header.Name').setValue('Falls');
      call('onNameBlur');
      expect(indicatorService.indicatorDefnNameCheck).toHaveBeenCalledWith('Falls', 0);
      expect(component['checks'].lastName).toBe('Falls');
      expect(spy).toHaveBeenCalled();
    });

    it('should accept a duplicate name on Yes', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Falls'));
      answers = ['yes'];
      control('Header.Name').setValue('Falls');
      call('onNameBlur');
      expect(lastShown().title).toBe('Midas');
      expect(component['checks'].lastName).toBe('Falls');
      expect(control('Header.Name').value).toBe('Falls');
    });

    it('should clear a duplicate name on No', () => {
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Falls'));
      answers = ['no'];
      control('Header.Name').setValue('Falls');
      call('onNameBlur');
      expect(component['checks'].lastName).toBe('');
      expect(control('Header.Name').value).toBe('');
    });

    it('should clear the name on No even after an earlier name was accepted, and show it as required', () => {
      control('Header.Name').setValue('Unique');
      call('onNameBlur');
      expect(component['checks'].lastName).toBe('Unique');
      indicatorService.indicatorDefnNameCheck.and.returnValue(of('Falls'));
      answers = ['no'];
      control('Header.Name').setValue('Falls');
      control('Header.Name').markAsTouched();
      call('onNameBlur');
      expect(control('Header.Name').value).toBe('');
      expect(component['checks'].lastName).toBe('');
      expect(call<{ name: string }>('errors').name).toBeTruthy();
    });

    it('should show a duplicate code under Code', () => {
      indicatorService.indicatorDefnCodeCheck.and.returnValue(of('Other indicator'));
      control('Header.Code').setValue('DUP-1');
      call('onCodeBlur');
      expect(call<{ code: string }>('errors').code).toBe(HEADER_MSG.codeDuplicate('Other indicator'));
    });

    it('should release the auto code when the user replaces it', () => {
      fillValid();
      control('Header.Code').setValue('MINE-1');
      call('onCodeBlur');
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-001');
      expect(component['checks'].pendingAutoCode).toBe('');
    });

    it('should show a duplicate title under Title', () => {
      indicatorService.indicatorDefnTitleCheck.and.returnValue(of(true));
      control('Header.Title').setValue('Dup title');
      call('onTitleBlur');
      expect(call<{ title: string }>('errors').title).toBe(HEADER_MSG.titleDuplicate);
    });
  });

  // ---------------------------------------------------------------------------
  // DIALOG EVENTS
  // ---------------------------------------------------------------------------

  describe('display order', () => {
    beforeEach(() => create());

    it('should store the order and mark the form dirty', () => {
      call('onDisplayWhereChange', SmarTrackDisplayWhere.Before);
      expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.Before);
      expect(control('Body.DisplaySymbolWhere').value).toBe(SmarTrackDisplayWhere.Before);
      expect(component['form'].dirty).toBeTrue();
    });
  });

  describe('restrictions', () => {
    beforeEach(() => create());

    it('should add a picked restriction and mark the form dirty', () => {
      call('onRestrictionAdded', { OID: 3, Name: 'Three' } as DictTerm);
      expect(component['restrictions']()).toEqual([{ IndicatorRestrictions: { OID: 3, Name: 'Three' } }]);
      expect(component['form'].dirty).toBeTrue();
    });

    it('should default a missing restriction name to blank', () => {
      call('onRestrictionAdded', { OID: 3 } as DictTerm);
      expect(component['restrictions']()[0].IndicatorRestrictions.Name).toBe('');
    });

    it('should ignore a restriction that is already listed', () => {
      call('onRestrictionAdded', { OID: 3, Name: 'Three' } as DictTerm);
      call('onRestrictionAdded', { OID: 3, Name: 'Three again' } as DictTerm);
      expect(component['restrictions']().length).toBe(1);
    });

    it('should ignore a blank term', () => {
      call('onRestrictionAdded', { OID: 0 } as DictTerm);
      expect(component['restrictions']()).toEqual([]);
      expect(component['form'].dirty).toBeFalse();
    });

    it('should ignore a missing term', () => {
      call('onRestrictionAdded', null);
      expect(component['restrictions']()).toEqual([]);
    });

    it('should remove a restriction by OID and mark the form dirty', () => {
      call('onRestrictionAdded', { OID: 3, Name: 'Three' } as DictTerm);
      call('onRestrictionAdded', { OID: 4, Name: 'Four' } as DictTerm);
      component['form'].markAsPristine();
      call('onRestrictionRemoved', 3);
      expect(component['restrictions']()).toEqual([{ IndicatorRestrictions: { OID: 4, Name: 'Four' } }]);
      expect(component['form'].dirty).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // ERRORS
  // ---------------------------------------------------------------------------

  describe('errors', () => {
    beforeEach(() => create());

    it('should show nothing for untouched fields before a save', () => {
      expect(call('errors')).toEqual({ name: '', code: '', title: '', displaySymbol: '', notes: '' });
    });

    it('should show a required error once the field is touched', () => {
      control('Header.Name').markAsTouched();
      expect(call<{ name: string }>('errors').name).toBe('Required');
    });

    it('should show required errors after a save attempt even when untouched', () => {
      control('Header.Code').setValue('');
      component['submitted'] = true;
      const errors = call<{ name: string; code: string }>('errors');
      expect(errors.name).toBe('Required');
      expect(errors.code).toBe('Required');
    });

    it('should show a Display Symbol pattern error once touched', () => {
      control('Body.DisplaySymbol').setValue('12');
      control('Body.DisplaySymbol').markAsTouched();
      expect(call<{ displaySymbol: string }>('errors').displaySymbol).not.toBe('');
    });

    it('should show nothing for a valid field', () => {
      control('Header.Name').setValue('Falls');
      control('Header.Name').markAsTouched();
      expect(call<{ name: string }>('errors').name).toBe('');
    });

    it('should show nothing for a disabled field', () => {
      control('Header.Name').markAsTouched();
      control('Header.Name').disable();
      expect(call<{ name: string }>('errors').name).toBe('');
    });

    it('should show nothing for an error type it has no message for', () => {
      control('Header.Title').setErrors({ notAKnownError: true });
      control('Header.Title').markAsTouched();
      expect(call<{ title: string }>('errors').title).toBe('');
    });

    it('should return the same object while nothing changed', () => {
      const first = call('errors');
      expect(call('errors')).toBe(first);
    });

    it('should return a new object when a message changes', () => {
      const first = call('errors');
      control('Header.Name').markAsTouched();
      const second = call('errors');
      expect(second).not.toBe(first);
      expect(call('errors')).toBe(second);
    });
  });

  // ---------------------------------------------------------------------------
  // SAVE
  // ---------------------------------------------------------------------------

  describe('save', () => {
    beforeEach(() => create());

    it('should ignore a second Save while one is in flight', () => {
      component['saving'].set(true);
      call('onSave');
      expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
    });

    it('should not save with a blank name, and show the inline errors instead of a message', () => {
      call('onSave');
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component['saving']()).toBeFalse();
      expect(component['focusInvalid']()).toBeTrue();
      expect(component['submitted']).toBeTrue();
      expect(call<{ name: string }>('errors').name).toBe('Required');
    });

    it('should not save with a blank code', () => {
      fillValid();
      control('Header.Code').setValue('');
      call('onSave');
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
      expect(call<{ code: string }>('errors').code).toBe('Required');
    });

    it('should not save when the header is fine but the body is invalid', () => {
      fillValid();
      control('Body.DisplaySymbol').setValue('12');
      call('onSave');
      expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
      expect(component['focusInvalid']()).toBeTrue();
      expect(component['saving']()).toBeFalse();
    });

    it('should save a valid indicator, commit the code, audit, toast and close', () => {
      fillValid();
      call('onSave');

      expect(indicatorService.indicatorDefnSet).toHaveBeenCalledWith(jasmine.any(Object), false);
      expect(toastService.successToast).toHaveBeenCalled();
      expect(closed).toEqual([true]);
      expect(component['saving']()).toBeFalse();
      expect(component['checks'].pendingAutoCode).toBe('');
      expect(component['finished']).toBeTrue();
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should keep Save disabled while the request is in flight', () => {
      const pending = new Subject<SmarTrackRulesSaveResponse>();
      indicatorService.indicatorDefnSet.and.returnValue(pending);
      fillValid();
      call('onSave');
      expect(component['saving']()).toBeTrue();
      pending.next({ OID: 42 });
      expect(component['saving']()).toBeFalse();
    });

    it('should leave the access log to the host: no audit row of its own on save', () => {
      fillValid('Falls');
      call('onSave');
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
      expect(closed).toEqual([true]);
    });

    describe('payload', () => {
      const payload = (): SmarTrackRules => indicatorService.indicatorDefnSet.calls.mostRecent().args[0] as SmarTrackRules;

      it('should describe a new Manual Indicator with trimmed name and code', () => {
        control('Header.Name').setValue('  Falls  ');
        control('Header.Code').setValue(' IND-001 ');
        control('Header.Title').setValue('Falls title');
        call('onSave');
        const p = payload();
        expect(p.OID).toBe(0);
        expect(p.LockID).toBe(0);
        expect(p.TypeOfRule).toBe(SmarTrackRuleType.ManualIndicator);
        expect(p.Name).toBe('Falls');
        expect(p.Code).toBe('IND-001');
        expect(p.IndicatorIdentifier).toBe('Falls title');
      });

      it('should send Notes as Note', () => {
        fillValid();
        control('Body.Notes').setValue('Line one\nLine two');
        call('onSave');
        expect(payload().Note).toBe('Line one\nLine two');
      });

      it('should send an empty Note when Notes is cleared', () => {
        fillValid();
        control('Body.Notes').setValue(null);
        call('onSave');
        expect(payload().Note).toBe('');
      });

      it('should send the untouched SPC values and no data-source fields', () => {
        fillValid();
        call('onSave');
        const p = payload();
        expect(p.ChartType).toBeNull();
        expect(p.TargetDirection).toBe(SPCGoodDirection.Neutral);
        expect(p.SumVariable).toBeNull();
        expect(p.DaysAtRiskVariable).toBeNull();
        expect(p.ReferenceDateVar).toBeNull();
        expect(p.ReferenceProviderVar).toBeNull();
        expect(p.CrosstabulateVariable).toBeNull();
        expect(p.DefaultFunction).toBeNull();
        expect(p.QualifyingConditions).toEqual([]);
        expect('Active' in p).toBeFalse();
      });

      it('should send the restrictions, skipping rows without an OID', () => {
        fillValid();
        component['restrictions'].set([
          { IndicatorRestrictions: { OID: 3, Name: 'Three', Code: 'R3' } },
          { IndicatorRestrictions: { OID: 4 } },
          { IndicatorRestrictions: { OID: 0, Name: 'blank' } },
          { IndicatorRestrictions: null },
          null,
        ]);
        call('onSave');
        expect(payload().IndicatorRestrictions).toEqual([
          { IndicatorRestrictions: { OID: 3, Name: 'Three', Code: 'R3' } },
          { IndicatorRestrictions: { OID: 4, Name: '', Code: '' } },
        ]);
      });

      it('should send the display order with a symbol', () => {
        fillValid();
        control('Body.DisplaySymbol').setValue('days');
        call('onDisplayWhereChange', SmarTrackDisplayWhere.Before);
        call('onSave');
        expect(payload().DisplaySymbol).toBe('days');
        expect(payload().DisplaySymbolWhere).toBe(SmarTrackDisplayWhere.Before);
      });

      it('should omit the display order without a symbol', () => {
        fillValid();
        call('onDisplayWhereChange', SmarTrackDisplayWhere.Before);
        call('onSave');
        expect(payload().DisplaySymbol).toBe('');
        expect('DisplaySymbolWhere' in payload()).toBeFalse();
      });

      it('should send blanks for null header and symbol values', () => {
        control('Header.Name').setValue(null);
        control('Header.Code').setValue(null);
        control('Header.Title').setValue(null);
        control('Body.DisplaySymbol').setValue(null);
        const p = call<SmarTrackRules>('buildPayload');
        expect(p.Name).toBe('');
        expect(p.Code).toBe('');
        expect(p.IndicatorIdentifier).toBe('');
        expect(p.DisplaySymbol).toBe('');
        expect('DisplaySymbolWhere' in p).toBeFalse();
      });
    });

    describe('server handshake', () => {
      beforeEach(() => fillValid());

      it('should stop and show the message when the indicator cannot be processed', () => {
        indicatorService.indicatorDefnSet.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'No.' }));
        call('onSave');
        expect(lastShown().title).toBe('Indicator Definition');
        expect(lastShown().message).toContain('No.');
        expect(closed).toEqual([]);
        expect(component['saving']()).toBeFalse();
      });

      it('should stop silently when it cannot be processed and there is no message', () => {
        indicatorService.indicatorDefnSet.and.returnValue(of({ CannotBeProcessed: true }));
        call('onSave');
        expect(modalService.show).not.toHaveBeenCalled();
        expect(closed).toEqual([]);
      });

      it('should re-post confirmed straight away when confirmation has no message', () => {
        indicatorService.indicatorDefnSet.and.returnValues(of({ NeedsConfirmation: true }), of({ OID: 7 }));
        call('onSave');
        expect(indicatorService.indicatorDefnSet.calls.count()).toBe(2);
        expect(indicatorService.indicatorDefnSet.calls.argsFor(1)[1]).toBeTrue();
        expect(closed).toEqual([true]);
      });

      it('should re-post confirmed when the user presses OK', () => {
        indicatorService.indicatorDefnSet.and.returnValues(
          of({ NeedsConfirmation: true, ConfirmationMessage: 'Sure?' }),
          of({ OID: 7 })
        );
        answers = ['ok'];
        call('onSave');
        expect(lastShown().buttons).toEqual(['cancel', 'ok']);
        expect(indicatorService.indicatorDefnSet.calls.argsFor(1)[1]).toBeTrue();
        expect(closed).toEqual([true]);
      });

      it('should not re-post when the user presses Cancel', () => {
        indicatorService.indicatorDefnSet.and.returnValue(of({ NeedsConfirmation: true, ConfirmationMessage: 'Sure?' }));
        answers = ['cancel'];
        call('onSave');
        expect(indicatorService.indicatorDefnSet.calls.count()).toBe(1);
        expect(closed).toEqual([]);
        expect(component['saving']()).toBeFalse();
      });

      it('should report a refused save when no OID comes back', () => {
        indicatorService.indicatorDefnSet.and.returnValue(of({ OID: 0 }));
        call('onSave');
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          jasmine.stringContaining('refused'),
          'error'
        );
        expect(closed).toEqual([]);
        expect(component['checks'].pendingAutoCode).toBe('IND-001');
      });

      it('should report a refused save for an empty response', () => {
        indicatorService.indicatorDefnSet.and.returnValue(of(null));
        call('onSave');
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          jasmine.stringContaining('refused'),
          'error'
        );
        expect(closed).toEqual([]);
      });

      it('should report a failed request and keep the form', () => {
        indicatorService.indicatorDefnSet.and.returnValue(throwError(() => new Error('500')));
        call('onSave');
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Changes could not be saved',
          'Your changes are still on the form — try again.',
          'error'
        );
        expect(component['saving']()).toBeFalse();
        expect(closed).toEqual([]);
        expect(control('Header.Name').value).toBe('Falls rate');
      });
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------------

  describe('delete', () => {
    const name = 'Falls';

    beforeEach(() => {
      create({ formValue: { Header: { Name: name, Code: 'IND-042', Title: '' } } }, 42);
    });

    it('should offer Delete for a saved indicator', () => {
      expect(component['canDelete']()).toBeTrue();
    });

    it('should not offer Delete while a request is in flight', () => {
      component['saving'].set(true);
      expect(component['canDelete']()).toBeFalse();
    });

    it('should take the OID from a restored draft', () => {
      create({ oid: 77 });
      expect(component['canDelete']()).toBeTrue();
      expect(component.snapshot().oid).toBe(77);
    });

    it('should not allocate a code for a saved indicator', () => {
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should save an edited indicator under its own OID', () => {
      call('onSave');
      expect((indicatorService.indicatorDefnSet.calls.mostRecent().args[0] as SmarTrackRules).OID).toBe(42);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should ignore Delete for a new indicator', () => {
      create();
      call('onDelete');
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
    });

    it('should delete after the user confirms, toast and close (Scenario 80)', () => {
      indicatorService.indicatorDefnDelete.and.returnValues(
        of({ NeedsConfirmation: true, ConfirmationMessage: 'Delete all summary data?' }),
        of({ OID: 42 })
      );
      answers = ['yes'];
      call('onDelete');

      expect(lastShown().title).toBe('Midas');
      expect(lastShown().message).toContain('Delete all summary data?');
      expect(lastShown().buttons).toEqual(['yes', 'no']);
      expect(indicatorService.indicatorDefnDelete.calls.allArgs()).toEqual([
        [42, false],
        [42, true],
      ]);
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
      expect(closed).toEqual([true]);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should keep the indicator when the user says No (Scenario 81)', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(
        of({ NeedsConfirmation: true, ConfirmationMessage: 'Delete all summary data?' })
      );
      answers = ['no'];
      call('onDelete');
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledTimes(1);
      expect(closed).toEqual([]);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
      expect(component['saving']()).toBeFalse();
    });

    it('should still ask when the server asks to confirm without a message', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ NeedsConfirmation: true }));
      answers = ['no'];
      call('onDelete');
      expect(lastShown().message).toContain('Delete this indicator');
    });

    it('should delete straight away when the server needs no confirmation', () => {
      call('onDelete');
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledOnceWith(42, false);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(closed).toEqual([true]);
    });

    it('should show an informational message before closing', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ OID: 42, ConfirmationMessage: 'Rates removed too.' }));
      answers = ['ok'];
      call('onDelete');
      expect(lastShown().message).toContain('Rates removed too.');
      expect(closed).toEqual([true]);
    });

    it('should stop and explain when the indicator cannot be deleted', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'In use.' }));
      call('onDelete');
      expect(lastShown().message).toContain('In use.');
      expect(closed).toEqual([]);
      expect(accessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should stop silently when it cannot be deleted and there is no message', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true }));
      call('onDelete');
      expect(modalService.show).not.toHaveBeenCalled();
      expect(closed).toEqual([]);
    });

    it('should report a failed request and stay open', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(throwError(() => new Error('500')));
      call('onDelete');
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator could not be deleted', 'Try again.', 'error');
      expect(closed).toEqual([]);
      expect(component['saving']()).toBeFalse();
    });

    it('should delete when the dialog reports it', () => {
      fixture.nativeElement.querySelector('cm-manual-indicator-dialog').dispatchEvent(new CustomEvent('deleted'));
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(42, false);
    });
  });

  // ---------------------------------------------------------------------------
  // TEARDOWN
  // ---------------------------------------------------------------------------

  describe('teardown', () => {
    it('should keep the code when its pill is merely switched away from', () => {
      create();
      fixture.destroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should release the code when torn down by a logout', () => {
      create();
      fillValid();
      authenticationService.isUserLoggedIn.and.returnValue(false);
      fixture.destroy();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.SmarTrackRules136, 'IND-001');
    });

    it('should not release a code a second time after a discard', () => {
      create();
      fillValid();
      component.discard();
      authenticationService.isUserLoggedIn.and.returnValue(false);
      fixture.destroy();
      expect(dictionaryService.cancelAutoAssignCode).toHaveBeenCalledTimes(1);
    });

    it('should not release a saved code on logout', () => {
      create();
      fillValid();
      call('onSave');
      authenticationService.isUserLoggedIn.and.returnValue(false);
      fixture.destroy();
      expect(dictionaryService.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should close a message box that is still open', () => {
      create();
      component['form'].markAsDirty();
      keepNextOpen = true;
      component.confirmClose().subscribe();
      const ref = shownRefs[0];
      fixture.destroy();
      expect(ref.hide).toHaveBeenCalled();
    });

    it('should not touch a message box that has already closed', () => {
      create();
      component['form'].markAsDirty();
      answers = ['Cancel'];
      component.confirmClose().subscribe();
      const ref = shownRefs[0];
      fixture.destroy();
      expect(ref.hide).not.toHaveBeenCalled();
    });

    it('should keep tracking the newest message box', () => {
      create();
      component['form'].markAsDirty();
      keepNextOpen = true;
      component.confirmClose().subscribe();
      keepNextOpen = true;
      component.confirmClose().subscribe();
      fixture.destroy();
      expect(shownRefs[1].hide).toHaveBeenCalled();
    });

    it('should cancel an in-flight allocation', () => {
      const allocation = new Subject<string>();
      dictionaryService.getAutoAssignCode.and.returnValue(allocation);
      create();
      fixture.destroy();
      expect(allocation.observed).toBeFalse();
    });

    it('should release the record lock when torn down by a logout', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ OID: 42, Name: 'Falls', LockID: 5 }));
      create(null, 42);
      authenticationService.isUserLoggedIn.and.returnValue(false);
      fixture.destroy();
      expect(lockingService.removeLock).toHaveBeenCalledOnceWith(5);
    });

    it('should keep the record lock when its pill is merely switched away from', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ OID: 42, Name: 'Falls', LockID: 5 }));
      create(null, 42);
      fixture.destroy();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should keep tracking the newer message box when an older one closes', () => {
      create();
      component['form'].markAsDirty();
      keepNextOpen = true;
      let firstResult: boolean;
      component.confirmClose().subscribe((v) => (firstResult = v));
      keepNextOpen = true;
      component.confirmClose().subscribe();
      (shownRefs[0].onHidden as Subject<unknown>).next(undefined);
      expect(firstResult).toBeFalse();
      expect(component['messageRef'] as unknown).toBe(shownRefs[1]);
      fixture.destroy();
      expect(shownRefs[0].hide).not.toHaveBeenCalled();
      expect(shownRefs[1].hide).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // EDIT-OPEN WITH RECORD LOCK (15.10b)
  // ---------------------------------------------------------------------------

  describe('loadExisting', () => {
    const rule = (overrides: Partial<SmarTrackRules> = {}): SmarTrackRules => ({
      OID: 42,
      Name: 'Falls',
      Code: 'IND-042',
      IndicatorIdentifier: 'Falls title',
      DisplaySymbol: 'days',
      DisplaySymbolWhere: SmarTrackDisplayWhere.Before,
      IndicatorRestrictions: [{ IndicatorRestrictions: { OID: 9, Name: 'Nine' } }],
      LockID: 5,
      Note: 'kept',
      ...overrides,
    } as SmarTrackRules);

    it('should fetch the indicator with a lock and not allocate a code', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(rule()));
      create(null, 42);
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledOnceWith(42, false);
      expect(dictionaryService.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should keep the modal busy while the fetch is in flight', () => {
      const pending = new Subject<SmarTrackRules>();
      indicatorService.indicatorDefnGet.and.returnValue(pending);
      create(null, 42);
      expect(component['saving']()).toBeTrue();
      expect(component['canDelete']()).toBeFalse();
      let result: boolean;
      component.confirmClose().subscribe((v) => (result = v));
      expect(result).toBeFalse();
      pending.next(rule());
      expect(component['saving']()).toBeFalse();
      expect(component['canDelete']()).toBeTrue();
    });

    describe('applyExisting', () => {
      beforeEach(() => {
        indicatorService.indicatorDefnGet.and.returnValue(of(rule()));
        create(null, 42);
      });

      it('should fill the form from the record, pristine', () => {
        expect(control('Header.Name').value).toBe('Falls');
        expect(control('Header.Code').value).toBe('IND-042');
        expect(control('Header.Title').value).toBe('Falls title');
        expect(control('Body.DisplaySymbol').value).toBe('days');
        expect(control('Body.DisplaySymbolWhere').value).toBe(SmarTrackDisplayWhere.Before);
        expect(control('Body.Notes').value).toBe('kept');
        expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.Before);
        expect(component['restrictions']()).toEqual([{ IndicatorRestrictions: { OID: 9, Name: 'Nine' } }]);
        expect(component['form'].dirty).toBeFalse();
        expect(component['readOnly']()).toBeFalse();
        expect(component['form'].enabled).toBeTrue();
      });

      it('should title the dialog with the saved name', () => {
        expect(component['title']()).toBe('Falls');
      });

      it('should hold the lock and accept the saved header as checked', () => {
        expect(component.heldLockId()).toBe(5);
        expect(component['checks'].lastName).toBe('Falls');
        expect(component['checks'].lastCode).toBe('IND-042');
        expect(component['checks'].lastTitle).toBe('Falls title');
        expect(component['canDelete']()).toBeTrue();
      });

      it('should save over the loaded record, sending its lock, and release the lock', () => {
        call('onSave');
        const p = indicatorService.indicatorDefnSet.calls.mostRecent().args[0] as SmarTrackRules;
        expect(p.OID).toBe(42);
        expect(p.LockID).toBe(5);
        expect(p.LockMessage).toBe('');
        expect(p.Note).toBe('kept');
        expect(p.DisplaySymbolWhere).toBe(SmarTrackDisplayWhere.Before);
        expect(lockingService.removeLock).toHaveBeenCalledOnceWith(5);
        expect(closed).toEqual([true]);
      });

      it('should send the edited Notes over the loaded Note', () => {
        control('Body.Notes').setValue('Edited');
        call('onSave');
        expect((indicatorService.indicatorDefnSet.calls.mostRecent().args[0] as SmarTrackRules).Note).toBe('Edited');
      });

      it('should release the lock on discard, only once', () => {
        component.discard();
        component['releaseLock']();
        expect(lockingService.removeLock).toHaveBeenCalledOnceWith(5);
        expect(component.heldLockId()).toBe(0);
      });

      it('should carry the record, lock and read-only state in the snapshot', () => {
        const snap = component.snapshot();
        expect(snap.oid).toBe(42);
        expect(snap.lockId).toBe(5);
        expect(snap.readOnly).toBeFalse();
        expect(snap.baseRecord).toEqual(rule());
      });
    });

    it('should fall back to defaults for a record with missing members', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 3 } as SmarTrackRules));
      create(null, 42);
      expect(control('Header.Name').value).toBe('');
      expect(control('Header.Code').value).toBe('');
      expect(control('Header.Title').value).toBe('');
      expect(control('Body.DisplaySymbol').value).toBe('');
      expect(component['displayWhere']()).toBe(SmarTrackDisplayWhere.After);
      expect(control('Body.DisplaySymbolWhere').value).toBe(SmarTrackDisplayWhere.After);
      expect(component['restrictions']()).toEqual([]);
      expect(component['title']()).toBe('Manual Entry Indicator');
      expect(component.heldLockId()).toBe(3);
    });

    it('should open editable without a lock when the server sends neither lock nor message', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(rule({ LockID: undefined, LockMessage: undefined })));
      create(null, 42);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component['readOnly']()).toBeFalse();
      expect(component.heldLockId()).toBe(0);
    });

    it('should not treat a blank lock message as contention', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(rule({ LockID: 0, LockMessage: '   ' })));
      create(null, 42);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(control('Header.Name').value).toBe('Falls');
    });

    it('should warn and close when the indicator cannot be found', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(null));
      create(null, 42);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'The indicator could not be found.',
        'warning'
      );
      expect(closed).toEqual([false]);
      expect(component['saving']()).toBeFalse();
    });

    it('should report a failed fetch and close', () => {
      indicatorService.indicatorDefnGet.and.returnValue(throwError(() => new Error('500')));
      create(null, 42);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'The indicator could not be opened.',
        'error'
      );
      expect(closed).toEqual([false]);
      expect(component['saving']()).toBeFalse();
    });

    describe('lock contention', () => {
      const locked = (): SmarTrackRules => rule({ LockID: 0, LockMessage: 'Locked by JSMITH' });

      it('should announce the lock with the server message, ignoring backdrop clicks', () => {
        indicatorService.indicatorDefnGet.and.returnValue(of(locked()));
        answers = ['Cancel'];
        create(null, 42);
        const shown = lastShown();
        expect(shown.title).toBe('Record is Locked');
        expect(shown.message).toContain('Locked by JSMITH');
        expect(shown.buttons).toEqual(['Cancel', 'oaro']);
        expect(shown.ignoreBackdropClick).toBeTrue();
      });

      it('should close on Cancel without releasing any lock', () => {
        indicatorService.indicatorDefnGet.and.returnValue(of(locked()));
        answers = ['Cancel'];
        create(null, 42);
        expect(closed).toEqual([false]);
        expect(lockingService.removeLock).not.toHaveBeenCalled();
        expect(indicatorService.indicatorDefnGet).toHaveBeenCalledTimes(1);
      });

      describe('Open as Read-Only', () => {
        beforeEach(() => {
          indicatorService.indicatorDefnGet.and.returnValues(of(locked()), of(rule({ LockID: 0 })));
          answers = ['oaro'];
          create(null, 42);
        });

        it('should re-fetch without a lock', () => {
          expect(indicatorService.indicatorDefnGet.calls.allArgs()).toEqual([
            [42, false],
            [42, true],
          ]);
          expect(closed).toEqual([]);
        });

        it('should open read-only with the form disabled and no lock held', () => {
          expect(component['readOnly']()).toBeTrue();
          expect(component['form'].disabled).toBeTrue();
          expect(component.heldLockId()).toBe(0);
          expect(control('Header.Name').value).toBe('Falls');
          expect(component['canDelete']()).toBeFalse();
        });

        it('should ignore Save', () => {
          call('onSave');
          expect(indicatorService.indicatorDefnNameCheck).not.toHaveBeenCalled();
          expect(indicatorService.indicatorDefnSet).not.toHaveBeenCalled();
        });

        it('should ignore Delete', () => {
          call('onDelete');
          expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
        });

        it('should show no errors for its disabled fields', () => {
          component['submitted'] = true;
          control('Header.Name').setValue('');
          expect(call<{ name: string }>('errors').name).toBe('');
        });

        it('should carry the read-only state in the snapshot', () => {
          expect(component.snapshot().readOnly).toBeTrue();
          expect(component.snapshot().lockId).toBe(0);
        });
      });

      it('should not ask again when the read-only fetch comes back without a lock', () => {
        indicatorService.indicatorDefnGet.and.returnValues(of(locked()), of(locked()));
        answers = ['oaro'];
        create(null, 42);
        expect(modalService.show).toHaveBeenCalledTimes(1);
        expect(component['readOnly']()).toBeTrue();
      });
    });
  });

  describe('restored draft of an existing indicator', () => {
    const base = { OID: 42, Name: 'Saved name', Note: 'kept' } as SmarTrackRules;
    const existingDraft = (overrides: Partial<ManualIndicatorDraft> = {}): ManualIndicatorDraft => ({
      oid: 42,
      formValue: { Header: { Name: 'Edited', Code: 'IND-042', Title: '' }, Body: { Notes: 'Edited note' } },
      baseRecord: base,
      lockId: 9,
      ...overrides,
    });

    it('should re-use the lock it holds instead of fetching again', () => {
      create(existingDraft());
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
      expect(component.heldLockId()).toBe(9);
    });

    it('should title the dialog with the saved name, not the edited one', () => {
      create(existingDraft());
      expect(component['title']()).toBe('Saved name');
    });

    it('should save over the stored record with its lock', () => {
      create(existingDraft());
      call('onSave');
      const p = indicatorService.indicatorDefnSet.calls.mostRecent().args[0] as SmarTrackRules;
      expect(p.Note).toBe('Edited note');
      expect(p.LockID).toBe(9);
      expect(p.Name).toBe('Edited');
      expect(lockingService.removeLock).toHaveBeenCalledOnceWith(9);
    });

    it('should restore read-only with the form disabled', () => {
      create(existingDraft({ readOnly: true, lockId: undefined }));
      expect(component['readOnly']()).toBeTrue();
      expect(component['form'].disabled).toBeTrue();
      expect(component['canDelete']()).toBeFalse();
      expect(component.heldLockId()).toBe(0);
    });

    it('should stay editable when the draft is not read-only', () => {
      create(existingDraft({ readOnly: false }));
      expect(component['readOnly']()).toBeFalse();
      expect(component['form'].enabled).toBeTrue();
    });

    it('should fall back to the generic title for a stored record without a name', () => {
      create(existingDraft({ baseRecord: { OID: 42 } as SmarTrackRules }));
      expect(component['title']()).toBe('Manual Entry Indicator');
    });

    it('should leave the saved name blank without a stored record', () => {
      create(existingDraft({ baseRecord: undefined }));
      expect(component['savedName']()).toBe('');
      expect(component.snapshot().baseRecord).toBeNull();
    });
  });
});
