import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { SelectionGridComponent } from './selection-grid.component';

describe('SelectionGridComponent', () => {
  let component: SelectionGridComponent;
  let fixture: ComponentFixture<SelectionGridComponent>;

  /** Minimal micro-result row; override only what a test cares about. */
  const buildResult = (over: Partial<MicrobiologyResults> = {}): MicrobiologyResults =>
    ({
      OID: 1,
      ResultID: 'MR001',
      CollectDate: '2026-01-15',
      CollectTime: '09:30',
      ResultStatus: 'Final',
      ...over,
    }) as MicrobiologyResults;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectionGridComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectionGridComponent);
    component = fixture.componentInstance;
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates with all inputs at their defaults
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies results defaults to an empty array so the grid renders empty, not undefined
    it('should default results to an empty array', () => {
      expect(component.results()).toEqual([]);
    });

    // Verifies entry mode is the default (Add button visible)
    it('should default isInquiryMode to false', () => {
      expect(component.isInquiryMode()).toBeFalse();
    });

    // Verifies the loading flag defaults to false
    it('should default isLoading to false', () => {
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies no row is selected initially, which gates the Select button
    it('should default selectedRow to null', () => {
      expect(component.selectedRow()).toBeNull();
    });
  });

  // INPUTS
  describe('@Input bindings', () => {
    // Verifies the results input accepts and exposes the encounter's result list
    it('should expose the results passed in', () => {
      const rows = [buildResult(), buildResult({ OID: 2, ResultID: 'MR002' })];
      fixture.componentRef.setInput('results', rows);
      expect(component.results().length).toBe(2);
      expect(component.results()[1].ResultID).toBe('MR002');
    });

    // Verifies inquiry mode (MICI) can be switched on — drives Add-button visibility
    it('should reflect isInquiryMode when set to true', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
      expect(component.isInquiryMode()).toBeTrue();
    });

    // Verifies the loading flag can be switched on
    it('should reflect isLoading when set to true', () => {
      fixture.componentRef.setInput('isLoading', true);
      expect(component.isLoading()).toBeTrue();
    });
  });

  // PUBLIC METHODS
  describe('onRowSelect()', () => {
    // Verifies single-clicking a row records it as the selection (enables Select)
    it('should store the clicked row as selectedRow', () => {
      const row = buildResult();
      component.onRowSelect(row);
      expect(component.selectedRow()).toBe(row);
    });

    // Verifies selecting a second row replaces the first
    it('should replace the previous selection', () => {
      const first = buildResult();
      const second = buildResult({ OID: 2, ResultID: 'MR002' });
      component.onRowSelect(first);
      component.onRowSelect(second);
      expect(component.selectedRow()).toBe(second);
    });

    // Verifies a single click does NOT emit — only Select / double-click open the detail view
    it('should not emit resultSelected on a single click', () => {
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);
      component.onRowSelect(buildResult());
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onRowDblClick()', () => {
    // Verifies double-click emits the row directly (WinForms parity: dbl-click = select)
    it('should emit resultSelected with the double-clicked row', () => {
      const row = buildResult();
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);

      component.onRowDblClick(row);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(row);
    });

    // Verifies double-click emits without requiring a prior single-click selection
    it('should emit even when selectedRow is null', () => {
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);

      expect(component.selectedRow()).toBeNull();
      component.onRowDblClick(buildResult());

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('selectResult()', () => {
    // Verifies the `if (selected)` true branch emits the stored selection
    it('should emit resultSelected with the stored selection', () => {
      const row = buildResult();
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);

      component.onRowSelect(row);
      component.selectResult();

      expect(spy).toHaveBeenCalledOnceWith(row);
    });

    // Verifies the `if (selected)` false branch: no emit when nothing is selected
    it('should not emit when no row is selected', () => {
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);

      component.selectResult();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies the guard again after the selection is explicitly cleared
    it('should not emit after selectedRow is reset to null', () => {
      const spy = jasmine.createSpy('resultSelected');
      component.resultSelected.subscribe(spy);

      component.onRowSelect(buildResult());
      component.selectedRow.set(null);
      component.selectResult();

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('addNewResult()', () => {
    // Verifies the Add button emits the void addNew output (entry mode only)
    it('should emit addNew', () => {
      const spy = jasmine.createSpy('addNew');
      component.addNew.subscribe(spy);

      component.addNewResult();

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('closeForm()', () => {
    // Verifies the Close button emits the void closeGrid output
    it('should emit closeGrid', () => {
      const spy = jasmine.createSpy('closeGrid');
      component.closeGrid.subscribe(spy);

      component.closeForm();

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  // Organism column display rule (engg-task 8.2: "Prefixed with + if multiple organisms")
  describe('getOrganismDisplay()', () => {
    // Verifies the guard returns '' for a null result rather than throwing
    it('should return an empty string when the result is null', () => {
      expect(component.getOrganismDisplay(null as unknown as MicrobiologyResults)).toBe('');
    });

    // Verifies the `!result?.Organisms` guard when Organisms is missing entirely
    it('should return an empty string when Organisms is undefined', () => {
      expect(component.getOrganismDisplay(buildResult())).toBe('');
    });

    // Verifies the `.length` falsy guard for an empty organisms array
    it('should return an empty string when Organisms is empty', () => {
      expect(component.getOrganismDisplay(buildResult({ Organisms: [] } as never))).toBe('');
    });

    // Verifies the single-organism path returns the bare name with no + prefix
    it('should return the organism name without a prefix for a single organism', () => {
      const result = buildResult({
        Organisms: [{ Organism: { Name: 'E coli' } }],
      } as never);
      expect(component.getOrganismDisplay(result)).toBe('E coli');
    });

    // Verifies the ternary's multi-organism branch prefixes the first name with +
    it('should prefix the first organism name with + when several organisms exist', () => {
      const result = buildResult({
        Organisms: [
          { Organism: { Name: 'E coli' } },
          { Organism: { Name: 'S aureus' } },
        ],
      } as never);
      expect(component.getOrganismDisplay(result)).toBe('+E coli');
    });

    // Verifies the `|| ''` fallback when the first organism has no Organism object
    it('should return an empty string when the first organism has no Organism', () => {
      const result = buildResult({ Organisms: [{}] } as never);
      expect(component.getOrganismDisplay(result)).toBe('');
    });

    // Verifies the `|| ''` fallback when the Organism object has no Name,
    // while still applying the multi-organism + prefix
    it('should return just + when several organisms exist but the first has no Name', () => {
      const result = buildResult({
        Organisms: [{ Organism: {} }, { Organism: { Name: 'S aureus' } }],
      } as never);
      expect(component.getOrganismDisplay(result)).toBe('+');
    });
  });

  // TEMPLATE INTERACTIONS
  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the grid renders rows without error
    it('should render without error when results are present', () => {
      fixture.componentRef.setInput('results', [buildResult(), buildResult({ OID: 2 })]);
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the empty-message path renders without error
    it('should render without error when there are no results', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the @if (!isInquiryMode()) branch renders in inquiry mode (Add hidden)
    it('should render without error in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiryMode', true);
      fixture.componentRef.setInput('results', [buildResult()]);
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });
});
