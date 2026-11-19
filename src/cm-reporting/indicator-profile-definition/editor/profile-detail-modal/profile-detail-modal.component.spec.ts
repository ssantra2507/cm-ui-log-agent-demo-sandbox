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
    reserveCode: jasmine.createSpy('reserveCode').and.returnValue(of('AUTO1')),
    cancelReservedCode: jasmine.createSpy('cancelReservedCode').and.returnValue(of('')),
  };

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    profileServiceMock.reserveCode.calls.reset();
    profileServiceMock.reserveCode.and.returnValue(of('AUTO1'));
    profileServiceMock.cancelReservedCode.calls.reset();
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
  // The editor passes the Description limit: 50 normally, or an opened non-MIDAS profile's loaded name length.
  describe('Description max length (nameMaxLength)', () => {
    const longName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - ACA';

    it('should default to the 50-character limit', () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.ngOnInit();
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    // Too long: only cm-text's own "Cannot exceed N characters." — the popup's "Exceeds max length." is hidden.
    it('should show only one length message for an over-long Description (not "Exceeds max length.")', () => {
      component.name = `Copy of ${longName}`;
      component.code = 'C1';
      fixture.detectChanges();
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).not.toContain('Exceeds max length.');
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    it('should still show the popup\'s own message for a non-length error (Required)', () => {
      component.name = 'Valid';
      component.code = 'C1';
      fixture.detectChanges();
      component['form'].get('Name')?.setValue('');
      component['submittedInvalid'] = true;
      fixture.detectChanges();
      const errors = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.text-invalid')).map((e) =>
        e.textContent?.trim()
      );
      expect(errors.some((t) => !!t && t.length > 0)).toBeTrue();
    });

    it('should refuse Apply while a Duplicate name is over 50 characters', () => {
      component.name = `Copy of ${longName}`;
      component.code = 'C1';
      component.ngOnInit();
      component['onApply']();
      expect(component.result).toBeNull();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });

    it("should accept a long Description up to the passed limit (non-MIDAS: the loaded name's length)", () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.nameMaxLength = longName.length;
      component.ngOnInit();
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeFalse();
      expect(component['form'].get('Name')?.valid).toBeTrue();
      component['form'].get('Name')?.setValue(`${longName}x`);
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    it('should still require Description and reject illegal characters with a raised limit', () => {
      component.nameMaxLength = 93;
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      expect(component['form'].get('Name')?.hasError('required')).toBeTrue();
      component['form'].get('Name')?.setValue('a^b');
      expect(component['form'].get('Name')?.hasError('invalidCacheCharacters')).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // AB#1806448 — the ceiling only ever ratchets DOWN as the user edits an over-limit Description, and never
  // back up, not even to the original loaded length.
  // ---------------------------------------------------------------------------
  describe('Description max length ratchet', () => {
    const longName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - ACA';

    it('should lower nameMaxLength as the Description is shortened', () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.nameMaxLength = longName.length;
      component.ngOnInit();
      const shortened = longName.slice(0, -1);
      component['form'].get('Name')?.setValue(shortened);
      expect(component.nameMaxLength).toBe(shortened.length);
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeFalse();
    });

    it('should reject retyping back to the original length once lowered', () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.nameMaxLength = longName.length;
      component.ngOnInit();
      const name = component['form'].get('Name');
      name?.setValue(longName.slice(0, -1));
      name?.setValue(longName); // attempt to retype the deleted character
      expect(name?.hasError('maxlength')).toBeTrue();
    });

    it('should never ratchet below the 50-character floor', () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.nameMaxLength = longName.length;
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Short');
      expect(component.nameMaxLength).toBe(50);
      component['form'].get('Name')?.setValue('x'.repeat(50));
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeFalse();
      component['form'].get('Name')?.setValue('x'.repeat(51));
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    it('should be a no-op for a profile already at the 50-character limit', () => {
      component.name = 'A short name';
      component.code = 'PROF-001';
      component.nameMaxLength = 50;
      component.ngOnInit();
      component['form'].get('Name')?.setValue('A slightly longer but still valid profile name');
      expect(component.nameMaxLength).toBe(50);
      component['form'].get('Name')?.setValue('x'.repeat(51));
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeTrue();
    });

    it('should not fire on the initial patch from name/code/title (emitEvent: false)', () => {
      component.name = longName;
      component.code = 'DV-12-3-1';
      component.nameMaxLength = longName.length;
      component.ngOnInit();
      // If the initial patch had fired the ratchet, nameMaxLength would already be stuck at longName.length
      // regardless — the real signal is that the control is valid at the full loaded length, unmoved.
      expect(component['form'].get('Name')?.hasError('maxlength')).toBeFalse();
      expect(component.nameMaxLength).toBe(longName.length);
    });
  });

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

    // AB#1783026 follow-up: this modal opens with whatever Code the inline header currently holds —
    // which may already be a known duplicate the header's own check flagged. ngOnInit must run its own
    // fresh check immediately rather than trusting that incoming value as pre-verified, so the modal's
    // own inline error reflects the true status the instant it renders, not only after a later blur.
    it('should run a fresh duplicate check against the incoming Code immediately', () => {
      component.code = 'PROF-99';
      component.ngOnInit();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-99', component.profileOID);
    });

    it('should show the duplicate error immediately when the incoming Code is already a duplicate', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component.code = 'PROF-99';
      component.ngOnInit();
      expect(component['codeDuplicateFound']()).toBeTrue();
      expect(component['form'].get('Code')?.hasError('duplicateCode')).toBeTrue();
    });

    it('should not call codeDuplicate when the incoming Code is empty', () => {
      component.code = '';
      component.ngOnInit();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
    });

    it('should not call codeDuplicate when isInquiry is true', () => {
      component.code = 'PROF-99';
      component.isInquiry = true;
      component.ngOnInit();
      expect(profileServiceMock.codeDuplicate).not.toHaveBeenCalled();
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

    for (const field of ['Name', 'Code', 'ProfileTitle']) {
      it(`should show the special-character error on ${field} immediately, before Apply`, () => {
        component.ngOnInit();
        component['form'].get(field)?.setValue('a~b');
        expect(component['submittedInvalid']).toBeFalse();
        expect(component['showError'](field)).toBeTruthy();
        expect(component['errorText'](field, '')).toBe('Cannot contain ~');
      });
    }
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

    // onApply()'s own guard does not special-case an already-true duplicateWarning() — clicking Apply
    // while the "This term already exists" prompt is showing simply re-runs the name-duplicate check
    // fresh (the same check that set duplicateWarning() in the first place), same as any other Apply
    // click. It is that fresh result, not the pre-existing flag, that decides what happens next.
    it('should re-run the name duplicate check (not simply refuse) when Apply is clicked while duplicateWarning() is already true', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      component.name = 'Old name';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('A Valid Name');
      component['duplicateWarning'].set(true);
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).toHaveBeenCalledWith('A Valid Name', component.profileOID);
      expect(component['duplicateWarning']()).toBeTrue();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // If that fresh check no longer finds a duplicate (e.g. it was resolved some other way in the
    // meantime), Apply proceeds and finishes — duplicateWarning() being true a moment ago does not, by
    // itself, block anything once the check re-resolves clean.
    it('should proceed to finish when the re-run name duplicate check no longer finds a duplicate', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of(''));
      component.name = 'Old name';
      component.code = 'PROF-01';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('A Valid Name');
      component['duplicateWarning'].set(true);
      component['onApply']();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('A Valid Name');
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
      // AB#1783026 follow-up: ngOnInit() itself now runs one check against the incoming Code (see its
      // own describe block below) — that call is the first; this asserts a SECOND, repeat blur of the
      // same already-checked value does not trigger a second one.
      component.code = 'PROF-01';
      component.ngOnInit();
      profileServiceMock.codeDuplicate.calls.reset();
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

    // The exact scenario reported: a duplicate Code is typed and Apply is clicked directly, with NO
    // prior manual blur of the Code field. onApply's own explicit re-check (via onCodeBlur's callback)
    // must still catch it — relying on a blur having already run is exactly the bug this closes.
    it('should block Apply on a duplicate Code even when onCodeBlur never ran first', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of('Some Other Profile'));
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-99', { emitEvent: false });
      component['onApply']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-99', component.profileOID);
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
      expect(component['submittedInvalid']).toBeTrue();
    });

    // The positive counterpart: a valid, non-duplicate Code typed with no prior blur still lets Apply
    // succeed — onApply's own re-check must not block a value that was simply never checked yet.
    it('should succeed on a non-duplicate Code even when onCodeBlur never ran first', () => {
      profileServiceMock.codeDuplicate.and.returnValue(of(''));
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('Code')?.setValue('PROF-UNIQUE', { emitEvent: false });
      component['onApply']();
      expect(profileServiceMock.codeDuplicate).toHaveBeenCalledWith('PROF-UNIQUE', component.profileOID);
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.code).toBe('PROF-UNIQUE');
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
    // No — clears the Description and the warning, staying in the dialog.
    it('should clear the warning and empty the Description', () => {
      component.name = 'Original Name';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Changed Name');
      component['duplicateWarning'].set(true);
      component['rejectDuplicate']();
      expect(component['duplicateWarning']()).toBeFalse();
      expect(component['form'].get('Name')?.value).toBe('');
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });

    it('should clear the Description after a duplicate is flagged on Apply and No is clicked', () => {
      profileServiceMock.nameDuplicate.and.returnValue(of('PROF-099'));
      component.name = 'Original Name';
      component.code = 'C1';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Taken Name');
      component['onApply']();
      expect(component['duplicateWarning']()).toBeTrue();
      component['rejectDuplicate']();
      expect(component['form'].get('Name')?.value).toBe('');
      expect(component.result).toBeNull();
    });

    it('should block Apply with Required once the Description was cleared by No', () => {
      component.code = 'C1';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Taken Name');
      component['duplicateWarning'].set(true);
      component['rejectDuplicate']();
      component['onApply']();
      expect(component.result).toBeNull();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component['showError']('Name')).toBeTruthy();
      expect(component['errorText']('Name', '')).toBe('Required');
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

  // ---------------------------------------------------------------------------
  // onNameBlur — Code auto-assign on Description tab-out
  // ---------------------------------------------------------------------------
  describe('onNameBlur', () => {
    it('should auto-assign a Code when Description is filled and Code is empty', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      expect(profileServiceMock.reserveCode).toHaveBeenCalledTimes(1);
      expect(component['form'].get('Code')?.value).toBe('AUTO1');
    });

    it('should not reserve when Code already has a value', () => {
      component.code = 'MINE';
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      expect(profileServiceMock.reserveCode).not.toHaveBeenCalled();
    });

    it('should not reserve when Description is blank or in inquiry mode', () => {
      component.ngOnInit();
      component['onNameBlur']();
      component.isInquiry = true;
      component['form'].get('Name')?.setValue('x');
      component['onNameBlur']();
      expect(profileServiceMock.reserveCode).not.toHaveBeenCalled();
    });

    it('should hand the reservation back to the editor on Apply', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      component['finish']('New profile');
      expect(component.result?.code).toBe('AUTO1');
      expect(component.result?.reservedCode).toBe('AUTO1');
      expect(profileServiceMock.cancelReservedCode).not.toHaveBeenCalled();
    });

    it('should release the reservation when Code was edited away before Apply', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      component['form'].get('Code')?.setValue('OTHER');
      component['finish']('New profile');
      expect(component.result?.reservedCode).toBeUndefined();
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledWith('AUTO1');
    });

    it('should release the reservation on Cancel', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      component['close']();
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledWith('AUTO1');
      expect(component.result).toBeNull();
    });

    it('should release an unused reservation when the dialog is destroyed (Esc / backdrop)', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      component.ngOnDestroy();
      expect(profileServiceMock.cancelReservedCode).toHaveBeenCalledOnceWith('AUTO1');
    });

    it('should not release on destroy once the reservation was handed back on Apply', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('New profile');
      component['onNameBlur']();
      component['finish']('New profile');
      component.ngOnDestroy();
      expect(profileServiceMock.cancelReservedCode).not.toHaveBeenCalled();
    });
  });
});
