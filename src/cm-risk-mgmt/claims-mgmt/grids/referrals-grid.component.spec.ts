import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { ClaimsReferralsGridComponent } from './referrals-grid.component';

describe('ClaimsReferralsGridComponent', () => {
  let component: ClaimsReferralsGridComponent;
  let fixture: ComponentFixture<ClaimsReferralsGridComponent>;
  let fb: UntypedFormBuilder;

  function buildReferralRow(deptName = ''): UntypedFormGroup {
    return fb.group({
      Date: [''],
      Person: [''],
      Reason: [''],
      RefDepartment: [{ OID: 0, Code: '', Name: deptName }],
      Action: [{ OID: 0, Code: '', Name: '' }],
      Disposition: [{ OID: 0, Code: '', Name: '' }],
      DateResponseExpected: [''],
      DateResponseReceived: [''],
      Comments: [''],
    });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ClaimsReferralsGridComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsReferralsGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default selectedIndex to -1 (no referral selected, detail panel hidden)', () => {
      expect(component.selectedIndex).toBe(-1);
    });

    it('should default detailExpanded to true', () => {
      expect(component.detailExpanded).toBeTrue();
    });
  });

  describe('asGroup', () => {
    it('should cast the row control through unchanged', () => {
      const row = buildReferralRow();
      expect(component.asGroup(row)).toBe(row);
    });
  });

  describe('selectRow', () => {
    // selecting a referral row reveals the 5-field dependent detail panel (Person, Response Expected/Date, Reason, Comments)
    it('should select the row and expand details when a different row is clicked', () => {
      component.detailExpanded = false;
      component.selectRow(3);
      expect(component.selectedIndex).toBe(3);
      expect(component.detailExpanded).toBeTrue();
    });

    // re-clicking the same row (index 0) collapses the selection back to -1
    it('should deselect when the currently-selected index (0) is clicked again', () => {
      component.selectedIndex = 0;
      component.selectRow(0);
      expect(component.selectedIndex).toBe(-1);
    });
  });

  describe('toggleDetail', () => {
    it('should collapse the expanded detail panel', () => {
      component.detailExpanded = true;
      component.toggleDetail();
      expect(component.detailExpanded).toBeFalse();
    });

    it('should expand the collapsed detail panel', () => {
      component.detailExpanded = false;
      component.toggleDetail();
      expect(component.detailExpanded).toBeTrue();
    });
  });

  describe('selectedDeptName getter', () => {
    it('should return an empty string when no row is selected', () => {
      component.selectedIndex = -1;
      expect(component.selectedDeptName).toBe('');
    });

    it('should return the selected row\'s Department Referred To name', () => {
      component.rows = fb.array([buildReferralRow('Risk Management')]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDeptName).toBe('Risk Management');
    });

    it('should return an empty string when the department name is falsy', () => {
      component.rows = fb.array([buildReferralRow('')]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDeptName).toBe('');
    });
  });

  describe('onRemoveRow', () => {
    beforeEach(() => {
      component.rows = fb.array([buildReferralRow('A'), buildReferralRow('B'), buildReferralRow('C')]) as UntypedFormArray;
    });

    it('should always emit the removed index via removeRow', () => {
      spyOn(component.removeRow, 'emit');
      component.onRemoveRow(1);
      expect(component.removeRow.emit).toHaveBeenCalledWith(1);
    });

    it('should clear the selection when the removed row was selected', () => {
      component.selectedIndex = 1;
      component.onRemoveRow(1);
      expect(component.selectedIndex).toBe(-1);
    });

    it('should decrement the selection when a row above the selected one is removed', () => {
      component.selectedIndex = 2;
      component.onRemoveRow(0);
      expect(component.selectedIndex).toBe(1);
    });

    it('should leave the selection unchanged when a row below the selected one is removed', () => {
      component.selectedIndex = 0;
      component.onRemoveRow(1);
      expect(component.selectedIndex).toBe(0);
    });
  });
});
