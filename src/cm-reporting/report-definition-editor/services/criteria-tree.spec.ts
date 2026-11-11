import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import {
  applyFlatMode,
  buildCriteriaTree,
  carryParameterDataTypes,
  criteriaMode,
  criterionSummary,
  flattenCriteriaTree,
  groupNameError,
  levelJoin,
  moveToContainer,
  newGroup,
  removeCriterion,
  removeGroup,
  setLevelJoin,
} from './criteria-tree';

describe('criteria-tree (Phase 5 nested groups)', () => {
  // A legacy-shaped set: (A AND (B OR C)) OR D
  const outer: ReporTrackReportParameter = { OID: 1, ParameterType: 'ParameterGroup', DisplayName: 'Outer', LogicalJoin: 'OR', ContainerParameterOID: 0 };
  const a: ReporTrackReportParameter = { OID: 2, ParameterType: 'Data', DisplayName: 'A', Operator: 'EqualTo', LogicalJoin: 'AND', ContainerParameterOID: 1, PredicateValues: [{ OID: 0, Name: 'x' }] };
  const inner: ReporTrackReportParameter = { OID: 3, ParameterType: 'ParameterGroup', DisplayName: 'Inner', LogicalJoin: 'AND', ContainerParameterOID: 1 };
  const b: ReporTrackReportParameter = { OID: 4, ParameterType: 'Data', DisplayName: 'B', Operator: 'Between', LogicalJoin: 'OR', ContainerParameterOID: 3, PredicateValues: [{ Name: '1' }, { Name: '9' }] };
  const c: ReporTrackReportParameter = { OID: 5, ParameterType: 'Data', DisplayName: 'C', Operator: 'InList', LogicalJoin: 'OR', ContainerParameterOID: 3, PromptForValues: true };
  const d: ReporTrackReportParameter = { OID: 6, ParameterType: 'Data', DisplayName: 'D', Operator: 'IsEntered', LogicalJoin: 'OR', ContainerParameterOID: 0 };
  const all = (): ReporTrackReportParameter[] => [outer, a, inner, b, c, d].map((p) => ({ ...p }));

  it('builds the nested tree from ContainerParameterOID and flattens groups before members', () => {
    const roots = buildCriteriaTree(all());
    expect(roots.map((n) => n.parameter.DisplayName)).toEqual(['Outer', 'D']);
    expect(roots[0].children.map((n) => n.parameter.DisplayName)).toEqual(['A', 'Inner']);
    expect(roots[0].children[1].children.map((n) => n.parameter.DisplayName)).toEqual(['B', 'C']);
    expect(flattenCriteriaTree(roots).map((p) => p.DisplayName)).toEqual(['Outer', 'A', 'Inner', 'B', 'C', 'D']);
  });

  it('treats a container id naming no group as root (legacy Nothing reference)', () => {
    const roots = buildCriteriaTree([{ ...a, ContainerParameterOID: 99 }]);
    expect(roots.length).toBe(1);
  });

  it('derives the joined-by mode', () => {
    expect(criteriaMode(all())).toBe('Custom');
    expect(criteriaMode([{ ...d, LogicalJoin: 'OR' }])).toBe('OR');
    expect(criteriaMode([{ ...d, LogicalJoin: 'AND' }, { ...a, ContainerParameterOID: 0, LogicalJoin: 'OR' }])).toBe('AND');
  });

  it('flat mode removes groups, clears containers and resets every join', () => {
    const flat = applyFlatMode(all(), 'AND');
    expect(flat.map((p) => p.DisplayName)).toEqual(['A', 'B', 'C', 'D']);
    expect(flat.every((p) => p.ContainerParameterOID === 0 && p.LogicalJoin === 'AND')).toBeTrue();
  });

  it('one level shares one operator', () => {
    const next = setLevelJoin(all(), 3, 'AND');
    expect(next.filter((p) => p.ContainerParameterOID === 3).every((p) => p.LogicalJoin === 'AND')).toBeTrue();
    expect(next.find((p) => p.DisplayName === 'A').LogicalJoin).toBe('AND');
    expect(levelJoin(all(), 0)).toBe('OR');
  });

  it('creates a group the way legacy does', () => {
    const group = newGroup(all(), 0, -7);
    expect(group).toEqual(jasmine.objectContaining({ OID: -7, DisplayName: 'New Parameter Group 3', Operator: 'Between', ParameterType: 'ParameterGroup', LogicalJoin: 'OR' }));
  });

  it('moves a criterion into a group, taking the level operator, and never a group into its own descendant', () => {
    const params = all();
    const moved = moveToContainer(params, params.find((p) => p.DisplayName === 'D'), 3);
    const dNow = moved.find((p) => p.DisplayName === 'D');
    expect(dNow.ContainerParameterOID).toBe(3);
    expect(dNow.LogicalJoin).toBe('OR');
    const refused = moveToContainer(params, params.find((p) => p.DisplayName === 'Outer'), 3);
    expect(refused.find((p) => p.DisplayName === 'Outer').ContainerParameterOID).toBe(0);
  });

  it('removing a group lifts its members into the parent level', () => {
    const params = all();
    const next = removeGroup(params, params.find((p) => p.DisplayName === 'Inner'));
    expect(next.map((p) => p.DisplayName)).toEqual(['Outer', 'A', 'B', 'C', 'D']);
    expect(next.find((p) => p.DisplayName === 'B').ContainerParameterOID).toBe(1);
  });

  it('deleting the last member removes an emptied group in one pass only', () => {
    const params = all();
    let next = removeCriterion(params, params.find((p) => p.DisplayName === 'B'));
    next = removeCriterion(next, next.find((p) => p.DisplayName === 'C'));
    expect(next.some((p) => p.DisplayName === 'Inner')).toBeFalse();
    expect(next.some((p) => p.DisplayName === 'Outer')).toBeTrue();
  });

  it('validates group names with legacy messages', () => {
    expect(groupNameError(' ')).toContain('cannot be blank');
    expect(groupNameError('Ok')).toBe('');
  });

  it('lists only the invalid characters present, in the "Cannot contain" style (same chars as noInvalidCacheCharacters)', () => {
    expect(groupNameError('Test^Name')).toBe('Cannot contain ^');
    expect(groupNameError('Test~Name')).toBe('Cannot contain ~');
    expect(groupNameError('Test\\Name')).toBe('Cannot contain \\');
    // Two invalid characters: joined with "or".
    expect(groupNameError('Test^Name~')).toBe('Cannot contain ^ or ~');
    // Three: comma-separated, "or" before the last.
    expect(groupNameError('Test^Name~\\')).toBe('Cannot contain ^, ~, or \\');
  });

  it('summarises criteria as legacy grid does', () => {
    expect(criterionSummary(a)).toBe('A Equal to "x"');
    expect(criterionSummary(b)).toBe('B Between "1" and "9"');
    expect(criterionSummary(c)).toBe('C In list <Ask>');
    expect(criterionSummary(d)).toBe('D Is entered');
  });
});

