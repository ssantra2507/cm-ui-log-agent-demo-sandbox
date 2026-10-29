import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { IndicatorDetailsModalComponent } from './indicator-details-modal.component';

describe('IndicatorDetailsModalComponent', () => {
  let fixture: ComponentFixture<IndicatorDetailsModalComponent>;
  let component: IndicatorDetailsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let service: jasmine.SpyObj<RuleIndicatorProcessingService>;

  const detail = (overrides: Partial<SmarTrackRulesDetail> = {}): SmarTrackRulesDetail =>
    ({ Name: 'Indicator One', Code: 'IND1', Active: true, TypeOfRule: 'Count', ...overrides }) as SmarTrackRulesDetail;

  beforeEach(() => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    service = jasmine.createSpyObj('RuleIndicatorProcessingService', ['ruleDetail']);
    service.ruleDetail.and.returnValue(of(detail()));

    TestBed.configureTestingModule({
      imports: [IndicatorDetailsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: RuleIndicatorProcessingService, useValue: service },
      ],
    });
    fixture = TestBed.createComponent(IndicatorDetailsModalComponent);
    component = fixture.componentInstance;
  });

  // ─── ngOnInit ───────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('fails immediately, without calling the service, when indicatorOid is not set (<= 0)', () => {
      component.ngOnInit();
      expect(service.ruleDetail).not.toHaveBeenCalled();
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeTrue();
      expect(component.indicator()).toBeNull();
    });

    it('loads the indicator by OID and clears loading on success', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Name: 'Falls with Injury' })));
      component.ngOnInit();
      expect(service.ruleDetail).toHaveBeenCalledWith(4);
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeFalse();
      expect(component.indicator()?.Name).toBe('Falls with Injury');
    });

    it('treats a null response as "no indicator" without failing', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(null as unknown as SmarTrackRulesDetail));
      component.ngOnInit();
      expect(component.failed()).toBeFalse();
      expect(component.indicator()).toBeNull();
    });

    it('fails when the service errors', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(throwError(() => new Error('boom')));
      component.ngOnInit();
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeTrue();
    });
  });

  // ─── title ──────────────────────────────────────────────────────────────

  describe('title', () => {
    it('prefers the loaded indicator’s Name', () => {
      component.indicatorOid = 4;
      component.indicatorName = 'Stale placeholder';
      service.ruleDetail.and.returnValue(of(detail({ Name: 'Loaded Name' })));
      component.ngOnInit();
      expect(component.title()).toBe('Loaded Name');
    });

    it('falls back to the initialState name while nothing has loaded yet', () => {
      component.indicatorName = 'Falls with Injury';
      expect(component.title()).toBe('Falls with Injury');
    });

    it('falls back to the generic title when neither is available', () => {
      component.ngOnInit();
      expect(component.title()).toBe('Indicator details');
    });
  });

  // ─── meta / description / general / conditions ─────────────────────────

  describe('meta', () => {
    it('reads Code/TypeOfRule/Active off the loaded indicator', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Code: 'IND9', TypeOfRule: 'Rate', Active: false })));
      component.ngOnInit();
      expect(component.meta()).toEqual({ code: 'IND9', type: 'Rate', status: 'Inactive' });
    });

    it('defaults every field to the empty-value dash when nothing has loaded', () => {
      component.ngOnInit();
      expect(component.meta()).toEqual({ code: component.empty, type: component.empty, status: component.empty });
    });
  });

  describe('description', () => {
    it('reads Instructions when present', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Instructions: 'Review before scoring.' })));
      component.ngOnInit();
      expect(component.description()).toBe('Review before scoring.');
    });

    it('falls back to Name when Instructions is blank', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Instructions: undefined, Name: 'Falls with Injury' })));
      component.ngOnInit();
      expect(component.description()).toBe('Falls with Injury');
    });

    it('defaults to "" when both Instructions and Name are blank', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Instructions: undefined, Name: undefined })));
      component.ngOnInit();
      expect(component.description()).toBe('');
    });
  });

  describe('general', () => {
    it('reads Monitor / Sample Rate / Reference Date, formatting the percentage, for a non-Rate type', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(
        of(detail({ MonitorType: 'MonitorEncounters', SampleRate: '25', ReferenceDateVar: { Name: 'Discharge Date' } as never }))
      );
      component.ngOnInit();
      expect(component.general()).toEqual({
        monitor: 'Encounter',
        sampleRateLabel: 'Sample Rate',
        sampleRate: '25%',
        referenceDate: 'Discharge Date',
      });
    });

    it('defaults every field to the empty-value dash when nothing has loaded', () => {
      component.ngOnInit();
      expect(component.general()).toEqual({
        monitor: component.empty,
        sampleRateLabel: 'Sample Rate',
        sampleRate: component.empty,
        referenceDate: component.empty,
      });
    });

    // AB (EMR RATE): a Rate indicator reads Factor ("Per:") instead of SampleRate — SampleRate is a
    // genuine Worklist/Focus rule field (WorklistRuleDefn.vb) that Rate indicators never populate, which
    // is why this slot was stuck showing a stale "100%" regardless of the legacy Per value.
    it('reads Factor as "Per" for a Rate type, ignoring SampleRate entirely', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ TypeOfRule: 'Rate', Factor: '80', SampleRate: '100' })));
      component.ngOnInit();
      expect(component.general()).toEqual(
        jasmine.objectContaining({ sampleRateLabel: 'Per', sampleRate: '80%' })
      );
    });

    it('defaults Per to the empty-value dash for a Rate type with no Factor', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ TypeOfRule: 'Rate', Factor: undefined })));
      component.ngOnInit();
      expect(component.general()).toEqual(jasmine.objectContaining({ sampleRateLabel: 'Per', sampleRate: component.empty }));
    });
  });

  describe('conditions', () => {
    it('is empty when there are none', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ QualifyingConditions: [] })));
      component.ngOnInit();
      expect(component.conditions()).toEqual([]);
    });

    it('flattens the loaded qualifying conditions into display rows', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(
        of(
          detail({
            QualifyingConditions: [
              { Variable: { Name: 'Status' } as never, ConditionValues: [{ Value: { Name: 'Active' } as never }] } as never,
            ],
          })
        )
      );
      component.ngOnInit();
      const rows = component.conditions();
      expect(rows.length).toBe(1);
      expect(rows[0].field).toBe('Status');
      expect(rows[0].operator).toBe('WHEN');
    });
  });

  // ─── isRate / numeratorRows / denominatorRows (Rate indicators only) ─────

  describe('isRate', () => {
    it('is true only for TypeOfRule "Rate"', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ TypeOfRule: 'Rate' })));
      component.ngOnInit();
      expect(component.isRate()).toBeTrue();
    });

    it('is false for every other type, including when nothing has loaded', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ TypeOfRule: 'Count' })));
      component.ngOnInit();
      expect(component.isRate()).toBeFalse();
      expect(component.numeratorRows()).toEqual([]);
    });
  });

  describe('numeratorRows / denominatorRows', () => {
    it('leads with the primary term, no operator, then each other-var with its own +/- operator', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(
        of(
          detail({
            TypeOfRule: 'Rate',
            Numerator: { Name: 'Falls' } as never,
            NumeratorOtherVars: [
              { NumeratorOtherVars: { Name: 'Fall Injuries' } as never, OperatorForNumOth: '+' },
              { NumeratorOtherVars: { Name: 'Repeat Falls' } as never, OperatorForNumOth: '-' },
            ],
            Denominator: { Name: 'Patient Days' } as never,
            DenominatorOtherVars: [{ DenominatorOtherVars: { Name: 'Observation Days' } as never, OperatorForDenOth: '+' }],
          })
        )
      );
      component.ngOnInit();
      expect(component.numeratorRows()).toEqual([
        { operator: '', name: 'Falls' },
        { operator: '+', name: 'Fall Injuries' },
        { operator: '-', name: 'Repeat Falls' },
      ]);
      expect(component.denominatorRows()).toEqual([
        { operator: '', name: 'Patient Days' },
        { operator: '+', name: 'Observation Days' },
      ]);
    });

    it('skips an other-var row whose term was never picked (blank/undefined)', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(
        of(
          detail({
            TypeOfRule: 'Rate',
            Numerator: { Name: 'Falls' } as never,
            NumeratorOtherVars: [{ NumeratorOtherVars: undefined, OperatorForNumOth: '+' }],
          })
        )
      );
      component.ngOnInit();
      expect(component.numeratorRows()).toEqual([{ operator: '', name: 'Falls' }]);
    });

    it('is empty when the primary term is also missing', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ TypeOfRule: 'Rate', Numerator: undefined, Denominator: undefined })));
      component.ngOnInit();
      expect(component.numeratorRows()).toEqual([]);
      expect(component.denominatorRows()).toEqual([]);
    });

    it('is empty before anything has loaded', () => {
      expect(component.numeratorRows()).toEqual([]);
      expect(component.denominatorRows()).toEqual([]);
    });
  });

  // ─── close ──────────────────────────────────────────────────────────────

  it('close() hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
