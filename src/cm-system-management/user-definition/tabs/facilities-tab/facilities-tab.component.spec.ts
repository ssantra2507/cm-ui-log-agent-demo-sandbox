import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionFacilitiesTabComponent } from './facilities-tab.component';
import { FacilityAccessColumnKey } from './facility-access-grid/facility-access-grid.component';

const buildForm = () =>
  new UntypedFormGroup({
    EntryOIDs: new UntypedFormControl([1]),
    InquiryOIDs: new UntypedFormControl([2]),
    ReportingOIDs: new UntypedFormControl([3]),
    AllEntry: new UntypedFormControl(false),
    AllInquiry: new UntypedFormControl(false),
    AllReporting: new UntypedFormControl(true),
  });

describe('UserDefinitionFacilitiesTabComponent', () => {
  let component: UserDefinitionFacilitiesTabComponent;
  let fixture: ComponentFixture<UserDefinitionFacilitiesTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionFacilitiesTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionFacilitiesTabComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
  });

  describe('INPUT SETTERS', () => {
    // facilities setter populates the signal, defaulting null to []
    it('should populate facilityItems from the facilities setter, defaulting null to []', () => {
      component.facilities = [{ OID: 1, Name: 'Facility A', Code: '' }] as any;
      expect((component as any).facilityItems()).toHaveSize(1);
      component.facilities = null as any;
      expect((component as any).facilityItems()).toEqual([]);
    });

    // refreshTrigger only bumps revision for a positive value
    it('should bump the revision signal only when refreshTrigger is positive', () => {
      const before = (component as any).revision();
      component.refreshTrigger = 0;
      expect((component as any).revision()).toBe(before);
      component.refreshTrigger = 5;
      expect((component as any).revision()).toBe(5);
    });
  });

  describe('selection / allFlags computed', () => {
    // reads the three OID controls into the keyed selection map
    it('should project the three OID controls into the selection map', () => {
      expect(component['selection']()).toEqual({
        [FacilityAccessColumnKey.Entry]: [1],
        [FacilityAccessColumnKey.Inquiry]: [2],
        [FacilityAccessColumnKey.Reporting]: [3],
      });
    });

    // reads the three All* flags into the keyed flags map
    it('should project the three All* flags into the allFlags map', () => {
      expect(component['allFlags']()).toEqual({
        [FacilityAccessColumnKey.Entry]: false,
        [FacilityAccessColumnKey.Inquiry]: false,
        [FacilityAccessColumnKey.Reporting]: true,
      });
    });

    // missing form / controls fall back to [] / false rather than throwing
    it('should fall back to [] and false when the form or its controls are missing', () => {
      component.theForm = undefined as any;
      expect(component['selection']()).toEqual({
        [FacilityAccessColumnKey.Entry]: [],
        [FacilityAccessColumnKey.Inquiry]: [],
        [FacilityAccessColumnKey.Reporting]: [],
      });
      expect(component['allFlags']()).toEqual({
        [FacilityAccessColumnKey.Entry]: false,
        [FacilityAccessColumnKey.Inquiry]: false,
        [FacilityAccessColumnKey.Reporting]: false,
      });
    });
  });

  describe('onAccessChange', () => {
    // writes every column's selection and flag back onto the form and bumps revision
    it('should write every selection and flag back onto the form and mark them dirty', () => {
      component['onAccessChange']({
        selection: {
          [FacilityAccessColumnKey.Entry]: [10],
          [FacilityAccessColumnKey.Inquiry]: [20],
          [FacilityAccessColumnKey.Reporting]: [30],
        },
        allFlags: {
          [FacilityAccessColumnKey.Entry]: true,
          [FacilityAccessColumnKey.Inquiry]: false,
          [FacilityAccessColumnKey.Reporting]: true,
        },
      });

      expect(component.theForm.get('EntryOIDs').value).toEqual([10]);
      expect(component.theForm.get('EntryOIDs').dirty).toBeTrue();
      expect(component.theForm.get('InquiryOIDs').value).toEqual([20]);
      expect(component.theForm.get('ReportingOIDs').value).toEqual([30]);
      expect(component.theForm.get('AllEntry').value).toBeTrue();
      expect(component.theForm.get('AllInquiry').value).toBeFalse();
      expect(component.theForm.get('AllReporting').value).toBeTrue();
    });

    // a missing control is skipped without throwing
    it('should skip a control that does not exist on the form', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() =>
        component['onAccessChange']({
          selection: { [FacilityAccessColumnKey.Entry]: [1] } as any,
          allFlags: {} as any,
        })
      ).not.toThrow();
    });

    // an undefined value is skipped rather than clobbering the control with undefined
    it('should skip writing when the incoming value is undefined', () => {
      component['onAccessChange']({
        selection: { [FacilityAccessColumnKey.Entry]: undefined } as any,
        allFlags: {} as any,
      });
      expect(component.theForm.get('EntryOIDs').value).toEqual([1]);
      expect(component.theForm.get('EntryOIDs').dirty).toBeFalse();
    });
  });
});
