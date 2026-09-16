import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { constantFocusDefinition } from 'src/cm-core/classes/constant';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { DuplicateFocusStudyModalComponent } from './duplicate-focus-study-modal.component';

describe('DuplicateFocusStudyModalComponent', () => {
  let component: DuplicateFocusStudyModalComponent;
  let fixture: ComponentFixture<DuplicateFocusStudyModalComponent>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let duplicate$: Subject<{ IsDuplicate: boolean }>;

  beforeEach(async () => {
    duplicate$ = new Subject<{ IsDuplicate: boolean }>();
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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DuplicateFocusStudyModalComponent);
    component = fixture.componentInstance;
  });

  const settle = (isDuplicate = false): void => {
    duplicate$.next({ IsDuplicate: isDuplicate });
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
      it('reports required first, ahead of length or duplicate', () => {
        component.nameControl.setValue('');
        expect(component.validationMessage).toBe('Name is required.');
      });

      it('reports the length message once the name exceeds the cap', () => {
        component.nameControl.setValue('A'.repeat(component.maxLength + 1));
        expect(component.validationMessage).toBe(`Name must be ${component.maxLength} characters or fewer.`);
      });

      it('reports the duplicate message only when flagged, and empty otherwise', () => {
        component.nameControl.setValue('ALPHA');
        component.isDuplicateName = false;
        expect(component.validationMessage).toBe('');
        component.isDuplicateName = true;
        component.duplicateMessage = 'ALPHA is duplicate';
        expect(component.validationMessage).toBe('ALPHA is duplicate');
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
      expect(component.duplicateMessage).toBe(`ALPHA ${constantFocusDefinition.duplicateFocusDefinitionEntryMsg}`);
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
