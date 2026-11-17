import { DictLookupResults, WorklistRuleDefinitionService } from 'projects/cm-midas-api';
import {
  assigneeRulesText,
  autoCompleteText,
  buildWorklistAssigneeFilterParameter,
  buildWorklistRuleFilterParameter,
  isActiveWorklistRuleRow,
  ruleTypeText,
  stashWorklistRuleCopy,
  stashWorklistRulePreLoad,
  takeWorklistRuleCopy,
  takeWorklistRulePreLoad,
  toWorklistAssignees,
  toWorklistRuleRows,
  worklistAssigneeParameters,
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
    it('sends the verified payload: WorklistDefnList filter and display fields, TypeCode^Status, the configured MaxToReturn', () => {
      expect(worklistRuleListParameters('falls', 25, { type: 'W', status: 'Active' }, 500)).toEqual({
        Filter: 'WorklistDefnList',
        FilterParameter: 'W^Active',
        DisplayFields: 'WorklistDefnList',
        Input: '[falls',
        SearchIndices: 'NameCode',
        PageSize: 25,
        MaxToReturn: 500,
      });
    });

    it('omits MaxToReturn when none is configured, as Indicator Definition', () => {
      expect('MaxToReturn' in worklistRuleListParameters('falls', 25)).toBeFalse();
      expect('MaxToReturn' in worklistRuleListParameters('falls', 25, undefined, 0)).toBeFalse();
    });

    it('lists everything for a blank term and no filters (Input "?", FilterParameter "^")', () => {
      const p = worklistRuleListParameters('', 25);
      expect(p.Input).toBe('?');
      expect(p.FilterParameter).toBe('^');
    });

    it('sends the Name index for an unsearched list (the default index returns every rule twice) and NameCode for a typed term', () => {
      expect(worklistRuleListParameters('', 25).SearchIndices).toBe('Name');
      expect(worklistRuleListParameters('?', 25).SearchIndices).toBe('Name');
      expect(worklistRuleListParameters('falls', 25).SearchIndices).toBe('NameCode');
    });

    it('never sends a FunctionCode (it made the server return the default columns)', () => {
      expect('FunctionCode' in worklistRuleListParameters('', 25)).toBeFalse();
    });
  });

  it('hard-codes the Type filter keys W / F / P (US 1776379)', () => {
    expect(WORKLIST_RULE_TYPE_FILTER_OPTIONS.map((o) => o.key)).toEqual(['all', 'W', 'F', 'P']);
    expect(WORKLIST_RULE_TYPE_FILTER_OPTIONS.map((o) => o.text)).toEqual(['All types', 'Worklist rule', 'Focus rule', 'Patient tracking list']);
  });

  it('shows Name, Code, Type, Assignee, Monitoring, Auto-complete, Status, Last Modified (the Assignee column rides the assignee filter)', () => {
    expect(WORKLIST_RULE_LIST_COLUMNS.map((c) => c.header)).toEqual([
      'Name',
      'Code',
      'Type',
      'Assignee',
      'Monitoring',
      'Auto-complete',
      'Status',
      'Last Modified',
    ]);
  });

  it('lets the Monitoring, Auto-complete and Status columns sort as text', () => {
    for (const field of ['Monitoring', 'AutoComplete', 'Status']) {
      const column = WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === field);
      expect(column?.sortable).withContext(field).not.toBe(false);
      expect(column?.dataType).withContext(field).toBe('string');
    }
  });

  it('shows the Type column as Worklist Rule / Focus Rule / Patient Tracking List', () => {
    const type = WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'Type');
    expect(['Worklist', 'Focus', 'Patient Tracking', 'WORKLIST', ''].map((t) => type?.value?.({ Type: t }))).toEqual([
      'Worklist Rule',
      'Focus Rule',
      'Patient Tracking List',
      'Worklist Rule',
      '',
    ]);
    expect(ruleTypeText(undefined)).toBe('');
  });

  describe('Auto-complete column', () => {
    it('words the AutocompleteWL flag as Yes / No on a Worklist rule', () => {
      expect(['1', 'Y', 'Yes', 'true'].map((v) => autoCompleteText(v, 'Worklist'))).toEqual(['Yes', 'Yes', 'Yes', 'Yes']);
      expect(['0', 'N', 'No', 'false'].map((v) => autoCompleteText(v, 'Worklist'))).toEqual(['No', 'No', 'No', 'No']);
      expect(autoCompleteText('Other', 'Worklist')).toBe('Other');
    });

    it('a blank or unknown type shows a dash whatever the flag (the setting only exists on Worklist rules)', () => {
      const column = WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'AutoComplete');
      for (const flag of ['', 'No', 'Yes', '1']) {
        expect(column?.value?.({ Type: '', AutoComplete: flag })).withContext(`blank type, ${flag}`).toBe('—');
        expect(column?.value?.({ AutoComplete: flag })).withContext(`no type, ${flag}`).toBe('—');
        expect(column?.value?.({ Type: 'Something Else', AutoComplete: flag })).withContext(`unknown type, ${flag}`).toBe('—');
      }
      expect(autoCompleteText('Yes')).toBe('—');
    });

    it('a blank flag is No on a Worklist rule (box never ticked), a dash on Focus / Patient Tracking (no such setting)', () => {
      const column = WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'AutoComplete');
      expect(column?.value?.({ Type: 'Worklist', AutoComplete: '' })).toBe('No');
      expect(column?.value?.({ Type: 'Worklist' })).toBe('No');
      expect(column?.value?.({ Type: 'Focus', AutoComplete: '' })).toBe('—');
      expect(column?.value?.({ Type: 'Patient Tracking', AutoComplete: '' })).toBe('—');
      expect(autoCompleteText(undefined)).toBe('—');
    });

    it('Focus / Patient Tracking rules show a dash even when the lookup sends a flag for them', () => {
      const column = WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'AutoComplete');
      for (const flag of ['No', '0', 'Yes', '1']) {
        expect(column?.value?.({ Type: 'Focus', AutoComplete: flag })).withContext(`Focus ${flag}`).toBe('—');
        expect(column?.value?.({ Type: 'Patient Tracking', AutoComplete: flag })).withContext(`PT ${flag}`).toBe('—');
      }
      expect(column?.value?.({ Type: 'Worklist', AutoComplete: 'Yes' })).toBe('Yes');
      expect(column?.value?.({ Type: 'Worklist', AutoComplete: 'No' })).toBe('No');
    });

    it('maps the header however the lookup spells it', () => {
      for (const header of ['Auto Complete', 'AutoComplete', 'Auto-complete', 'AutocompleteWL']) {
        const response = {
          ColumnHeaders: ['Name', 'Type', header],
          Results: { Dict: [{ OID: '1', Name: 'R1', Type: 'Worklist', [header]: '1' }] },
        } as unknown as DictLookupResults;
        const [row] = toWorklistRuleRows(response);
        expect(row.AutoComplete).withContext(header).toBe('1');
        expect(WORKLIST_RULE_LIST_COLUMNS.find((c) => c.field === 'AutoComplete')?.value?.(row)).withContext(header).toBe('Yes');
      }
    });
  });

  describe('assignee filter', () => {
    it('appends the assignee OID as piece 3 of FilterParameter, and only when one is picked', () => {
      expect(buildWorklistRuleFilterParameter({ type: 'W', status: 'Active', assigneeOid: 65 })).toBe('W^Active^65');
      expect(buildWorklistRuleFilterParameter({ type: '', status: '', assigneeOid: 65 })).toBe('^^65');
      expect(buildWorklistRuleFilterParameter({ type: 'W', status: 'Active' })).toBe('W^Active');
      expect(buildWorklistRuleFilterParameter({ type: '', status: '', assigneeOid: 0 })).toBe('^');
    });

    it('sends the picked assignee through the list lookup', () => {
      expect(worklistRuleListParameters('', 25, { type: '', status: '', assigneeOid: 8 }).FilterParameter).toBe('^^8');
    });

    it('looks assignees up on WorklistAssignees / WorklistAssignee, indexed on Name, as a contains term', () => {
      expect(worklistAssigneeParameters(' Sm ')).toEqual(
        jasmine.objectContaining({ DisplayFields: 'WorklistAssignee', SearchIndices: 'Name', Input: '[Sm' })
      );
    });

    it('matches a first name: a bare term is sent [-prefixed, the user\'s own [ / ] syntax passes through (AB#1788922)', () => {
      expect(worklistAssigneeParameters('Rupesh').Input).toBe('[Rupesh');
      expect(worklistAssigneeParameters('Ya[Ru').Input).toBe('Ya[Ru');
      expect(worklistAssigneeParameters(']Yadav').Input).toBe(']Yadav');
    });

    it('sends a blank Input for a blank box, so every assignee is listed', () => {
      expect(worklistAssigneeParameters('').Input).toBe('');
      expect(worklistAssigneeParameters('   ').Input).toBe('');
    });

    it('builds the assignee FilterParameter as Type^Status^Search from the grid criteria (AB#1788922)', () => {
      expect(buildWorklistAssigneeFilterParameter({ type: '', status: '' }, '')).toBe('^^?');
      expect(buildWorklistAssigneeFilterParameter({ type: 'W', status: 'Active' }, 'test')).toBe('W^Active^[test');
      expect(buildWorklistAssigneeFilterParameter({ type: '', status: 'Inactive' }, ' test ')).toBe('^Inactive^[test');
    });

    it('never sends the picked assignee in the assignee FilterParameter (the list would collapse to that one person)', () => {
      expect(buildWorklistAssigneeFilterParameter({ type: 'F', status: '', assigneeOid: 65 }, 'abc')).toBe('F^^[abc');
    });

    it('sends the grid search in the same transformed form as the grid Input', () => {
      const filters = { type: 'W' as const, status: 'Active' };
      const gridInput = worklistRuleListParameters('test', 25, filters).Input;
      expect(worklistAssigneeParameters('', filters, 'test').FilterParameter).toBe(`W^Active^${gridInput}`);
    });

    it('defaults the assignee FilterParameter to every type / status / rule', () => {
      expect(worklistAssigneeParameters('Sm').FilterParameter).toBe('^^?');
    });

    it('maps the assignee lookup to OID / trimmed name / rule count and drops blanks', () => {
      const response = {
        Results: {
          Dict: [
            { OID: '8', DisplayValue: 'Smith,Sally ', Assignee: 'Smith,Sally ', Rules: '1' },
            { OID: '65', DisplayValue: 'Theodore,Lois', Assignee: 'Theodore,Lois', Rules: '27' },
            { OID: '0', DisplayValue: '', Assignee: '', Rules: '3' },
          ],
        },
      } as unknown as DictLookupResults;
      expect(toWorklistAssignees(response)).toEqual([
        { OID: 8, Name: 'Smith,Sally', Rules: 1 },
        { OID: 65, Name: 'Theodore,Lois', Rules: 27 },
      ]);
    });

    it('words the rule count', () => {
      expect(assigneeRulesText(1)).toBe('1 rule');
      expect(assigneeRulesText(3)).toBe('3 rules');
    });
  });

  it('maps the verified response by header name, not position', () => {
    const response = {
      WorkID: 7,
      ColumnHeaders: ['Name', 'Code', 'Type', 'Assignee', 'Monitoring', 'Status', 'Last Modified'],
      Results: {
        Dict: [
          // Key order deliberately differs from the header order.
          { 'Last Modified': '9/28/2026', Status: 'Active', OID: '209125', DisplayValue: 'ASHMEDWORK', Code: '2414', Name: 'ASHMEDWORK', Monitoring: 'Module', Type: 'Worklist', Assignee: 'ash,emp' },
        ],
      },
    } as unknown as DictLookupResults;
    expect(toWorklistRuleRows(response)).toEqual([
      { OID: 209125, Name: 'ASHMEDWORK', Code: '2414', Type: 'Worklist', Assignee: 'ash,emp', Monitoring: 'Module', AutoComplete: '', Status: 'Active', LastModified: '9/28/2026' },
    ]);
  });

  it('uses the first page headers for a page response that omits them, and blank Monitoring renders a dash', () => {
    const page = { Results: { Dict: [{ OID: '5', Name: 'P1', Code: 'P1', Type: 'Patient Tracking', Assignee: '', Monitoring: '', Status: '', 'Last Modified': '' }] } } as unknown as DictLookupResults;
    const [row] = toWorklistRuleRows(page, ['Name', 'Code', 'Type', 'Assignee', 'Monitoring', 'Status', 'Last Modified']);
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
