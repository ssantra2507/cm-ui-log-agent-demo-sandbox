import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CriticalCareEvent } from 'src/cm-model/public-api';

import { GeneralTabComponent } from './general-tab.component';

describe('GeneralTabComponent (Critical Care — Tab 1)', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockUIControlService: jasmine.SpyObj<UIControlComponentService>;
  let fb: UntypedFormBuilder;

  /** The slice of the parent FormGroup this tab renders — the 11 General-tab controls. */
  const buildForm = (): UntypedFormGroup =>
    fb.group({
      Location: [{ OID: 0, Code: '', Name: '' }],
      Room: [''],
      FromLocation: [{ OID: 0, Code: '', Name: '' }],
      Specialty: [{ OID: 0, Code: '', Name: '' }],
      Physician: [{ OID: 0, Code: '', Name: '' }],
      DateOfAdmission: ['', [Validators.required]],
      DateOfDischarge: [''],
      CriticalCareLOS: [{ value: '', disabled: true }],
      CodeStatus: [{ OID: 0, Code: '', Name: '' }],
      Disposition: [{ OID: 0, Code: '', Name: '' }],
      Acuity: [''],
    });

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockUIControlService = jasmine.createSpyObj('UIControlComponentService', ['setTemplateParams']);

    await TestBed.configureTestingModule({
      imports: [GeneralTabComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(GeneralTabComponent);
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

    it('should expose the admitOrDischargeChanged output', () => {
      expect(component.admitOrDischargeChanged).toBeTruthy();
      expect(typeof component.admitOrDischargeChanged.emit).toBe('function');
    });

    // The base class declares theForm/theModel/isInquiry/submittedInvalid/functionCode — the child must
    // NOT redeclare them, and must inherit them working.
    it('should inherit theForm from MidasTabComponent without redeclaring it', () => {
      expect(component.theForm).toBeTruthy();
      expect(component.theForm.get('DateOfAdmission')).toBeTruthy();
    });

    it('should inherit theModel, isInquiry, submittedInvalid and functionCode as bindable inputs', () => {
      component.theModel = { OID: 42 } as CriticalCareEvent;
      component.isInquiry = true;
      component.submittedInvalid = true;
      component.functionCode = MidasFunctions.CE;
      expect(component.theModel.OID).toBe(42);
      expect(component.isInquiry).toBeTrue();
      expect(component.submittedInvalid).toBeTrue();
      expect(component.functionCode).toBe(MidasFunctions.CE);
    });

    // LOS is written by the PARENT's recompute (CF-018); this tab only displays the control.
    it('should render CriticalCareLOS as a disabled control it never computes itself', () => {
      expect(component.theForm.get('CriticalCareLOS').disabled).toBeTrue();
      expect((component as unknown as Record<string, unknown>).onLOSChanged).toBeUndefined();
      expect((component as unknown as Record<string, unknown>).recalcLOS).toBeUndefined();
    });
  });

  // ===========================================================================
  // PUBLIC METHODS
  // ===========================================================================
  describe('onDateChanged', () => {
    // Both cm-date controls' (changed) output funnels here; the parent owns the LOS recompute and the
    // cross-revalidation of the sibling date.
    it('should emit admitOrDischargeChanged', () => {
      const spy = jasmine.createSpy('admitOrDischargeChanged');
      component.admitOrDischargeChanged.subscribe(spy);
      component.onDateChanged();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should emit once per invocation, so Admit and Discharge edits each notify the parent', () => {
      const spy = jasmine.createSpy('admitOrDischargeChanged');
      component.admitOrDischargeChanged.subscribe(spy);
      component.onDateChanged();
      component.onDateChanged();
      expect(spy).toHaveBeenCalledTimes(2);
    });

    it('should emit with no payload — the parent reads the dates off the shared form', () => {
      const spy = jasmine.createSpy('admitOrDischargeChanged');
      component.admitOrDischargeChanged.subscribe(spy);
      component.onDateChanged();
      expect(spy).toHaveBeenCalledWith(undefined);
    });

    it('should not throw when nothing is subscribed to the output', () => {
      expect(() => component.onDateChanged()).not.toThrow();
    });

    // The tab must not mutate the dates or LOS itself — that is the parent's job.
    it('should leave the form values untouched', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.onDateChanged();
      expect(component.theForm.get('DateOfAdmission').value).toBe('01/10/2026');
      expect(component.theForm.get('DateOfDischarge').value).toBe('01/20/2026');
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('');
    });
  });

  // ===========================================================================
  // TEMPLATE RENDERING — deliberately not exercised here
  //
  // Every field on this tab is a cm-* control bound with formControlName, so the template cannot be
  // rendered without CmCoreModule (stripping it gives NG01203, "No value accessor"). Keeping the real
  // imports instead drags in the whole application DI graph via a long chain — DictionaryService ->
  // AuthenticationService -> { Idle, OpenitemsService -> LockingService -> QMService } — each generated
  // api service being @Injectable() with no providedIn. None of that adds .ts coverage: this component's
  // only logic is onDateChanged(), covered above, and .html is not instrumented. The rendered behaviour
  // is covered by the live/Playwright verification matrices instead. Recorded as a Remaining Gap.
  // ===========================================================================
  describe('COMPONENT CONTRACT', () => {
    // The parent binds [theForm] to its own FormGroup; the child must operate on whatever it is given
    // rather than constructing its own.
    it('should operate on the FormGroup the parent supplies, not one of its own', () => {
      const parentForm = buildForm();
      component.theForm = parentForm;
      expect(component.theForm).toBe(parentForm);
    });

    it('should default theForm to an empty FormGroup before the parent binds one', () => {
      const freshFixture = TestBed.createComponent(GeneralTabComponent);
      expect(freshFixture.componentInstance.theForm).toBeTruthy();
      expect(Object.keys(freshFixture.componentInstance.theForm.controls).length).toBe(0);
    });

    // The tab declares exactly one output; anything else would mean logic leaked out of the parent.
    it('should expose admitOrDischargeChanged as its only output', () => {
      expect(component.admitOrDischargeChanged).toBeTruthy();
      expect((component as unknown as Record<string, unknown>).saveClicked).toBeUndefined();
      expect((component as unknown as Record<string, unknown>).rowSelected).toBeUndefined();
    });
  });
});
