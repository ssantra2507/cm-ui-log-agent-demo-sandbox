import { ruleMatrix } from './worklist-rule-definition.matrix';

/** The rule-type × monitor matrix (engg-task "Business logic notes"; T3c AC). */
describe('worklist-rule-definition.matrix', () => {
  it('offers Elapsed Time for Worklist rules only (L5215-5219)', () => {
    expect(ruleMatrix('Worklist', '', false).monitorOptions.map((o) => o.key)).toContain('Elapsed Time');
    expect(ruleMatrix('Focus', '', false).monitorOptions.map((o) => o.key)).not.toContain('Elapsed Time');
    expect(ruleMatrix('PatientTrackingList', '', false).monitorOptions.map((o) => o.key)).not.toContain('Elapsed Time');
  });

  it('Registrant / Encounter hide Module and fix the target (no Appear More Than Once)', () => {
    const m = ruleMatrix('Worklist', 'Registrant', false);
    expect(m.moduleVisible).toBeFalse();
    expect(m.fixedTargetMonitor).toBeTrue();
    expect(ruleMatrix('Worklist', 'Encounter', false).fixedTargetMonitor).toBeTrue();
  });

  it('Indicator hides conditions, Reference date and Follow-up; disables Send email, VWL and Remove', () => {
    const m = ruleMatrix('Worklist', 'Indicator', true);
    expect(m.moduleVisible).toBeTrue();
    expect(m.moduleLabel).toBe('Indicator');
    expect(m.moduleLookup.dictionary).toBe('IndicatorToMonitor');
    expect(m.conditionsVisible).toBeFalse();
    expect(m.referenceDateVisible).toBeFalse();
    expect(m.followupVisible).toBeFalse();
    expect(m.sendEmailDisabled).toBeTrue();
    expect(m.vwlDisabled).toBeTrue();
    expect(m.removeDisabled).toBeTrue();
    expect(m.recipientsAllowed).toBeFalse();
    expect(m.indicatorDetailsVisible).toBeTrue();
  });

  it('Elapsed Time shows Date/Time + Follow-up after only once a module is chosen', () => {
    expect(ruleMatrix('Worklist', 'Elapsed Time', false).elapsedVisible).toBeFalse();
    const m = ruleMatrix('Worklist', 'Elapsed Time', true);
    expect(m.elapsedVisible).toBeTrue();
    expect(m.moduleLookup.dictionary).toBe('MonitorElapsedTimeMods');
    expect(m.referenceDateVisible).toBeFalse();
    expect(m.followupVisible).toBeFalse();
  });

  it('Module / Multiples read SmarTrackTables with the rule type filter parameter', () => {
    expect(ruleMatrix('Focus', 'Module', false).moduleLookup).toEqual({
      dictionary: 'SmarTrackTables',
      filter: 'SmarTrackDefnEpisodes',
      filterParameter: '5',
    });
    expect(ruleMatrix('PatientTrackingList', 'Multiples', false).moduleLookup).toEqual({
      dictionary: 'SmarTrackTables',
      filter: 'SmarTrackDefnMultiples',
      filterParameter: '6',
    });
    expect(ruleMatrix('Worklist', 'Multiples', false).moduleLabel).toBe('Multiple');
  });

  it('Worklist-only surfaces: Assignee tab, Access function (required), Instructions, Follow-up', () => {
    const w = ruleMatrix('Worklist', 'Module', true);
    expect(w.assigneeTabVisible && w.accessFunctionRequired && w.instructionsVisible && w.followupVisible).toBeTrue();
    const f = ruleMatrix('Focus', 'Module', true);
    expect(f.assigneeTabVisible || f.accessFunctionRequired || f.instructionsVisible || f.followupVisible).toBeFalse();
    expect(f.isFocus).toBeTrue();
  });

  it('no monitor yet: nothing below the radios', () => {
    const m = ruleMatrix('Worklist', '', false);
    expect(m.moduleVisible).toBeFalse();
    expect(m.conditionsVisible).toBeFalse();
  });
});
