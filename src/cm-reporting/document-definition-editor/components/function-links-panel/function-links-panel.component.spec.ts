import { Component, CUSTOM_ELEMENTS_SCHEMA, forwardRef, Input, output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FocusRow, FunctionLinksPanelComponent, isFocusFunctionName } from './function-links-panel.component';
import { FunctionLinksPanelTestIds as T } from './function-links-panel.testids';

/* eslint-disable @angular-eslint/component-selector, @angular-eslint/no-input-rename */
@Component({ selector: 'cm-dictionarymultr', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class DictionaryMultrStubComponent {
  @Input() dictionary: unknown;
  @Input() fgName: unknown;
  @Input() templateItem: unknown;
  @Input() parentArray: unknown;
  @Input() lookuptitle: unknown;
  @Input() fieldLabelText: unknown;
  @Input() dictDisplayFields: unknown;
  @Input() functionCode: unknown;
  @Input() disabled: unknown;
  readonly changed = output<void>();
}

@Component({
  selector: 'cm-dictionary',
  template: '',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DictionaryStubComponent), multi: true }],
})
class DictionaryStubComponent implements ControlValueAccessor {
  @Input() dictionary: unknown;
  @Input() filter: unknown;
  @Input() searchIndices: unknown;
  @Input() filterParameter: unknown;
  @Input() lookuptitle: unknown;
  @Input() fieldLabelText: unknown;
  @Input() container: unknown;
  @Input() functionCode: unknown;
  @Input() cmclass: unknown;
  readonly changed = output<void>();
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

const fn = (overrides: Partial<ReporTrackDocumentFunction>): ReporTrackDocumentFunction => ({ FunctionName: 'Patient Entry', ...overrides }) as ReporTrackDocumentFunction;

describe('FunctionLinksPanelComponent', () => {
  let fixture: ComponentFixture<FunctionLinksPanelComponent>;
  let component: FunctionLinksPanelComponent;

  const q = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const setInput = (name: string, value: unknown): void => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  const primed = (functions: ReporTrackDocumentFunction[] = []): void => {
    fixture.componentRef.setInput('functions', functions);
    fixture.componentRef.setInput('lookupsPrimed', true);
    fixture.detectChanges();
  };
  const setRows = (terms: { OID: number | string; Name: string }[]): void => {
    const fa = component.form.get('functionRows') as UntypedFormArray;
    fa.clear();
    terms.forEach((t) => fa.push(new UntypedFormGroup({ Function: new UntypedFormControl(t), FunctionName: new UntypedFormControl(t.Name) })));
  };
  const focusRowFor = (name: string): FocusRow => component.focusRows().find((r) => r.functionName === name)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [FunctionLinksPanelComponent], schemas: [CUSTOM_ELEMENTS_SCHEMA] });
    TestBed.overrideComponent(FunctionLinksPanelComponent, {
      remove: { imports: [CmCoreModule] },
      add: { imports: [CommonModule, ReactiveFormsModule, DictionaryMultrStubComponent, DictionaryStubComponent] },
    });
    await TestBed.compileComponents();
    fixture = TestBed.createComponent(FunctionLinksPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('isFocusFunctionName', () => {
    it('is true for names starting with Focus, false otherwise', () => {
      expect(isFocusFunctionName('Focus Patient Entry')).toBeTrue();
      expect(isFocusFunctionName('Patient Entry')).toBeFalse();
      expect(isFocusFunctionName(null as unknown as string)).toBeFalse();
    });
  });

  describe('loading and empty states', () => {
    it('shows Loading functions until lookups are primed', () => {
      expect(q(T.loading)?.textContent).toContain('Loading functions');
      expect(q(T.functions)).toBeNull();
    });

    it('shows the multi-select once primed', () => {
      primed();
      expect(q(T.loading)).toBeNull();
      expect(q(T.functions)).not.toBeNull();
    });

    it('read-only with no functions shows the empty message', () => {
      setInput('readOnly', true);
      expect(q(T.empty)?.textContent).toContain('No functions are linked to this document.');
      expect(q(T.loading)).toBeNull();
    });

    it('read-only lists each function with its focus name when present', () => {
      fixture.componentRef.setInput('functions', [fn({ FunctionName: 'A', FocusName: 'Foc' }), fn({ FunctionName: 'B' })]);
      setInput('readOnly', true);
      expect(q(T.empty)).toBeNull();
      expect(q(`${T.readOnlyRow}-0`)?.textContent).toContain('A');
      expect(q(`${T.readOnlyRow}-0`)?.querySelector('.function-focus')?.textContent).toContain('Foc');
      expect(q(`${T.readOnlyRow}-1`)?.querySelector('.function-focus')).toBeNull();
    });
  });

  describe('header and count', () => {
    it('reports 0 modules linked by default', () => {
      expect(component.linkedCount()).toBe(0);
      expect(q(T.count)?.textContent).toContain('0 module(s) linked');
    });

    it('reports the number of linked functions', () => {
      setInput('functions', [fn({ FunctionName: 'A' }), fn({ FunctionName: 'B' })]);
      expect(component.linkedCount()).toBe(2);
      expect(q(T.count)?.textContent).toContain('2 module(s) linked');
    });

    it('treats a null functions value as empty', () => {
      setInput('functions', null);
      expect(component.linkedCount()).toBe(0);
      expect(component.seed()).toEqual([]);
      expect(component.focusRows()).toEqual([]);
    });

    it('shows the locked reason only when provided', () => {
      expect(q(T.lockedReason)).toBeNull();
      setInput('lockedReason', 'Locked by another user');
      expect(q(T.lockedReason)?.textContent).toContain('Locked by another user');
    });

    it('emits closed from the header icon', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      q(T.close)?.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('seed', () => {
    it('maps linked functions using ChildDataSourceOID, then PrimaryDataSourceOID, then a placeholder', () => {
      setInput('functions', [
        fn({ FunctionName: 'A', ChildDataSourceOID: 5, PrimaryDataSourceOID: 9 }),
        fn({ FunctionName: 'B', PrimaryDataSourceOID: 9 }),
        fn({ FunctionName: 'C' }),
      ]);
      expect(component.seed().map((r) => (r.Function as { OID: number }).OID)).toEqual([5, 9, -1]);
      expect(component.seed()[0].FunctionName).toBe('A');
    });

    it('keeps two already-linked functions with neither data-source OID distinct, not both 0', () => {
      // Reported bug: "Focus Encounter Entry" and "Focus Organization Entry" are both already linked
      // (a Focus entry function joins no table, so it has neither ChildDataSourceOID nor
      // PrimaryDataSourceOID) — both used to fall back to the same `OID: 0` and looked like duplicates
      // of each other, which also blocked `onFunctionsChanged()` from processing any further picks.
      setInput('functions', [fn({ FunctionName: 'Focus Encounter Entry' }), fn({ FunctionName: 'Focus Organization Entry' })]);
      const oids = component.seed().map((r) => (r.Function as { OID: number }).OID);
      expect(new Set(oids).size).toBe(oids.length);
    });

    it('appends pending focus picks with the real term OID they were picked with, never a placeholder', () => {
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      expect(component.seed()).toEqual([{ Function: { OID: 50054, Name: 'Focus Patient Entry' } as never, FunctionName: 'Focus Patient Entry' }]);
    });

    it('keeps two different pending focus picks distinct even though neither has a Focus Name yet', () => {
      // AB#1783061 follow-up: every pending row used to share a placeholder `OID: 0`, so picking two
      // different Focus functions before resolving either one falsely tripped the duplicate check.
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }, { OID: 50053, Name: 'Focus Encounter Entry' }]);
      component.onFunctionsChanged();
      const oids = component.seed().map((r) => (r.Function as { OID: number }).OID);
      expect(new Set(oids).size).toBe(oids.length);

      // Simulate `cm-dictionarymultr` re-seeding its FormArray from `seed()` via `buildControl()`, as it
      // does for real through `[parentArray]="seed()"` — the stub in this spec doesn't do this itself.
      const fa = component.form.get('functionRows') as UntypedFormArray;
      fa.clear();
      component.seed().forEach((row) =>
        fa.push(new UntypedFormGroup({ Function: new UntypedFormControl(row.Function), FunctionName: new UntypedFormControl(row.FunctionName) }))
      );
      expect(fa.hasError('duplicates')).toBeFalse();
    });
  });

  describe('focusRows', () => {
    it('includes functions named Focus... with the by-name filter parameter and a sanitized key', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FunctionCode: 'XXX' as unknown as MidasFunctions })]);
      const rows = component.focusRows();
      expect(rows.length).toBe(1);
      expect(rows[0].key).toBe('Focus_Patient_Entry');
      expect(rows[0].filterParameter).toBe('P^');
    });

    it('includes functions with a focus function code and falls back to the code filter', () => {
      setInput('functions', [fn({ FunctionName: 'Custom', FunctionCode: 'FOE' })]);
      expect(component.focusRows()[0].filterParameter).toBe('ORG^');
    });

    it('excludes non-focus functions and gives an empty filter for an unknown focus code', () => {
      setInput('functions', [fn({ FunctionName: 'Patient Entry', FunctionCode: 'PE' as unknown as MidasFunctions }), fn({ FunctionName: 'Focus Other', FunctionCode: 'ZZ' as unknown as MidasFunctions })]);
      const rows = component.focusRows();
      expect(rows.map((r) => r.functionName)).toEqual(['Focus Other']);
      expect(rows[0].filterParameter).toBe('');
    });

    it('tolerates missing FunctionName and FunctionCode', () => {
      setInput('functions', [{} as ReporTrackDocumentFunction]);
      expect(component.focusRows()).toEqual([]);
    });
  });

  describe('focusControl', () => {
    it('seeds from the stored FocusOID and FocusName', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7, FocusName: 'Seven' })]);
      expect(component.focusControl(component.focusRows()[0]).value).toEqual({ OID: 7, Name: 'Seven' });
    });

    it('seeds null when no focus is stored', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry' })]);
      expect(component.focusControl(component.focusRows()[0]).value).toBeNull();
    });

    it('seeds an empty name when FocusName is missing', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7 })]);
      expect(component.focusControl(component.focusRows()[0]).value).toEqual({ OID: 7, Name: '' });
    });

    it('reuses one control per key and refreshes it when the stored OID changes', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7, FocusName: 'Seven' })]);
      const first = component.focusControl(component.focusRows()[0]);
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FocusOID: 8, FocusName: 'Eight' })]);
      const second = component.focusControl(component.focusRows()[0]);
      expect(second).toBe(first);
      expect(second.value).toEqual({ OID: 8, Name: 'Eight' });
    });

    it('keeps a picked value while the stored focus is unchanged', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7, FocusName: 'Seven' })]);
      component.focusControl(component.focusRows()[0]).setValue({ OID: 9, Name: 'Nine' });
      expect(component.focusControl(component.focusRows()[0]).value).toEqual({ OID: 9, Name: 'Nine' });
    });

    it('keeps a picked value when the stored focus is empty', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry' })]);
      const control = component.focusControl(component.focusRows()[0]);
      control.setValue({ OID: 4, Name: 'Four' });
      expect(component.focusControl(component.focusRows()[0]).value).toEqual({ OID: 4, Name: 'Four' });
    });

    it('starts fresh, not with the stale value, when the same function is removed then picked again', () => {
      // Reported bug: remove a linked function (its Focus Name goes with it), then pick the SAME function
      // name again — the control was cached only by name, so the row came back pre-filled with the OLD
      // Focus Name instead of a blank one.
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      const firstPick = focusRowFor('Focus Patient Entry');
      component.focusControl(firstPick).setValue({ OID: 9, Name: 'Nine' });

      setRows([]);
      component.onFunctionsChanged();
      expect(component.focusRows()).toEqual([]);

      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      const secondPick = focusRowFor('Focus Patient Entry');
      expect(component.focusControl(secondPick).value).toBeNull();
    });

    it('disables the control when read-only', () => {
      setInput('functions', [fn({ FunctionName: 'Focus Patient Entry' })]);
      setInput('readOnly', true);
      expect(component.focusControl(component.focusRows()[0]).disabled).toBeTrue();
    });
  });

  describe('onFunctionsChanged', () => {
    let added: jasmine.Spy;
    let removed: jasmine.Spy;

    beforeEach(() => {
      added = jasmine.createSpy('functionAdded');
      removed = jasmine.createSpy('functionRemoved');
      component.functionAdded.subscribe(added);
      component.functionRemoved.subscribe(removed);
    });

    it('emits functionAdded for a new non-focus row', () => {
      primed();
      setRows([{ OID: 11, Name: 'Patient Entry' }]);
      component.onFunctionsChanged();
      expect(added).toHaveBeenCalledOnceWith({ functionName: 'Patient Entry', termOid: 11 });
    });

    it('trims names and ignores rows without a name', () => {
      primed();
      setRows([{ OID: 11, Name: '  Patient Entry  ' }, { OID: 12, Name: '   ' }]);
      component.onFunctionsChanged();
      expect(added).toHaveBeenCalledOnceWith({ functionName: 'Patient Entry', termOid: 11 });
    });

    it('does not re-emit rows that are already linked', () => {
      primed([fn({ FunctionName: 'Patient Entry' })]);
      setRows([{ OID: 11, Name: 'Patient Entry' }]);
      component.onFunctionsChanged();
      expect(added).not.toHaveBeenCalled();
      expect(removed).not.toHaveBeenCalled();
    });

    it('emits functionRemoved for a linked function no longer in the rows', () => {
      const linked = fn({ FunctionName: 'Patient Entry' });
      primed([linked]);
      setRows([]);
      component.onFunctionsChanged();
      expect(removed).toHaveBeenCalledOnceWith(linked);
    });

    it('holds a new Focus function as pending instead of emitting', () => {
      primed();
      setRows([{ OID: 3, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      expect(added).not.toHaveBeenCalled();
      expect(focusRowFor('Focus Patient Entry').filterParameter).toBe('P^');
    });

    it('does not duplicate an already pending Focus function', () => {
      primed();
      setRows([{ OID: 3, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      component.onFunctionsChanged();
      expect(component.focusRows().length).toBe(1);
    });

    it('drops a pending Focus function when its row is removed', () => {
      primed();
      setRows([{ OID: 3, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      setRows([]);
      component.onFunctionsChanged();
      expect(component.focusRows()).toEqual([]);
    });

    it('never emits when the rows contain a duplicate', () => {
      primed([fn({ FunctionName: 'Old' })]);
      setRows([{ OID: 11, Name: 'Patient Entry' }, { OID: 11, Name: 'Patient Entry' }]);
      component.onFunctionsChanged();
      expect(added).not.toHaveBeenCalled();
      expect(removed).not.toHaveBeenCalled();
    });

    it('shows the duplicate message when the array has duplicates', () => {
      primed();
      setRows([{ OID: 11, Name: 'Patient Entry' }, { OID: 11, Name: 'Patient Entry' }]);
      fixture.detectChanges();
      expect(q(T.duplicate)?.textContent).toContain('Duplicate entries found.');
    });

    it('never emits when read-only', () => {
      primed([fn({ FunctionName: 'Old' })]);
      setInput('readOnly', true);
      setRows([{ OID: 11, Name: 'Patient Entry' }]);
      component.onFunctionsChanged();
      expect(added).not.toHaveBeenCalled();
      expect(removed).not.toHaveBeenCalled();
    });
  });

  describe('onFocusChanged', () => {
    let chosen: jasmine.Spy;
    const linked = fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7, FocusName: 'Seven' });

    beforeEach(() => {
      chosen = jasmine.createSpy('focusChosen');
      component.focusChosen.subscribe(chosen);
    });

    it('emits focusChosen with the new focus', () => {
      primed([linked]);
      const row = focusRowFor('Focus Patient Entry');
      component.focusControl(row).setValue({ OID: 9, Name: 'Nine' });
      component.onFocusChanged(row);
      expect(chosen).toHaveBeenCalledOnceWith({ fn: linked, focusOid: 9, focusName: 'Nine' });
    });

    it('does not emit when the OID equals the stored FocusOID', () => {
      primed([linked]);
      const row = focusRowFor('Focus Patient Entry');
      component.onFocusChanged(row);
      expect(chosen).not.toHaveBeenCalled();
    });

    it('emits focusOid 0 with an empty name when the focus is cleared', () => {
      primed([linked]);
      const row = focusRowFor('Focus Patient Entry');
      component.focusControl(row).setValue(null);
      component.onFocusChanged(row);
      expect(chosen).toHaveBeenCalledOnceWith({ fn: linked, focusOid: 0, focusName: '' });
    });

    it('does not emit when read-only', () => {
      primed([linked]);
      const row = focusRowFor('Focus Patient Entry');
      component.focusControl(row).setValue({ OID: 9, Name: 'Nine' });
      setInput('readOnly', true);
      component.onFocusChanged(row);
      expect(chosen).not.toHaveBeenCalled();
    });

    it('resolves a pending Focus function once a focus is chosen', () => {
      primed();
      setRows([{ OID: 3, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      const row = focusRowFor('Focus Patient Entry');
      component.focusControl(row).setValue({ OID: 9, Name: 'Nine' });

      component.onFocusChanged(row);

      expect(component.seed().length).toBe(0);
      expect(chosen).toHaveBeenCalledOnceWith({ fn: { FunctionName: 'Focus Patient Entry' } as ReporTrackDocumentFunction, focusOid: 9, focusName: 'Nine' });
    });
  });

  describe('focusError', () => {
    const linked = fn({ FunctionName: 'Focus Patient Entry' });

    it('is empty before submit', () => {
      primed([linked]);
      expect(component.focusError(focusRowFor('Focus Patient Entry'))).toBe('');
    });

    it('asks for a focus after submit when none is chosen', () => {
      primed([linked]);
      setInput('submitted', true);
      expect(component.focusError(focusRowFor('Focus Patient Entry'))).toBe('A focus must be chosen for Focus Patient Entry.');
    });

    it('is empty after submit when a focus is chosen', () => {
      primed([fn({ FunctionName: 'Focus Patient Entry', FocusOID: 7, FocusName: 'Seven' })]);
      setInput('submitted', true);
      expect(component.focusError(focusRowFor('Focus Patient Entry'))).toBe('');
    });
  });

  describe('pendingFocusPicks (host-owned state survives panel/pill recreation)', () => {
    it('seeds pending focus rows from the host on construction, keeping the real term OID', () => {
      primed();
      setInput('pendingFocusPicks', [{ OID: 50054, Name: 'Focus Patient Entry' }]);
      expect(component.focusRows().map((r) => r.functionName)).toEqual(['Focus Patient Entry']);
      expect(component.seed()).toEqual([{ Function: { OID: 50054, Name: 'Focus Patient Entry' } as never, FunctionName: 'Focus Patient Entry' }]);
    });

    it('echoes a newly-picked pending focus, with its real term OID, back to the host', () => {
      const changed = jasmine.createSpy('pendingFocusPicksChange');
      component.pendingFocusPicksChange.subscribe(changed);
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      fixture.detectChanges();
      expect(changed).toHaveBeenCalledWith([{ OID: 50054, Name: 'Focus Patient Entry' }]);
    });

    it('echoes the cleared list back to the host once the focus resolves', () => {
      const changed = jasmine.createSpy('pendingFocusPicksChange');
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }]);
      component.onFunctionsChanged();
      fixture.detectChanges();
      component.pendingFocusPicksChange.subscribe(changed);
      const row = focusRowFor('Focus Patient Entry');
      component.focusControl(row).setValue({ OID: 9, Name: 'Nine' });
      component.onFocusChanged(row);
      fixture.detectChanges();
      expect(changed).toHaveBeenCalledWith([]);
    });

    it('never collides two different pending picks even though neither has a Focus Name yet', () => {
      // The reported bug: picking "Focus Patient Entry" and "Focus Encounter Entry" together, with no
      // Focus Name chosen for either, used to share a placeholder `OID: 0` and trip the duplicate check.
      primed();
      setRows([{ OID: 50054, Name: 'Focus Patient Entry' }, { OID: 50053, Name: 'Focus Encounter Entry' }]);
      component.onFunctionsChanged();
      expect(component.seed().map((r) => (r.Function as { OID: number }).OID)).toEqual([50054, 50053]);
    });
  });

  describe('focus rows template', () => {
    const linked = fn({ FunctionName: 'Focus Patient Entry' });

    it('renders no focus rows without focus functions', () => {
      primed([fn({ FunctionName: 'Patient Entry' })]);
      expect(q(`${T.focusRow}-0`)).toBeNull();
    });

    it('renders a labelled focus row per focus function', () => {
      primed([linked]);
      expect(q(`${T.focusRow}-0`)?.textContent).toContain('Focus Name — Focus Patient Entry');
      expect(q(`${T.focus}-0`)).not.toBeNull();
      expect(q(`${T.focusError}-0`)).toBeNull();
    });

    it('shows the focus error after submit', () => {
      primed([linked]);
      setInput('submitted', true);
      expect(q(`${T.focusError}-0`)?.textContent).toContain('A focus must be chosen for Focus Patient Entry.');
    });
  });
});
