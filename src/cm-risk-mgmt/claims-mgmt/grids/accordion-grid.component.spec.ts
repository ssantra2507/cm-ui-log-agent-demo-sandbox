import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { ClaimsAccordionGridComponent } from './accordion-grid.component';

describe('ClaimsAccordionGridComponent', () => {
  let component: ClaimsAccordionGridComponent;
  let fixture: ComponentFixture<ClaimsAccordionGridComponent>;
  let fb: UntypedFormBuilder;
  let modalService: { show: jasmine.Spy; onHide: Subject<unknown> };
  let modalRefStub: { content: { value?: string }; hide: jasmine.Spy };

  /** Simulates the user confirming the shared "Delete X?" modal (confirmDeleteRow resolves off
   *  modalService.onHide, reading `confirmed` from the modal ref's own content.value). */
  const confirmDelete = () => {
    modalRefStub.content = { value: 'OK' };
    modalService.onHide.next(null);
  };

  /** A row with a mandatory `Person` control, so a blank value makes the row invalid immediately —
   *  the real Claims → Interviews shape (`PersonInterviewed: Validators.required`). */
  function buildRow(person = 'Someone'): UntypedFormGroup {
    return fb.group({ Person: [person, Validators.required], Notes: [''] });
  }

  beforeEach(async () => {
    modalRefStub = { content: {}, hide: jasmine.createSpy('hide') };
    modalService = { show: jasmine.createSpy('show').and.returnValue(modalRefStub as any), onHide: new Subject() };

    await TestBed.configureTestingModule({
      imports: [ClaimsAccordionGridComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsAccordionGridComponent);
    component = fixture.componentInstance;
    // CmCoreModule imports ngx-bootstrap's ModalModule.forRoot(), which registers its own real
    // BsModalService and wins over a TestBed-level provider override — assign the mock directly.
    (component as any).modalService = modalService;
    component.rows = fb.array([]);
    component.isInquiry = false;
    component.columns = [{ prop: 'Person', name: 'Person', type: 'text', required: true }];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default expandedIndex to -1 (all rows collapsed)', () => {
      expect(component.expandedIndex).toBe(-1);
    });

    it('should default blockedRowErrors to false so required messages stay gated until a block', () => {
      expect(component.blockedRowErrors).toBeFalse();
    });
  });

  describe('gridInvalid', () => {
    it('should be false for an empty grid', () => {
      expect(component.gridInvalid).toBeFalse();
    });

    it('should be false when every row is valid', () => {
      component.rows.push(buildRow());
      component.rows.push(buildRow());

      expect(component.gridInvalid).toBeFalse();
    });

    it('should be true when any row is invalid, even a collapsed one', () => {
      component.rows.push(buildRow());
      component.rows.push(buildRow(''));

      expect(component.gridInvalid).toBeTrue();
    });
  });

  describe('expandedRow / expandedRowInvalid', () => {
    it('should report no expanded row while everything is collapsed', () => {
      component.rows.push(buildRow(''));

      expect(component.expandedRow).toBeNull();
      expect(component.expandedRowInvalid).toBeFalse();
    });

    it('should report the open row as invalid when it holds bad data', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      expect(component.expandedRowInvalid).toBeTrue();
    });
  });

  describe('hasHiddenInvalidRow', () => {
    it('should be true when the grid is invalid and no editor is open (row loaded invalid)', () => {
      component.rows.push(buildRow(''));

      expect(component.hasHiddenInvalidRow).toBeTrue();
    });

    it('should be false once the offending row is open — the row itself explains the block', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      expect(component.hasHiddenInvalidRow).toBeFalse();
    });

    it('should be false when the grid is valid', () => {
      component.rows.push(buildRow());

      expect(component.hasHiddenInvalidRow).toBeFalse();
    });
  });

  describe('toggleRow', () => {
    it('should refuse to collapse an invalid open row', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      component.toggleRow(0);

      expect(component.expandedIndex).toBe(0);
    });

    it('should raise the shared "Unresolved errors" modal once when it blocks', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      component.toggleRow(0);

      expect(modalService.show).toHaveBeenCalledTimes(1);
    });

    it('should set blockedRowErrors and emit collapseAttempted when it blocks', () => {
      const emitted = jasmine.createSpy('collapseAttempted');
      component.collapseAttempted.subscribe(emitted);
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      component.toggleRow(0);

      expect(component.blockedRowErrors).toBeTrue();
      expect(emitted).toHaveBeenCalled();
    });

    it('should collapse a valid open row and clear blockedRowErrors', () => {
      component.rows.push(buildRow());
      component.expandedIndex = 0;
      component.blockedRowErrors = true;

      component.toggleRow(0);

      expect(component.expandedIndex).toBe(-1);
      expect(component.blockedRowErrors).toBeFalse();
    });

    it('should still expand a collapsed invalid row when nothing is open, so the offender is reachable', () => {
      component.rows.push(buildRow(''));

      component.toggleRow(0);

      expect(component.expandedIndex).toBe(0);
      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  describe('onAdd', () => {
    it('should refuse while any row in the grid is invalid', () => {
      component.rows.push(buildRow(''));
      const emitted = jasmine.createSpy('addRow');
      component.addRow.subscribe(emitted);

      component.onAdd();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should refuse in inquiry mode', () => {
      component.isInquiry = true;
      const emitted = jasmine.createSpy('addRow');
      component.addRow.subscribe(emitted);

      component.onAdd();

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should emit and open the new row when the grid is valid', () => {
      const emitted = jasmine.createSpy('addRow').and.callFake(() => component.rows.push(buildRow()));
      component.addRow.subscribe(emitted);

      component.onAdd();

      expect(emitted).toHaveBeenCalled();
      expect(component.expandedIndex).toBe(0);
    });
  });

  describe('onDuplicate', () => {
    it('should not emit for an invalid source row', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;
      const emitted = jasmine.createSpy('duplicateRow');
      component.duplicateRow.subscribe(emitted);

      component.onDuplicate(0);

      expect(emitted).not.toHaveBeenCalled();
    });

    it('should leave expandedIndex on the source row when the clone is refused', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;

      component.onDuplicate(0);

      expect(component.expandedIndex).toBe(0);
    });

    it('should emit and move the editor to the copy for a valid source row', () => {
      component.rows.push(buildRow());
      component.expandedIndex = 0;
      const emitted = jasmine.createSpy('duplicateRow');
      component.duplicateRow.subscribe(emitted);

      component.onDuplicate(0);

      expect(emitted).toHaveBeenCalledWith(0);
      expect(component.expandedIndex).toBe(1);
    });
  });

  describe('onRemove — the escape hatch', () => {
    it('should still emit for an invalid row once the delete is confirmed', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;
      const emitted = jasmine.createSpy('removeRow');
      component.removeRow.subscribe(emitted);

      component.onRemove(0);
      confirmDelete();

      expect(emitted).toHaveBeenCalledWith(0);
    });

    it('should clear blockedRowErrors and the expanded index once confirmed', () => {
      component.rows.push(buildRow(''));
      component.expandedIndex = 0;
      component.blockedRowErrors = true;

      component.onRemove(0);
      confirmDelete();

      expect(component.expandedIndex).toBe(-1);
      expect(component.blockedRowErrors).toBeFalse();
    });
  });

  describe('hasError / validationError force-surfacing', () => {
    it('should show a lone required error once blocked, without waiting for a save attempt', () => {
      const row = buildRow('');
      component.submittedInvalid = false;

      // toBeFalsy, not toBeFalse: Utilities.hasError falls off the end of its if-chain on the
      // hidden-lone-required path, so it returns undefined rather than false.
      expect(component.hasError(row.get('Person'))).toBeFalsy();

      component.blockedRowErrors = true;

      expect(component.hasError(row.get('Person'))).toBeTrue();
      expect(component.validationError(row.get('Person'), 'Person')).toBeTruthy();
    });
  });
});
