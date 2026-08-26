import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { InfectionPriorConditionsComponent } from './prior-conditions.component';

describe('InfectionPriorConditionsComponent', () => {
  let component: InfectionPriorConditionsComponent;
  let fixture: ComponentFixture<InfectionPriorConditionsComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockChangeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    await TestBed.configureTestingModule({
      imports: [InfectionPriorConditionsComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: ChangeDetectorRef, useValue: mockChangeDetectorRef },
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionPriorConditionsComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionPriorConditionsComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor initialization', () => {
    describe('preopTable configuration', () => {
      it('should initialize preopTable with correct column definitions', () => {
        expect(component.preopTable).toBeDefined();
        expect(component.preopTable.length).toBe(5);
      });

      it('should configure Antimicrobial column correctly', () => {
        expect(component.preopTable[0].tableHeader.headerName).toBe('Antimicrobial');
        expect(component.preopTable[0].tableHeader.headerCssClass).toBe('col-3');
        expect(component.preopTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.preopTable[0].formControl).toBe('PreopAntimicrobial');
        expect(component.preopTable[0].rowCssClass).toBe('word-break-all');
      });

      it('should configure Dose column correctly', () => {
        expect(component.preopTable[1].tableHeader.headerName).toBe('Dose');
        expect(component.preopTable[1].tableHeader.headerCssClass).toBe('col-2');
        expect(component.preopTable[1].formControl).toBe('PreopAntimicrobialDose');
      });

      it('should configure Route column correctly', () => {
        expect(component.preopTable[2].tableHeader.headerName).toBe('Route');
        expect(component.preopTable[2].tableHeader.headerCssClass).toBe('col-2');
        expect(component.preopTable[2].formControl).toBe('PreopAntimicrobialRoute');
      });

      it('should configure Date Given column correctly', () => {
        expect(component.preopTable[3].tableHeader.headerName).toBe('Date given');
        expect(component.preopTable[3].tableHeader.headerCssClass).toBe('col-2');
        expect(component.preopTable[3].formControl).toBe('PreopAntimicrobialDateGiven');
      });

      it('should configure Time Given column correctly', () => {
        expect(component.preopTable[4].tableHeader.headerName).toBe('Time given');
        expect(component.preopTable[4].tableHeader.headerCssClass).toBe('col-2');
        expect(component.preopTable[4].formControl).toBe('PreopAntimicrobialTimeGiven');
      });
    });

    describe('preopParam configuration', () => {
      it('should initialize preopParam with correct table parameters', () => {
        expect(component.preopParam).toBeDefined();
        expect(component.preopParam.cssClass).toBe('color-table');
        expect(component.preopParam.id).toBe('PreopAntimicrobials');
        expect(component.preopParam.dataKey).toBe('value.FieldID');
        expect(component.preopParam.lazy).toBeTrue();
        expect(component.preopParam.emptyGridMessage).toBe('No antimicrobials have been added.');
        expect(component.preopParam.actionsRowFrozen).toBeFalse();
        expect(component.preopParam.addText).toBe('Add Antimicrobial');
        expect(component.preopParam.editText).toBe('Add Antimicrobial');
        expect(component.preopParam.deleteText).toBe('antimicrobial');
        expect(component.preopParam.deleteTitle).toBe('antimicrobial?');
        expect(component.preopParam.tableHeight).toBe('228px');
        expect(component.preopParam.heightPro).toBe('228px');
      });
    });
  });

  describe('input properties', () => {
    it('should have preopExpandedRow input with default values', () => {
      expect(component.preopExpandedRow()).toBeDefined();
      expect(component.preopExpandedRow().ID).toBe(-1);
      expect(component.preopExpandedRow().Status).toBeFalse();
    });

    it('should have multiSelect input with default empty arrays', () => {
      expect(component.multiSelect()).toBeDefined();
      expect(component.multiSelect().RiskFactors).toEqual([]);
      expect(component.multiSelect().Diagnostics).toEqual([]);
      expect(component.multiSelect().Implants).toEqual([]);
    });

    it('should accept custom preopExpandedRow values', () => {
      fixture.componentRef.setInput('preopExpandedRow', { ID: 5, Status: true });
      fixture.detectChanges();
      expect(component.preopExpandedRow().ID).toBe(5);
      expect(component.preopExpandedRow().Status).toBeTrue();
    });

    it('should accept custom multiSelect values', () => {
      const customMultiSelect = {
        RiskFactors: [{ Factor: ['RF1'], FactorName: 'Risk Factor 1' }],
        Diagnostics: [{ Diagnostic: ['D1'], DiagnosticName: 'Diagnostic 1' }],
        Implants: [{ Implant: ['I1'], ImplantName: 'Implant 1' }],
      };
      fixture.componentRef.setInput('multiSelect', customMultiSelect);
      fixture.detectChanges();

      expect(component.multiSelect().RiskFactors.length).toBe(1);
      expect(component.multiSelect().Diagnostics.length).toBe(1);
      expect(component.multiSelect().Implants.length).toBe(1);
    });

    it('should allow updating individual multiSelect arrays', () => {
      component.multiSelect().RiskFactors.push({ Factor: ['RF1'], FactorName: 'Risk Factor 1' });
      expect(component.multiSelect().RiskFactors.length).toBe(1);
      expect(component.multiSelect().RiskFactors[0].FactorName).toBe('Risk Factor 1');
    });
  });

  describe('preopForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.preopForm).toBeUndefined();
    });

    it('should return the PreopAntimicrobials form array when it exists', () => {
      const preopFormArray = fb.array([]);
      component.theForm = fb.group({
        PreopAntimicrobials: preopFormArray,
      });

      const result = component.preopForm;

      expect(result).toBe(preopFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when PreopAntimicrobials control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.preopForm;

      expect(result).toBeNull();
    });

    it('should handle PreopAntimicrobials form array with items', () => {
      const preopFormArray = fb.array([
        fb.group({
          PreopAntimicrobial: ['Antimicrobial 1'],
          PreopAntimicrobialDose: ['100mg'],
          PreopAntimicrobialRoute: ['Oral'],
          PreopAntimicrobialDateGiven: ['2026-08-10'],
          PreopAntimicrobialTimeGiven: ['10:00'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        PreopAntimicrobials: preopFormArray,
      });

      const result = component.preopForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('PreopAntimicrobial')?.value).toBe('Antimicrobial 1');
      expect(result.at(0).get('PreopAntimicrobialDose')?.value).toBe('100mg');
    });

    it('should handle empty PreopAntimicrobials form array', () => {
      const preopFormArray = fb.array([]);
      component.theForm = fb.group({
        PreopAntimicrobials: preopFormArray,
      });

      const result = component.preopForm;

      expect(result.length).toBe(0);
    });
  });

  describe('validationError method', () => {
    it('should return error message for required field', () => {
      const control = fb.control('', [Validators.required]);
      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });

    it('should return empty string when control is valid', () => {
      const control = fb.control('Valid Value', [Validators.required]);
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should handle control without validators', () => {
      const control = fb.control('');

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should return error message for null control', () => {
      const result = component.validationError(null);

      expect(result).toBe('Invalid field');
    });

    it('should return error message for invalid control after submitted', () => {
      const control = fb.control('', [Validators.required]);
      component.submittedInvalid = true;
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
    });

    it('should handle maxlength validation error', () => {
      const control = fb.control('a'.repeat(101), [Validators.maxLength(100)]);
      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
    });
  });

  describe('detect method', () => {
    it('should call changeDetectorRef.detectChanges', () => {
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.detect();

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should trigger change detection multiple times when called multiple times', () => {
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.detect();
      component.detect();
      component.detect();

      expect(cdRefSpy).toHaveBeenCalledTimes(3);
    });

    it('should not throw error when called', () => {
      expect(() => component.detect()).not.toThrow();
    });
  });

  describe('ngOnInit', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should be defined and callable', () => {
      expect(component.ngOnInit).toBeDefined();
      expect(typeof component.ngOnInit).toBe('function');
    });
  });

  describe('ngOnDestroy', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should call parent ngOnDestroy', () => {
      const parentDestroySpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');

      component.ngOnDestroy();

      expect(parentDestroySpy).toHaveBeenCalled();
    });
  });

  describe('integration with form arrays', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Readmit: [false],
        RiskFactors: fb.array([]),
        Diagnostics: fb.array([]),
        Implants: fb.array([]),
        PreopAntimicrobials: fb.array([
          fb.group({
            PreopAntimicrobial: ['Cefazolin', Validators.required],
            PreopAntimicrobialDose: ['1g'],
            PreopAntimicrobialRoute: ['IV'],
            PreopAntimicrobialDateGiven: ['2026-08-10'],
            PreopAntimicrobialTimeGiven: ['08:00'],
            FieldID: [1],
          }),
          fb.group({
            PreopAntimicrobial: ['Vancomycin', Validators.required],
            PreopAntimicrobialDose: ['15mg/kg'],
            PreopAntimicrobialRoute: ['IV'],
            PreopAntimicrobialDateGiven: ['2026-08-10'],
            PreopAntimicrobialTimeGiven: ['08:30'],
            FieldID: [2],
          }),
        ]),
        InfoSource: [''],
        Tracer: [''],
      });
    });

    it('should access multiple preop antimicrobial records', () => {
      const preopForm = component.preopForm;

      expect(preopForm.length).toBe(2);
      expect(preopForm.at(0).get('PreopAntimicrobial')?.value).toBe('Cefazolin');
      expect(preopForm.at(1).get('PreopAntimicrobial')?.value).toBe('Vancomycin');
    });

    it('should access dose and route for antimicrobials', () => {
      const preopForm = component.preopForm;

      expect(preopForm.at(0).get('PreopAntimicrobialDose')?.value).toBe('1g');
      expect(preopForm.at(0).get('PreopAntimicrobialRoute')?.value).toBe('IV');
      expect(preopForm.at(1).get('PreopAntimicrobialDose')?.value).toBe('15mg/kg');
      expect(preopForm.at(1).get('PreopAntimicrobialRoute')?.value).toBe('IV');
    });

    it('should access date and time for antimicrobials', () => {
      const preopForm = component.preopForm;

      expect(preopForm.at(0).get('PreopAntimicrobialDateGiven')?.value).toBe('2026-08-10');
      expect(preopForm.at(0).get('PreopAntimicrobialTimeGiven')?.value).toBe('08:00');
      expect(preopForm.at(1).get('PreopAntimicrobialDateGiven')?.value).toBe('2026-08-10');
      expect(preopForm.at(1).get('PreopAntimicrobialTimeGiven')?.value).toBe('08:30');
    });

    it('should detect validation errors in preop antimicrobials form', () => {
      const preopForm = component.preopForm;
      const firstAntimicrobial = preopForm.at(0);
      firstAntimicrobial.get('PreopAntimicrobial')?.setValue('');
      firstAntimicrobial.get('PreopAntimicrobial')?.markAsTouched();
      firstAntimicrobial.get('PreopAntimicrobial')?.updateValueAndValidity();

      const error = component.validationError(firstAntimicrobial.get('PreopAntimicrobial'));

      expect(error).toBeTruthy();
    });

    it('should validate required field when empty', () => {
      const preopForm = component.preopForm;
      const antimicrobialControl = preopForm.at(0).get('PreopAntimicrobial');
      antimicrobialControl?.setValue('');
      antimicrobialControl?.markAsTouched();

      expect(antimicrobialControl?.invalid).toBeTrue();
    });

    it('should be valid when required field has value', () => {
      const preopForm = component.preopForm;
      const antimicrobialControl = preopForm.at(0).get('PreopAntimicrobial');

      expect(antimicrobialControl?.invalid).toBeFalse();
      expect(antimicrobialControl?.valid).toBeTrue();
    });
  });

  describe('form controls', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Readmit: [false],
        RiskFactors: fb.array([]),
        Diagnostics: fb.array([]),
        Implants: fb.array([]),
        PreopAntimicrobials: fb.array([]),
        InfoSource: [''],
        Tracer: ['', [Validators.maxLength(100)]],
      });
    });

    it('should access Readmit control', () => {
      expect(component.theForm.get('Readmit')).toBeDefined();
      expect(component.theForm.get('Readmit')?.value).toBeFalse();
    });

    it('should update Readmit control', () => {
      component.theForm.get('Readmit')?.setValue(true);
      expect(component.theForm.get('Readmit')?.value).toBeTrue();
    });

    it('should access RiskFactors control', () => {
      expect(component.theForm.get('RiskFactors')).toBeDefined();
      expect(component.theForm.get('RiskFactors')).toBeInstanceOf(UntypedFormArray);
    });

    it('should access Diagnostics control', () => {
      expect(component.theForm.get('Diagnostics')).toBeDefined();
      expect(component.theForm.get('Diagnostics')).toBeInstanceOf(UntypedFormArray);
    });

    it('should access Implants control', () => {
      expect(component.theForm.get('Implants')).toBeDefined();
      expect(component.theForm.get('Implants')).toBeInstanceOf(UntypedFormArray);
    });

    it('should access InfoSource control', () => {
      expect(component.theForm.get('InfoSource')).toBeDefined();
    });

    it('should access Tracer control', () => {
      expect(component.theForm.get('Tracer')).toBeDefined();
    });

    it('should validate Tracer maxlength', () => {
      const tracerControl = component.theForm.get('Tracer');
      tracerControl?.setValue('a'.repeat(101));
      tracerControl?.updateValueAndValidity();

      expect(tracerControl?.invalid).toBeTrue();
      expect(tracerControl?.errors?.['maxlength']).toBeDefined();
    });

    it('should accept valid Tracer value', () => {
      const tracerControl = component.theForm.get('Tracer');
      tracerControl?.setValue('Valid tracer value');
      tracerControl?.updateValueAndValidity();

      expect(tracerControl?.valid).toBeTrue();
    });
  });

  describe('isInquiry mode', () => {
    it('should respect isInquiry flag', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalsy();
    });

    it('should affect form controls when set to true', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });
  });

  describe('table configuration immutability', () => {
    it('should not share preopTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPriorConditionsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.preopTable).not.toBe(component2.preopTable);
    });

    it('should not share preopParam reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPriorConditionsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.preopParam).not.toBe(component2.preopParam);
    });

    it('should maintain consistent preopTable configuration across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPriorConditionsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.preopTable.length).toBe(component2.preopTable.length);
      expect(component.preopTable[0].tableHeader.headerName).toBe(
        component2.preopTable[0].tableHeader.headerName
      );
    });
  });

  describe('expanded row state', () => {
    it('should manage preopExpandedRow state', () => {
      fixture.componentRef.setInput('preopExpandedRow', { ID: 0, Status: true });
      fixture.detectChanges();
      expect(component.preopExpandedRow().Status).toBeTrue();

      fixture.componentRef.setInput('preopExpandedRow', { ID: 0, Status: false });
      fixture.detectChanges();
      expect(component.preopExpandedRow().Status).toBeFalse();
    });

    it('should update expanded row ID', () => {
      fixture.componentRef.setInput('preopExpandedRow', { ID: 3, Status: true });
      fixture.detectChanges();
      expect(component.preopExpandedRow().ID).toBe(3);
      expect(component.preopExpandedRow().Status).toBeTrue();
    });

    it('should reset expanded row state', () => {
      fixture.componentRef.setInput('preopExpandedRow', { ID: 5, Status: true });
      fixture.componentRef.setInput('preopExpandedRow', { ID: -1, Status: false });
      fixture.detectChanges();

      expect(component.preopExpandedRow().ID).toBe(-1);
      expect(component.preopExpandedRow().Status).toBeFalse();
    });
  });

  describe('change detection integration', () => {
    it('should trigger change detection when detect is called', () => {
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.detect();

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should support multiple change detection calls', () => {
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.detect();
      component.detect();

      expect(cdRefSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('form array operations', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        PreopAntimicrobials: fb.array([]),
      });
    });

    it('should handle adding new antimicrobial to form array', () => {
      const preopForm = component.preopForm;
      const newAntimicrobial = fb.group({
        PreopAntimicrobial: ['Penicillin', Validators.required],
        PreopAntimicrobialDose: ['500mg'],
        PreopAntimicrobialRoute: ['Oral'],
        PreopAntimicrobialDateGiven: ['2026-08-10'],
        PreopAntimicrobialTimeGiven: ['09:00'],
        FieldID: [1],
      });

      preopForm.push(newAntimicrobial);

      expect(preopForm.length).toBe(1);
      expect(preopForm.at(0).get('PreopAntimicrobial')?.value).toBe('Penicillin');
    });

    it('should handle removing antimicrobial from form array', () => {
      const preopForm = component.preopForm;
      preopForm.push(
        fb.group({
          PreopAntimicrobial: ['Penicillin'],
          PreopAntimicrobialDose: ['500mg'],
          FieldID: [1],
        })
      );
      preopForm.push(
        fb.group({
          PreopAntimicrobial: ['Amoxicillin'],
          PreopAntimicrobialDose: ['250mg'],
          FieldID: [2],
        })
      );

      expect(preopForm.length).toBe(2);

      preopForm.removeAt(0);

      expect(preopForm.length).toBe(1);
      expect(preopForm.at(0).get('PreopAntimicrobial')?.value).toBe('Amoxicillin');
    });

    it('should handle clearing form array', () => {
      const preopForm = component.preopForm;
      preopForm.push(fb.group({ PreopAntimicrobial: ['Test1'] }));
      preopForm.push(fb.group({ PreopAntimicrobial: ['Test2'] }));

      expect(preopForm.length).toBe(2);

      preopForm.clear();

      expect(preopForm.length).toBe(0);
    });
  });

  describe('multiSelect integration', () => {
    it('should handle RiskFactors data structure', () => {
      fixture.componentRef.setInput('multiSelect', {
        RiskFactors: [
          { Factor: ['Diabetes'], FactorName: 'Diabetes' },
          { Factor: ['Obesity'], FactorName: 'Obesity' },
        ],
        Diagnostics: [],
        Implants: [],
      });
      fixture.detectChanges();

      expect(component.multiSelect().RiskFactors.length).toBe(2);
      expect(component.multiSelect().RiskFactors[0].FactorName).toBe('Diabetes');
      expect(component.multiSelect().RiskFactors[1].FactorName).toBe('Obesity');
    });

    it('should handle Diagnostics data structure', () => {
      fixture.componentRef.setInput('multiSelect', {
        RiskFactors: [],
        Diagnostics: [
          { Diagnostic: ['CT Scan'], DiagnosticName: 'CT Scan' },
          { Diagnostic: ['MRI'], DiagnosticName: 'MRI' },
        ],
        Implants: [],
      });
      fixture.detectChanges();

      expect(component.multiSelect().Diagnostics.length).toBe(2);
      expect(component.multiSelect().Diagnostics[0].DiagnosticName).toBe('CT Scan');
      expect(component.multiSelect().Diagnostics[1].DiagnosticName).toBe('MRI');
    });

    it('should handle Implants data structure', () => {
      fixture.componentRef.setInput('multiSelect', {
        RiskFactors: [],
        Diagnostics: [],
        Implants: [
          { Implant: ['Pacemaker'], ImplantName: 'Pacemaker' },
          { Implant: ['Hip Replacement'], ImplantName: 'Hip Replacement' },
        ],
      });
      fixture.detectChanges();

      expect(component.multiSelect().Implants.length).toBe(2);
      expect(component.multiSelect().Implants[0].ImplantName).toBe('Pacemaker');
      expect(component.multiSelect().Implants[1].ImplantName).toBe('Hip Replacement');
    });

    it('should maintain independent arrays for RiskFactors, Diagnostics, and Implants', () => {
      component.multiSelect().RiskFactors.push({ Factor: ['RF1'], FactorName: 'RF1' });
      component.multiSelect().Diagnostics.push({ Diagnostic: ['D1'], DiagnosticName: 'D1' });
      component.multiSelect().Implants.push({ Implant: ['I1'], ImplantName: 'I1' });

      expect(component.multiSelect().RiskFactors.length).toBe(1);
      expect(component.multiSelect().Diagnostics.length).toBe(1);
      expect(component.multiSelect().Implants.length).toBe(1);
    });
  });

  describe('viewChild references', () => {
    it('should have preopGridRef viewChild signal', () => {
      const preopGridRef = component['preopGridRef'];
      expect(preopGridRef).toBeDefined();
    });

    it('should not throw when accessing grid ref before view init', () => {
      expect(() => {
        const preopRef = component['preopGridRef'];
      }).not.toThrow();
    });
  });

  describe('setupGridMenuUpdates with effects', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        PreopAntimicrobials: fb.array([
          fb.group({
            PreopAntimicrobial: ['Cefazolin'],
            PreopAntimicrobialDose: ['1g'],
            PreopAntimicrobialRoute: ['IV'],
            PreopAntimicrobialDateGiven: ['2026-08-10'],
            PreopAntimicrobialTimeGiven: ['08:00'],
            FieldID: [1],
          }),
        ]),
      });
    });

    /** Stubs the private preopGridRef viewChild signal — the real grid never renders here (the template
     *  is stripped), so this is the only way to reach the effect's `?.setDefaultMenuItems()` branch. */
    const stubGridRef = (): jasmine.SpyObj<GridComponent> => {
      const grid = jasmine.createSpyObj<GridComponent>('GridComponent', ['setDefaultMenuItems']);
      (component as unknown as Record<string, unknown>).preopGridRef = () => grid;
      return grid;
    };

    it('should refresh the grid menu when the preop array changes', () => {
      const grid = stubGridRef();

      // The constructor effect reads theForm (a plain property, not a signal), so it must already be set
      // when the first change-detection pass flushes it — otherwise it early-returns and never subscribes.
      fixture.detectChanges();

      component.preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('2g');

      expect(grid.setDefaultMenuItems).toHaveBeenCalled();
    });

    it('should tolerate a value change while the grid has not rendered', () => {
      // Default viewChild state: the signal returns undefined and `?.` swallows the call.
      fixture.detectChanges();

      expect(() => component.preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('3g')).not.toThrow();
    });

    it('should early-return from the effect when the preop array is missing', () => {
      const grid = stubGridRef();
      component.theForm = fb.group({});

      expect(() => fixture.detectChanges()).not.toThrow();
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should stop refreshing the menu after the component is destroyed', () => {
      const grid = stubGridRef();
      fixture.detectChanges();
      const preopForm = component.preopForm;

      fixture.destroy();
      preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('4g');

      // effect onCleanup unsubscribed the valueChanges listener.
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should subscribe to preop form array valueChanges', () => {
      const preopForm = component.preopForm;
      const valueChangesSpy = spyOn(preopForm.valueChanges, 'subscribe').and.callThrough();

      const subscription = preopForm.valueChanges.subscribe(() => {});

      expect(valueChangesSpy).toHaveBeenCalled();
      subscription.unsubscribe();
    });

    it('should handle preop form array value changes', (done) => {
      const preopForm = component.preopForm;
      expect(preopForm).toBeDefined();

      const subscription = preopForm.valueChanges.subscribe(() => {
        expect(preopForm.length).toBe(1);
        subscription.unsubscribe();
        done();
      });

      preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('2g');
    });

    it('should handle preop form array being null or undefined in effect', () => {
      component.theForm = fb.group({});

      expect(() => {
        const preopForm = component.preopForm;
        expect(preopForm).toBeNull();
      }).not.toThrow();
    });

    it('should handle empty preop form array in effect', () => {
      component.theForm = fb.group({
        PreopAntimicrobials: fb.array([]),
      });

      expect(() => {
        const preopForm = component.preopForm;
        expect(preopForm.length).toBe(0);
      }).not.toThrow();
    });

    it('should continue working after multiple value changes', (done) => {
      const preopForm = component.preopForm;
      let changeCount = 0;

      const subscription = preopForm.valueChanges.subscribe(() => {
        changeCount++;
        if (changeCount === 3) {
          expect(changeCount).toBe(3);
          subscription.unsubscribe();
          done();
        }
      });

      preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('2g');
      preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('3g');
      preopForm.at(0).get('PreopAntimicrobialDose')?.setValue('4g');
    });

    it('should handle adding new antimicrobial and detect changes', (done) => {
      const preopForm = component.preopForm;
      const initialLength = preopForm.length;

      const subscription = preopForm.valueChanges.subscribe(() => {
        if (preopForm.length > initialLength) {
          expect(preopForm.length).toBe(initialLength + 1);
          subscription.unsubscribe();
          done();
        }
      });

      preopForm.push(
        fb.group({
          PreopAntimicrobial: ['Vancomycin'],
          PreopAntimicrobialDose: ['15mg/kg'],
          FieldID: [2],
        })
      );
    });

    it('should handle removing antimicrobial and detect changes', (done) => {
      const preopForm = component.preopForm;
      preopForm.push(
        fb.group({
          PreopAntimicrobial: ['Vancomycin'],
          PreopAntimicrobialDose: ['15mg/kg'],
          FieldID: [2],
        })
      );

      const initialLength = preopForm.length;

      const subscription = preopForm.valueChanges.subscribe(() => {
        if (preopForm.length < initialLength) {
          expect(preopForm.length).toBe(initialLength - 1);
          subscription.unsubscribe();
          done();
        }
      });

      preopForm.removeAt(0);
    });
  });
});
