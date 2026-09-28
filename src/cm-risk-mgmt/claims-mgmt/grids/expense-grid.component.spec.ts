import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { ClaimsExpenseGridComponent } from './expense-grid.component';

describe('ClaimsExpenseGridComponent', () => {
  let component: ClaimsExpenseGridComponent;
  let fixture: ComponentFixture<ClaimsExpenseGridComponent>;
  let fb: UntypedFormBuilder;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let modalRefStub: { content: { value?: string }; hide: jasmine.Spy };

  /** Simulates the user confirming the shared "Delete X?" modal (confirmDeleteRow resolves off
   *  modalService.onHide, reading `confirmed` from the modal ref's own content.value). */
  const confirmDelete = () => {
    modalRefStub.content = { value: 'OK' };
    modalServiceMock.onHide.next(null);
  };

  function buildDetailRow(amount: string): UntypedFormGroup {
    return fb.group({
      AmtExpendedItem: [amount],
      DateOfItem: [''],
      Comments: [''],
    });
  }

  function buildExpenseRow(itemName = '', details: string[] = []): UntypedFormGroup {
    return fb.group({
      Item: [{ OID: 0, Code: '', Name: itemName }],
      Source: [{ OID: 0, Code: '', Name: '' }],
      AmtExpended: fb.array(details.map((d) => buildDetailRow(d))),
    });
  }

  beforeEach(async () => {
    modalRefStub = { content: {}, hide: jasmine.createSpy('hide') };
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show'], { onHide: new Subject() });
    modalServiceMock.show.and.returnValue(modalRefStub as any);

    await TestBed.configureTestingModule({
      imports: [ClaimsExpenseGridComponent, ReactiveFormsModule],
      providers: [{ provide: BsModalService, useValue: modalServiceMock }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsExpenseGridComponent);
    component = fixture.componentInstance;
    // CmCoreModule imports ngx-bootstrap's ModalModule.forRoot(), which registers its own real
    // BsModalService and wins over the TestBed-level provider override above — assign the mock
    // directly onto the component instance so confirmDeleteRow actually talks to our spy.
    (component as any).modalService = modalServiceMock;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default selectedIndex to -1 (no expense row selected)', () => {
      expect(component.selectedIndex).toBe(-1);
    });

    it('should default detailExpanded to true (details panel starts expanded)', () => {
      expect(component.detailExpanded).toBeTrue();
    });
  });

  describe('asGroup', () => {
    it('should cast the row control through unchanged', () => {
      const row = buildExpenseRow();
      expect(component.asGroup(row)).toBe(row);
    });
  });

  describe('selectRow', () => {
    // selecting a new row shows its detail panel and force-expands it
    it('should select the row and force detailExpanded true when selecting a different row', () => {
      component.rows = fb.array([buildExpenseRow('A'), buildExpenseRow('B')]) as UntypedFormArray;
      component.detailExpanded = false;
      component.selectRow(1);
      expect(component.selectedIndex).toBe(1);
      expect(component.detailExpanded).toBeTrue();
    });

    // re-clicking the selected row (including row 0) collapses back to no selection
    it('should deselect when the currently-selected index (0) is clicked again', () => {
      component.selectedIndex = 0;
      component.selectRow(0);
      expect(component.selectedIndex).toBe(-1);
    });
  });

  describe('toggleDetail', () => {
    it('should flip detailExpanded from true to false', () => {
      component.detailExpanded = true;
      component.toggleDetail();
      expect(component.detailExpanded).toBeFalse();
    });

    it('should flip detailExpanded from false to true', () => {
      component.detailExpanded = false;
      component.toggleDetail();
      expect(component.detailExpanded).toBeTrue();
    });
  });

  describe('details', () => {
    it('should return the AmtExpended form array for the given expense row index', () => {
      component.rows = fb.array([buildExpenseRow('Travel', ['10.00'])]) as UntypedFormArray;
      const details = component.details(0);
      expect(details.length).toBe(1);
    });

    it('should return undefined when the row at that index does not exist', () => {
      component.rows = fb.array([]) as UntypedFormArray;
      expect(component.details(0)).toBeUndefined();
    });
  });

  describe('subtotal (computed total expense per row)', () => {
    // computed total mirrors legacy SumColumn roll-up across the detail rows for one expense item
    it('should sum all numeric AmtExpendedItem detail values for the row', () => {
      component.rows = fb.array([buildExpenseRow('Travel', ['10.00', '20.50'])]) as UntypedFormArray;
      expect(component.subtotal(0)).toBeCloseTo(30.5, 2);
    });

    it('should ignore non-numeric / empty detail values (return 0 for them)', () => {
      component.rows = fb.array([buildExpenseRow('Travel', ['abc', '', '5.00'])]) as UntypedFormArray;
      expect(component.subtotal(0)).toBeCloseTo(5, 2);
    });

    it('should strip thousands-separator commas before summing', () => {
      component.rows = fb.array([buildExpenseRow('Travel', ['1,000.00', '2,000.00'])]) as UntypedFormArray;
      expect(component.subtotal(0)).toBeCloseTo(3000, 2);
    });

    it('should return 0 when there are no detail rows', () => {
      component.rows = fb.array([buildExpenseRow('Travel', [])]) as UntypedFormArray;
      expect(component.subtotal(0)).toBe(0);
    });

    it('should return 0 when the detail array itself is undefined (row missing AmtExpended)', () => {
      component.rows = fb.array([fb.group({ Item: [{}], Source: [{}] })]) as UntypedFormArray;
      expect(component.subtotal(0)).toBe(0);
    });
  });

  describe('formatAmount', () => {
    it('should format with thousands separators and exactly two decimals', () => {
      expect(component.formatAmount(1234.5)).toBe('1,234.50');
    });

    it('should format zero as 0.00', () => {
      expect(component.formatAmount(0)).toBe('0.00');
    });
  });

  describe('selectedItemName getter', () => {
    it('should return an empty string when no row is selected', () => {
      component.selectedIndex = -1;
      expect(component.selectedItemName).toBe('');
    });

    it('should return the selected expense Item name when a row is selected', () => {
      component.rows = fb.array([buildExpenseRow('Legal Fees')]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedItemName).toBe('Legal Fees');
    });

    it('should return an empty string when the Item name is falsy', () => {
      component.rows = fb.array([buildExpenseRow('')]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedItemName).toBe('');
    });
  });

  describe('onRemoveRow', () => {
    beforeEach(() => {
      component.rows = fb.array([buildExpenseRow('A'), buildExpenseRow('B'), buildExpenseRow('C')]) as UntypedFormArray;
    });

    // onRemoveRow now confirms with the shared "Delete expense?" modal (parity w/ Certification /
    // AB#1710186) before emitting — confirmDeleteRow resolves off modalService.onHide.
    it('should always emit the removed index via removeRow once the delete is confirmed', () => {
      spyOn(component.removeRow, 'emit');
      component.onRemoveRow(2);
      confirmDelete();
      expect(component.removeRow.emit).toHaveBeenCalledWith(2);
    });

    it('should not emit when the delete is cancelled', () => {
      spyOn(component.removeRow, 'emit');
      modalRefStub.content = { value: 'Cancel' };
      component.onRemoveRow(2);
      modalServiceMock.onHide.next(null);
      expect(component.removeRow.emit).not.toHaveBeenCalled();
    });

    it('should clear the selection when the removed row was selected', () => {
      component.selectedIndex = 2;
      component.onRemoveRow(2);
      confirmDelete();
      expect(component.selectedIndex).toBe(-1);
    });

    it('should decrement the selection when a row above the selected one is removed', () => {
      component.selectedIndex = 2;
      component.onRemoveRow(0);
      confirmDelete();
      expect(component.selectedIndex).toBe(1);
    });

    it('should leave the selection unchanged when a row below the selected one is removed', () => {
      component.selectedIndex = 0;
      component.onRemoveRow(1);
      confirmDelete();
      expect(component.selectedIndex).toBe(0);
    });
  });
});
