import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { RenameFileModalComponent } from './rename-file-modal.component';

describe('RenameFileModalComponent', () => {
  let component: RenameFileModalComponent;
  let fixture: ComponentFixture<RenameFileModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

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
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /** Verifies the field opens on the current name, so a small edit does not mean retyping it. */
  it('should seed the field with the current name', () => {
    fixture.detectChanges();
    expect(component.newName).toBe('a.rpt');
  });

  /** Verifies the `?? ''` guard when the dialog is shown without initial state. */
  it('should seed an empty field when no data was handed in', () => {
    component.modalData = undefined as unknown as { currentName: string };
    fixture.detectChanges();

    expect(component.newName).toBe('');
  });

  /** Verifies Confirm stays gated on a non-blank name — whitespace is not a file name. */
  it('should not allow confirming a blank name', () => {
    fixture.detectChanges();
    component.newName = '   ';

    expect(component.canConfirm).toBeFalse();
  });

  /** Verifies Confirm emits the trimmed name and closes. */
  it('should emit the trimmed name and hide on confirm', () => {
    fixture.detectChanges();
    const emitted: string[] = [];
    component.confirmed.subscribe((name) => emitted.push(name));

    component.newName = '  renamed.rpt  ';
    component.confirm();

    expect(emitted).toEqual(['renamed.rpt']);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  /** Verifies a blank confirm is inert — nothing emitted, dialog stays open. */
  it('should do nothing when confirm runs on a blank name', () => {
    fixture.detectChanges();
    const emitted: string[] = [];
    component.confirmed.subscribe((name) => emitted.push(name));

    component.newName = '';
    component.confirm();

    expect(emitted).toEqual([]);
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  /** Verifies Cancel/X hides without emitting — the caller must never rename on a dismissal (CF-008). */
  it('should hide without emitting on close', () => {
    fixture.detectChanges();
    const emitted: string[] = [];
    component.confirmed.subscribe((name) => emitted.push(name));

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
