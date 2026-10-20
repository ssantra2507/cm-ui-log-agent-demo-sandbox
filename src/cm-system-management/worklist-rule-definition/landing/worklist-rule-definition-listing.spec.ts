import { DictLookupResults, WorklistRuleDefinitionService } from 'projects/cm-midas-api';
import {
  isActiveWorklistRuleRow,
  stashWorklistRuleCopy,
  stashWorklistRulePreLoad,
  takeWorklistRuleCopy,
  takeWorklistRulePreLoad,
  toWorklistRuleRows,
  WORKLIST_RULE_LIST_COLUMNS,
  WORKLIST_RULE_LIST_DICT,
  WORKLIST_RULE_TYPE_FILTER_OPTIONS,
  worklistRuleListParameters,
} from './worklist-rule-definition-listing';

/** The landing's pure pieces (engg-task T3a; US 1776379 lookup contract, verified on CMDEV1). */
describe('worklist-rule-definition-listing', () => {
  afterEach(() => sessionStorage.clear());

  it('reads SmarTrackRules_136 (not dict 236 / SmarTrackActions)', () => {
    expect(WORKLIST_RULE_LIST_DICT).toBe('SmarTrackRules_136');
  });

  describe('worklistRuleListParameters', () => {
    it('sends the verified payload: WorklistDefnList filter and display fields, TypeCode^Status, MaxToReturn 1000', () => {
      expect(worklistRuleListParameters('falls', 25, { type: 'W', status: 'Active' })).toEqual({
        Filter: 'WorklistDefnList',
        FilterParameter: 'W^Active',
        DisplayFields: 'WorklistDefnList',
        Input: '[falls',
        PageSize: 25,
        MaxToReturn: 1000,
      });
    });

    it('lists everything for a blank term and no filters (Input "?", FilterParameter "^")', () => {
      const p = worklistRuleListParameters('', 25);
      expect(p.Input).toBe('?');
      expect(p.FilterParameter).toBe('^');
    });

    it('never sends a FunctionCode (it made the server return the default columns)', () => {
      expect('FunctionCode' in worklistRuleListParameters('', 25)).toBeFalse();
    });
  });

  it('hard-codes the Type filter keys W / F / P (US 1776379)', () => {
    expect(WORKLIST_RULE_TYPE_FILTER_OPTIONS.map((o) => o.key)).toEqual(['all', 'W', 'F', 'P']);
    expect(WORKLIST_RULE_TYPE_FILTER_OPTIONS.map((o) => o.text)).toEqual(['All types', 'Worklist', 'Focus', 'Patient Tracking']);
  });

  it('shows Name, Code, Type, Monitoring, Status, Last Modified — no Assignee column', () => {
    expect(WORKLIST_RULE_LIST_COLUMNS.map((c) => c.header)).toEqual(['Name', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified']);
  });

  it('maps the verified response by header name, not position', () => {
    const response = {
      WorkID: 7,
      ColumnHeaders: ['Name', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified'],
      Results: {
        Dict: [
          // Key order deliberately differs from the header order.
          { 'Last Modified': '9/28/2026', Status: 'Active', OID: '209125', DisplayValue: 'ASHMEDWORK', Code: '2414', Name: 'ASHMEDWORK', Monitoring: 'Module', Type: 'Worklist' },
        ],
      },
    } as unknown as DictLookupResults;
    expect(toWorklistRuleRows(response)).toEqual([
      { OID: 209125, Name: 'ASHMEDWORK', Code: '2414', Type: 'Worklist', Monitoring: 'Module', Status: 'Active', LastModified: '9/28/2026' },
    ]);
  });

  it('uses the first page headers for a page response that omits them, and blank Monitoring renders a dash', () => {
    const page = { Results: { Dict: [{ OID: '5', Name: 'P1', Code: 'P1', Type: 'Patient Tracking', Monitoring: '', Status: '', 'Last Modified': '' }] } } as unknown as DictLookupResults;
    const [row] = toWorklistRuleRows(page, ['Name', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified']);
    expect(row.Type).toBe('Patient Tracking');
    expect(WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'Monitoring')?.value?.(row)).toBe('—');
  });

  it('reads the Status column for the active state', () => {
    expect(isActiveWorklistRuleRow({ Status: 'Active' } as never)).toBeTrue();
    expect(isActiveWorklistRuleRow({ Status: 'Inactive' } as never)).toBeFalse();
  });

  it('hands a copy and a pre-load to the editor once', () => {
    stashWorklistRuleCopy(11, { OID: 0, Name: 'Src', TypeOfRule: 'Focus' }, { OID: 4, Name: 'Src' });
    expect(takeWorklistRuleCopy(11)?.source.Name).toBe('Src');
    expect(takeWorklistRuleCopy(11)).toBeNull();
    stashWorklistRulePreLoad(9, { lockId: 55, rule: { OID: 9 }, readOnly: false });
    expect(takeWorklistRulePreLoad(9)?.lockId).toBe(55);
    expect(takeWorklistRulePreLoad(9)).toBeNull();
    expect(takeWorklistRulePreLoad(0)).toBeNull();
  });

  it('the generated client no longer exposes the removed list endpoints', () => {
    const proto = WorklistRuleDefinitionService.prototype as unknown as Record<string, unknown>;
    expect(proto['worklistRuleDefinitionList']).toBeUndefined();
    expect(proto['worklistRuleDefinitionListPage']).toBeUndefined();
  });
});
