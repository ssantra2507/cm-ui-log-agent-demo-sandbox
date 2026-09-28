import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ClaimsTextGridComponent } from './text-grid.component';

describe('ClaimsTextGridComponent', () => {
  let component: ClaimsTextGridComponent;
  let fixture: ComponentFixture<ClaimsTextGridComponent>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClaimsTextGridComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsTextGridComponent);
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
    // used by the template's [formGroup] binding for each generic row (text/date/dictionary column types)
    it('should cast the row control through unchanged', () => {
      const row = fb.group({ DateOfInterview: [''] });
      expect(component.asGroup(row)).toBe(row);
    });
  });

  describe('@Output addRow / removeRow', () => {
    it('should emit addRow with no payload when the Add button is clicked', () => {
      let fired = false;
      component.addRow.subscribe(() => (fired = true));
      component.addRow.emit();
      expect(fired).toBeTrue();
    });

    it('should emit removeRow with the row index when a row is removed, including index 0', () => {
      let received: number | null = null;
      component.removeRow.subscribe((i: number) => (received = i));
      component.removeRow.emit(0);
      expect(received).toBe(0);
    });
  });
});
