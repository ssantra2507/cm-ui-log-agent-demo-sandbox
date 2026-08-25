import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { ClaimsDictGridComponent } from './dict-grid.component';

describe('ClaimsDictGridComponent', () => {
  let component: ClaimsDictGridComponent;
  let fixture: ComponentFixture<ClaimsDictGridComponent>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClaimsDictGridComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsDictGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default columns to an empty array when not provided', () => {
      expect(component.columns).toEqual([]);
    });
  });

  describe('asGroup', () => {
    // verifies the row-cast helper used by the template to bind [formGroup] on each dictionary row
    it('should cast an UntypedFormGroup row control through unchanged', () => {
      const row = fb.group({ PlaintiffAttorney: [{ OID: 0, Code: '', Name: '' }] });
      expect(component.asGroup(row)).toBe(row);
    });

    it('should return the same reference for a null-ish control (no throw)', () => {
      expect(component.asGroup(null)).toBeNull();
    });
  });

  describe('@Output addRow / removeRow', () => {
    it('should expose addRow and removeRow as EventEmitters that can be subscribed to', () => {
      let addFired = false;
      let removedIndex: number | null = null;
      component.addRow.subscribe(() => (addFired = true));
      component.removeRow.subscribe((i: number) => (removedIndex = i));

      component.addRow.emit();
      component.removeRow.emit(3);

      expect(addFired).toBeTrue();
      expect(removedIndex).toBe(3);
    });
  });
});
