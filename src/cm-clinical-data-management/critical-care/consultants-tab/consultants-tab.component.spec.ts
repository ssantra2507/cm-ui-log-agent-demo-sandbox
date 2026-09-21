import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, CUSTOM_ELEMENTS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CriticalCareEvent } from 'src/cm-model/public-api';

import { ConsultantsTabComponent } from './consultants-tab.component';

// NOTE ON RENDERING: as with the General tab, the template is built entirely from cm-dictionarymultr
// (declared in CmCoreModule, standalone: false), so it cannot be rendered without dragging in the whole
// application DI graph. These tests target the component's TypeScript surface, which is where all of its
// logic lives. Recorded as a Remaining Gap.
describe('ConsultantsTabComponent (Critical Care — Tab 2)', () => {
  let component: ConsultantsTabComponent;
  let fixture: ComponentFixture<ConsultantsTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockUIControlService: jasmine.SpyObj<UIControlComponentService>;
  let fb: UntypedFormBuilder;

  /** The parent's two placeholder FormArrays for the single-term collections. */
  const buildForm = (): UntypedFormGroup =>
    fb.group({
      Consultants: fb.array([]),
      AdmissionReasons: fb.array([]),
    });

  /** A SimpleChanges payload naming theModel as changed, the way Angular delivers it. */
  const theModelChange = (current: unknown, previous: unknown = undefined): SimpleChanges => ({
    theModel: new SimpleChange(previous, current, previous === undefined),
  });

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockUIControlService = jasmine.createSpyObj('UIControlComponentService', ['setTemplateParams']);

    await TestBed.configureTestingModule({
      imports: [ConsultantsTabComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ConsultantsTabComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
  });

  // ===========================================================================
  // INITIAL STATE
  // ===========================================================================
  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // The snapshots must start as empty ARRAYS, not undefined — cm-dictionarymultr binds [parentArray]
    // to them before any theModel arrives.
    it('should initialise both parentArray snapshots to empty arrays', () => {
      expect(component.consultantsData).toEqual([]);
      expect(component.admissionReasonsData).toEqual([]);
    });

    it('should expose encounterOID as a bindable input', () => {
      component.encounterOID = 4242;
      expect(component.encounterOID).toBe(4242);
    });

    it('should inherit theForm, theModel, isInquiry and submittedInvalid from MidasTabComponent', () => {
      component.theModel = { OID: 7 } as CriticalCareEvent;
      component.isInquiry = true;
      component.submittedInvalid = true;
      expect(component.theForm).toBeTruthy();
      expect(component.theModel.OID).toBe(7);
      expect(component.isInquiry).toBeTrue();
      expect(component.submittedInvalid).toBeTrue();
    });
  });

  // ===========================================================================
  // ngOnChanges — the STABLE-SNAPSHOT contract
  //
  // A live form-value getter would return a NEW array reference on every change-detection cycle, making
  // cm-dictionarymultr's own ngOnChanges fire and rebuild the whole FormArray on every check. Refreshing
  // only when theModel itself changes is what prevents that.
  // ===========================================================================
  describe('ngOnChanges', () => {
    it('should refresh both snapshots from theModel when theModel changes', () => {
      component.theModel = {
        Consultants: [{ Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } }],
        AdmissionReasons: [{ Reason: { OID: 2, Code: 'B', Name: 'Sepsis' } }],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData.length).toBe(1);
      expect(component.admissionReasonsData.length).toBe(1);
      expect(component.consultantsData).toBe(component.theModel.Consultants as unknown[]);
      expect(component.admissionReasonsData).toBe(component.theModel.AdmissionReasons as unknown[]);
    });

    // The false branch of `if (changes.theModel)` — an unrelated input change must NOT re-snapshot,
    // or the reference churn the snapshots exist to prevent comes straight back.
    it('should leave both snapshots untouched when theModel is NOT among the changes', () => {
      const consultantsBefore = component.consultantsData;
      const reasonsBefore = component.admissionReasonsData;
      component.theModel = {
        Consultants: [{ Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } }],
        AdmissionReasons: [{ Reason: { OID: 2, Code: 'B', Name: 'Sepsis' } }],
      } as CriticalCareEvent;
      component.ngOnChanges({ isInquiry: new SimpleChange(false, true, false) });
      expect(component.consultantsData).toBe(consultantsBefore);
      expect(component.admissionReasonsData).toBe(reasonsBefore);
      expect(component.consultantsData.length).toBe(0);
    });

    it('should leave both snapshots untouched when the changes object is empty', () => {
      const consultantsBefore = component.consultantsData;
      component.ngOnChanges({});
      expect(component.consultantsData).toBe(consultantsBefore);
    });

    // ?? [] fallbacks — theModel null.
    it('should fall back to empty arrays when theModel is null', () => {
      component.theModel = null;
      component.ngOnChanges(theModelChange(null));
      expect(component.consultantsData).toEqual([]);
      expect(component.admissionReasonsData).toEqual([]);
    });

    it('should fall back to empty arrays when theModel is undefined', () => {
      component.theModel = undefined;
      component.ngOnChanges(theModelChange(undefined));
      expect(component.consultantsData).toEqual([]);
      expect(component.admissionReasonsData).toEqual([]);
    });

    it('should fall back to an empty array when only Consultants is missing', () => {
      component.theModel = {
        AdmissionReasons: [{ Reason: { OID: 2, Code: 'B', Name: 'Sepsis' } }],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData).toEqual([]);
      expect(component.admissionReasonsData.length).toBe(1);
    });

    it('should fall back to an empty array when only AdmissionReasons is missing', () => {
      component.theModel = {
        Consultants: [{ Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } }],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData.length).toBe(1);
      expect(component.admissionReasonsData).toEqual([]);
    });

    it('should fall back to empty arrays when both collections are explicitly null', () => {
      component.theModel = { Consultants: null, AdmissionReasons: null } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData).toEqual([]);
      expect(component.admissionReasonsData).toEqual([]);
    });

    it('should re-snapshot on a SECOND theModel change, replacing the earlier values', () => {
      component.theModel = {
        Consultants: [{ Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } }],
        AdmissionReasons: [],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData.length).toBe(1);

      component.theModel = {
        Consultants: [
          { Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } },
          { Consultant: { OID: 9, Code: 'C', Name: 'Dr C' } },
        ],
        AdmissionReasons: [],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData.length).toBe(2);
    });

    // CF-017 — the two panels sit in one template over one form. They must stay independent.
    it('should keep the two snapshots independent (CF-017)', () => {
      component.theModel = {
        Consultants: [{ Consultant: { OID: 1, Code: 'A', Name: 'Dr A' } }],
        AdmissionReasons: [
          { Reason: { OID: 2, Code: 'B', Name: 'Sepsis' } },
          { Reason: { OID: 3, Code: 'C', Name: 'Trauma' } },
        ],
      } as CriticalCareEvent;
      component.ngOnChanges(theModelChange(component.theModel));
      expect(component.consultantsData).not.toBe(component.admissionReasonsData);
      expect(component.consultantsData.length).toBe(1);
      expect(component.admissionReasonsData.length).toBe(2);
    });
  });

  // ===========================================================================
  // GETTERS
  // ===========================================================================
  describe('FormArray accessors', () => {
    it('should return the Consultants FormArray', () => {
      expect(component.consultants).toBe(component.theForm.get('Consultants') as UntypedFormArray);
    });

    it('should return the AdmissionReasons FormArray', () => {
      expect(component.admissionReasons).toBe(component.theForm.get('AdmissionReasons') as UntypedFormArray);
    });

    // CF-017 — a copy-pasted fgName would make the second panel silently overwrite the first, so the
    // two accessors must resolve to DIFFERENT controls.
    it('should resolve the two accessors to different FormArrays (CF-017)', () => {
      expect(component.consultants).not.toBe(component.admissionReasons);
    });

    it('should reflect rows pushed into the Consultants array', () => {
      component.consultants.push(fb.group({ Consultant: [{ OID: 1, Code: 'A', Name: 'Dr A' }] }));
      expect(component.consultants.length).toBe(1);
      expect(component.admissionReasons.length).toBe(0);
    });

    // cm-dictionarymultr REPLACES the placeholder control with its own UntypedFormArray, so the getter
    // must read through theForm each time rather than caching.
    it('should follow a REPLACED Consultants control rather than caching the original', () => {
      const replacement = new UntypedFormArray([fb.group({ Consultant: [{ OID: 5, Code: 'E', Name: 'Dr E' }] })]);
      component.theForm.setControl('Consultants', replacement);
      expect(component.consultants).toBe(replacement);
      expect(component.consultants.length).toBe(1);
    });

    // Optional-chaining guard: the getters run before the parent binds theForm.
    it('should return undefined rather than throwing when theForm is null', () => {
      component.theForm = null;
      expect(component.consultants).toBeUndefined();
      expect(component.admissionReasons).toBeUndefined();
    });

    it('should return null when theForm has no such control', () => {
      component.theForm = fb.group({ Unrelated: [''] });
      expect(component.consultants).toBeNull();
      expect(component.admissionReasons).toBeNull();
    });
  });

  // ===========================================================================
  // onListChanged — OnPush repaint
  // ===========================================================================
  describe('onListChanged', () => {
    // A multi-select from the lookup modal updates several rows at once; without markForCheck the new
    // rows do not paint until an unrelated event fires.
    it('should mark the OnPush view for check', () => {
      const cdRef = component['cdRef'] as ChangeDetectorRef;
      const spy = spyOn(cdRef, 'markForCheck');
      component.onListChanged();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should mark for check on every invocation', () => {
      const cdRef = component['cdRef'] as ChangeDetectorRef;
      const spy = spyOn(cdRef, 'markForCheck');
      component.onListChanged();
      component.onListChanged();
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('should not mutate either snapshot or FormArray', () => {
      const consultantsBefore = component.consultantsData;
      component.onListChanged();
      expect(component.consultantsData).toBe(consultantsBefore);
      expect(component.consultants.length).toBe(0);
    });
  });
});
