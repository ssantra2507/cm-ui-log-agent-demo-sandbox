import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NEVER, of, throwError } from 'rxjs';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';
import { ProfileDetailModalComponent } from './profile-detail-modal.component';

describe('ProfileDetailModalComponent', () => {
  let component: ProfileDetailModalComponent;
  let fixture: ComponentFixture<ProfileDetailModalComponent>;

  const modalRefMock = { hide: jasmine.createSpy('hide') };
  const profileServiceMock = {
    nameDuplicate: jasmine.createSpy('nameDuplicate').and.returnValue(of('')),
    codeDuplicate: jasmine.createSpy('codeDuplicate').and.returnValue(of('')),
  };

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    profileServiceMock.nameDuplicate.calls.reset();
    profileServiceMock.nameDuplicate.and.returnValue(of(''));
    profileServiceMock.codeDuplicate.calls.reset();
    profileServiceMock.codeDuplicate.and.returnValue(of(''));

    await TestBed.configureTestingModule({
      imports: [ProfileDetailModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: IndicatorProfileDefnService, useValue: profileServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileDetailModalComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------
  describe('initial state', () => {
    it('should default the public inputs and result', () => {
      expect(component.name).toBe('');
      expect(component.code).toBe('');
      expect(component.title).toBe('');
      expect(component.profileOID).toBe(0);
      expect(component.isInquiry).toBeFalse();
      expect(component.result).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // Header — "Indicator profile detail" as the plain headline, no pencil icon
  // ---------------------------------------------------------------------------
  describe('header', () => {
    it('should render "Indicator profile detail" with no pencil icon', () => {
      fixture.detectChanges();
      const header = fixture.debugElement.query(By.css('.modal-header'));
      expect(header.nativeElement.textContent).toContain('Indicator profile detail');
      expect(fixture.debugElement.query(By.css('.modal-header sympl-icon[name="si-pencil"]'))).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // ngOnInit
  // ---------------------------------------------------------------------------
  describe('ngOnInit', () => {
    // Patches the form from the modal's inputs (set before ngOnInit runs, same as Utilities.getModalOptions does).
    it('should patch the form from name/code/title', () => {
      component.name = 'Existing Profile';
      component.code = 'PROF-001';
      component.title = 'A title';
      component.ngOnInit();
      expect(component['form'].get('Name')?.value).toBe('Existing Profile');
      expect(component['form'].get('Code')?.value).toBe('PROF-001');
      expect(component['form'].get('ProfileTitle')?.value).toBe('A title');
    });

    // Inquiry mode disables the whole form.
    it('should disable the form when isInquiry is true', () => {
      component.isInquiry = true;
      component.ngOnInit();
      expect(component['form'].disabled).toBeTrue();
    });

    // Not inquiry — the form stays enabled.
    it('should leave the form enabled when isInquiry is false', () => {
      component.isInquiry = false;
      component.ngOnInit();
      expect(component['form'].disabled).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // showError / errorText
  // ---------------------------------------------------------------------------
  describe('showError / errorText', () => {
    it('should not show an error for a valid, non-empty Name', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Valid name');
      expect(component['showError']('Name')).toBeFalsy();
    });

    // The required error only surfaces once Apply has actually been attempted and failed — not merely on open
    // or on touch, so a user who opens the dialog and hasn't tried anything yet never sees "Required".
    it('should not show an error for an empty Name before Apply has been attempted', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['form'].get('Name')?.markAsTouched();
      expect(component['showError']('Name')).toBeFalsy();
    });

    it('should show an error for an empty (required) Name once submittedInvalid is set', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['submittedInvalid'] = true;
      expect(component['showError']('Name')).toBeTruthy();
      expect(component['errorText']('Name', 'Description')).not.toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // canApply (AB#1783026: Apply stays enabled regardless of field content — a deliberate deviation
  // from the UX prototype's disabled-until-filled button, confirmed with the user. Empty-field
  // refusal now happens inside onApply() itself, surfaced as an inline error instead of a disabled
  // button — see the "onApply — empty required fields" describe block below.)
  // ---------------------------------------------------------------------------
  describe('canApply', () => {
    // Inquiry mode is the only remaining reason Apply is refused.
    it('should return false when isInquiry is true', () => {
      component.isInquiry = true;
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Something');
      expect(component['canApply']()).toBeFalse();
    });

    it('should return true when Name and Code are both empty, as long as not inquiry', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['form'].get('Code')?.setValue('');
      expect(component['canApply']()).toBeTrue();
    });

    it('should return true when Name and Code both have content and not inquiry', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('A profile');
      component['form'].get('Code')?.setValue('PROF-01');
      expect(component['canApply']()).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // Code — required field
  // ---------------------------------------------------------------------------
  describe('Code required validation', () => {
    it('should mark Code invalid when empty', () => {
      component.ngOnInit();
      component['form'].get('Code')?.setValue('');
      expect(component['form'].get('Code')?.hasError('required')).toBeTrue();
    });

    it('should mark Code valid when a value is provided', () => {
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-01');
      expect(component['form'].get('Code')?.hasError('required')).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // onApply
  // ---------------------------------------------------------------------------
  describe('onApply', () => {
    // isInquiry — the one remaining canApply() refusal — blocks before touching the form.
    it('should do nothing when canApply is false (isInquiry)', () => {
      component.isInquiry = true;
      component.ngOnInit();
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // AB#1783026 follow-up: canApply() alone returns true whenever not isInquiry, so onApply() must
    // check checking()/duplicateWarning() itself too — not rely solely on the template's [disabled]
    // binding having already re-rendered by the time a click reaches this handler.
    it('should do nothing while checking() is true, even though canApply() is true', () => {
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['checking'].set(true);
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    it('should do nothing while duplicateWarning() is true, even though canApply() is true', () => {
      component.ngOnInit();
      component['duplicateWarning'].set(true);
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // Name trims valid but another control is invalid (e.g. ProfileTitle over max length) — blocks Apply.
    it('should block Apply, and only then set submittedInvalid, when the form is invalid after trimming Name', () => {
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Valid name');
      component['form'].get('ProfileTitle')?.setValue('x'.repeat(61));
      expect(component['submittedInvalid']).toBeFalse();
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
      expect(component['submittedInvalid']).toBeTrue();
    });

    // The name is unchanged from the modal's original `name` input — finish immediately, no duplicate check.
    it('should finish immediately without a duplicate check when the name is unchanged', () => {
      component.name = 'Existing Profile';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Existing Profile');
    });

    // The name matches a previously-accepted duplicate — finish immediately, no second check.
    it('should finish immediately when the name matches a previously-accepted duplicate', () => {
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Dup Name');
      component['acceptDuplicate'](); // accepts "Dup Name" and sets acceptedDuplicateName
      modalRefMock.hide.calls.reset();
      component['form'].get('Name')?.setValue('Dup Name');
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    // A genuinely new name runs the duplicate check; no duplicate found — finish.
    it('should finish when the duplicate check finds no duplicate', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of(''));
      component.name = 'Old name';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Brand New Name');
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).toHaveBeenCalledWith('Brand New Name', component.profileOID);
      expect(component['duplicateWarning']()).toBeFalse();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Brand New Name');
    });

    // A duplicate is found — warn, do not finish (result stays null, modal stays open).
    it('should set duplicateWarning and not finish when the duplicate check finds a match', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      component.name = 'Old name';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Taken Name');
      component['onApply']();
      expect(component['duplicateWarning']()).toBeTrue();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // The duplicate check is a warning, never a gate — if the call errors, finish anyway.
    it('should finish anyway when the duplicate check errors', () => {
      profileServiceMock.nameDuplicate.and.returnValue(throwError(() => new Error('network')));
      component.name = 'Old name';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Another Name');
      component['onApply']();
      expect(component['checking']()).toBeFalse();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Another Name');
    });
  });

  // ---------------------------------------------------------------------------
  // onApply — empty required fields (AB#1783026, Issue 3)
  // ---------------------------------------------------------------------------
  describe('onApply — empty required fields', () => {
    it('should not hide the modal and should surface inline errors when Name and Code are both empty', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['form'].get('Code')?.setValue('');
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
      expect(component['submittedInvalid']).toBeTrue();
      expect(component['showError']('Name')).toBeTruthy();
      expect(component['showError']('Code')).toBeTruthy();
    });

    it('should not call the duplicate-name check when Apply is clicked with an empty Name', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['form'].get('Code')?.setValue('PROF-01');
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // onCodeBlur / duplicateCodeValidator (AB#1783026, Issue 1 — a true inline validator, deliberately
  // not legacy's own Save-time popup + auto-restore)
  // ---------------------------------------------------------------------------
  describe('onCodeBlur', () => {
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should do nothing when Code is empty', () => {
      component.ngOnInit();
      component['form'].get('Code')?.setValue('', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should do nothing when Code matches the last-checked value (no re-check on a repeat blur)', () => {
      component.code = 'PROF-01';
      component.ngOnInit();
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should call codeDuplicate with the trimmed Code and profileOID', () => {
      component.profileOID = 42;
      component.ngOnInit();
      component['form'].get('Code')?.setValue('  PROF-99  ', { emitEvent: false });
      component['onCodeBlur']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-99', 42);
    });

    it('should set the duplicateCode error and show it when a duplicate is found', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeTrue();
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeTrue();
      expect(component['showError']('Code')).toBeTruthy();
      expect(component['errorText']('Code', 'Code')).toBe('Code already exists');
    });

    it('should not set the duplicateCode error when no duplicate is found', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of(''));
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeFalse();
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should clear a previously-flagged duplicate as soon as the value is edited away from it', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeTrue();

      component['form'].get('Code')?.setValue('PROF-100');
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should favor the user (treat as not-a-duplicate) when the check errors', () => {
      profileServiceMock.codeDuplicate.and.returnValue(throwError(() => new Error('network')));
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['codeDuplicateFound']()).toBeFalse();
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeFalse();
    });

    it('should block Apply (surfacing the inline error, not hiding the modal) while a duplicate Code is flagged', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // AB#1783026 follow-up: checking() is what onApply()'s own defense-in-depth guard relies on — it
    // must already be true the instant onCodeBlur() returns, synchronously, before the HTTP call
    // resolves (not only once the response lands), or a click reaching onApply() in that window would
    // not be blocked at all.
    it('should set checking() synchronously, before the duplicate-check call resolves', () => {
      profileServiceMock.codeDuplicate.and.returnValue(NEVER);
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onCodeBlur']();
      expect(component['checking']()).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // acceptDuplicate / rejectDuplicate
  // ---------------------------------------------------------------------------
  describe('acceptDuplicate', () => {
    // Yes keeps the duplicate name, clears the warning, and finishes (legacy's own default button).
    it('should accept the duplicate name, clear the warning, and finish', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Dup Name');
      component['duplicateWarning'].set(true);
      component['acceptDuplicate']();
      expect(component['duplicateWarning']()).toBeFalse();
      expect(component['acceptedDuplicateName']).toBe('Dup Name');
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Dup Name');
    });
  });

  describe('rejectDuplicate', () => {
    // No — restores the original name and clears the warning, staying in the dialog.
    it('should clear the warning and restore the original name', () => {
      component.name = 'Original Name';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Changed Name');
      component['duplicateWarning'].set(true);
      component['rejectDuplicate']();
      expect(component['duplicateWarning']()).toBeFalse();
      expect(component['form'].get('Name')?.value).toBe('Original Name');
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // close
  // ---------------------------------------------------------------------------
  describe('close', () => {
    it('should clear the result and hide the modal', () => {
      component.result = { name: 'x', code: '', title: '' };
      component['close']();
      expect(component.result).toBeNull();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // finish — the result the dialog hands back (no Copy From here; that's the inline header's own pick)
  // ---------------------------------------------------------------------------
  describe('finish', () => {
    // The edited Code is carried back in the result, same as Name/Title.
    it('should include the edited Code in the result', () => {
      component.name = 'Existing Profile';
      component.code = 'PROF-001';
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-999');
      component['onApply']();
      expect(component.result?.code).toBe('PROF-999');
    });
  });

  // ---------------------------------------------------------------------------
  // codeEditable — Code is editable except while inquiry (no Copy From lock: this modal doesn't offer one).
  // ---------------------------------------------------------------------------
  describe('codeEditable', () => {
    it('should be editable by default (not inquiry)', () => {
      component.name = 'Existing Profile';
      component.isInquiry = false;
      component.ngOnInit();
      expect(component['codeEditable']()).toBeTrue();
    });

    it('should be locked while the modal is in inquiry mode', () => {
      component.name = 'Existing Profile';
      component.isInquiry = true;
      component.ngOnInit();
      expect(component['codeEditable']()).toBeFalse();
    });
  });
});
