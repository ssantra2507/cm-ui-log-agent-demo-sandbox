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

  describe('default input values', () => {
    it('should have default array inputs', () => {
      expect(component.Contacts).toEqual([{}]);
      expect(component.Contracts).toEqual([{}]);
      expect(component.ServiceRegions).toEqual([{}]);
      expect(component.SupportServices).toEqual([{}]);
      expect(component.ServiceTypes).toEqual([{}]);
      expect(component.OtherName).toEqual([{}]);
      expect(component.Accreditation).toEqual([{}]);
    });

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
  });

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
  });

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
  });

  describe('close', () => {
    it('should call viewAgencyRef.hide()', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });
});
