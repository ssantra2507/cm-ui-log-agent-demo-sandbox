import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  NgZone,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { take } from 'rxjs';
import {
  MicrobiologyResults,
  MicrobiologyResultsOrganisms,
  MicrobiologyResultsOrganismsSusceptibilities,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { MicroOrganismsTabTestIds } from './organisms-tab.testids';

const ORGANISMS_TABLE_ID = 'Organisms';
const SUSCEPTIBILITIES_TABLE_ID = 'Susceptibilities';
const NO_ROW_EXPANDED: expandRowDetail = { ID: -1, Status: false };

@Component({
  standalone: true,
  selector: 'cm-micro-organisms-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './organisms-tab.component.html',
  styleUrls: ['./organisms-tab.component.scss'],
})
export class OrganismsTabComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = MicroOrganismsTabTestIds;

  theForm = input.required<FormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);
  /** Selected organism row carried over from the pill's session storage (`-1` = none was selected).
   *  Only ever consulted when nothing is selected yet — see `resolveOrganismSelection()`. */
  initialSelectedOrganismIndex = input<number>(-1);

  dataChanged = output<void>();
  /** Reports the selected organism row so the host can persist it with the rest of the pill state. */
  selectedOrganismIndexChanged = output<number>();

  private readonly fb = inject(UntypedFormBuilder);
  private readonly customValidators = inject(CMValidators);
  private readonly cmCaseManagementService = inject(CmCaseManagementService);
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly emptyDictEntry = { OID: 0, Code: '', Name: '' };

  /**
   * `GridComponent.setDefaultMenuItems()` (which computes the collapsed row's "..." context
   * menu, including whether Duplicate is disabled) only runs on init, after a duplicate, or after
   * a delete-modal close — never after an add or a field edit. That leaves the Duplicate item
   * stuck on a stale validity snapshot (see the delete-of-an-invalid-row case: the snapshot taken
   * mid-delete bakes in `disabled: true` and nothing ever refreshes it afterward). Since the
   * method is public, re-invoke it here on every Organisms value change instead of touching the
   * shared grid component.
   */

  /** Table config for the Organism grid (master) */
  readonly tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Organism', headerCssClass: 'col-6', isMandatory: true },
      formControl: 'Organism',
    },
    {
      tableHeader: { headerName: 'Method', headerCssClass: 'col-6' },
      formControl: 'Method',
    },
  ];
  readonly tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: ORGANISMS_TABLE_ID,
    dataKey: 'value.FieldID',
    scrollHeight: 240,
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'No organisms have been added.',
    actionsRowFrozen: false,
    addText: 'Add organism',
    editText: 'Edit organism',
    deleteText: 'organism </br> and all its associated antimicrobials',
    tableHeight: '200px',
    heightPro: '200px',
    deleteTitle: 'organism?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  /** Table config for the Susceptibilities grid (detail, per selected organism) */
  readonly susceptibilityTableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Lab antimicrobial', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'LabAntimicrobial',
    },
    {
      tableHeader: { headerName: 'Result', headerCssClass: 'typeWidth' },
      formControl: 'ResultValue',
    },
    {
      tableHeader: { headerName: 'Sensitivity', headerCssClass: 'typeWidth' },
      formControl: 'Resistance',
    },
  ];
  readonly susceptibilityTableParam: pTableParameters = {
    cssClass: 'color-table',
    id: SUSCEPTIBILITIES_TABLE_ID,
    dataKey: 'value.FieldID',
    scrollHeight: 200,
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'Select an organism to view antimicrobials.',
    actionsRowFrozen: false,
    addText: 'Add antimicrobial',
    editText: 'Edit antimicrobial',
    deleteText: 'antimicrobial',
    tableHeight: '196px',
    heightPro: '196px',
    deleteTitle: 'antimicrobial?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  expandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  susceptibilityExpandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  selectedOrganismIndex = signal<number>(-1);
  susceptibilitiesLoading = signal<boolean>(false);

  /** OID of the result the Organisms FormArray was last populated from — see `populateOrganisms()`. */
  private populatedResultOID: number | null = null;
  /** Last index reported through `selectedOrganismIndexChanged` — see `selectOrganism()`. */
  private lastEmittedOrganismIndex: number = -1;

  /** Row the grid has just pushed and is about to expand (`null` = no add in flight). */
  private pendingAddedOrganismIndex: number | null = null;
  private pendingAddedSusceptibilityIndex: number | null = null;

  /** Live FormArray reference — re-read whenever theForm() changes identity. */
  organismsArray = computed<UntypedFormArray>(() => this.theForm()?.get('Organisms') as UntypedFormArray);

  private readonly emptySusceptibilitiesArray = this.fb.array([]);

  selectedSusceptibilitiesArray = computed<UntypedFormArray>(() => {
    // `organismsValueVersion()` is a dependency because the index alone is not enough: `populateOrganisms()`
    // clears and rebuilds the Organisms FormArray (save-refresh, model reload), which replaces every row's
    // nested Susceptibilities array. Without it this stays cached on the row group from BEFORE the rebuild
    // and the detail grid renders an orphaned FormArray that no longer belongs to the form.
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    if (index < 0) return this.emptySusceptibilitiesArray;
    return (this.getOrganismGroupByIndex(index)?.get('Susceptibilities') as UntypedFormArray) || this.emptySusceptibilitiesArray;
  });

  /** Row the master grid shows as selected. Feeds the p-table `[(selection)]` highlight
   *  (`[entrySelectedRow]`) so a pre-selected/restored organism is visibly the selected one, without
   *  expanding its editor the way a click does. */
  selectedOrganismRow = computed<UntypedFormGroup | null>(() => {
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    return index < 0 ? null : this.getOrganismGroupByIndex(index);
  });

  /** Bumped on every Organisms FormArray value change — `computed()` only reacts to signals, so
   *  reading a plain AbstractControl's `.value` (e.g. picking the organism in the expanded row)
   *  would otherwise never invalidate `selectedOrganismName`'s cached result. */
  private organismsValueVersion = signal<number>(0);

  /** Name of the selected organism, shown alongside the Lab antimicrobial heading so the detail grid reads as belonging to it. */
  selectedOrganismName = computed<string>(() => {
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    if (index < 0) return '';
    const organismValue = this.getOrganismGroupByIndex(index)?.get('Organism')?.value as { Name?: string } | undefined;
    return organismValue?.Name || '';
  });

  constructor() {
    effect(
      () => {
        this.theModel();
        this.theForm();
        this.populateOrganisms();
        this.applyFormEnabledState();
      },
      { allowSignalWrites: true }
    );

    effect(
      (onCleanup) => {
        const arr = this.organismsArray();
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => {
          this.organismsValueVersion.update((v) => v + 1);
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );

    const newRowSub = this.cmCaseManagementService
      .getNewRow()
      .subscribe((value: { length: number; pTableId: string }) => {
        const name = value?.pTableId;
        const builder = this.rowBuilders[name];
        const getArray = this.formArrayAccessors.get(name);
        if (!builder || !getArray) return;
        const arr = getArray();
        if (!arr) return;
        arr.push(builder({ isNew: true }, value?.length));
        this.markDirty();
      });
    this.destroyRef.onDestroy(() => newRowSub.unsubscribe());
  }

  private applyFormEnabledState(): void {
    if (this.isInquiry() || this.isInterfaced()) {
      this.theForm()?.disable();
    } else {
      this.theForm()?.enable();
    }
  }

  private populateOrganisms(): void {
    const organisms = this.organismsArray();
    if (!organisms) return;

    // A switch to a DIFFERENT result must not keep the previous one's selected row. Identity can't tell
    // the two cases apart: `buildData()` re-creates the model object on every pill snapshot/save with the
    // same OID, so compare the record instead.
    const resultOID = this.theModel()?.OID ?? 0;
    if (this.populatedResultOID !== null && this.populatedResultOID !== resultOID) {
      this.selectedOrganismIndex.set(-1);
    }
    this.populatedResultOID = resultOID;

    organisms.clear();
    const data = this.theModel()?.Organisms || [];
    data.forEach((organism, index) => {
      organisms.push(this.buildOrganismGroup(organism, index));
    });
    // Every row group (and every nested Susceptibilities array) is new — invalidate the computeds that
    // reach into them. `clear()` on an already-empty array emits nothing, so don't rely on valueChanges.
    this.organismsValueVersion.update((v) => v + 1);

    // `isExpandInError` (tableParam above) forbids collapsing a row while it is invalid, but that
    // guard only fires on a user's collapse click — it does nothing to RE-expand an invalid row when
    // this component is torn down and rebuilt from scratch (e.g. navigating home and back), unlike
    // switching tabs, which never destroys this instance and so never loses `expandedRowIndex`.
    // Re-derive it here so a freshly (re)populated grid opens back on its still-invalid row.
    const firstInvalidIndex = organisms.controls.findIndex((control) => control.invalid);
    this.expandedRowIndex.set(firstInvalidIndex >= 0 ? { ID: firstInvalidIndex, Status: true } : NO_ROW_EXPANDED);

    this.resolveOrganismSelection();
  }

  /**
   * Selection policy for the master grid: keep whatever is already selected, else the row restored from
   * pill session storage, else pre-select the first organism — i.e. only default to the first one when
   * nothing is selected. Runs after every (re)population, so the tab always opens with an organism (and
   * therefore its Lab antimicrobial list) showing, whether the instance survived the trip (tab switch)
   * or was rebuilt from storage (home navigation).
   *
   * `initialSelectedOrganismIndex` is read through `untracked()` deliberately: this runs inside the
   * effect that rebuilds the Organisms FormArray, and tracking the host's index would make every
   * host-side change to it re-run that effect, wiping in-progress edits.
   */
  private resolveOrganismSelection(): void {
    const count = this.organismsArray()?.length ?? 0;
    if (count === 0) {
      this.selectOrganism(-1);
      return;
    }
    const current = untracked(this.selectedOrganismIndex);
    const restored = untracked(this.initialSelectedOrganismIndex);
    const candidate = current >= 0 ? current : restored >= 0 ? restored : 0;
    // Clamp: a stored index outlives the rows it referred to (a row deleted on another pill visit).
    this.selectOrganism(Math.min(candidate, count - 1));
  }

  /**
   * The one place the selected organism changes: keeps the detail grid, its expand-in-error state and
   * the host's persisted index in step.
   *
   * The susceptibility expand state is DERIVED from validity rather than reset, because this also runs
   * off `GridComponent.rowExpand()`'s automatic re-expand of an invalid organism row (see
   * `getSelectedRowIndex()`); unconditionally collapsing here would immediately re-close the very row
   * `populateOrganisms()` needs to keep open (e.g. a blank Lab antimicrobial surviving a home-navigation
   * destroy/recreate).
   */
  private selectOrganism(index: number): void {
    this.selectedOrganismIndex.set(index);
    const susceptibilities =
      index >= 0 ? (this.getOrganismGroupByIndex(index)?.get('Susceptibilities') as UntypedFormArray) : null;
    const invalidSubIndex = susceptibilities?.controls.findIndex((control) => control.invalid) ?? -1;
    this.susceptibilityExpandedRowIndex.set(
      invalidSubIndex >= 0 ? { ID: invalidSubIndex, Status: true } : NO_ROW_EXPANDED
    );
    // Compared against what the host was last told, not against the signal's previous value: a model
    // switch resets the signal directly (`populateOrganisms()`), and the host still has to hear about it.
    if (this.lastEmittedOrganismIndex !== index) {
      this.lastEmittedOrganismIndex = index;
      this.selectedOrganismIndexChanged.emit(index);
    }
  }

  private buildOrganismGroup(data?: Partial<MicrobiologyResultsOrganisms> & { isNew?: boolean }, index?: number): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      Organism: [data?.Organism || this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Method: [data?.Method || this.emptyDictEntry],
      Susceptibilities: this.fb.array(
        (data?.Susceptibilities || []).map((s, i: number) => this.buildSusceptibilityGroup(s, i))
      ),
    });
  }

  private buildSusceptibilityGroup(
    data?: Partial<MicrobiologyResultsOrganismsSusceptibilities> & { isNew?: boolean },
    index?: number
  ): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      // Matches legacy: `grdDrugs`'s Lab Antimicrobial (`Drug`) column is the only mandatory field in
      // this grid (InfectionResult.resx `grdDrugs.ColumnProperties`, piece 19 — MGrid.vb's
      // CheckMandatoryColumns()); Result/Sensitivity are optional. This was dropped when the grid was
      // rebuilt in Angular (no corresponding Figma spec called it out) — restoring it here.
      LabAntimicrobial: [
        data?.LabAntimicrobial || this.emptyDictEntry,
        this.customValidators.dictionaryRequiredValidator(),
      ],
      ResultValue: [data?.ResultValue || '', this.customValidators.noInvalidCacheCharacters()],
      Resistance: [data?.Resistance || this.emptyDictEntry],
    });
  }

  private getOrganismGroupByIndex(index: number): UntypedFormGroup {
    return this.organismsArray()?.at(index) as UntypedFormGroup;
  }

  /** Map of table IDs to their FormArray + row builder for the grid-driven add pattern */
  private readonly rowBuilders: Record<string, (data: { isNew: boolean }, fieldId: number) => FormGroup> = {
    [ORGANISMS_TABLE_ID]: (data, fieldId) => this.buildOrganismGroup(data, fieldId),
    [SUSCEPTIBILITIES_TABLE_ID]: (data, fieldId) => this.buildSusceptibilityGroup(data, fieldId),
  };

  /** Map of table IDs to their FormArray accessor */
  private readonly formArrayAccessors = new Map<string, () => UntypedFormArray>([
    [ORGANISMS_TABLE_ID, () => this.organismsArray()],
    [SUSCEPTIBILITIES_TABLE_ID, () => this.selectedSusceptibilitiesArray()],
  ]);

  private markDirty(): void {
    this.theForm()?.markAsTouched();
    this.theForm()?.markAsDirty();
    this.dataChanged.emit();
    this.cdRef.markForCheck();
  }

  /**
   * `GridComponent.rowExpand()` (avoidable-denied/grid/grid.component.ts) unconditionally emits
   * `selectedRowIndex` at the end of every call — including the automatic `ngAfterViewInit`/
   * `ngOnChanges` re-expand pass, which carries `expandedRowIndex.ID`: `-1` whenever no organism row is
   * expanded. Taking that as "the user deselected everything" would wipe the pre-selected (or restored)
   * organism roughly 100ms after the grid renders, and again on every grid re-init, so only a real row
   * index counts as a click here.
   */
  getSelectedRowIndex(index: number): void {
    if (!(index >= 0)) return;
    if (this.pendingAddedOrganismIndex === index) {
      this.pendingAddedOrganismIndex = null;
      this.expandedRowIndex.set({ ID: index, Status: true });
    }
    this.susceptibilitiesLoading.set(true);
    this.selectOrganism(index);
    this.ngZone.onStable.pipe(take(1)).subscribe(() => this.susceptibilitiesLoading.set(false));
  }

  /**
   * A brand-new row is always invalid, so `GridComponent.addNewRow()` expands it through
   * `rowExpand()`'s `isExpandInError` branch — which never emits `getExpandedRowIndexFromStore`.
   * Without adopting that index here, `expandedRowIndex` stays on the previously open row and the
   * grid's next `ngOnChanges` restore pass re-opens it, collapsing the new row and reverting the
   * selection. Keyed on the index, not a boolean: unrelated `selectedRowIndex` emissions land in
   * between and would consume a flag first.
   */
  onOrganismRowAdded(): void {
    this.pendingAddedOrganismIndex = (this.organismsArray()?.length ?? 0) - 1;
  }

  onSusceptibilityRowAdded(): void {
    this.pendingAddedSusceptibilityIndex = (this.selectedSusceptibilitiesArray()?.length ?? 0) - 1;
  }

  /** Same adoption as `onOrganismRowAdded()`, for the Lab antimicrobial grid. A no-op otherwise — the
   *  detail grid has no selection of its own, and expanding on every emission would fight the
   *  validity-derived state `selectOrganism()` sets. */
  getSelectedSusceptibilityRowIndex(index: number): void {
    if (this.pendingAddedSusceptibilityIndex !== index) return;
    this.pendingAddedSusceptibilityIndex = null;
    this.susceptibilityExpandedRowIndex.set({ ID: index, Status: true });
  }

  setExpandedRow(selectedObject: expandRowDetail): void {
    this.expandedRowIndex.set(selectedObject);
  }

  setSusceptibilityExpandedRow(selectedObject: expandRowDetail): void {
    this.susceptibilityExpandedRowIndex.set(selectedObject);
  }

  /** The grid removes the row from the FormArray before emitting and moves its own selection to the
   *  neighbouring row (`removeRow()` in grid.component.ts) — follow it, so the detail grid shows that
   *  neighbour's antimicrobials instead of the tab being left with nothing selected. */
  getDeletedOrganism(deletedIndex: number): void {
    const count = this.organismsArray()?.length ?? 0;
    const neighbour = deletedIndex > 0 ? deletedIndex - 1 : 0;
    this.selectOrganism(count === 0 ? -1 : Math.min(neighbour, count - 1));
    this.markDirty();
  }

  getDeletedSusceptibility(): void {
    this.markDirty();
  }

  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }
}
