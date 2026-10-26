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
    it('reads Instructions, defaulting to "" when blank', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(of(detail({ Instructions: 'Review before scoring.' })));
      component.ngOnInit();
      expect(component.description()).toBe('Review before scoring.');

      service.ruleDetail.and.returnValue(of(detail({ Instructions: undefined })));
      component.ngOnInit();
      expect(component.description()).toBe('');
    });
  });

  describe('general', () => {
    it('reads Monitor / Sample Rate / Reference Date, formatting the percentage', () => {
      component.indicatorOid = 4;
      service.ruleDetail.and.returnValue(
        of(detail({ MonitorType: 'MonitorEncounters', SampleRate: '25', ReferenceDateVar: { Name: 'Discharge Date' } as never }))
      );
      component.ngOnInit();
      expect(component.general()).toEqual({ monitor: 'Encounter', sampleRate: '25%', referenceDate: 'Discharge Date' });
    });

    it('defaults every field to the empty-value dash when nothing has loaded', () => {
      component.ngOnInit();
      expect(component.general()).toEqual({ monitor: component.empty, sampleRate: component.empty, referenceDate: component.empty });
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

  // ─── close ──────────────────────────────────────────────────────────────

  it('close() hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
