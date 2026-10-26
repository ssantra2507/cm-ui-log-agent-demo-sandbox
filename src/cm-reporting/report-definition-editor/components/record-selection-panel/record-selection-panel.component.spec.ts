import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ParameterType } from '../../services/record-selection-data';
import { CriterionMove, RecordSelectionPanelComponent } from './record-selection-panel.component';

describe('RecordSelectionPanelComponent (§6 Phase 5, nested-group right rail)', () => {
  let fixture: ComponentFixture<RecordSelectionPanelComponent>;
  let component: RecordSelectionPanelComponent;

  const field = (oid: number, overrides: Partial<ReporTrackReportParameter> = {}): ReporTrackReportParameter => ({
    OID: oid,
    ParameterType: ParameterType.Data,
    DisplayName: `Field ${oid}`,
    Operator: 'EqualTo',
    LogicalJoin: 'AND',
    ContainerParameterOID: 0,
    PredicateValues: [{ OID: 0, Name: 'x' }],
    ...overrides,
  });

  const group = (oid: number, overrides: Partial<ReporTrackReportParameter> = {}): ReporTrackReportParameter => ({
    OID: oid,
    ParameterType: ParameterType.ParameterGroup,
    DisplayName: `Group ${oid}`,
    LogicalJoin: 'AND',
    ContainerParameterOID: 0,
    ...overrides,
  });

  const indicator = (oid: number): ReporTrackReportParameter => ({
    OID: oid,
    ParameterType: ParameterType.Indicator,
    DisplayName: `Ind. - X`,
    LogicalJoin: 'AND',
    ContainerParameterOID: 0,
  });

  const dragEvent = (dataTransfer: Partial<DataTransfer> = {}): DragEvent =>
    ({
      preventDefault: () => undefined,
      stopPropagation: () => undefined,
      dataTransfer: { setData: () => undefined, ...dataTransfer } as DataTransfer,
    } as unknown as DragEvent);

  /** Re-uses this test's fixture, so outputs subscribed before a second call keep receiving. */
  const create = (parameters: ReporTrackReportParameter[], readOnly = false): RecordSelectionPanelComponent => {
    fixture.componentRef.setInput('parameters', parameters);
    fixture.componentRef.setInput('readOnly', readOnly);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RecordSelectionPanelComponent] }).compileComponents();
    fixture = TestBed.createComponent(RecordSelectionPanelComponent);
  });

  it('renders the remove icons as si-trash-2 at sm in the default tint, not critical red', () => {
    create([group(1), field(2, { ContainerParameterOID: 1 }), field(3)]);
    const icons: Element[] = Array.from(fixture.nativeElement.querySelectorAll('sympl-icon[name="si-trash-2"]'));
    expect(icons.length).toBeGreaterThan(0);
    icons.forEach((icon) => {
      expect(icon.getAttribute('size')).toBe('sm');
      expect(icon.hasAttribute('color')).toBeFalse();
    });
  });

  it('builds the tree and flags presence of a group / indicator', () => {
    component = create([field(1), group(2)]);
    expect(component.tree().length).toBe(2);
    expect(component.hasGroup()).toBeTrue();
    expect(component.hasIndicator()).toBeFalse();
  });

  it('disables "Add indicator" in the menu while a group exists', () => {
    component = create([group(1)]);
    expect(component.addMenuItems().find((m) => m.key === 'indicator')?.disabled).toBeTrue();
  });

  it('onAddMenuSelected emits addCondition for field/formula and addIndicator only without a group', () => {
    component = create([]);
    const conditions: unknown[] = [];
    const indicators: unknown[] = [];
    component.addCondition.subscribe((c) => conditions.push(c));
    component.addIndicator.subscribe(() => indicators.push(true));
    component.onAddMenuSelected(new CustomEvent('x', { detail: 'field' }));
    component.onAddMenuSelected(new CustomEvent('x', { detail: 'indicator' }));
    expect(conditions).toEqual([{ kind: 'field', containerOid: 0 }]);
    expect(indicators.length).toBe(1);
  });

  it('onAddMenuSelected refuses "indicator" while a group exists', () => {
    component = create([group(1)]);
    const indicators: unknown[] = [];
    component.addIndicator.subscribe(() => indicators.push(true));
    component.onAddMenuSelected(new CustomEvent('x', { detail: 'indicator' }));
    expect(indicators.length).toBe(0);
  });

  it('onAddGroup emits addGroup(0) only when no indicator exists', () => {
    component = create([indicator(1)]);
    const groups: number[] = [];
    component.addGroup.subscribe((oid) => groups.push(oid));
    component.onAddGroup();
    expect(groups.length).toBe(0);

    // Same fixture, same instance: the subscription above still listens.
    component = create([field(1)]);
    component.onAddGroup();
    expect(groups).toEqual([0]);
  });

  it('setJoin emits only when read/write and the join actually changes', () => {
    component = create([field(1, { LogicalJoin: 'AND' }), field(2, { LogicalJoin: 'AND' })]);
    const emitted: unknown[] = [];
    component.levelJoinChanged.subscribe((e) => emitted.push(e));
    component.setJoin(0, 'AND'); // unchanged
    expect(emitted.length).toBe(0);
    component.setJoin(0, 'OR');
    expect(emitted).toEqual([{ containerOid: 0, join: 'OR' }]);
  });

  it('setJoin is a no-op when readOnly', () => {
    component = create([field(1)], true);
    const emitted: unknown[] = [];
    component.levelJoinChanged.subscribe((e) => emitted.push(e));
    component.setJoin(0, 'OR');
    expect(emitted.length).toBe(0);
  });

  it('drag and drop: a row drop before a target emits a move, and dragging a group onto its own descendant is blocked', () => {
    const g1 = group(10);
    const g2 = group(20, { ContainerParameterOID: 10 });
    const f1 = field(1);
    component = create([f1, g1, g2]);

    component.onDragStart(f1, dragEvent());
    component.onDragOverRow(g1, 0, dragEvent());
    expect(component.isDropBefore(g1)).toBeTrue();
    const moves: CriterionMove[] = [];
    component.moved.subscribe((m) => moves.push(m));
    component.onDrop(dragEvent());
    expect(moves).toEqual([{ parameter: f1, containerOid: 0, before: g1 }]);

    component.onDragStart(g1, dragEvent());
    component.onDragOverContainer(20, dragEvent()); // g1's own descendant
    expect(component.isDropInto(20)).toBeFalse();
  });

  it('onDragStart is refused when readOnly, and onDragEnd clears drag state', () => {
    component = create([field(1)], true);
    const evt = dragEvent();
    let prevented = false;
    evt.preventDefault = () => (prevented = true);
    component.onDragStart(field(1), evt);
    expect(prevented).toBeTrue();
    expect(component.dragging()).toBeNull();

    component = create([field(1)]);
    component.onDragStart(field(1), dragEvent());
    expect(component.dragging()).not.toBeNull();
    component.onDragEnd();
    expect(component.dragging()).toBeNull();
    expect(component.dropTarget()).toBeNull();
  });

  it('an indicator may not be dragged into a group', () => {
    const g = group(10);
    const ind = indicator(1);
    component = create([ind, g]);
    component.onDragStart(ind, dragEvent());
    component.onDragOverContainer(10, dragEvent());
    expect(component.isDropInto(10)).toBeFalse();
  });

  it('group rename: starts, validates, commits, and cancel restores state', () => {
    const g = group(1, { DisplayName: 'Old' });
    component = create([g]);
    component.startRename(g);
    expect(component.renameDraft()).toBe('Old');

    component.onRenameDraft(new CustomEvent('x', { detail: '' }));
    component.commitRename();
    expect(component.renameError()).toContain('blank');

    component.onRenameDraft(new CustomEvent('x', { detail: 'New Name' }));
    const renamed: unknown[] = [];
    component.renamed.subscribe((r) => renamed.push(r));
    component.commitRename();
    expect(renamed).toEqual([{ group: g, name: 'New Name' }]);
    expect(component.renaming()).toBeNull();

    component.startRename(g);
    component.cancelRename();
    expect(component.renaming()).toBeNull();
    expect(component.renameError()).toBe('');
  });

  it('startRename is a no-op when readOnly', () => {
    const g = group(1);
    component = create([g], true);
    component.startRename(g);
    expect(component.renaming()).toBeNull();
  });

  it('joinOf reads the level operator', () => {
    component = create([field(1, { LogicalJoin: 'OR' }), field(2, { LogicalJoin: 'OR' })]);
    expect(component.joinOf(0)).toBe('OR');
  });

  it('chips() delegates to criterionChips', () => {
    component = create([field(1)]);
    expect(component.chips(field(1)).field).toBe('Field 1');
  });

  describe('branch coverage', () => {
    it('treats a missing parameter list as empty', () => {
      component = create(null);
      expect(component.tree()).toEqual([]);
      expect(component.hasGroup()).toBeFalse();
      expect(component.hasIndicator()).toBeFalse();
      expect(component.joinOf(0)).toBe('AND');
    });

    it('isGroupNode tells groups from criteria', () => {
      component = create([]);
      expect(component.isGroupNode(group(1))).toBeTrue();
      expect(component.isGroupNode(field(1))).toBeFalse();
    });

    it('the add menu emits a formula request, ignores unknown keys, and always closes', () => {
      component = create([]);
      const conditions: unknown[] = [];
      const indicators: unknown[] = [];
      component.addCondition.subscribe((c) => conditions.push(c));
      component.addIndicator.subscribe(() => indicators.push(true));
      component.addMenuOpen.set(true);
      component.onAddMenuSelected(new CustomEvent('x', { detail: 'formula' }));
      expect(component.addMenuOpen()).toBeFalse();
      component.onAddMenuSelected(new CustomEvent('x', { detail: 'other' }));
      expect(conditions).toEqual([{ kind: 'formula', containerOid: 0 }]);
      expect(indicators.length).toBe(0);
      expect(component.addMenuItems().find((m) => m.key === 'indicator')?.disabled).toBeFalse();
    });

    describe('drag and drop', () => {
      it('starts a drag without a dataTransfer', () => {
        component = create([field(1)]);
        component.onDragStart(field(1), { preventDefault: () => undefined, stopPropagation: () => undefined } as unknown as DragEvent);
        expect(component.dragging()).not.toBeNull();
      });

      it('records the dragged OID and a move effect, using "" when the row has no OID', () => {
        component = create([]);
        const setData = jasmine.createSpy('setData');
        const transfer = { setData, effectAllowed: 'none' } as unknown as DataTransfer;
        const noOid = { ...field(1), OID: undefined };
        component.onDragStart(noOid, dragEvent(transfer));
        expect(setData).toHaveBeenCalledWith('text/plain', '');
      });

      it('ignores drag-over and drop when nothing is being dragged', () => {
        component = create([field(1), group(10)]);
        component.onDragOverRow(field(1), 0, dragEvent());
        component.onDragOverContainer(10, dragEvent());
        expect(component.dropTarget()).toBeNull();
        const moves: CriterionMove[] = [];
        component.moved.subscribe((m) => moves.push(m));
        component.onDrop(dragEvent());
        expect(moves).toEqual([]);
      });

      it('refuses dropping a row before itself', () => {
        const f1 = field(1);
        component = create([f1, field(2)]);
        component.onDragStart(f1, dragEvent());
        component.onDragOverRow(f1, 0, dragEvent());
        expect(component.dropTarget()).toBeNull();
      });

      it('lets a group move into a sibling group, and a criterion drop into a group', () => {
        const g1 = group(10);
        const g2 = group(20);
        const f1 = field(1);
        component = create([f1, g1, g2]);
        component.onDragStart(g1, dragEvent());
        component.onDragOverContainer(20, dragEvent());
        expect(component.isDropInto(20)).toBeTrue();
        expect(component.isDropInto(10)).toBeFalse();
        component.onDragEnd();

        component.onDragStart(f1, dragEvent());
        component.onDragOverContainer(10, dragEvent());
        const moves: CriterionMove[] = [];
        component.moved.subscribe((m) => moves.push(m));
        component.onDrop(dragEvent());
        expect(moves).toEqual([{ parameter: f1, containerOid: 10, before: null }]);
      });

      it('re-offering the same target leaves it in place, a new one replaces it', () => {
        const f1 = field(1);
        const f2 = field(2);
        const f3 = field(3);
        component = create([f1, f2, f3]);
        component.onDragStart(f1, dragEvent());
        component.onDragOverRow(f2, 0, dragEvent());
        const first = component.dropTarget();
        component.onDragOverRow(f2, 0, dragEvent());
        expect(component.dropTarget()).toBe(first);
        component.onDragOverRow(f3, 0, dragEvent());
        expect(component.isDropBefore(f3)).toBeTrue();
        expect(component.isDropBefore(f2)).toBeFalse();
      });

      it('a drop with no target emits nothing', () => {
        const f1 = field(1);
        component = create([f1]);
        component.onDragStart(f1, dragEvent());
        const moves: CriterionMove[] = [];
        component.moved.subscribe((m) => moves.push(m));
        component.onDrop(dragEvent());
        expect(moves).toEqual([]);
        expect(component.dragging()).toBeNull();
      });

      it('a group without an OID can be dropped anywhere', () => {
        const noOid = { ...group(10), OID: undefined };
        component = create([noOid, group(20)]);
        component.onDragStart(noOid, dragEvent());
        component.onDragOverContainer(20, dragEvent());
        expect(component.isDropInto(20)).toBeTrue();
      });
    });

    describe('rename', () => {
      it('starts with an empty draft for a group without a name', () => {
        const g = { ...group(1), DisplayName: undefined };
        component = create([g]);
        component.startRename(g);
        expect(component.renameDraft()).toBe('');
      });

      it('a non-string draft event clears the draft', () => {
        component = create([group(1)]);
        component.onRenameDraft(new CustomEvent('x', { detail: 7 }));
        expect(component.renameDraft()).toBe('');
      });

      it('shows error for invalid characters during input, without altering the draft', () => {
        const g = group(1);
        component = create([g]);
        component.startRename(g);
        component.onRenameDraft(new CustomEvent('x', { detail: 'test^name' }));
        expect(component.renameError()).toBe('Cannot contain ^');
        expect(component.renameDraft()).toBe('test^name');
      });

      it('validates every invalid character: ~ ^ \\', () => {
        const g = group(1);
        component = create([g]);
        component.startRename(g);
        component.onRenameDraft(new CustomEvent('x', { detail: 'test^name' }));
        expect(component.renameError()).toBe('Cannot contain ^');
        component.onRenameDraft(new CustomEvent('x', { detail: 'test\\name' }));
        expect(component.renameError()).toBe('Cannot contain \\');
        component.onRenameDraft(new CustomEvent('x', { detail: 'test~name' }));
        expect(component.renameError()).toBe('Cannot contain ~');
      });

      it('lists multiple invalid characters joined with "or"', () => {
        const g = group(1);
        component = create([g]);
        component.startRename(g);
        component.onRenameDraft(new CustomEvent('x', { detail: 'a^b~c\\d' }));
        expect(component.renameError()).toBe('Cannot contain ^, ~, or \\');
      });

      it('rejects invalid characters and trims the committed name', () => {
        const g = group(1);
        component = create([g]);
        component.startRename(g);
        component.onRenameDraft(new CustomEvent('x', { detail: 'a^b' }));
        expect(component.renameError()).toBe('Cannot contain ^');

        const renamed: unknown[] = [];
        component.renamed.subscribe((r) => renamed.push(r));
        component.onRenameDraft(new CustomEvent('x', { detail: '  Trimmed  ' }));
        component.commitRename();
        expect(renamed).toEqual([{ group: g, name: 'Trimmed' }]);
      });

      it('commitRename without a group in progress emits nothing', () => {
        component = create([group(1)]);
        const renamed: unknown[] = [];
        component.renamed.subscribe((r) => renamed.push(r));
        component.onRenameDraft(new CustomEvent('x', { detail: 'Valid' }));
        component.commitRename();
        expect(renamed).toEqual([]);
      });
    });
  });
});
