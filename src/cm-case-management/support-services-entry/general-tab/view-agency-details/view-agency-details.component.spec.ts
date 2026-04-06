import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ViewAgencyDetailsComponent } from './view-agency-details.component';
import { BsModalRef } from 'ngx-bootstrap/modal';

describe('ViewAgencyDetailsComponent', () => {
  let component: ViewAgencyDetailsComponent;
  let fixture: ComponentFixture<ViewAgencyDetailsComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [ViewAgencyDetailsComponent],
      providers: [{ provide: BsModalRef, useValue: mockModalRef }],
    }).compileComponents();

    fixture = TestBed.createComponent(ViewAgencyDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE — array defaults ────────────────────────────────────────

  describe('default array input values', () => {
    it('should have default array inputs', () => {
      expect(component.Contacts).toEqual([{}]);
      expect(component.Contracts).toEqual([{}]);
      expect(component.ServiceRegions).toEqual([{}]);
      expect(component.SupportServices).toEqual([{}]);
      expect(component.ServiceTypes).toEqual([{}]);
      expect(component.OtherName).toEqual([{}]);
      expect(component.Accreditation).toEqual([{}]);
    });
  });

  // ─── INITIAL STATE — string/undefined defaults ──────────────────────────────

  describe('default undefined string inputs', () => {
    it('should have undefined string inputs by default', () => {
      expect(component.Name).toBeUndefined();
      expect(component.Phone).toBeUndefined();
      expect(component.Fax).toBeUndefined();
      expect(component.Addr1).toBeUndefined();
      expect(component.Addr2).toBeUndefined();
      expect(component.Addr3).toBeUndefined();
      expect(component.TotalBeds).toBeUndefined();
      expect(component.Code).toBeUndefined();
      expect(component.ExternalCode).toBeUndefined();
    });

    it('should have IndigentBeds undefined by default', () => {
      expect(component.IndigentBeds).toBeUndefined();
    });

    it('should have LastVisitBy undefined by default', () => {
      expect(component.LastVisitBy).toBeUndefined();
    });

    it('should have MedicareBeds undefined by default', () => {
      expect(component.MedicareBeds).toBeUndefined();
    });

    it('should have PrivateBeds undefined by default', () => {
      expect(component.PrivateBeds).toBeUndefined();
    });

    it('should have DateLastVisit undefined by default', () => {
      expect(component.DateLastVisit).toBeUndefined();
    });
  });

  // ─── INPUTS — accept assigned values ────────────────────────────────────────

  describe('INPUTS — accept assigned values', () => {
    it('should accept Name input', () => {
      component.Name = 'Test Agency';
      expect(component.Name).toBe('Test Agency');
    });

    it('should accept Phone input', () => {
      component.Phone = '555-1234';
      expect(component.Phone).toBe('555-1234');
    });

    it('should accept Fax input', () => {
      component.Fax = '555-5678';
      expect(component.Fax).toBe('555-5678');
    });

    it('should accept TotalBeds input', () => {
      component.TotalBeds = '100';
      expect(component.TotalBeds).toBe('100');
    });

    it('should accept IndigentBeds input', () => {
      component.IndigentBeds = '10';
      expect(component.IndigentBeds).toBe('10');
    });

    it('should accept LastVisitBy input', () => {
      component.LastVisitBy = 'Dr. Smith';
      expect(component.LastVisitBy).toBe('Dr. Smith');
    });

    it('should accept MedicareBeds input', () => {
      component.MedicareBeds = '20';
      expect(component.MedicareBeds).toBe('20');
    });

    it('should accept PrivateBeds input', () => {
      component.PrivateBeds = '30';
      expect(component.PrivateBeds).toBe('30');
    });

    it('should accept DateLastVisit input', () => {
      component.DateLastVisit = '2024-01-01';
      expect(component.DateLastVisit).toBe('2024-01-01');
    });

    it('should accept Contacts array input', () => {
      const contacts = [{ name: 'John' }];
      component.Contacts = contacts;
      expect(component.Contacts).toEqual(contacts);
    });

    it('should accept Contracts array input', () => {
      const contracts = [{ id: 1 }];
      component.Contracts = contracts;
      expect(component.Contracts).toEqual(contracts);
    });
  });

  // ─── expandAccordion ────────────────────────────────────────────────────────

  describe('expandAccordion', () => {
    it('should add detail to array when state is an array', () => {
      component.symplrAccordionState = [0];
      component.expandAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 1]);
    });

    it('should not add duplicate detail to array', () => {
      component.symplrAccordionState = [0, 1];
      component.expandAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 1]);
    });

    it('should set detail directly when state is not an array', () => {
      component.symplrAccordionState = 5 as any;
      component.expandAccordion({ detail: 3 } as CustomEvent);
      expect(component.symplrAccordionState).toBe(3);
    });

    it('should handle adding to empty array', () => {
      component.symplrAccordionState = [];
      component.expandAccordion({ detail: 0 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0]);
    });

    it('should set detail when state is undefined (non-array path)', () => {
      component.symplrAccordionState = undefined;
      component.expandAccordion({ detail: 2 } as CustomEvent);
      expect(component.symplrAccordionState).toBe(2);
    });

    it('should set detail when state is null (non-array path)', () => {
      component.symplrAccordionState = null;
      component.expandAccordion({ detail: 4 } as CustomEvent);
      expect(component.symplrAccordionState).toBe(4);
    });

    it('should add 0 to array when 0 is not already present', () => {
      component.symplrAccordionState = [1, 2];
      component.expandAccordion({ detail: 0 } as CustomEvent);
      expect(component.symplrAccordionState as number[]).toContain(0);
    });
  });

  // ─── collapseAccordion ──────────────────────────────────────────────────────

  describe('collapseAccordion', () => {
    it('should filter out the detail from array state', () => {
      component.symplrAccordionState = [0, 1, 2];
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 2]);
    });

    it('should return empty array when removing the only element', () => {
      component.symplrAccordionState = [1];
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([]);
    });

    it('should set state to null when state is not an array', () => {
      component.symplrAccordionState = 5 as any;
      component.collapseAccordion({ detail: 5 } as CustomEvent);
      expect(component.symplrAccordionState).toBeNull();
    });

    it('should return unchanged array when detail is not present', () => {
      component.symplrAccordionState = [0, 2];
      component.collapseAccordion({ detail: 99 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 2]);
    });

    it('should set state to null when state is undefined (non-array path)', () => {
      component.symplrAccordionState = undefined;
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toBeNull();
    });

    it('should handle collapsing 0 from array', () => {
      component.symplrAccordionState = [0, 1, 2];
      component.collapseAccordion({ detail: 0 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([1, 2]);
    });
  });

  // ─── close ──────────────────────────────────────────────────────────────────

  describe('close', () => {
    it('should call viewAgencyRef.hide()', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });

    it('should call hide exactly once', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });
  });
});
