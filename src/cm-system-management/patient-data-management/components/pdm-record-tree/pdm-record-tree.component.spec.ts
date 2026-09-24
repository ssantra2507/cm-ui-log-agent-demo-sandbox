import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PatExplorerDetails, PatExplorerDetailsRecord, PatExplorerNode } from 'projects/cm-midas-api';

import {
  INQUIRY_ONLY_ROW_TOOLTIP,
  NOT_DELETABLE_TOOLTIP,
  SECURED_ROW_TOOLTIP,
} from '../../tabs/record-delete/record-delete.constants';
import { PdmRecordTreeComponent } from './pdm-record-tree.component';

/**
 * Unit tests for the record tree / episode list split.
 *
 * This component holds no delete logic — it selects, and every test below is about one of the three
 * things that selection depends on and that have each been wrong at least once: which columns survive
 * the width payload, which rows carry which indicator, and what the two `@Output()`s emit.
 *
 * The template is never rendered. It hosts a PrimeNG `p-table` and `p-tree`, both of which measure
 * layout in ways ChromeHeadless does not support; these are logic tests against the class.
 */
describe('PdmRecordTreeComponent', () => {
  let fixture: ComponentFixture<PdmRecordTreeComponent>;
  let component: PdmRecordTreeComponent;

  /** `n` ordinary deletable rows, each with `Fields` of `['r<i>-c0', 'r<i>-c1']`. */
  function rows(count: number): PatExplorerDetailsRecord[] {
    return Array.from({ length: count }, (_unused, index) => ({
      Fields: [`r${index}-c0`, `r${index}-c1`],
      CanDelete: true,
    })) as PatExplorerDetailsRecord[];
  }

  function details(overrides: Partial<PatExplorerDetails> = {}): PatExplorerDetails {
    return {
      ColumnHeaders: ['Episode', 'Date'],
      ColumnWidths: [2, 3],
      Records: rows(2),
      ...overrides,
    } as PatExplorerDetails;
  }

  /**
   * The payload shape the component expects: an outer wrapper whose `Nodes[0]` is the *patient banner*,
   * whose own `Nodes` are the top-level folders. Getting this nesting wrong is why the tree setter has
   * its own doc block.
   */
  function tree(...folders: Partial<PatExplorerNode>[]): PatExplorerNode {
    return {
      Nodes: [
        {
          Description: 'Patient: DOE, JANE',
          Nodes: folders as PatExplorerNode[],
        },
      ],
    } as PatExplorerNode;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PdmRecordTreeComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PdmRecordTreeComponent);
    component = fixture.componentInstance;
  });

  // -------------------------------------------------------------------------
  // The tree payload
  // -------------------------------------------------------------------------

  describe('tree input', () => {
    it('strips the "Patient: " prefix into the pane header AND keeps the full caption on the tree\'s one root node', () => {
      component.tree = tree({ Description: 'Encounters' });

      expect(component.patientTitle()).toBe('DOE, JANE');
      // One root, matching the legacy screenshot: `patTreeNode` ("Patient: <name>") is the tree's only
      // top-level node, with every folder nested under it as a child — never a same-level sibling.
      expect(component.nodes().length).toBe(1);
      expect(component.nodes()[0].label).toBe('Patient: DOE, JANE');
      expect(component.nodes()[0].children.map((node) => node.label)).toEqual(['Encounters']);
    });

    it('makes the root itself the selectable "whole patient" node — legacy lets this exact node drive PatDelPatient', () => {
      component.tree = tree({ Description: 'Encounters' });

      const patientNode = component.nodes()[0];
      expect(patientNode.key).toBe('n-patient');
      expect(patientNode.selectable).toBeTrue();
      // Not a leaf: it has the folders as children, matching legacy's actual nesting.
      expect(patientNode.leaf).toBeFalse();
    });

    it('still renders the root as a selectable leaf for a patient with zero encounters — nothing beneath it, not nothing at all', () => {
      // Legacy screenshot evidence (a patient with no encounters at all): the tree shows exactly one
      // node, "Patient: <name>", with no expand/collapse toggle, and it is still what the user selects
      // to delete the record. `tree()` with no folder args reproduces `banner.Nodes: []`; the second
      // assertion covers the raw-payload variant where the server omits the array entirely rather than
      // sending it empty.
      component.tree = tree(/* no folders */);

      expect(component.nodes().length).toBe(1);
      const patientNode = component.nodes()[0];
      expect(patientNode.key).toBe('n-patient');
      expect(patientNode.selectable).toBeTrue();
      expect(patientNode.leaf).toBeTrue();
      expect(patientNode.children).toEqual([]);

      // `banner.Nodes` entirely absent, not an empty array — the shape a hand-built or trimmed payload
      // might take.
      component.tree = { Nodes: [{ Description: 'Patient: DOE, JANE' }] } as PatExplorerNode;

      expect(component.nodes().length).toBe(1);
      expect(component.nodes()[0].leaf).toBeTrue();
      expect(component.nodes()[0].selectable).toBeTrue();
    });

    it('selecting the zero-encounter root still emits a usable delete-target selection', () => {
      component.tree = tree(/* no folders */);
      const events = [];
      component.nodeSelected.subscribe((event) => events.push(event));

      component.onTreeSelectionChange(component.nodes()[0]);

      expect(events[0].key).toBe('n-patient');
      expect(events[0].selection).not.toBeNull();
      expect(events[0].selection.description).toBe('Patient: DOE, JANE');
    });

    it('selecting the whole-patient root emits a flattened selection built off the banner, not off a folder', () => {
      component.tree = tree({ Description: 'Encounters' });
      const events = [];
      component.nodeSelected.subscribe((event) => events.push(event));

      component.onTreeSelectionChange(component.nodes()[0]);

      expect(events[0].key).toBe('n-patient');
      expect(events[0].selection).not.toBeNull();
      expect(events[0].selection.description).toBe('Patient: DOE, JANE');
    });

    it('opens the root and the top folder level, and leaves everything below that collapsed', () => {
      component.tree = tree({
        Description: 'Encounters',
        Nodes: [{ Description: 'Inpatient', Nodes: [{ Description: 'Discharge' }] }],
      });

      const root = component.nodes()[0];
      const folder = root.children[0];
      expect(root.expanded).toBeTrue();
      expect(folder.expanded).toBeTrue();
      expect(folder.children[0].expanded).toBeFalse();
    });

    it('marks a childless folder a leaf, so PrimeNG shows no toggler that expands to nothing', () => {
      component.tree = tree({ Description: 'Encounters' });

      expect(component.nodes()[0].children[0].leaf).toBeTrue();
    });

    it('gives the ± icons to the root and to every folder that has children, never to a leaf', () => {
      component.tree = tree({ Description: 'Encounters', Nodes: [{ Description: 'Inpatient' }] });

      const root = component.nodes()[0];
      const folder = root.children[0];
      expect(root.collapsedIcon).toBe('si-plus-square');
      expect(root.expandedIcon).toBe('si-minus-square');
      expect(folder.collapsedIcon).toBe('si-plus-square');
      expect(folder.expandedIcon).toBe('si-minus-square');
      // A leaf carrying a collapsedIcon shows a '+' that does nothing.
      expect(folder.children[0].collapsedIcon).toBeUndefined();
      expect(folder.children[0].expandedIcon).toBeUndefined();
    });

    it('drops MICROBIOLOGY HISTORY and keeps every other folder, empty or not (R27)', () => {
      component.tree = tree(
        { Description: 'Encounters' },
        { Description: 'Microbiology History' },
        { Description: 'Discharge' }
      );

      expect(component.nodes()[0].children.map((node) => node.label)).toEqual(['Encounters', 'Discharge']);
    });

    it('clears the previous patient’s selection when a new tree arrives', () => {
      component.tree = tree({ Description: 'Encounters' });
      component.selectDefaultNode();
      expect(component.selectedTreeNode()).not.toBeNull();

      component.tree = tree({ Description: 'Encounters' });

      expect(component.selectedTreeNode()).toBeNull();
    });

    it('survives a null payload without throwing', () => {
      component.tree = null;

      expect(component.nodes()).toEqual([]);
      expect(component.patientTitle()).toBe('');
    });
  });

  // -------------------------------------------------------------------------
  // Columns — the width sentinel
  // -------------------------------------------------------------------------

  describe('column resolution', () => {
    it('scales a usable width by 100', () => {
      component.details = details({ ColumnWidths: [2, 3] });

      expect(component.columns().map((column) => column.width)).toEqual([200, 300]);
    });

    it('keeps a column whose width is 0 — 0 means unsized, never hidden', () => {
      component.details = details({ ColumnWidths: [0, 3] });

      expect(component.columns().length).toBe(2);
      expect(component.columns()[0].width).toBe(0);
      expect(component.columns()[0].header).toBe('Episode');
    });

    it('treats 9999 and above as the "ignore this number" sentinel, still keeping the column', () => {
      component.details = details({ ColumnWidths: [9999, 3] });

      expect(component.columns().length).toBe(2);
      expect(component.columns()[0].width).toBe(0);
    });

    it('drops every width when the arrays cannot be aligned, rather than mis-sizing by index', () => {
      component.details = details({ ColumnWidths: [2] });

      expect(component.columns().map((column) => column.width)).toEqual([0, 0]);
      expect(component.columns().length).toBe(2);
    });

    it('produces one column per header even with no widths at all', () => {
      component.details = details({ ColumnWidths: undefined });

      expect(component.columns().map((column) => column.header)).toEqual(['Episode', 'Date']);
    });
  });

  // -------------------------------------------------------------------------
  // Empty states
  // -------------------------------------------------------------------------

  describe('isEpisodesEmpty', () => {
    it('is true only when there are no records', () => {
      component.details = details({ Records: [] });
      expect(component.isEpisodesEmpty()).toBeTrue();

      component.details = details({ Records: rows(1) });
      expect(component.isEpisodesEmpty()).toBeFalse();
    });

    it('stays false for rows that arrived with no headers — a different fact from "no records"', () => {
      component.details = details({ ColumnHeaders: [], ColumnWidths: [], Records: rows(3) });

      expect(component.isEpisodesEmpty()).toBeFalse();
      expect(component.columns()).toEqual([]);
    });
  });

  // -------------------------------------------------------------------------
  // The row indicator — legacy's three states
  // -------------------------------------------------------------------------

  describe('row indicator', () => {
    /**
     * `Navigator/PatExplorer.vb:26-32, 547-557`: `SECURED` first, then `DATA_INQ`, then plain `DATA`.
     * Every icon class named here is verified present in `@symplr-ux/alloy-icons/dist/icons.css` —
     * `si-lock-closed`, which this component used to name, is **not** in that set.
     */
    it('shows the lock for a secured row, in preference to every other state', () => {
      const row = { CanDelete: false, IsSecured: true, IsInquiryOnly: true } as PatExplorerDetailsRecord;

      expect(component.rowIndicatorClass(row)).toContain('si-lock');
      expect(component.rowIndicatorTooltip(row)).toBe(SECURED_ROW_TOOLTIP);
    });

    it('shows the eye for an inquiry-only row — legacy’s middle state', () => {
      const row = { CanDelete: true, IsSecured: false, IsInquiryOnly: true } as PatExplorerDetailsRecord;

      expect(component.rowIndicatorClass(row)).toContain('si-eye');
      expect(component.rowIndicatorTooltip(row)).toBe(INQUIRY_ONLY_ROW_TOOLTIP);
    });

    it('shows the ban for a row the server simply will not delete', () => {
      const row = { CanDelete: false } as PatExplorerDetailsRecord;

      expect(component.rowIndicatorClass(row)).toContain('si-ban');
      expect(component.rowIndicatorTooltip(row)).toBe(NOT_DELETABLE_TOOLTIP);
    });

    it('never names an icon class the Alloy set does not ship', () => {
      const secured = { IsSecured: true } as PatExplorerDetailsRecord;

      expect(component.rowIndicatorClass(secured)).not.toContain('si-lock-closed');
      // And no longer leans on `.private`, whose Font Awesome `:after` would draw a second padlock.
      expect(component.rowIndicatorClass(secured)).not.toContain('private');
    });

    it('draws nothing at all for an ordinary deletable row', () => {
      const row = { CanDelete: true } as PatExplorerDetailsRecord;

      expect(component.hasRowIndicator(row)).toBeFalse();
      expect(component.rowIndicatorTooltip(row)).toBe('');
    });

    it('treats a missing CanDelete as not deletable, never as permission granted', () => {
      expect(component.isRowNotDeletable({} as PatExplorerDetailsRecord)).toBeTrue();
      expect(component.hasRowIndicator({} as PatExplorerDetailsRecord)).toBeTrue();
    });
  });

  // -------------------------------------------------------------------------
  // Cells
  // -------------------------------------------------------------------------

  describe('cells', () => {
    beforeEach(() => {
      component.details = details();
    });

    it('reads a cell by the column’s index into Fields', () => {
      expect(component.cellValue(component.records()[1], component.columns()[0])).toBe('r1-c0');
      expect(component.cellValue(component.records()[1], component.columns()[1])).toBe('r1-c1');
    });

    it('returns empty for a field the payload did not send, rather than undefined', () => {
      const short = { Fields: ['only'] } as PatExplorerDetailsRecord;

      expect(component.cellValue(short, component.columns()[1])).toBe('');
    });

    it('rewrites the <Blocked> marker out of displayed text', () => {
      const blocked = { Fields: ['<Blocked>', 'x'] } as PatExplorerDetailsRecord;

      expect(component.cellText(blocked, component.columns()[0])).not.toContain('Blocked');
    });

    it('marks a secured *field* with the shared privacy classes even in an otherwise readable row', () => {
      const row = { Fields: ['<Secured Entry>', 'x'], IsSecured: false } as PatExplorerDetailsRecord;

      expect(component.cellClass(row, component.columns()[0])).toContain('private');
      expect(component.isSecuredEntryCell(row, component.columns()[0])).toBeTrue();
    });

    it('adds no privacy classes at all to an unsecured row', () => {
      expect(component.cellClass(component.records()[0], component.columns()[0])).toBe('');
    });

    it('no longer puts a second (Font Awesome) eye on column 0 of a secured inquiry-only row', () => {
      const row = { Fields: ['a', 'b'], IsSecured: true, IsInquiryOnly: true } as PatExplorerDetailsRecord;

      // The indicator column owns that state now — see `cellClass`'s note 2.
      expect(component.cellClass(row, component.columns()[0])).not.toContain('readonlyitem');
      expect(component.cellClass(row, component.columns()[0])).toContain('secured-episode');
    });

    it('suppresses the hover popup for an empty cell instead of showing a blank tooltip', () => {
      const blank = { Fields: ['', ''] } as PatExplorerDetailsRecord;

      expect(component.cellTooltip(blank, component.columns()[0])).toBe('');
    });
  });

  // -------------------------------------------------------------------------
  // Selection and the two outputs
  // -------------------------------------------------------------------------

  describe('selection', () => {
    beforeEach(() => {
      component.tree = tree(
        { Description: 'Encounters', ListOfEncounterOIDs: '70,71,', Nodes: [{ Description: 'Inpatient' }] },
        { Description: 'Discharge' }
      );
      component.details = details();
    });

    it('selects the node carrying ListOfEncounterOIDs by default, so the right pane is never blank', () => {
      expect(component.selectDefaultNode()).toBeTrue();
      expect(component.selectedTreeNode()?.label).toBe('Encounters');
    });

    it('falls back to the Encounters caption when no node carries the payload marker', () => {
      component.tree = tree({ Description: 'Encounters' }, { Description: 'Discharge' });

      expect(component.selectDefaultNode()).toBeTrue();
      expect(component.selectedTreeNode()?.label).toBe('Encounters');
    });

    it('falls back to the patient root when the tree has neither an Encounters folder nor the OID marker', () => {
      // Product requirement: "only patient is available without any encounter or other option — default
      // selection set to the patient root node." Applies whenever there is no better match, not only
      // when there are zero folders at all — a lone `Discharge` folder is still "no other option".
      component.tree = tree({ Description: 'Discharge' });

      expect(component.selectDefaultNode()).toBeTrue();
      expect(component.selectedTreeNode()?.key).toBe('n-patient');
    });

    it('returns false only when there is no root at all', () => {
      component.tree = null;

      expect(component.selectDefaultNode()).toBeFalse();
      expect(component.selectedTreeNode()).toBeNull();
    });

    it('defaults to the patient root for a patient with zero encounters and no other folder', () => {
      component.tree = tree(/* no folders at all */);

      expect(component.selectDefaultNode()).toBeTrue();
      expect(component.selectedTreeNode()?.key).toBe('n-patient');
      expect(component.selectedTreeNode()?.label).toBe('Patient: DOE, JANE');
    });

    it('emits a flattened node selection and clears the row pane in the same breath', () => {
      const nodeEvents = [];
      const rowEvents = [];
      component.nodeSelected.subscribe((event) => nodeEvents.push(event));
      component.rowSelected.subscribe((event) => rowEvents.push(event));

      // nodes()[0] is now the patient root — the 'Encounters' folder this test is about is its child.
      component.onTreeSelectionChange(component.nodes()[0].children[0]);

      expect(nodeEvents.length).toBe(1);
      expect(nodeEvents[0].key).toBe('n-0');
      expect(nodeEvents[0].selection).not.toBeNull();
      // The two panes are alternatives; a node selection must retract any row selection.
      expect(rowEvents[0]).toEqual({ index: -1, selection: null });
      expect(component.selectedRecord()).toBeNull();
    });

    it('treats a null selection as PrimeNG’s own toggle-off, not a user-initiated clear, and keeps the current selection', () => {
      // PrimeNG's single-selection mode deselects a node clicked a second time and emits `null` — see
      // `onTreeSelectionChange`'s doc block. This screen must not blank the episode pane on a repeat
      // click, so the previous selection is kept and nothing is re-emitted.
      component.onTreeSelectionChange(component.nodes()[0].children[0]);
      const events = [];
      const rowEvents = [];
      component.nodeSelected.subscribe((event) => events.push(event));
      component.rowSelected.subscribe((event) => rowEvents.push(event));

      component.onTreeSelectionChange(null);

      expect(events.length).toBe(0);
      expect(rowEvents.length).toBe(0);
      expect(component.selectedTreeNode()?.label).toBe('Encounters');
    });

    it('is a genuine no-op when nothing was selected to begin with', () => {
      const events = [];
      component.nodeSelected.subscribe((event) => events.push(event));

      component.onTreeSelectionChange(null);

      expect(events.length).toBe(0);
      expect(component.selectedTreeNode()).toBeNull();
    });

    it('still defensively clears the row pane on a null with nothing selected, in case it diverged independently', () => {
      // Not the toggle-off case — there is no prior tree selection to protect — so this still clears
      // `selectedRecord`/emits `rowSelected`, without claiming a node-selection transition happened.
      component.onRowClick(component.records()[0], 0);
      expect(component.selectedRecord()).not.toBeNull();
      const rowEvents = [];
      component.rowSelected.subscribe((event) => rowEvents.push(event));

      component.onTreeSelectionChange(null);

      expect(component.selectedRecord()).toBeNull();
      expect(rowEvents[0]).toEqual({ index: -1, selection: null });
    });

    it('emits the row index and flattened selection on a row click', () => {
      const events = [];
      component.rowSelected.subscribe((event) => events.push(event));

      component.onRowClick(component.records()[1], 1);

      expect(events[0].index).toBe(1);
      expect(events[0].selection).not.toBeNull();
      expect(component.isRowSelected(component.records()[1])).toBeTrue();
      expect(component.isRowSelected(component.records()[0])).toBeFalse();
    });

    it('re-selects a node by key and expands its ancestors, so the selection is visible', () => {
      // Collapsed first, or the assertion passes on the top level's arrive-open state instead of on
      // `expandAncestorsOf` having done anything.
      component.collapseAll();
      expect(component.nodes()[0].expanded).toBeFalse();

      const restored = component.selectNodeByKey('n-0-0');

      expect(restored).toBeTrue();
      expect(component.selectedTreeNode()?.label).toBe('Inpatient');
      expect(component.nodes()[0].expanded).toBeTrue();
    });

    it('re-selects nothing for a key that matches nothing — never the nearest node', () => {
      component.onTreeSelectionChange(null);

      expect(component.selectNodeByKey('n-9-9')).toBeFalse();
      expect(component.selectNodeByKey('')).toBeFalse();
      expect(component.selectedTreeNode()).toBeNull();
    });

    it('re-selects a row by index, and refuses an index the payload no longer has', () => {
      expect(component.selectRowByIndex(1)).toBeTrue();
      expect(component.isRowSelected(component.records()[1])).toBeTrue();

      expect(component.selectRowByIndex(9)).toBeFalse();
      expect(component.selectRowByIndex(-1)).toBeFalse();
    });

    it('clears the row selection when a new details payload arrives', () => {
      component.onRowClick(component.records()[0], 0);

      component.details = details();

      expect(component.selectedRecord()).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // Expand / collapse
  // -------------------------------------------------------------------------

  describe('expandAll / collapseAll', () => {
    beforeEach(() => {
      component.tree = tree({
        Description: 'Encounters',
        Nodes: [{ Description: 'Inpatient', Nodes: [{ Description: 'Discharge' }] }],
      });
    });

    it('expands every node with children', () => {
      component.expandAll();

      expect(component.nodes()[0].expanded).toBeTrue();
      expect(component.nodes()[0].children[0].expanded).toBeTrue();
    });

    it('collapses the top level too, which arrives open', () => {
      component.collapseAll();

      expect(component.nodes()[0].expanded).toBeFalse();
    });

    it('replaces the array reference, or PrimeNG keeps rendering the old expansion state', () => {
      const before = component.nodes();

      component.expandAll();

      expect(component.nodes()).not.toBe(before);
    });
  });

  // -------------------------------------------------------------------------
  // Node tooltip
  // -------------------------------------------------------------------------

  it('explains a non-deletable node and stays silent on a deletable one', () => {
    component.tree = tree({ Description: 'Encounters', CanDelete: true }, { Description: 'Discharge', CanDelete: false });
    const folders = component.nodes()[0].children;

    expect(component.nodeTooltip(folders[0])).toBe('');
    expect(component.nodeTooltip(folders[1])).toBe(NOT_DELETABLE_TOOLTIP);
  });
});
