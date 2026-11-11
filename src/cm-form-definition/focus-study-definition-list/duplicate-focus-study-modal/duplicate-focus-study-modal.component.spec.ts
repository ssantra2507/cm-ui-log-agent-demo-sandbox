import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { FocusCriteriaDefnCheckName, FocusDefnCriteriaOrigin } from 'projects/cm-midas-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { DuplicateFocusStudyModalComponent } from './duplicate-focus-study-modal.component';

describe('DuplicateFocusStudyModalComponent', () => {
  let component: DuplicateFocusStudyModalComponent;
  let fixture: ComponentFixture<DuplicateFocusStudyModalComponent>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let duplicate$: Subject<FocusCriteriaDefnCheckName>;

  beforeEach(async () => {
    duplicate$ = new Subject<FocusCriteriaDefnCheckName>();
    formDefinitionService = jasmine.createSpyObj<FormDefinitionService>('FormDefinitionService', [
      'isRdeFormExist',
    ]);
    formDefinitionService.isRdeFormExist.and.returnValue(duplicate$.asObservable() as never);

    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [DuplicateFocusStudyModalComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: FormDefinitionService, useValue: formDefinitionService },
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DuplicateFocusStudyModalComponent);
    component = fixture.componentInstance;
  });

  const settle = (isDuplicate = false): void => {
    duplicate$.next({ IsDuplicate: isDuplicate });
  };

  /**
   * Stands in for the modal host so the focus assertions can read the selector that was used.
   * `cm-text` never renders under `NO_ERRORS_SCHEMA`, so a live fixture has no `input` to find — and
   * the selector is the fix: the caret goes to the `input` inside the control, not to `cm-text` itself.
   */
  const stubHost = (target: { focus: jasmine.Spy } | null = { focus: jasmine.createSpy('focus') }) => {
    const querySelector = jasmine.createSpy('querySelector').and.returnValue(target);
    component['hostRef'] = { nativeElement: { querySelector } } as never;
    return { querySelector, target };
  };

  // ---- INITIAL STATE ----

  describe('initial state', () => {
    it('uppercases the proposed name on init and issues the first duplicate check', () => {
      component.proposedName = 'copy of alpha';
      component.ngOnInit();
      expect(component.nameControl.value).toBe('COPY OF ALPHA');
      expect(formDefinitionService.isRdeFormExist).toHaveBeenCalledWith('COPY OF ALPHA');
    });

    it('tolerates a null proposedName on init', () => {
      component.proposedName = null as unknown as string;
      component.ngOnInit();
      expect(component.nameControl.value).toBe('');
    });
  });

  // ---- GETTERS ----

  describe('getters', () => {
    it('title is the Focus Study title by default and the RDE title in RDE mode', () => {
      expect(component.title).toBe('Duplicate Focus Study');
      component.isRDE = true;
      expect(component.title).toBe('Duplicate RDE');
    });

    // Medical Records Definition (MRS, task 11.12): custom title wording.
    it('uses titleOverride when supplied, superseding both Focus and RDE titles', () => {
      component.titleOverride = 'Duplicate Medical Records Definition';
      expect(component.title).toBe('Duplicate Medical Records Definition');
      // titleOverride wins even when isRDE is true.
      component.isRDE = true;
      expect(component.title).toBe('Duplicate Medical Records Definition');
    });

    it('returns the Focus title when titleOverride is an empty string', () => {
      component.titleOverride = '';
      expect(component.title).toBe('Duplicate Focus Study');
    });

    it('name trims and uppercases the raw control value', () => {
      component.nameControl.setValue('  copy of alpha  ');
      expect(component.name).toBe('COPY OF ALPHA');
    });

    it('name defaults to empty string when the control value is null', () => {
      component.nameControl.setValue(null);
      expect(component.name).toBe('');
    });

    it('isTooLong is false at exactly the max length and true past it', () => {
      component.nameControl.setValue('A'.repeat(component.maxLength));
      expect(component.isTooLong).toBe(false);
      component.nameControl.setValue('A'.repeat(component.maxLength + 1));
      expect(component.isTooLong).toBe(true);
    });

    it('isEmpty reflects whether the trimmed name has length', () => {
      component.nameControl.setValue('   ');
      expect(component.isEmpty).toBe(true);
      component.nameControl.setValue('A');
      expect(component.isEmpty).toBe(false);
    });

    describe('validationMessage', () => {
      it('returns empty string for an empty name before any confirm attempt', () => {
        component.nameControl.setValue('');
        expect(component.validationMessage).toBe('');
      });

      it('returns Required for an empty name after confirm is attempted', () => {
        component.nameControl.setValue('');
        component.confirm();
        expect(component.validationMessage).toBe(constantRDE.required);
      });

      it('clears Required once a name is typed', () => {
        component.nameControl.setValue('');
        component.confirm();
        expect(component.validationMessage).toBe(constantRDE.required);
        component.nameControl.setValue('ALPHA');
        expect(component.validationMessage).toBe('');
      });

      it('reports the length message without waiting for a confirm attempt', () => {
        component.nameControl.setValue('A'.repeat(component.maxLength + 1));
        expect(component.validationMessage).toBe(`Name must be ${component.maxLength} characters or fewer.`);
      });

      it('reports the duplicate message only when flagged, without waiting for a confirm attempt', () => {
        component.nameControl.setValue('ALPHA');
        component.isDuplicateName = false;
        expect(component.validationMessage).toBe('');
        component.isDuplicateName = true;
        component.duplicateMessage = 'ALPHA is duplicate';
        expect(component.validationMessage).toBe('ALPHA is duplicate');
      });

      it('returns empty string for a valid prefilled name before any confirm attempt', () => {
        component.proposedName = 'COPY OF VALID';
        component.ngOnInit();
        settle(false);
        expect(component.validationMessage).toBe('');
      });
    });

    describe('isConfirmDisabled', () => {
      it('is disabled when empty, too long, or duplicate — enabled otherwise', () => {
        component.nameControl.setValue('');
        expect(component.isConfirmDisabled).toBe(true);

        component.nameControl.setValue('A'.repeat(component.maxLength + 1));
        expect(component.isConfirmDisabled).toBe(true);

        component.nameControl.setValue('ALPHA');
        component.isDuplicateName = true;
        expect(component.isConfirmDisabled).toBe(true);

        component.isDuplicateName = false;
        expect(component.isConfirmDisabled).toBe(false);
      });

      it('is not affected by isCheckingName — a mid-check click must not be eaten', () => {
        component.nameControl.setValue('ALPHA');
        component.isDuplicateName = false;
        component.isCheckingName = true;
        expect(component.isConfirmDisabled).toBe(false);
      });
    });

    // AB#1763977 — the same delimiter rule as the editor's `Focus Study detail` modal, so a copy's
    // name cannot carry `^ ~ \` into `UserFormDefnCopy`.
    describe('invalid Cache characters (AB#1763977)', () => {
      // The validator is attached in ngOnInit, which the surrounding getter tests do not call.
      beforeEach(() => component.ngOnInit());

      it('attaches noInvalidCacheCharacters to the name control in ngOnInit', () => {
        component.nameControl.setValue('COPY OF ALPHA~');
        expect(component.nameControl.hasError('invalidCacheCharacters')).toBeTrue();
      });

      it('reports no offending characters for a clean name', () => {
        component.nameControl.setValue('COPY OF ALPHA');
        expect(component.invalidCacheCharacters).toBe('');
        expect(component.validationMessage).toBe('');
      });

      it('does not block typing — the value is kept, not stripped', () => {
        component.nameControl.setValue('COPY OF ALPHA~^\\');
        expect(component.nameControl.value).toBe('COPY OF ALPHA~^\\');
      });

      it('surfaces the offending characters in the validator’s wording', () => {
        component.nameControl.setValue('COPY OF ALPHA^');
        expect(component.validationMessage).toBe('Cannot contain ^');

        component.nameControl.setValue('COPY OF ALPHA~^\\');
        expect(component.validationMessage).toBe('Cannot contain ^, ~, or \\');
      });

      // The path-reserved set, restricted on duplicate alongside the Cache characters above.
      ['/', ':', '*', '?', '<', '>', '|', '"'].forEach((char) => {
        it(`refuses the path-reserved ${char} and blocks Duplicate`, () => {
          component.nameControl.setValue(`COPY OF ALPHA${char}`);
          expect(component.invalidCacheCharacters).toBe(char);
          expect(component.validationMessage).toBe(`Cannot contain ${char}`);
          expect(component.isConfirmDisabled).toBeTrue();
        });
      });

      it('does not block typing a path-reserved character — the value is kept, not stripped', () => {
        component.nameControl.setValue('COPY OF ALPHA/BETA');
        expect(component.nameControl.value).toBe('COPY OF ALPHA/BETA');
      });

      it('surfaces Cache and path-reserved characters together, in the declared order', () => {
        component.nameControl.setValue('COPY OF A|B/C^');
        expect(component.validationMessage).toBe('Cannot contain ^, /, or |');
      });

      // A source definition saved before this restriction prefills `COPY OF <NAME>` carrying the
      // character; the copy is refused until the user edits it, the same way an over-length prefill is.
      it('refuses a prefill inherited from a source name that carries a restricted character', () => {
        component.proposedName = 'COPY OF ALPHA/BETA';
        component.ngOnInit();
        expect(component.validationMessage).toBe('Cannot contain /');
        expect(component.isConfirmDisabled).toBeTrue();
      });

      it('ranks the character message above length and duplicate, below Required', () => {
        component.nameControl.setValue('A'.repeat(component.maxLength + 1) + '~');
        component.isDuplicateName = true;
        component.duplicateMessage = 'dupe';
        expect(component.validationMessage).toBe('Cannot contain ~');

        component.nameControl.setValue('');
        expect(component.validationMessage).toBe('');
        component.confirm();
        expect(component.validationMessage).toBe(constantRDE.required);
      });

      it('disables Duplicate while the name carries a delimiter, and re-enables it when removed', () => {
        component.nameControl.setValue('COPY OF ALPHA\\');
        expect(component.isConfirmDisabled).toBe(true);
        component.nameControl.setValue('COPY OF ALPHA');
        expect(component.isConfirmDisabled).toBe(false);
      });

      it('confirm() emits nothing while the name carries a delimiter', () => {
        const confirmed = jasmine.createSpy('confirmed');
        component.confirmed.subscribe(confirmed);
        component.nameControl.setValue('COPY OF ALPHA^');
        component.confirm();
        expect(confirmed).not.toHaveBeenCalled();
        expect(modalRef.hide).not.toHaveBeenCalled();
      });

      it('does not issue a duplicate check for a name that can never be saved', () => {
        formDefinitionService.isRdeFormExist.calls.reset();
        component.nameControl.setValue('COPY OF ALPHA^');
        component.onNameBlur();
        expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
      });

      it('skips the init duplicate check when the prefilled name already carries a delimiter', () => {
        formDefinitionService.isRdeFormExist.calls.reset();
        component.proposedName = 'COPY OF ALPHA~';
        component.ngOnInit();
        expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
        expect(component.validationMessage).toBe('Cannot contain ~');
      });

      it('resumes duplicate checking once the delimiter is removed', () => {
        formDefinitionService.isRdeFormExist.calls.reset();
        component.nameControl.setValue('COPY OF ALPHA^');
        component.onNameBlur();
        component.nameControl.setValue('COPY OF ALPHA');
        component.onNameInput();
        component.onNameBlur();
        expect(formDefinitionService.isRdeFormExist).toHaveBeenCalledWith('COPY OF ALPHA');
      });
    });
  });

  // ---- PUBLIC METHODS ----

  describe('onNameBlur', () => {
    it('uppercases the control value and re-checks for a duplicate', () => {
      component.nameControl.setValue('alpha');
      component.onNameBlur();
      expect(component.nameControl.value).toBe('ALPHA');
      expect(formDefinitionService.isRdeFormExist).toHaveBeenCalledWith('ALPHA');
    });

    it('tolerates a null control value', () => {
      component.nameControl.setValue(null);
      component.onNameBlur();
      expect(component.nameControl.value).toBe('');
    });
  });

  describe('onNameInput', () => {
    it('clears the duplicate verdict and the checked-name cache on every keystroke', () => {
      component.isDuplicateName = true;
      component.duplicateMessage = 'x';
      component['lastCheckedName'] = 'ALPHA';
      component.onNameInput();
      expect(component.isDuplicateName).toBe(false);
      expect(component.duplicateMessage).toBe('');
      expect(component['lastCheckedName']).toBeNull();
    });
  });

  describe('confirm', () => {
    it('does nothing while disabled', () => {
      component.nameControl.setValue('');
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      component.confirm();
      expect(emitted).toBe(false);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('emits nothing when called with an empty name, and shows Required', () => {
      component.nameControl.setValue('');
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      component.confirm();
      expect(emitted).toBe(false);
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(component.validationMessage).toBe(constantRDE.required);
    });

    it('emits the normalised result and closes on confirm', () => {
      component.nameControl.setValue('alpha');
      component.authentication = true;
      component.displayDeactivatedItems = false;
      component.preview = true;
      let result: unknown = null;
      component.confirmed.subscribe((value) => (result = value));

      component.confirm();

      expect(result).toEqual({ name: 'ALPHA', authentication: true, displayDeactivatedItems: false, preview: true });
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('coerces truthy/falsy flag values to booleans', () => {
      component.nameControl.setValue('alpha');
      component.authentication = 1 as unknown as boolean;
      component.displayDeactivatedItems = undefined as unknown as boolean;
      component.preview = 0 as unknown as boolean;
      let result: { authentication: boolean; displayDeactivatedItems: boolean; preview: boolean } = null;
      component.confirmed.subscribe((value) => (result = value as never));

      component.confirm();

      expect(result.authentication).toBe(true);
      expect(result.displayDeactivatedItems).toBe(false);
      expect(result.preview).toBe(false);
    });

    it('queues the click when a check is in flight and replays it once the verdict lands', () => {
      component.nameControl.setValue('alpha');
      component.isCheckingName = true;
      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));

      component.confirm();
      expect(emitted).toBe(false);
      expect(component['confirmAfterCheck']).toBe(true);

      // Now settle the in-flight check that confirm() saw as isCheckingName = true.
      component['isCheckingName'] = false;
      component['replayQueuedConfirm']();
      expect(emitted).toBe(true);
    });
  });

  // A refused `Duplicate` must move the caret back to `Name` — the only field that can block the
  // commit. Without this the focus stayed on the button that just surfaced the message.
  describe('focus after a refused Duplicate', () => {
    it('puts the caret back in the name field', fakeAsync(() => {
      const { querySelector, target } = stubHost();
      component.nameControl.setValue('');

      component.confirm();
      tick();

      expect(querySelector).toHaveBeenCalledWith('#duplicate-focus-name input');
      expect(target.focus).toHaveBeenCalled();
    }));

    it('moves focus for a duplicate name too, not just an empty one', fakeAsync(() => {
      const { target } = stubHost();
      component.nameControl.setValue('COPY OF ALPHA');
      component.isDuplicateName = true;

      component.confirm();
      tick();

      expect(target.focus).toHaveBeenCalled();
    }));

    it('moves no focus when Duplicate is accepted', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.nameControl.setValue('COPY OF ALPHA');

      component.confirm();
      tick();

      expect(querySelector).not.toHaveBeenCalled();
    }));

    it('does not throw when the field cannot be found', fakeAsync(() => {
      stubHost(null);
      component.nameControl.setValue('');

      component.confirm();

      expect(() => tick()).not.toThrow();
    }));

    it('does not throw when the host is unavailable', fakeAsync(() => {
      component['hostRef'] = null as never;
      component.nameControl.setValue('');

      component.confirm();

      expect(() => tick()).not.toThrow();
    }));

    // A backdrop or Escape dismiss destroys the modal without going through `close()`, so the
    // pending hop has to be cancelled on destroy or it runs against a detached DOM.
    it('cancels the pending focus hop when the modal is destroyed first', fakeAsync(() => {
      const { querySelector } = stubHost();
      component.nameControl.setValue('');

      component.confirm();
      fixture.destroy();
      tick();

      expect(querySelector).not.toHaveBeenCalled();
    }));

    it('keeps only one pending hop when Duplicate is clicked twice', fakeAsync(() => {
      const { target } = stubHost();
      component.nameControl.setValue('');

      component.confirm();
      component.confirm();
      tick();

      expect(target.focus).toHaveBeenCalledTimes(1);
    }));
  });

  describe('close', () => {
    it('unsubscribes and hides the modal', () => {
      const unsub = spyOn(component['subSink'], 'unsubscribe');
      component.close();
      expect(unsub).toHaveBeenCalled();
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('tolerates a missing modalRef', () => {
      component.modalRef = null as unknown as BsModalRef;
      expect(() => component.close()).not.toThrow();
    });
  });

  describe('onOptionChange', () => {
    it('reads the checkbox value from event.detail for each option', () => {
      component.onOptionChange('authentication', { detail: true } as unknown as CustomEvent<boolean>);
      expect(component.authentication).toBe(true);
      component.onOptionChange('displayDeactivatedItems', { detail: true } as unknown as CustomEvent<boolean>);
      expect(component.displayDeactivatedItems).toBe(true);
      component.onOptionChange('preview', { detail: false } as unknown as CustomEvent<boolean>);
      expect(component.preview).toBe(false);
    });

    it('coerces a missing detail to false', () => {
      component.onOptionChange('authentication', {} as unknown as CustomEvent<boolean>);
      expect(component.authentication).toBe(false);
    });
  });

  // ---- PRIVATE METHODS / RxJS ----

  describe('checkForDuplicate (via onNameBlur)', () => {
    it('short-circuits and clears state when the candidate is empty', () => {
      component.nameControl.setValue('   ');
      component['lastCheckedName'] = 'STALE';
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
      expect(component.isDuplicateName).toBe(false);
      expect(component['lastCheckedName']).toBeNull();
    });

    it('short-circuits when the candidate is too long', () => {
      component.nameControl.setValue('A'.repeat(component.maxLength + 1));
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('does not re-issue a check for an already-verdicted name', () => {
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      settle(false);
      formDefinitionService.isRdeFormExist.calls.reset();
      component.onNameBlur();
      expect(formDefinitionService.isRdeFormExist).not.toHaveBeenCalled();
    });

    it('sets isCheckingName while in flight and resolves the duplicate verdict on response', () => {
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      expect(component.isCheckingName).toBe(true);

      settle(true);

      expect(component.isCheckingName).toBe(false);
      expect(component.isDuplicateName).toBe(true);
      // No origin on the response: legacy's "Focus" default.
      expect(component.duplicateMessage).toBe('ALPHA is an existing Focus name. Use another name.');
    });

    // AB#1794480: the noun names the definition that already owns the name, not this listing's mode.
    describe('duplicate wording follows the existing definition (AB#1794480)', () => {
      const blurAndSettle = (check: FocusCriteriaDefnCheckName): void => {
        component.nameControl.setValue('ALPHA');
        component.onNameBlur();
        duplicate$.next({ IsDuplicate: true, ...check });
      };

      it('says "Remote Data Entry" in Focus mode when an RDE definition owns the name', () => {
        component.isRDE = false;
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.PatientRelations });
        expect(component.duplicateMessage).toBe('ALPHA is an existing Remote Data Entry name. Use another name.');
      });

      it('says "Focus" in RDE mode when a Focus definition owns the name', () => {
        component.isRDE = true;
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.Focus });
        expect(component.duplicateMessage).toBe('ALPHA is an existing Focus name. Use another name.');
      });

      it('says "Medical Records QM" when a Medical Records definition owns the name', () => {
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.MedicalRecordsQM });
        expect(component.duplicateMessage).toBe('ALPHA is an existing Medical Records QM name. Use another name.');
      });

      it('adds "system " for a system definition', () => {
        blurAndSettle({ FocusOrigin: FocusDefnCriteriaOrigin.RiskRdeEmphealth, IsSystem: true });
        expect(component.duplicateMessage).toBe('ALPHA is an existing system Remote Data Entry name. Use another name.');
      });
    });

    it('clears the duplicate message when the response says not-a-duplicate', () => {
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      settle(false);
      expect(component.isDuplicateName).toBe(false);
      expect(component.duplicateMessage).toBe('');
    });

    it('tolerates a null response', () => {
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      duplicate$.next(null as unknown as { IsDuplicate: boolean });
      expect(component.isDuplicateName).toBe(false);
    });

    it('leaves isDuplicateName false and clears lastCheckedName on error, so a retry is possible', () => {
      formDefinitionService.isRdeFormExist.and.returnValue(throwError(() => new Error('boom')) as never);
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      expect(component.isCheckingName).toBe(false);
      expect(component.isDuplicateName).toBe(false);
      expect(component['lastCheckedName']).toBeNull();
    });

    it('replays a queued confirm once the check settles', () => {
      component.nameControl.setValue('ALPHA');
      component.onNameBlur();
      component.isCheckingName = true;
      component.confirm(); // queues, since isCheckingName is true at this point
      expect(component['confirmAfterCheck']).toBe(true);

      let emitted = false;
      component.confirmed.subscribe(() => (emitted = true));
      settle(false);

      expect(emitted).toBe(true);
      expect(component['confirmAfterCheck']).toBe(false);
    });
  });
});
