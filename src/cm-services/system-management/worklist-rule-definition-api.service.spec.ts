import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WorklistRuleDefinitionService } from 'projects/cm-midas-api';
import { worklistRuleConditionSource } from 'src/cm-system-management/worklist-rule-definition/editor/worklist-rule-condition-source';
import { unwrapTextResult, WorklistRuleDefinitionApiService } from './worklist-rule-definition-api.service';

/** The STDW transport (engg-task T2): delegation to the generated client, `saveOnly`, and the condition source. */
describe('WorklistRuleDefinitionApiService', () => {
  let api: jasmine.SpyObj<WorklistRuleDefinitionService>;
  let service: WorklistRuleDefinitionApiService;

  beforeEach(() => {
    api = jasmine.createSpyObj<WorklistRuleDefinitionService>('WorklistRuleDefinitionService', [
      'worklistRuleDefinitionGet',
      'worklistRuleDefinitionGetReadOnly',
      'worklistRuleDefinitionSave',
      'worklistRuleDefinitionDelete',
      'worklistRuleDefinitionConditionNew',
      'worklistRuleDefinitionConditionValidate',
      'worklistRuleDefinitionCodeDuplicate',
      'worklistRuleDefinitionVirtualWorklistCheck',
    ]);
    TestBed.configureTestingModule({
      providers: [WorklistRuleDefinitionApiService, { provide: WorklistRuleDefinitionService, useValue: api }],
    });
    service = TestBed.inject(WorklistRuleDefinitionApiService);
  });

  it('passes saveOnly through: 1 keeps the lock (Save), 0 releases it (Save & close) — D-39', () => {
    api.worklistRuleDefinitionSave.and.returnValue(of({ OID: 5 }) as never);
    service.save({ OID: 5 }, false, 1).subscribe();
    service.save({ OID: 5 }, true, 0).subscribe();
    expect(api.worklistRuleDefinitionSave.calls.argsFor(0)).toEqual([{ OID: 5 }, false, 1]);
    expect(api.worklistRuleDefinitionSave.calls.argsFor(1)).toEqual([{ OID: 5 }, true, 0]);
  });

  it('reads the lock-taking and the lock-free Get from different endpoints', () => {
    api.worklistRuleDefinitionGet.and.returnValue(of({}) as never);
    api.worklistRuleDefinitionGetReadOnly.and.returnValue(of({}) as never);
    service.getRule(3).subscribe();
    service.getRuleReadOnly(3).subscribe();
    expect(api.worklistRuleDefinitionGet).toHaveBeenCalledWith(3);
    expect(api.worklistRuleDefinitionGetReadOnly).toHaveBeenCalledWith(3);
  });

  it('unwraps a JSON-quoted string result, and null to the legacy blank', (done) => {
    api.worklistRuleDefinitionCodeDuplicate.and.returnValue(of('"Falls rule"') as never);
    service.checkCodeDuplicate('WL1', 0).subscribe((holder) => {
      expect(holder).toBe('Falls rule');
      expect(unwrapTextResult(null)).toBe('');
      expect(unwrapTextResult('plain')).toBe('plain');
      done();
    });
  });

  it('builds the condition/validate body from the variable and the input', () => {
    api.worklistRuleDefinitionConditionValidate.and.returnValue(of({}) as never);
    service.validateCondition(44, 'x').subscribe();
    expect(api.worklistRuleDefinitionConditionValidate).toHaveBeenCalledWith({ VarOID: 44, Input: 'x' });
  });

  it('CF-002: the condition builder source calls the STDW endpoints', () => {
    api.worklistRuleDefinitionConditionNew.and.returnValue(of({}) as never);
    api.worklistRuleDefinitionConditionValidate.and.returnValue(of({}) as never);
    const source = worklistRuleConditionSource(service);
    source.conditionNew(12).subscribe();
    source.validateValue(12, '5-10').subscribe();
    expect(api.worklistRuleDefinitionConditionNew).toHaveBeenCalledWith(12);
    expect(api.worklistRuleDefinitionConditionValidate).toHaveBeenCalledWith({ VarOID: 12, Input: '5-10' });
  });

});
