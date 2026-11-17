import { SmarTrackRules, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import {
  buildRulePayload,
  copyAsNewBase,
  editableRuleType,
  monitorKeyOf,
  resetRuleForMonitor,
  ruleToFormValue,
  targetTableOf,
} from './worklist-rule-definition.mapper';
import { emptyRuleFormValue, RuleFormValue } from './worklist-rule-definition.model';

/**
 * Save-mapper spec (T15g): legacy `UpdateData` (WorklistRuleDefn.vb L4160-4330) and `LoadRule`
 * (L5193-5586). Every member the save writes is pinned, including the three fields the T2 DTO extension
 * added (`AssignedToProvider`, `SendProviderEmail`, `AutocompleteWL`), enum NAMES on the wire, and the
 * `ConditionsGet` order.
 */
describe('worklist-rule-definition.mapper', () => {
  const form = (patch: Partial<RuleFormValue> = {}): RuleFormValue => ({
    ...emptyRuleFormValue(),
    Description: 'My rule',
    Code: 'MYRULE',
    Monitor: 'Module',
    Module: { OID: 77, Name: 'HCM REVIEW', Code: '' },
    SampleRate: '50',
    ...patch,
  });

  const payload = (patch: Partial<RuleFormValue> = {}, base: SmarTrackRules | null = null, type: 'Worklist' | 'Focus' | 'PatientTrackingList' = 'Worklist') =>
    buildRulePayload({ base, ruleType: type, form: form(patch), conditions: [], instructions: 'Do this' });

  describe('TargetTable / MonitorType (L4165-4203)', () => {
    it('Registrant writes 103 and MonitorRegistrants', () => {
      const rule = payload({ Monitor: 'Registrant', Module: null });
      expect(rule.TargetTable).toEqual({ OID: 103 });
      expect(rule.MonitorType).toBe('MonitorRegistrants');
    });

    it('Encounter writes 116 and MonitorEncounters', () => {
      const rule = payload({ Monitor: 'Encounter', Module: null });
      expect(rule.TargetTable).toEqual({ OID: 116 });
      expect(rule.MonitorType).toBe('MonitorEncounters');
    });

    it('Module / Multiples write the chosen table', () => {
      expect(payload().TargetTable).toEqual({ OID: 77, Name: 'HCM REVIEW' });
      expect(payload().MonitorType).toBe('MonitorModule');
      expect(payload({ Monitor: 'Multiples' }).MonitorType).toBe('MonitorMultiple');
    });

    it('Indicator writes IndicatorToMonitor and leaves the loaded TargetTable alone', () => {
      const base: SmarTrackRules = { OID: 9, TargetTable: { OID: 555, Name: 'KEEP' }, TypeOfRule: 'Worklist' };
      const rule = payload({ Monitor: 'Indicator', Module: { OID: 12, Name: 'IND', Code: '' } }, base);
      expect(rule.MonitorType).toBe('MonitorIndicator');
      expect(rule.IndicatorToMonitor).toEqual({ OID: 12, Name: 'IND' });
      expect(rule.TargetTable).toEqual({ OID: 555, Name: 'KEEP' });
    });

    it('Elapsed Time writes the module, the elapsed variable and the elapsed time', () => {
      const rule = payload({ Monitor: 'Elapsed Time', ElapsedField: { OID: 4, Name: 'Admit Date', Code: '' }, ElapsedTime: '2.5' });
      expect(rule.MonitorType).toBe('MonitorElapsedTime');
      expect(rule.TargetTable).toEqual({ OID: 77, Name: 'HCM REVIEW' });
      expect(rule.ElapsedTimeVarToMonitor).toEqual({ OID: 4, Name: 'Admit Date' });
      expect(rule.ElapsedTime).toBe('2.5');
    });

    it('targetTableOf returns null for Indicator', () => {
      expect(targetTableOf(form({ Monitor: 'Indicator' }))).toBeNull();
    });
  });

  describe('common members', () => {
    it('writes Name, Code, Active, SampleRate, Instructions, TypeOfRule and the reference date', () => {
      const rule = payload({ Active: false, ReferenceDate: { OID: 3, Name: 'Admit', Code: '' } });
      expect(rule.Name).toBe('My rule');
      expect(rule.Code).toBe('MYRULE');
      expect(rule.Active).toBeFalse();
      expect(rule.SampleRate).toBe('50');
      expect(rule.Instructions).toBe('Do this');
      expect(rule.TypeOfRule).toBe('Worklist');
      expect(rule.ReferenceDateVar).toEqual({ OID: 3, Name: 'Admit' });
    });

    it('clears an unset reference date and always sends a VWL term (OID 0 when none, L4311)', () => {
      const rule = payload({}, { OID: 1, ReferenceDateVar: { OID: 9 } });
      expect(rule.ReferenceDateVar).toBeNull();
      expect(rule.VirtualWorklistTarget).toEqual({ OID: 0, Name: '' });
    });

    it('keeps members the form does not own from the loaded rule (UpdateData mutates mSTRule)', () => {
      const base: SmarTrackRules = { OID: 42, LockID: 900, IndicatorIdentifier: 'X', CorporateRule: true };
      const rule = payload({}, base);
      expect(rule.OID).toBe(42);
      expect(rule.LockID).toBe(900);
      expect(rule.IndicatorIdentifier).toBe('X');
      expect(rule.CorporateRule).toBeTrue();
      expect(base.Name).toBeUndefined();
    });
  });

  describe('Worklist members and enum names', () => {
    it('writes the Assignment fields with enum NAMES and the three DTO-extension fields', () => {
      const rule = payload({
        Title: 'WL Title',
        AssignTo: { OID: 5, Name: 'Smith', Code: '' },
        SendEmail: 'MultipleTimes',
        ProviderAssignTo: null,
        SendProviderEmail: 'Daily',
        AccessFunction: { OID: 8, Name: 'HCM', Code: '' },
        AppearMoreThanOnce: true,
        AutoComplete: true,
        AllowRemove: false,
        FollowupDays: '3',
        FollowupAttribute: 'Before',
        VirtualWorklist: { OID: 6, Name: 'VWL', Code: '' },
        Recipients: [
          { Recipient: { OID: 10, Name: 'A', Code: '' }, EmailOption: 'Daily' },
          { Recipient: { OID: 11, Name: 'B', Code: '' }, EmailOption: 'MultipleTimes' },
          { Recipient: null, EmailOption: 'Daily' },
        ],
      });
      expect(rule.WorklistText).toBe('WL Title');
      expect(rule.Reviewer).toEqual({ OID: 5, Name: 'Smith' });
      expect(rule.EMail).toBe('MultipleTimes');
      expect(rule.SendProviderEmail).toBe('Daily');
      expect(rule.AssignedToProvider).toBeNull();
      expect(rule.AutocompleteWL).toBeTrue();
      expect(rule.DefaultFunction).toEqual({ OID: 8, Name: 'HCM' });
      expect(rule.WorklistDupsOK).toBeTrue();
      expect(rule.RemoveNonQualifiedRules).toBeFalse();
      expect(rule.FollowupDays).toBe('3');
      expect(rule.FollowupAttribute).toBe('Before');
      expect(rule.VirtualWorklistTarget).toEqual({ OID: 6, Name: 'VWL' });
      expect(rule.AdditionalEMailRecipients).toEqual([
        { Recipient: { OID: 10 }, EmailOption: 'Daily' },
        { Recipient: { OID: 11 }, EmailOption: 'MultipleTimes' },
      ]);
    });

    it('writes AssignedToProvider when a provider is the primary assignee', () => {
      const rule = payload({ ProviderAssignTo: { OID: 21, Name: 'Dr X', Code: '' }, SendProviderEmail: 'MultipleTimes' });
      expect(rule.AssignedToProvider).toEqual({ OID: 21, Name: 'Dr X' });
      expect(rule.SendProviderEmail).toBe('MultipleTimes');
      expect(rule.Reviewer).toBeNull();
    });

    it('sends null recipients when there are none, and keeps a loaded FollowupAttribute when none is chosen (L4229)', () => {
      const rule = payload({ FollowupAttribute: '' }, { OID: 1, FollowupAttribute: 'After', AdditionalEMailRecipients: [{ Recipient: { OID: 1 } }] });
      expect(rule.AdditionalEMailRecipients).toBeNull();
      expect(rule.FollowupAttribute).toBe('After');
    });

    it('does not write Worklist members on a Focus rule, and writes FocusFile', () => {
      const rule = payload({ Focus: { OID: 31, Name: 'FOCUS A', Code: '' }, Title: 'ignored' }, null, 'Focus');
      expect(rule.FocusFile).toEqual({ OID: 31, Name: 'FOCUS A' });
      expect(rule.WorklistText).toBeUndefined();
      expect(rule.EMail).toBeUndefined();
      expect(rule.AutocompleteWL).toBeUndefined();
      expect(rule.TypeOfRule).toBe('Focus');
    });

    it('a Patient Tracking List rule writes neither Worklist nor Focus members', () => {
      const rule = payload({}, null, 'PatientTrackingList');
      expect(rule.TypeOfRule).toBe('PatientTrackingList');
      expect(rule.FocusFile).toBeUndefined();
      expect(rule.Reviewer).toBeUndefined();
    });
  });

  describe('conditions in ConditionsGet order (L3910-3986)', () => {
    it('sends each group header followed by its members, with ContainedBy and operators', () => {
      const flat: SmarTrackRulesQualifyingConditions[] = [
        { Variable: { OID: 1, Name: 'A' }, LogicalOperator: 'Or' },
        { GroupName: 'Group Condition 1', LogicalOperator: 'Or', NotCondition: true },
        { Variable: { OID: 2, Name: 'B' }, ContainedBy: 'Group Condition 1', LogicalOperator: 'And' },
        { Variable: { OID: 3, Name: 'C' }, ContainedBy: 'Group Condition 1', LogicalOperator: 'And' },
        { Variable: { OID: 4, Name: 'D' }, LogicalOperator: 'Or' },
      ];
      const rule = buildRulePayload({
        base: null,
        ruleType: 'Worklist',
        form: form(),
        // The builder's `toFlat` already emits this order (group header, then its members); the mapper copies it as-is.
        conditions: flat,
        instructions: '',
      });
      expect(rule.QualifyingConditions.map((c) => c.Variable?.Name ?? c.GroupName)).toEqual(['A', 'Group Condition 1', 'B', 'C', 'D']);
      expect(rule.QualifyingConditions[2].ContainedBy).toBe('Group Condition 1');
      expect(rule.QualifyingConditions[1].NotCondition).toBeTrue();
      expect(rule.QualifyingConditions.map((c) => c.LogicalOperator)).toEqual(['Or', 'Or', 'And', 'And', 'Or']);
    });
  });

  describe('LoadRule (form value from a loaded rule)', () => {
    const loaded: SmarTrackRules = {
      OID: 5,
      Name: 'Loaded',
      Code: 'L1',
      TypeOfRule: 'Worklist',
      MonitorType: 'MonitorModule',
      TargetTable: { OID: 77, Name: '@HCM@ REVIEW' },
      SampleRate: '100',
      Active: true,
      RemoveNonQualifiedRules: true,
      AutocompleteWL: true,
      FollowupDays: '2',
      FollowupAttribute: 'After',
      WorklistText: 'Title',
      WorklistDupsOK: true,
      Reviewer: { OID: 3, Name: 'Rev' },
      AssignedToProvider: { OID: 4, Name: 'Prov' },
      DefaultFunction: { OID: 8, Name: 'HCM' },
      EMail: 'Daily',
      SendProviderEmail: 'MultipleTimes',
      AdditionalEMailRecipients: [{ Recipient: { OID: 10, Name: 'A' }, EmailOption: 'MultipleTimes' }],
    };

    it('round-trips every Assignment member, strips "@" from the table name (L5250)', () => {
      const value = ruleToFormValue(loaded, 'Worklist');
      expect(value.Module).toEqual({ OID: 77, Name: 'HCM REVIEW', Code: '' });
      expect(value.ProviderAssignTo?.OID).toBe(4);
      expect(value.SendProviderEmail).toBe('MultipleTimes');
      expect(value.AutoComplete).toBeTrue();
      expect(value.Recipients).toEqual([{ Recipient: { OID: 10, Name: 'A', Code: '' }, EmailOption: 'MultipleTimes' }]);
      const back = buildRulePayload({ base: loaded, ruleType: 'Worklist', form: value, conditions: [], instructions: '' });
      expect(back.AssignedToProvider).toEqual({ OID: 4, Name: 'Prov' });
      expect(back.SendProviderEmail).toBe('MultipleTimes');
      expect(back.AutocompleteWL).toBeTrue();
      expect(back.EMail).toBe('Daily');
      expect(back.TargetTable).toEqual({ OID: 77, Name: 'HCM REVIEW' });
    });

    it('a new rule gets the legacy defaults (Active, Sample Rate 100, Remove checked)', () => {
      const value = ruleToFormValue(null, 'Worklist');
      expect(value.Active).toBeTrue();
      expect(value.SampleRate).toBe('100');
      expect(value.AllowRemove).toBeTrue();
    });

    it('an indicator rule loads with Remove unchecked and no recipients (L5357-5360)', () => {
      const value = ruleToFormValue({ ...loaded, MonitorType: 'MonitorIndicator', IndicatorToMonitor: { OID: 12, Name: 'IND' } }, 'Worklist');
      expect(value.Monitor).toBe('Indicator');
      expect(value.Module?.OID).toBe(12);
      expect(value.AllowRemove).toBeFalse();
      expect(value.Recipients).toEqual([]);
    });

    it('an elapsed-time rule loads its variable and time and drops the reference date', () => {
      const value = ruleToFormValue(
        { ...loaded, MonitorType: 'MonitorElapsedTime', ElapsedTimeVarToMonitor: { OID: 4, Name: 'D' }, ElapsedTime: '3', ReferenceDateVar: { OID: 9 } },
        'Worklist'
      );
      expect(value.ElapsedField?.OID).toBe(4);
      expect(value.ElapsedTime).toBe('3');
      expect(value.ReferenceDate).toBeNull();
    });

    it('maps monitor types and rule types', () => {
      expect(monitorKeyOf('MonitorMultiple')).toBe('Multiples');
      expect(monitorKeyOf('NotApplicable')).toBe('');
      expect(editableRuleType({ TypeOfRule: 'Focus' })).toBe('Focus');
      expect(editableRuleType({ TypeOfRule: 'Count' })).toBeNull();
    });
  });

  describe('Copy From and Monitor reset', () => {
    it('copyAsNewBase clears WorklistText and Instructions (L2953-2955)', () => {
      const base = copyAsNewBase({ OID: 0, Name: 'X', WorklistText: 'T', Instructions: 'I', Code: 'C' });
      expect(base.WorklistText).toBe('');
      expect(base.Instructions).toBe('');
      expect(base.Name).toBe('X');
    });

    it('a different monitor on a loaded rule keeps only OID and the new monitor type (L2565-2573)', () => {
      const base: SmarTrackRules = { OID: 5, MonitorType: 'MonitorModule', LockID: 9, TargetTable: { OID: 77 } };
      expect(resetRuleForMonitor(base, 'Encounter')).toEqual({ OID: 5, MonitorType: 'MonitorEncounters' });
      expect(resetRuleForMonitor(base, 'Module')).toBe(base);
      expect(resetRuleForMonitor(null, 'Module')).toBeNull();
    });
  });

  describe('Note (D-15, modern-only SmarTrackRules.Note)', () => {
    it('writes Notes to Note on every save, blank included (IRIS Set rewrites ^MIDIC(136,LFN,12))', () => {
      expect(payload({ Notes: 'Reviewed quarterly' }).Note).toBe('Reviewed quarterly');
      expect(payload({ Notes: '' }).Note).toBe('');
    });

    it('reads Note back into Notes, and a rule without one into blank', () => {
      expect(ruleToFormValue({ OID: 1, Note: 'Keep', TypeOfRule: 'Focus' }, 'Focus').Notes).toBe('Keep');
      expect(ruleToFormValue({ OID: 1, TypeOfRule: 'Focus' }, 'Focus').Notes).toBe('');
    });
  });
});