/**
 * A save response echoes the parameters WITHOUT their derived `DataType` (the server computes it on load only).
 * Adopting it raw turned every date criterion's run-time prompt into a plain text box until the next full load.
 */
describe('carryParameterDataTypes', () => {
  const eventDate: ReporTrackReportParameter = {
    OID: 2,
    DisplayName: 'Event Date',
    DataSourceFields: ['CSQL.Risk.EventDate'],
    Operator: 'GreaterThan',
    PromptForValues: true,
    DataType: 'Date',
  };
  const formula: ReporTrackReportParameter = {
    OID: 3,
    DisplayName: 'Today +3 (Formula)',
    DataSourceFields: [],
    FormulaOID: 77,
    Operator: 'EqualTo',
    PromptForValues: true,
    DataType: 'Date',
  };
  const untyped = (p: ReporTrackReportParameter): ReporTrackReportParameter => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { DataType: _dropped, ...rest } = p;
    return rest;
  };

  it('restores the sent DataType onto every untyped returned parameter, fields and formulas alike', () => {
    const result = carryParameterDataTypes([untyped(eventDate), untyped(formula)], [eventDate, formula]);
    expect(result.map((p) => p.DataType)).toEqual(['Date', 'Date']);
  });

  /** A new criterion's temporary negative OID is renumbered by the save — the OID alone can't find it. */
  it('matches a renumbered criterion by its identity', () => {
    const sentNew = { ...eventDate, OID: -1 };
    const result = carryParameterDataTypes([untyped({ ...eventDate, OID: 9 })], [sentNew]);
    expect(result[0].DataType).toBe('Date');
  });

  /** Renumbering can hand a criterion an OID another one had — identity must win over OID. */
  it('prefers identity over a colliding OID from a different criterion', () => {
    const textField: ReporTrackReportParameter = {
      OID: 2,
      DisplayName: 'Comment',
      DataSourceFields: ['CSQL.Risk.Comment'],
      Operator: 'IsLike',
      DataType: 'String',
    };
    // The returned Event Date now carries OID 2, which was the TEXT field's OID when sent.
    const result = carryParameterDataTypes([untyped({ ...eventDate, OID: 2 })], [textField, { ...eventDate, OID: -1 }]);
    expect(result[0].DataType).toBe('Date');
  });

  it('never overrides a type the server did return', () => {
    const result = carryParameterDataTypes([{ ...eventDate, DataType: 'DateTime' }], [eventDate]);
    expect(result[0].DataType).toBe('DateTime');
  });

  it('leaves a parameter with no sent counterpart untouched, and tolerates null lists', () => {
    expect(carryParameterDataTypes([untyped(eventDate)], [])[0].DataType).toBeUndefined();
    expect(carryParameterDataTypes(null, [eventDate])).toEqual([]);
    expect(carryParameterDataTypes([untyped(eventDate)], null)[0].DataType).toBeUndefined();
  });
});
