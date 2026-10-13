import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';
import { ProfileDetailModalComponent } from './profile-detail-modal.component';

describe('ProfileDetailModalComponent', () => {
  let component: ProfileDetailModalComponent;
  let fixture: ComponentFixture<ProfileDetailModalComponent>;

  const modalRefMock = { hide: jasmine.createSpy('hide') };
  const profileServiceMock = {
    nameDuplicate: jasmine.createSpy('nameDuplicate').and.returnValue(of('')),
  };

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    profileServiceMock.nameDuplicate.calls.reset();
    profileServiceMock.nameDuplicate.and.returnValue(of(''));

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

    it('should show an error for an empty (required) Name', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['form'].get('Name')?.markAsTouched();
      expect(component['showError']('Name')).toBeTruthy();
      expect(component['errorText']('Name', 'Description')).not.toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // canApply
  // ---------------------------------------------------------------------------
  describe('canApply', () => {
    // Inquiry mode always refuses Apply, regardless of Name.
    it('should return false when isInquiry is true', () => {
      component.isInquiry = true;
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Something');
      expect(component['canApply']()).toBeFalse();
    });

    // Not inquiry, but Name is blank/whitespace — still refused (legacy's own mandatory-field rule).
    it('should return false when Name is empty or whitespace', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('   ');
      expect(component['canApply']()).toBeFalse();
    });

    // Not inquiry, Name has real content — Apply is allowed.
    it('should return true when Name has content and not inquiry', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('A profile');
      expect(component['canApply']()).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // onApply
  // ---------------------------------------------------------------------------
  describe('onApply', () => {
    // canApply() false (empty Name) — refused before touching the form.
    it('should do nothing when canApply is false', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('');
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // Name trims valid but another control is invalid (e.g. ProfileTitle over max length) — blocks Apply.
    it('should block Apply when the form is invalid after trimming Name', () => {
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Valid name');
      component['form'].get('ProfileTitle')?.setValue('x'.repeat(61));
      component['onApply']();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.result).toBeNull();
    });

    // The name is unchanged from the modal's original `name` input — finish immediately, no duplicate check.
    it('should finish immediately without a duplicate check when the name is unchanged', () => {
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['onApply']();
      expect(profileServiceMock.nameDuplicate).not.toHaveBeenCalled();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Existing Profile');
    });

    // The name matches a previously-accepted duplicate — finish immediately, no second check.
    it('should finish immediately when the name matches a previously-accepted duplicate', () => {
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
      component.ngOnInit();
      component['form'].get('Name')?.setValue('Another Name');
      component['onApply']();
      expect(component['checking']()).toBeFalse();
      expect(modalRefMock.hide).toHaveBeenCalled();
      expect(component.result?.name).toBe('Another Name');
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
      component.result = { name: 'x', code: '', title: '', copyFrom: null };
      component['close']();
      expect(component.result).toBeNull();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // finish — Copy From inclusion (via the public onApply/acceptDuplicate paths)
  // ---------------------------------------------------------------------------
  describe('finish (Copy From handling)', () => {
    // A picked Copy From term (real OID) is included in the result.
    it('should include copyFrom in the result when a real term was picked', () => {
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('CopyFrom')?.setValue({ OID: 42, Name: 'Source Profile', Code: 'PROF-042' });
      component['onApply']();
      expect(component.result?.copyFrom).toEqual({ OID: 42, Name: 'Source Profile', Code: 'PROF-042' });
    });

    // An empty/zero-OID Copy From resolves to null, not a half-filled object.
    it('should resolve copyFrom to null when no real term was picked', () => {
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('CopyFrom')?.setValue({ OID: 0, Name: '', Code: '' });
      component['onApply']();
      expect(component.result?.copyFrom).toBeNull();
    });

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
  // codeEditable — corrected 2026-10-12: Code is editable except while inquiry or a Copy From is picked.
  // ---------------------------------------------------------------------------
  describe('codeEditable', () => {
    it('should be editable by default (not inquiry, no Copy From picked)', () => {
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

    it('should be locked while a real Copy From term is picked', () => {
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('CopyFrom')?.setValue({ OID: 42, Name: 'Source Profile', Code: 'PROF-042' });
      expect(component['codeEditable']()).toBeFalse();
    });

    it('should be editable again once Copy From is cleared back to a zero-OID term', () => {
      component.name = 'Existing Profile';
      component.ngOnInit();
      component['form'].get('CopyFrom')?.setValue({ OID: 42, Name: 'Source Profile', Code: 'PROF-042' });
      component['form'].get('CopyFrom')?.setValue({ OID: 0, Name: '', Code: '' });
      expect(component['codeEditable']()).toBeTrue();
    });
  });
});
