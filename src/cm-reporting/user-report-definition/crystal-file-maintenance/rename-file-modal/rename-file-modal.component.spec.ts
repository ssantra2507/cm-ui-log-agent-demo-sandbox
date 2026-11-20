import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { RenameFileModalComponent } from './rename-file-modal.component';

describe('RenameFileModalComponent', () => {
  let component: RenameFileModalComponent;
  let fixture: ComponentFixture<RenameFileModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let emitted: string[];

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [RenameFileModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RenameFileModalComponent);
    component = fixture.componentInstance;
    component.modalData = { currentName: 'a.rpt' };
    emitted = [];
    component.confirmed.subscribe((name) => emitted.push(name));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /** Verifies the field opens on the current name, so a small edit does not mean retyping it. */
  it('should seed the field with the current name', () => {
    fixture.detectChanges();
    expect(component.nameControl.value).toBe('a.rpt');
  });

  /** Verifies the `?? ''` guard when the dialog is shown without initial state. */
  it('should seed an empty field when no data was handed in', () => {
    component.modalData = undefined as unknown as { currentName: string };
    fixture.detectChanges();

    expect(component.nameControl.value).toBe('');
  });

  /** Verifies the field is capped at the 256-character Cache storage limit (AB#1809493). */
  it('should cap the name at 256 characters', () => {
    expect(component.maxLength).toBe(256);
  });

  /** Verifies Confirm emits the trimmed name and closes. */
  it('should emit the trimmed name and hide on confirm', () => {
    fixture.detectChanges();
    component.nameControl.setValue('  renamed.rpt  ');

    component.confirm();

    expect(emitted).toEqual(['renamed.rpt']);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  describe('Required (AB#1807573)', () => {
    /** Verifies an untouched empty field shows no error — `Required` is on demand, not a greeting. */
    it('should not show Required before Confirm is clicked', () => {
      fixture.detectChanges();
      component.nameControl.setValue('');

      expect(component.validationMessage).toBe('');
    });

    /** Verifies a blank Confirm shows Required and keeps the dialog open without emitting. */
    it('should show Required and stay open when confirming a blank name', () => {
      fixture.detectChanges();
      component.nameControl.setValue('   ');

      component.confirm();

      expect(component.validationMessage).toBe('Required');
      expect(emitted).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    /** Verifies the Confirm button is never disabled — the click is how the user is told why. */
    it('should never disable the Confirm button', () => {
      component.nameControl.setValue('');
      fixture.detectChanges();

      const confirmButton: HTMLElement = fixture.nativeElement.querySelector('sympl-primary-button');
      expect(confirmButton.hasAttribute('disabled')).toBeFalse();
    });
  });

  describe('invalid characters (AB#1807573)', () => {
    /** Verifies the reported `~^\` input is named back to the user while typing. */
    it('should show the offending Cache characters live', () => {
      fixture.detectChanges();
      component.nameControl.setValue('~^\\');

      expect(component.validationMessage).toBe('Cannot contain ^, ~, or \\');
    });

    /** Verifies the Windows-reserved file-name characters are rejected too. */
    it('should reject Windows-reserved file-name characters', () => {
      fixture.detectChanges();
      component.nameControl.setValue('a/b:c');

      expect(component.validationMessage).toBe('Cannot contain / or :');
    });

    /** Verifies an invalid name never reaches the caller — no "Renamed successfully" toast. */
    it('should refuse to confirm a name with invalid characters', () => {
      fixture.detectChanges();
      component.nameControl.setValue('~^\\');

      component.confirm();

      expect(emitted).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    /** Verifies the inline error is rendered under the field. */
    it('should render the error under the field', () => {
      fixture.detectChanges();
      component.nameControl.setValue('bad~name');
      fixture.detectChanges();

      const error: HTMLElement = fixture.nativeElement.querySelector('.text-invalid[role="alert"]');
      expect(error?.textContent?.trim()).toBe('Cannot contain ~');
    });
  });

  /** Verifies a seeded name already past the limit cannot be confirmed (typing is hard-stopped by maxlength). */
  it('should refuse to confirm a name longer than 256 characters', () => {
    fixture.detectChanges();
    component.nameControl.setValue('a'.repeat(257));

    component.confirm();

    // The refusal is never silent: the over-length reason is shown under the field.
    expect(component.validationMessage).toBe('Cannot exceed 256 characters.');
    expect(emitted).toEqual([]);
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  /** Verifies a 256-character name is accepted. */
  it('should confirm a name of exactly 256 characters', () => {
    fixture.detectChanges();
    component.nameControl.setValue('a'.repeat(256));

    component.confirm();

    expect(emitted).toEqual(['a'.repeat(256)]);
  });

  /** Verifies Cancel/X hides without emitting — the caller must never rename on a dismissal (CF-008). */
  it('should hide without emitting on close', () => {
    fixture.detectChanges();

    component.close();

    expect(emitted).toEqual([]);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  /** Verifies the emitter is completed on teardown so a late subscriber cannot be left hanging. */
  it('should complete the emitter on destroy', () => {
    fixture.detectChanges();
    let completed = false;
    component.confirmed.subscribe({ complete: () => (completed = true) });

    fixture.destroy();

    expect(completed).toBeTrue();
  });
});
