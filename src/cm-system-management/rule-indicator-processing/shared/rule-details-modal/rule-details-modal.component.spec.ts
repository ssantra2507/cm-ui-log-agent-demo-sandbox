import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { RuleDetailsModalComponent } from './rule-details-modal.component';

describe('RuleDetailsModalComponent', () => {
  let fixture: ComponentFixture<RuleDetailsModalComponent>;
  let component: RuleDetailsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let service: jasmine.SpyObj<RuleIndicatorProcessingService>;

  const rule = (overrides: Partial<SmarTrackRulesDetail> = {}): SmarTrackRulesDetail =>
    ({ Name: 'Rule One', Code: 'R1', Active: true, TypeOfRule: 'Worklist', ...overrides }) as SmarTrackRulesDetail;

  beforeEach(() => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    service = jasmine.createSpyObj('RuleIndicatorProcessingService', ['ruleDetail']);
    service.ruleDetail.and.returnValue(of(rule()));

    TestBed.configureTestingModule({
      imports: [RuleDetailsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: RuleIndicatorProcessingService, useValue: service },
      ],
    });
    fixture = TestBed.createComponent(RuleDetailsModalComponent);
    component = fixture.componentInstance;
  });

  // ─── ngOnInit ───────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('fails immediately, without calling the service, when ruleOid is not set (<= 0)', () => {
      component.ngOnInit();
      expect(service.ruleDetail).not.toHaveBeenCalled();
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeTrue();
      expect(component.rule()).toBeNull();
    });

    it('loads the rule by OID and clears loading on success', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ Name: 'Discharge follow-up' })));
      component.ngOnInit();
      expect(service.ruleDetail).toHaveBeenCalledWith(7);
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeFalse();
      expect(component.rule()?.Name).toBe('Discharge follow-up');
    });

    it('treats a null response as "no rule" without failing', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(null as unknown as SmarTrackRulesDetail));
      component.ngOnInit();
      expect(component.failed()).toBeFalse();
      expect(component.rule()).toBeNull();
    });

    it('fails when the service errors', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(throwError(() => new Error('boom')));
      component.ngOnInit();
      expect(component.loading()).toBeFalse();
      expect(component.failed()).toBeTrue();
    });
  });

  // ─── title ──────────────────────────────────────────────────────────────

  describe('title', () => {
    it('prefers the loaded rule’s Name', () => {
      component.ruleOid = 7;
      component.ruleName = 'Stale placeholder';
      service.ruleDetail.and.returnValue(of(rule({ Name: 'Loaded Name' })));
      component.ngOnInit();
      expect(component.title()).toBe('Loaded Name');
    });

    it('falls back to the initialState name while nothing has loaded yet', () => {
      component.ruleName = 'Discharge follow-up';
      expect(component.title()).toBe('Discharge follow-up');
    });

    it('falls back to the generic title when neither is available', () => {
      component.ngOnInit();
      expect(component.title()).toBe('Rule details');
    });
  });

  // ─── meta ───────────────────────────────────────────────────────────────

  describe('meta', () => {
    it('reads Code/TypeOfRule/Active off the loaded rule', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ Code: 'R9', TypeOfRule: 'Focus', Active: false })));
      component.ngOnInit();
      expect(component.meta()).toEqual({ code: 'R9', ruleType: 'Focus', status: 'Inactive' });
    });

    it('defaults every field to the empty-value dash when nothing has loaded', () => {
      component.ngOnInit();
      expect(component.meta()).toEqual({ code: component.empty, ruleType: component.empty, status: component.empty });
    });
  });

  // ─── general ────────────────────────────────────────────────────────────

  describe('general', () => {
    it('MonitorIndicator: target label "Indicator", target is IndicatorToMonitor.Name', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(
        of(rule({ MonitorType: 'MonitorIndicator', IndicatorToMonitor: { Name: 'Falls' } as never }))
      );
      component.ngOnInit();
      expect(component.general().targetLabel).toBe('Indicator');
      expect(component.general().target).toBe('Falls');
    });

    it('MonitorMultiple/MonitorModule/MonitorElapsedTime: target is TargetTable.Name', () => {
      component.ruleOid = 7;
      for (const [monitorType, label] of [
        ['MonitorMultiple', 'Multiple'],
        ['MonitorModule', 'Module'],
        ['MonitorElapsedTime', 'Module'],
      ] as const) {
        service.ruleDetail.and.returnValue(of(rule({ MonitorType: monitorType, TargetTable: { Name: 'Patients' } as never })));
        component.ngOnInit();
        expect(component.general().targetLabel).toBe(label);
        expect(component.general().target).toBe('Patients');
      }
    });

    it('MonitorRegistrants/MonitorEncounters: no target label, target defaults to the empty dash', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ MonitorType: 'MonitorRegistrants' })));
      component.ngOnInit();
      expect(component.general().targetLabel).toBe('');
      expect(component.general().target).toBe(component.empty);
    });

    it('reads SampleRate / ReferenceDateVar / FollowupDays+Attribute / Title / Instructions / Focus', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(
        of(
          rule({
            SampleRate: '50',
            ReferenceDateVar: { Name: 'Admit Date' } as never,
            FollowupDays: '5',
            FollowupAttribute: 'After',
            WorklistText: 'Please review.',
            Instructions: 'Call the patient.',
            FocusFile: { Name: 'High Risk' } as never,
          })
        )
      );
      component.ngOnInit();
      const g = component.general();
      expect(g.sampleRate).toBe('50%');
      expect(g.referenceDate).toBe('Admit Date');
      expect(g.followupDays).toBe('5');
      expect(g.followupAttribute).toBe('After');
      expect(g.title).toBe('Please review.');
      expect(g.instructions).toBe('Call the patient.');
      expect(g.focus).toBe('High Risk');
    });

    it('FollowupDays blank/undefined skips the attribute label even if one is set', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ FollowupDays: undefined, FollowupAttribute: 'Before' })));
      component.ngOnInit();
      expect(component.general().followupDays).toBe(component.empty);
      expect(component.general().followupAttribute).toBe(component.empty);
    });

    it('defaults every field to the empty-value dash / blank when nothing has loaded', () => {
      component.ngOnInit();
      const g = component.general();
      expect(g.sampleRate).toBe(component.empty);
      expect(g.referenceDate).toBe(component.empty);
      expect(g.followupDays).toBe(component.empty);
      expect(g.instructions).toBe('');
      expect(g.focus).toBe('');
    });
  });

  // ─── isWorklistRule ─────────────────────────────────────────────────────

  describe('isWorklistRule', () => {
    it('is true only for TypeOfRule "Worklist"', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ TypeOfRule: 'Worklist' })));
      component.ngOnInit();
      expect(component.isWorklistRule()).toBeTrue();

      service.ruleDetail.and.returnValue(of(rule({ TypeOfRule: 'Focus' })));
      component.ngOnInit();
      expect(component.isWorklistRule()).toBeFalse();
    });
  });

  // ─── assignment ─────────────────────────────────────────────────────────

  describe('assignment', () => {
    it('reads every assignment field, including the provider pair and recipients', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(
        of(
          rule({
            Reviewer: { Name: 'J. Doe' } as never,
            EMail: 'Daily',
            AssignedToProvider: { OID: 3, Name: 'Dr. Smith' } as never,
            SendProviderEmail: 'MultipleTimes',
            DefaultFunction: { Name: 'Risk Mgmt' } as never,
            VirtualWorklistTarget: { Name: 'VWL' } as never,
            WorklistDupsOK: true,
            RemoveNonQualifiedRules: true,
            AutocompleteWL: true,
            AdditionalEMailRecipients: [{ Recipient: { Name: 'A. User' } as never, EmailOption: 'No' }] as never,
          })
        )
      );
      component.ngOnInit();
      expect(component.assignment()).toEqual({
        assignTo: 'J. Doe',
        sendEmail: 'Daily',
        providerAssignTo: 'Dr. Smith',
        providerSendEmail: 'Each Occurrence',
        accessFunction: 'Risk Mgmt',
        virtualWorklist: 'VWL',
        appearMoreThanOnce: true,
        removeNotQualified: true,
        autoComplete: true,
        recipients: [{ recipient: 'A. User', option: 'No' }],
      });
    });

    it('skips the provider Send E-mail label when no provider is assigned (OID 0/undefined)', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(of(rule({ AssignedToProvider: undefined, SendProviderEmail: 'Daily' })));
      component.ngOnInit();
      expect(component.assignment().providerSendEmail).toBe(component.empty);
    });

    it('defaults every field (including an empty recipients list) when nothing has loaded', () => {
      component.ngOnInit();
      const a = component.assignment();
      expect(a.assignTo).toBe(component.empty);
      expect(a.appearMoreThanOnce).toBeFalse();
      expect(a.recipients).toEqual([]);
    });
  });

  // ─── conditions ─────────────────────────────────────────────────────────

  describe('conditions', () => {
    it('flattens the loaded qualifying conditions into display rows', () => {
      component.ruleOid = 7;
      service.ruleDetail.and.returnValue(
        of(
          rule({
            QualifyingConditions: [
              { Variable: { Name: 'Status' } as never, ConditionValues: [{ Value: { Name: 'Active' } as never }] } as never,
            ],
          })
        )
      );
      component.ngOnInit();
      expect(component.conditions().length).toBe(1);
      expect(component.conditions()[0].field).toBe('Status');
    });
  });

  // ─── onTabSelect ────────────────────────────────────────────────────────

  describe('onTabSelect', () => {
    it('switches to Assignment when the event names it', () => {
      component.onTabSelect({ detail: { name: 'Assignment' } });
      expect(component.activeTab()).toBe('Assignment');
    });

    it('falls back to General for any other name', () => {
      component.activeTab.set('Assignment');
      component.onTabSelect({ detail: { name: 'General' } });
      expect(component.activeTab()).toBe('General');
    });

    it('falls back to General when the event carries no detail/name at all', () => {
      component.activeTab.set('Assignment');
      component.onTabSelect({} as never);
      expect(component.activeTab()).toBe('General');
    });
  });

  // ─── close ──────────────────────────────────────────────────────────────

  it('close() hides the modal', () => {
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
  });
});
