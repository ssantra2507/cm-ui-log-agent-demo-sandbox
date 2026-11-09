import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { DictDisplayFields, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { DictFilter } from 'projects/cm-midas-api/model/dictFilter';
import { DictSearchIndices } from 'projects/cm-midas-api/model/dictSearchIndices';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { FunctionLinksPanelTestIds } from './function-links-panel.testids';

/** One `cm-dictionarymultr` row — dict key `Function` (`templateItem` first key). */
interface FunctionRow {
  Function: DictTerm | '';
  FunctionName: string;
}

/** A row that needs a Focus Name (`ReportName.vb:449-465`). */
export interface FocusRow {
  key: string;
  functionName: string;
  fn: ReporTrackDocumentFunction;
  filterParameter: string;
}

/** Legacy focus filter by function TEXT (`ReportName.vb:450-461`); the code map is the fallback. */
const FOCUS_FILTER_BY_NAME: Readonly<Record<string, string>> = {
  'Focus Patient Entry': 'P^',
  'Focus Encounter Entry': 'E^',
  'Focus Process Entry': 'PR^',
  'Focus Provider Entry': 'PROV^',
  'Focus Organization Entry': 'ORG^',
};

/** Legacy treats any function whose text starts with "Focus" as a focus entry function (`ReportName.vb:473`, `:890`). */
export const isFocusFunctionName = (name: string): boolean => (name ?? '').startsWith('Focus');

/** Function links rail — legacy "Edit ReporTrack Document Functions" (`ReportName.vb:676-690`), `DocumentFunctions` AUTHFUNCS-filtered server-side (`mmReporTrackWordDocs.MAC:967`). */
@Component({
  selector: 'cm-app-dde-function-links-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './function-links-panel.component.html',
  styleUrl: './function-links-panel.component.scss',
})
export class FunctionLinksPanelComponent {
  private fb = inject(UntypedFormBuilder);
  private cv = inject(CMValidators);
  private cd = inject(ChangeDetectorRef);

  readonly functions = input<ReporTrackDocumentFunction[]>([]);
  /** Focus-requiring picks not yet resolved, owned by the host (`DocumentDefinitionEditorComponent`) so they
   * survive this panel being destroyed and recreated whenever `activePanel` switches away and back. Each
   * entry is the REAL `Function` dictionary term the user picked (`DocumentFunctions`, e.g. `OID: 50054`
   * for "Focus Patient Entry") — not a placeholder, so two different pending picks never collide. */
  readonly pendingFocusPicks = input<DictTerm[]>([]);
  readonly readOnly = input(false);
  readonly lookupsPrimed = input(false);
  readonly lockedReason = input('');
  readonly submitted = input(false);

  readonly functionAdded = output<{ functionName: string; termOid: number }>();
  readonly functionRemoved = output<ReporTrackDocumentFunction>();
  readonly focusChosen = output<{ fn: ReporTrackDocumentFunction; focusOid: number; focusName: string }>();
  readonly pendingFocusPicksChange = output<DictTerm[]>();
  readonly closed = output<void>();

  readonly testIds = FunctionLinksPanelTestIds;
  readonly functionDictionary: keyof typeof DictionaryEnum = 'DocumentFunctions';
  readonly focusDictionary: keyof typeof DictionaryEnum = 'FocusCriteriaDefn';
  readonly focusFilter: DictFilter = 'FocusLookup';
  readonly focusSearchIndices: DictSearchIndices = 'Name';
  readonly nameDisplayFields = DictDisplayFields.Name;
  readonly rptrkFunctionCode = MidasFunctions.RPTRK;
  readonly functionTemplate = { Function: [''], FunctionName: '' };

  /**
   * Focus functions picked but not yet resolved — legacy resolves them only once a focus is chosen
   * (`ReportName.vb:560-583`). A `linkedSignal`, not a plain `signal`: it resets to the host's
   * `pendingFocusPicks()` whenever that INPUT changes (e.g. a fresh instance seeding from the host's
   * already-tracked picks), while still being independently writable as the user picks/resolves rows here.
   */
  private readonly pendingFocus = linkedSignal<DictTerm[]>(() => this.pendingFocusPicks());
  /** Every local change echoes straight back to the host, which is what survives this panel's recreation. */
  private readonly syncPendingFocus = effect(() => this.pendingFocusPicksChange.emit(this.pendingFocus()));

  readonly form: UntypedFormGroup = this.fb.group({
    functionRows: this.fb.array([], this.cv.noDuplicateValidator('Function')),
  });
  /** One control per focus row, keyed `FocusRow.key`, created on first render. */
  private readonly focusControls = new Map<string, UntypedFormControl>();
  /** Stored FocusOID each control was last seeded from; a re-seed happens only when it changes. */
  private readonly seededFocusOids = new Map<string, number>();

  readonly linkedCount = computed(() => (this.functions() ?? []).length);

  /**
   * Seed for `[parentArray]` — linked functions, then pending focus picks; a new array reaches the control
   * as a rebuild. Both `cv.noDuplicateValidator('Function')` below and `cm-dictionarymultr`'s own per-row
   * highlight key duplicates off `Function.OID`, so every row here needs a DISTINCT one:
   *  - A pending pick carries the REAL `DocumentFunctions` term OID it was picked with (e.g. `50054` for
   *    "Focus Patient Entry").
   *  - A linked function falls back to `ChildDataSourceOID`/`PrimaryDataSourceOID` — but `ReporTrackDocumentFunction`
   *    has no field for the ORIGINAL `Function` term OID, and a Focus entry function joins no table, so it
   *    has neither data-source OID either. Two or more such functions (e.g. "Focus Encounter Entry" +
   *    "Focus Organization Entry", both already linked) would otherwise all fall back to the same `0` and
   *    look like duplicates of each other even though the names are different.
   * `placeholder` is shared across both halves and only ever decremented, so it can't collide with a real
   * (always positive) OID or with another row's placeholder.
   */
  readonly seed = computed<FunctionRow[]>(() => {
    let placeholder = 0;
    const toRow = (oid: number, name: string): FunctionRow => ({
      Function: { OID: oid || --placeholder, Name: name } as DictTerm,
      FunctionName: name,
    });
    return [
      ...(this.functions() ?? []).map((fn) => toRow(fn.ChildDataSourceOID || fn.PrimaryDataSourceOID || 0, fn.FunctionName ?? '')),
      ...this.pendingFocus().map((term) => toRow(term.OID ?? 0, term.Name ?? '')),
    ];
  });

  readonly focusRows = computed<FocusRow[]>(() => {
    const linked = (this.functions() ?? [])
      .filter((fn) => isFocusFunctionName(fn.FunctionName ?? '') || ReportingService.FocusFunctionCodes.includes(fn.FunctionCode ?? ''))
      .map((fn) => this.toFocusRow(fn.FunctionName ?? '', fn));
    const pending = this.pendingFocus().map((term) => this.toFocusRow(term.Name ?? '', { FunctionName: term.Name } as ReporTrackDocumentFunction));
    return [...linked, ...pending];
  });

  private toFocusRow(functionName: string, fn: ReporTrackDocumentFunction): FocusRow {
    return {
      key: this.focusKey(functionName),
      functionName,
      fn,
      filterParameter: FOCUS_FILTER_BY_NAME[functionName] ?? ReportingService.focusFilterParameter(fn.FunctionCode ?? ''),
    };
  }

  private focusKey(functionName: string): string {
    return functionName.replace(/[^A-Za-z0-9]/g, '_');
  }

  /**
   * Drops the cached Focus Name control for a function once it's no longer linked or pending. Without
   * this, removing a function and picking the SAME one again reused the OLD control (keyed only by name)
   * with its stale, previously-chosen Focus Name still in it, instead of the fresh, empty one a brand-new
   * pick should get.
   */
  private clearFocusControl(functionName: string): void {
    const key = this.focusKey(functionName);
    this.focusControls.delete(key);
    this.seededFocusOids.delete(key);
  }

  /** The row's Focus Name control, seeded from the stored FocusOID / FocusName (`ReportName.vb:620-640`). */
  focusControl(row: FocusRow): UntypedFormControl {
    const stored: DictTermItem | null = row.fn.FocusOID ? { OID: row.fn.FocusOID, Name: row.fn.FocusName ?? '' } : null;
    const storedOid = Number(stored?.OID ?? 0);
    let control = this.focusControls.get(row.key);
    if (!control) {
      control = new UntypedFormControl(stored);
      this.focusControls.set(row.key, control);
    } else if (stored && storedOid !== this.seededFocusOids.get(row.key)) {
      control.setValue(stored, { emitEvent: false });
    }
    this.seededFocusOids.set(row.key, storedOid);
    if (this.readOnly() && control.enabled) {
      control.disable({ emitEvent: false });
    }
    return control;
  }

  /** The control's current rows with a picked term. */
  private currentRows(): { name: string; oid: number }[] {
    const fa = this.form.get('functionRows') as UntypedFormArray;
    return ((fa?.value ?? []) as FunctionRow[])
      .map((row) => {
        const term = row?.Function as DictTerm;
        return { name: (term?.Name ?? '').trim(), oid: Number(term?.OID ?? 0) };
      })
      .filter((row) => !!row.name);
  }

  /** Diff the multi-select against `functions()` — a duplicate never emits (`ReportName.vb:494`). */
  onFunctionsChanged(): void {
    if (this.readOnly() || this.form.get('functionRows')?.hasError('duplicates')) {
      this.cd.markForCheck();
      return;
    }
    const rows = this.currentRows();
    const rowNames = new Set(rows.map((r) => r.name));
    const linked = this.functions() ?? [];
    const linkedNames = new Set(linked.map((fn) => fn.FunctionName ?? ''));
    const pending = this.pendingFocus();
    const pendingNames = new Set(pending.map((term) => term.Name ?? ''));

    linked.filter((fn) => !rowNames.has(fn.FunctionName ?? '')).forEach((fn) => {
      this.clearFocusControl(fn.FunctionName ?? '');
      this.functionRemoved.emit(fn);
    });

    const nextPending = pending.filter((term) => rowNames.has(term.Name ?? ''));
    pending.filter((term) => !rowNames.has(term.Name ?? '')).forEach((term) => this.clearFocusControl(term.Name ?? ''));
    rows
      .filter((row) => !linkedNames.has(row.name) && !pendingNames.has(row.name))
      .forEach((row) => {
        if (isFocusFunctionName(row.name)) {
          // Carry the REAL term OID picked from `DocumentFunctions` (`row.oid`) — not a placeholder — so
          // this pending pick never collides with another one still awaiting its own Focus Name.
          nextPending.push({ OID: row.oid, Name: row.name });
        } else {
          this.functionAdded.emit({ functionName: row.name, termOid: row.oid });
        }
      });
    const pendingChanged =
      nextPending.length !== pending.length || nextPending.some((term, i) => term.OID !== pending[i]?.OID || term.Name !== pending[i]?.Name);
    if (pendingChanged) {
      this.pendingFocus.set(nextPending);
    }
    this.cd.markForCheck();
  }

  /** A focus picked for a row — the host resolves it with FocusTableGet (`ReportName.vb:560-583`). */
  onFocusChanged(row: FocusRow): void {
    if (this.readOnly()) {
      return;
    }
    const term = this.focusControl(row).value as DictTermItem | null;
    const focusOid = Number(term?.OID ?? 0);
    if (focusOid === Number(row.fn.FocusOID ?? 0)) {
      return;
    }
    if (focusOid > 0) {
      this.pendingFocus.update((picks) => picks.filter((pick) => pick.Name !== row.functionName));
    }
    this.focusChosen.emit({ fn: row.fn, focusOid, focusName: term?.Name ?? '' });
  }

  /** "A focus must be chosen for <function>." once the host has tried to apply (`ReportName.vb:890-893`). */
  focusError(row: FocusRow): string {
    if (!this.submitted()) {
      return '';
    }
    const term = this.focusControl(row).value as DictTermItem | null;
    return Number(term?.OID ?? 0) > 0 ? '' : `A focus must be chosen for ${row.functionName}.`;
  }
}
