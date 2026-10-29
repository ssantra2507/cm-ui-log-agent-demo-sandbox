import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionPayersTabComponent } from './payers-tab.component';
import { PayerAccessColumnKey } from './payer-access-grid/payer-access-grid.component';

const buildForm = () =>
  new UntypedFormGroup({
    EntryOIDs: new UntypedFormControl([1]),
    InquiryOIDs: new UntypedFormControl([2]),
    AllEntry: new UntypedFormControl(false),
    AllInquiry: new UntypedFormControl(true),
  });

describe('UserDefinitionPayersTabComponent', () => {
  let component: UserDefinitionPayersTabComponent;
  let fixture: ComponentFixture<UserDefinitionPayersTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionPayersTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionPayersTabComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
  });

  describe('INPUT SETTERS', () => {
    // payers setter populates the signal, defaulting null to []
    it('should populate payerItems from the payers setter, defaulting null to []', () => {
      component.payers = [{ OID: 1, Name: 'Payer A', Code: '' }] as any;
      expect((component as any).payerItems()).toHaveSize(1);
      component.payers = null as any;
      expect((component as any).payerItems()).toEqual([]);
    });

    // refreshTrigger only bumps revision for a positive value
    it('should bump the revision signal only when refreshTrigger is positive', () => {
      const before = (component as any).revision();
      component.refreshTrigger = 0;
      expect((component as any).revision()).toBe(before);
      component.refreshTrigger = 7;
      expect((component as any).revision()).toBe(7);
    });
  });

  describe('selection / allFlags computed', () => {
    // reads the two OID controls into the keyed selection map
    it('should project the two OID controls into the selection map', () => {
      expect(component['selection']()).toEqual({
        [PayerAccessColumnKey.Entry]: [1],
        [PayerAccessColumnKey.Inquiry]: [2],
      });
    });

    // reads the two All* flags into the keyed flags map
    it('should project the two All* flags into the allFlags map', () => {
      expect(component['allFlags']()).toEqual({
        [PayerAccessColumnKey.Entry]: false,
        [PayerAccessColumnKey.Inquiry]: true,
      });
    });

    // missing form falls back to [] / false rather than throwing
    it('should fall back to [] and false when the form is missing', () => {
      component.theForm = undefined as any;
      expect(component['selection']()).toEqual({
        [PayerAccessColumnKey.Entry]: [],
        [PayerAccessColumnKey.Inquiry]: [],
      });
      expect(component['allFlags']()).toEqual({
        [PayerAccessColumnKey.Entry]: false,
        [PayerAccessColumnKey.Inquiry]: false,
      });
    });
  });

  describe('onAccessChange', () => {
    // writes every column's selection and flag back onto the form and marks them dirty
    it('should write every selection and flag back onto the form and mark them dirty', () => {
      component['onAccessChange']({
        selection: {
          [PayerAccessColumnKey.Entry]: [10],
          [PayerAccessColumnKey.Inquiry]: [20],
        },
        allFlags: {
          [PayerAccessColumnKey.Entry]: true,
          [PayerAccessColumnKey.Inquiry]: false,
        },
      });

      expect(component.theForm.get('EntryOIDs').value).toEqual([10]);
      expect(component.theForm.get('EntryOIDs').dirty).toBeTrue();
      expect(component.theForm.get('InquiryOIDs').value).toEqual([20]);
      expect(component.theForm.get('AllEntry').value).toBeTrue();
      expect(component.theForm.get('AllInquiry').value).toBeFalse();
    });

    // a missing control is skipped without throwing
    it('should skip a control that does not exist on the form', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() =>
        component['onAccessChange']({
          selection: { [PayerAccessColumnKey.Entry]: [1] } as any,
          allFlags: {} as any,
        })
      ).not.toThrow();
    });

    // an undefined value is skipped rather than clobbering the control with undefined
    it('should skip writing when the incoming value is undefined', () => {
      component['onAccessChange']({
        selection: { [PayerAccessColumnKey.Entry]: undefined } as any,
        allFlags: {} as any,
      });
      expect(component.theForm.get('EntryOIDs').value).toEqual([1]);
      expect(component.theForm.get('EntryOIDs').dirty).toBeFalse();
    });
  });
});
