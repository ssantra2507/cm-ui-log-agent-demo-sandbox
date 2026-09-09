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
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { AbstractControl, FormGroup, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { take } from 'rxjs';
import { InfectionControl } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { EMPTY_DICT_ENTRY } from '../infection-ctrl-row-builders';
import { InfectionOrganismsTestIds } from './organisms.testids';

const ORGANISMS_TABLE_ID = 'Organisms';
const SENSITIVITIES_TABLE_ID = 'Sensitivities';
const ANTIMICROBIALS_TABLE_ID = 'Antimicrobials';
const ISOLATIONS_TABLE_ID = 'Isolations';
const NO_ROW_EXPANDED: expandRowDetail = { ID: -1, Status: false };

interface DictEntry {
  OID?: number;
  Code?: string;
  Name?: string;
}

interface OrganismData {
  isNew?: boolean;
  Organism?: DictEntry;
  Method?: DictEntry;
  IsolationType?: DictEntry;
  Results?: DictEntry;
  Sensitivities?: SensitivityData[];
}

interface SensitivityData {
  isNew?: boolean;
  LabAntimicrobial?: DictEntry;
  Sensitivity?: DictEntry;
}

interface AntimicrobialData {
  isNew?: boolean;
  Antimicrobial?: DictEntry;
  DateAntimicrobialStarts?: string;
  DateAntimicrobialStops?: string;
  AntimicrobialDose?: string;
  AntimicrobialRoute?: DictEntry;
}

interface IsolationData {
  isNew?: boolean;
  IsolationType?: DictEntry;
  DateIsolationStarts?: string;
  DateIsolationStops?: string;
}

/** Organisms / Antimicrobials / Isolation Types tab of the Infection Control form.
 *  Refactored to use modern signals-based approach matching the microbiology pattern.
 *  Organism -> Lab Antimicrobial is a master-detail pair.
 */
@Component({
  standalone: true,
  selector: 'cm-infection-organisms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './organisms.component.html',
  styleUrls: ['./organisms.component.scss'],
})
export class InfectionOrganismsComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = InfectionOrganismsTestIds;

  theForm = input.required<FormGroup>();
  theModel = input<InfectionControl>();
  isInquiry = input(false);
  /** Selected organism row carried over from the pill's session storage (`-1` = none was selected).
   *  Only ever consulted when nothing is selected yet — see `resolveOrganismSelection()`. */
  initialSelectedOrganismIndex = input<number>(-1);

  dataChanged = output<void>();
  organismAssociationCleared = output<number>();
  /** Reports the selected organism row so the host can persist it with the rest of the pill state. */
  selectedOrganismIndexChanged = output<number>();

  private readonly fb = inject(UntypedFormBuilder);
  private readonly customValidators = inject(CMValidators);
  private readonly cmCaseManagementService = inject(CmCaseManagementService);
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ngZone = inject(NgZone);
  private readonly emptyDictEntry = EMPTY_DICT_ENTRY;

  /** Table config for the Organism grid (master) */
  readonly tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Organism', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'Organism',
    }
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
    addText: 'Add Organism',
    editText: 'Edit Organism',
    deleteText: 'organism </br> and all its associated lab antimicrobials',
    tableHeight: '200px',
    heightPro: '200px',
    deleteTitle: 'organism?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  /** Table config for the Sensitivities grid (detail, per selected organism) */
  readonly sensitivitiesTableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Lab antimicrobial', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'LabAntimicrobial',
    },
    {
      tableHeader: { headerName: 'Sensitivity', headerCssClass: 'typeWidth' },
      formControl: 'Sensitivity',
    },
  ];
  readonly sensitivitiesTableParam: pTableParameters = {
    cssClass: 'color-table',
    id: SENSITIVITIES_TABLE_ID,
    dataKey: 'value.FieldID',
    scrollHeight: 200,
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'Select an organism to view lab antimicrobials.',
    actionsRowFrozen: false,
    addText: 'Add Lab Antimicrobial',
    editText: 'Edit Lab Antimicrobial',
    deleteText: 'lab antimicrobial',
    tableHeight: '196px',
    heightPro: '196px',
    deleteTitle: 'lab antimicrobial?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  /** Table config for the Antimicrobials grid */
  readonly antimicrobialsTableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Antimicrobial', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'Antimicrobial',
    },
    {
      tableHeader: { headerName: 'Dose', headerCssClass: 'typeWidth' },
      formControl: 'AntimicrobialDose',
    },
    {
      tableHeader: { headerName: 'Route', headerCssClass: 'typeWidth' },
      formControl: 'AntimicrobialRoute',
    },
    {
      tableHeader: { headerName: 'Start date', headerCssClass: 'typeWidth' },
      formControl: 'DateAntimicrobialStarts',
    },
    {
      tableHeader: { headerName: 'End date', headerCssClass: 'typeWidth' },
      formControl: 'DateAntimicrobialStops',
    },
  ];
  readonly antimicrobialsTableParam: pTableParameters = {
    cssClass: 'color-table',
    id: ANTIMICROBIALS_TABLE_ID,
    dataKey: 'value.FieldID',
    scrollHeight: 200,
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'No antimicrobials have been added.',
    actionsRowFrozen: false,
    addText: 'Add Antimicrobial',
    editText: 'Edit Antimicrobial',
    deleteText: 'antimicrobial',
    tableHeight: '196px',
    heightPro: '196px',
    deleteTitle: 'antimicrobial?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  /** Table config for the Isolations grid */
  readonly isolationsTableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Isolation type', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'IsolationType',
    },
    {
      tableHeader: { headerName: 'Start date', headerCssClass: 'typeWidth' },
      formControl: 'DateIsolationStarts',
    },
    {
      tableHeader: { headerName: 'End date', headerCssClass: 'typeWidth' },
      formControl: 'DateIsolationStops',
    },
  ];
  readonly isolationsTableParam: pTableParameters = {
    cssClass: 'color-table',
    id: ISOLATIONS_TABLE_ID,
    dataKey: 'value.FieldID',
    scrollHeight: 200,
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'No isolation types have been added.',
    actionsRowFrozen: false,
    addText: 'Add Isolation type',
    editText: 'Edit Isolation type',
    deleteText: 'isolation type',
    tableHeight: '196px',
    heightPro: '196px',
    deleteTitle: 'isolation type?',
    SelectionRequired: true,
    isExpandInError: true,
  };

  expandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  sensitivitiesExpandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  antimicrobialsExpandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  isolationsExpandedRowIndex = signal<expandRowDetail>(NO_ROW_EXPANDED);
  selectedOrganismIndex = signal<number>(-1);
  sensitivitiesLoading = signal<boolean>(false);

  /** Last index reported through `selectedOrganismIndexChanged` — see `selectOrganism()`. */
  private lastEmittedOrganismIndex: number = -1;

  /** Row the grid has just pushed and is about to expand (`null` = no add in flight). */
  private pendingAddedOrganismIndex: number | null = null;
  private pendingAddedSensitivityIndex: number | null = null;

  /** True only while `populateOrganisms()` is rebuilding the Organisms FormArray, so that the
   *  `valueChanges` selection resolve (`resolveSelectionForExternalRows()`) stays out of its way. */
  private isRepopulating = false;
  /** A `resolveSelectionForExternalRows()` pass is already queued for the end of this turn. */
  private selectionResolveQueued = false;
  /** Set on teardown — the queued pass above must not emit through a destroyed output. */
  private isDestroyed = false;

  private readonly emptyFormArray = this.fb.array([]);

  /** Live FormArray reference — re-read whenever theForm() changes identity. */
  organismsArray = computed<UntypedFormArray>(() => {
    const organismsGroup = this.theForm()?.get('Organisms') as UntypedFormGroup;
    return (organismsGroup?.get('Organisms') as UntypedFormArray) || this.emptyFormArray;
  });
  antimicrobialsArray = computed<UntypedFormArray>(() => {
    const organismsGroup = this.theForm()?.get('Organisms') as UntypedFormGroup;
    return (organismsGroup?.get('Antimicrobials') as UntypedFormArray) || this.emptyFormArray;
  });
  isolationsArray = computed<UntypedFormArray>(() => {
    const organismsGroup = this.theForm()?.get('Organisms') as UntypedFormGroup;
    return (organismsGroup?.get('Isolations') as UntypedFormArray) || this.emptyFormArray;
  });

  isolationCheckboxControl = computed<AbstractControl | null>(() => {
    const form = this.theForm();
    if (!form) return null;
    const organismsGroup = form.get('Organisms') as UntypedFormGroup;
    if (!organismsGroup) return null;
    return organismsGroup.get('Isolation') as AbstractControl || null;
  });

  /** The Organisms FormGroup — used in the template for formControlName binding. */
  organismsFormGroup = computed<UntypedFormGroup | null>(() => {
    const form = this.theForm();
    if (!form) return null;
    return form.get('Organisms') as UntypedFormGroup || null;
  });

  selectedSensitivitiesArray = computed<UntypedFormArray>(() => {
    // `organismsValueVersion()` is a dependency because the index alone is not enough: `populateOrganisms()`
    // clears and rebuilds the Organisms FormArray (save-refresh, model reload), which replaces every row's
    // nested Sensitivities array. Without it this stays cached on the row group from BEFORE the rebuild and
    // the detail grid renders an orphaned FormArray that no longer belongs to the form.
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    if (index < 0) return this.emptyFormArray;
    const organismGroup = this.getOrganismGroupByIndex(index);
    if (!organismGroup) return this.emptyFormArray;
    return (organismGroup.get('Sensitivities') as UntypedFormArray) || this.emptyFormArray;
  });

  /** Row the master grid shows as selected. Feeds the p-table `[(selection)]` highlight
   *  (`[entrySelectedRow]`) so a pre-selected/restored organism is visibly the selected one, without
   *  expanding its editor the way a click does. */
  selectedOrganismRow = computed<UntypedFormGroup | null>(() => {
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    return index < 0 ? null : this.getOrganismGroupByIndex(index);
  });

  isOrganismSelected = computed<boolean>(() => this.selectedOrganismIndex() >= 0);

  /** Controls whether the "Add Lab Antimicrobial" button should be enabled.
   * Following the microbiology results pattern: button is only enabled when
   * not in inquiry mode AND an organism is selected AND has a value. */
  canAddLabAntimicrobial = computed<boolean>(() => {
    return !this.isInquiry() && !!this.selectedOrganismName();
  });

  /** Checks if the form structure is properly initialized */
  isFormReady = computed<boolean>(() => {
    const form = this.theForm();
    if (!form) return false;
    const organismsGroup = form.get('Organisms');
    return !!organismsGroup;
  });

  /**
   * Version counter bumped on every Organisms FormArray value change. Used to invalidate
   * `selectedOrganismName` computed signal cache, since computed() only reacts to signals,
   * not plain AbstractControl.value reads.
   */
  private organismsValueVersion = signal<number>(0);

  /** Name of the selected organism, displayed in the Lab antimicrobial section heading */
  selectedOrganismName = computed<string>(() => {
    this.organismsValueVersion(); // Track version to invalidate on changes
    const index = this.selectedOrganismIndex();
    if (index < 0) return '';
    const organismGroup = this.getOrganismGroupByIndex(index);
    if (!organismGroup) return '';
    const organismValue = organismGroup.get('Organism')?.value as { Name?: string } | undefined;
    return organismValue?.Name || '';
  });

  constructor() {
    // Initialize and populate form when model or form changes
    effect(
      () => {
        this.theModel();
        this.theForm();
        this.populateOrganisms();
        this.applyFormEnabledState();
      },
      { allowSignalWrites: true }
    );

    // Track organisms array value changes for computed signals
    this.setupOrganismsValueTracking();

    // Subscribe to grid row additions
    this.setupNewRowSubscription();

    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
    });
  }

  /** Tracks organisms array value changes to invalidate the selectedOrganismName computed */
  private setupOrganismsValueTracking(): void {
    effect(
      (onCleanup) => {
        const arr = this.organismsArray();
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => {
          this.organismsValueVersion.update((v) => v + 1);
          this.resolveSelectionForExternalRows(arr);
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );
  }

  /**
   * The HOST adds and removes Organisms rows straight in the form, outside any `theModel`/`theForm`
   * change: Microbiology's "Create Infection Episode" prefill (`applyMicrobiologyPrefill()`) and the
   * Microbiology Results tab's Import / un-attach both go through the host's
   * `importMicrobiologyResult()` / `removeOrganismsLinkedToMicroResult()`. The prefill in particular runs
   * AFTER `assignFields()`, i.e. after this component's populate effect has already settled on "the model
   * carries no organisms -> nothing selected" for the brand-new episode, and nothing afterwards re-runs
   * `populateOrganisms()` (`theData`/`theForm` keep their identity), so the tab used to show the imported
   * organisms with none selected and an empty Lab antimicrobial grid.
   *
   * Re-resolve here instead, but only when the current selection can no longer stand — it is either
   * unset while rows exist, or now past the end of the array — so an ordinary edit keystroke, and any
   * selection the user made or the pill restored, is left completely alone. Skipped while
   * `populateOrganisms()` is mid-rebuild: its own `push()`es would otherwise claim row 0 through here
   * before `resolveOrganismSelection()` gets to consider `initialSelectedOrganismIndex`.
   *
   * Deferred to a microtask (and coalesced) because the host imports organisms one `push()` at a time:
   * resolving on the first of them would clamp a restored index of 1 onto the only row that exists yet.
   */
  private resolveSelectionForExternalRows(arr: UntypedFormArray): void {
    if (this.isRepopulating || this.selectionResolveQueued || this.isSelectionStillValid(arr)) return;
    this.selectionResolveQueued = true;
    void Promise.resolve().then(() => {
      this.selectionResolveQueued = false;
      if (this.isDestroyed || this.isRepopulating || this.isSelectionStillValid(this.organismsArray())) return;
      this.resolveOrganismSelection();
    });
  }

  /** Can the currently selected index stay as it is for this Organisms FormArray? */
  private isSelectionStillValid(arr: UntypedFormArray): boolean {
    const count = arr?.length ?? 0;
    const current = untracked(this.selectedOrganismIndex);
    return current >= 0 ? current < count : count === 0;
  }

  /** Map of table IDs to their FormArray + row builder for the grid-driven add pattern */
  private readonly rowBuilders: Record<string, (data: { isNew: boolean }, fieldId: number) => FormGroup> = {
    [ORGANISMS_TABLE_ID]: (data, fieldId) => this.buildOrganismGroup(data, fieldId),
    [SENSITIVITIES_TABLE_ID]: (data, fieldId) => this.buildSensitivityGroup(data, fieldId),
    [ANTIMICROBIALS_TABLE_ID]: (data, fieldId) => this.buildAntimicrobialGroup(data, fieldId),
    [ISOLATIONS_TABLE_ID]: (data, fieldId) => this.buildIsolationGroup(data, fieldId),
  };

  /** Map of table IDs to their FormArray accessor */
  private readonly formArrayAccessors = new Map<string, () => UntypedFormArray>([
    [ORGANISMS_TABLE_ID, () => this.organismsArray()],
    [SENSITIVITIES_TABLE_ID, () => this.selectedSensitivitiesArray()],
    [ANTIMICROBIALS_TABLE_ID, () => this.antimicrobialsArray()],
    [ISOLATIONS_TABLE_ID, () => this.isolationsArray()],
  ]);

  /** Subscribes to new row events from the case management service */
  private setupNewRowSubscription(): void {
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
        if (name === SENSITIVITIES_TABLE_ID) {
          this.onSensitivityChanged();
        }
      });
    this.destroyRef.onDestroy(() => newRowSub.unsubscribe());
  }

  private applyFormEnabledState(): void {
    const organismsGroup = this.theForm()?.get('Organisms') as UntypedFormGroup;
    if (!organismsGroup) return;

    if (this.isInquiry()) {
      organismsGroup.disable();
    } else {
      organismsGroup.enable();
    }
  }

  private populateOrganisms(): void {
    const model = this.theModel();
    if (!model) return;

    this.isRepopulating = true;
    try {
      this.populateFormArray(this.organismsArray(), model.Organisms, (data, idx) =>
        this.buildOrganismGroup(data, idx)
      );
      this.populateFormArray(this.antimicrobialsArray(), model.Antimicrobials, (data, idx) =>
        this.buildAntimicrobialGroup(data, idx)
      );
      this.populateFormArray(this.isolationsArray(), model.Isolations, (data, idx) =>
        this.buildIsolationGroup(data, idx)
      );
    } finally {
      this.isRepopulating = false;
    }

    // `isExpandInError` (tableParam above) forbids collapsing a row while it is invalid, but that
    // guard only fires on a user's collapse click — it does nothing to RE-expand an invalid row when
    // this component is torn down and rebuilt from scratch (e.g. navigating home and back), unlike
    // switching tabs, which never destroys this instance and so never loses these signals. Re-derive
    // them here so a freshly (re)populated grid opens back on its still-invalid row — mirrors the fix
    // in cm-microbiology's organisms-tab.component.ts.
    this.expandedRowIndex.set(this.deriveExpandedRow(this.organismsArray()));
    this.antimicrobialsExpandedRowIndex.set(this.deriveExpandedRow(this.antimicrobialsArray()));
    this.isolationsExpandedRowIndex.set(this.deriveExpandedRow(this.isolationsArray()));

    // Every row group (and every nested Sensitivities array) is new — invalidate the computeds that reach
    // into them. `clear()` on an already-empty array emits nothing, so don't rely on valueChanges alone.
    this.organismsValueVersion.update((v) => v + 1);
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
   * host-side change to it re-run that effect, wiping in-progress edits. `selectedOrganismIndex` is
   * untracked for a harder reason — the same effect writes it, so tracking it would loop.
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
   * The sensitivities expand state is DERIVED from validity rather than reset, because this also runs off
   * `GridComponent.rowExpand()`'s automatic re-expand of an invalid organism row (see
   * `getSelectedRowIndex()`); unconditionally collapsing here would immediately re-close the very row
   * `populateOrganisms()` needs to keep open (e.g. a blank Lab Antimicrobial surviving a home-navigation
   * destroy/recreate).
   */
  private selectOrganism(index: number): void {
    this.selectedOrganismIndex.set(index);
    const sensitivities =
      index >= 0 ? (this.getOrganismGroupByIndex(index)?.get('Sensitivities') as UntypedFormArray) : null;
    this.sensitivitiesExpandedRowIndex.set(this.deriveExpandedRow(sensitivities));
    if (this.lastEmittedOrganismIndex !== index) {
      this.lastEmittedOrganismIndex = index;
      this.selectedOrganismIndexChanged.emit(index);
    }
  }

  /** Finds the first invalid row in a FormArray and reports the `expandRowDetail` that would open it,
   *  or the collapsed sentinel when nothing is invalid. */
  private deriveExpandedRow(formArray: UntypedFormArray): expandRowDetail {
    const firstInvalidIndex = formArray?.controls.findIndex((control) => control.invalid) ?? -1;
    return firstInvalidIndex >= 0 ? { ID: firstInvalidIndex, Status: true } : NO_ROW_EXPANDED;
  }

  /** Helper to populate a FormArray from model data */
  private populateFormArray<T>(
    formArray: UntypedFormArray,
    data: T[] | undefined,
    buildFn: (item: T, index: number) => FormGroup
  ): void {
    if (!formArray || formArray === this.emptyFormArray) return;
    formArray.clear();
    (data || []).forEach((item, index) => {
      formArray.push(buildFn(item, index));
    });
  }

  private buildOrganismGroup(data?: OrganismData, index?: number): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      Organism: [data?.Organism || this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Method: [data?.Method || this.emptyDictEntry],
      IsolationType: [data?.IsolationType || this.emptyDictEntry],
      Results: [data?.Results || this.emptyDictEntry],
      Sensitivities: this.fb.array(
        (data?.Sensitivities || []).map((s, i: number) => this.buildSensitivityGroup(s, i))
      ),
    });
  }

  private buildSensitivityGroup(data?: SensitivityData, index?: number): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      LabAntimicrobial: [data?.LabAntimicrobial || this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      Sensitivity: [data?.Sensitivity || this.emptyDictEntry],
    });
  }

  private buildAntimicrobialGroup(data?: AntimicrobialData, index?: number): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      Antimicrobial: [data?.Antimicrobial || this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      DateAntimicrobialStarts: [data?.DateAntimicrobialStarts || '', this.customValidators.dateSyntaxValidator('Start Date')],
      DateAntimicrobialStops: [
        data?.DateAntimicrobialStops || '',
        [
          this.customValidators.dateSyntaxValidator('End date'),
          this.customValidators.notBeforeOtherDateValidator('DateAntimicrobialStarts', 'start date', 'End date'),
        ],
      ],
      AntimicrobialDose: [data?.AntimicrobialDose || '', [this.customValidators.noInvalidCacheCharacters()]],
      AntimicrobialRoute: [data?.AntimicrobialRoute || this.emptyDictEntry],
    });
  }

  private buildIsolationGroup(data?: IsolationData, index?: number): FormGroup {
    return this.fb.group({
      FieldID: [index ?? ''],
      isNew: [data?.isNew ?? false],
      IsolationType: [data?.IsolationType || this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      DateIsolationStarts: [data?.DateIsolationStarts || '', this.customValidators.dateSyntaxValidator('Start Date')],
      DateIsolationStops: [
        data?.DateIsolationStops || '',
        [
          this.customValidators.dateSyntaxValidator('End date'),
          this.customValidators.notBeforeOtherDateValidator('DateIsolationStarts', 'start date', 'End date'),
        ],
      ],
    });
  }

  private getOrganismGroupByIndex(index: number): UntypedFormGroup | null {
    const arr = this.organismsArray();
    if (!arr || index < 0 || index >= arr.length) return null;
    return arr.at(index) as UntypedFormGroup;
  }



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
    this.sensitivitiesLoading.set(true);
    this.selectOrganism(index);
    this.ngZone.onStable.pipe(take(1)).subscribe(() => this.sensitivitiesLoading.set(false));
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

  onSensitivityRowAdded(): void {
    this.pendingAddedSensitivityIndex = (this.selectedSensitivitiesArray()?.length ?? 0) - 1;
  }

  /** Same adoption as `onOrganismRowAdded()`, for the Lab antimicrobial grid. A no-op otherwise — the
   *  detail grid has no selection of its own, and expanding on every emission would fight the
   *  validity-derived state `selectOrganism()` sets. */
  getSelectedSensitivityRowIndex(index: number): void {
    if (this.pendingAddedSensitivityIndex !== index) return;
    this.pendingAddedSensitivityIndex = null;
    this.sensitivitiesExpandedRowIndex.set({ ID: index, Status: true });
  }

  setExpandedRow(selectedObject: expandRowDetail): void {
    this.expandedRowIndex.set(selectedObject);
  }

  setSensitivityExpandedRow(selectedObject: expandRowDetail): void {
    this.sensitivitiesExpandedRowIndex.set(selectedObject);
  }

  setAntimicrobialsExpandedRow(selectedObject: expandRowDetail): void {
    this.antimicrobialsExpandedRowIndex.set(selectedObject);
  }

  setIsolationsExpandedRow(selectedObject: expandRowDetail): void {
    this.isolationsExpandedRowIndex.set(selectedObject);
  }

  /** The grid removes the row from the FormArray before emitting and moves its own selection to the
   *  neighbouring row (`removeRow()` in grid.component.ts) — follow it, so the detail grid shows that
   *  neighbour's lab antimicrobials instead of the tab being left with nothing selected. */
  getDeletedOrganism(deletedIndex: number): void {
    const count = this.organismsArray()?.length ?? 0;
    const neighbour = deletedIndex > 0 ? deletedIndex - 1 : 0;
    this.selectOrganism(count === 0 ? -1 : Math.min(neighbour, count - 1));
    this.markDirty();
  }

  getDeletedSensitivity(): void {
    this.markDirty();
    this.onSensitivityChanged();
  }

  getDeletedAntimicrobial(): void {
    this.markDirty();
  }

  getDeletedIsolation(): void {
    this.markDirty();
  }

  onOrganismChanged(index: number): void {
    this.organismAssociationCleared.emit(index);
    this.markDirty();
  }

  onSensitivityChanged(): void {
    const index = this.selectedOrganismIndex();
    if (index >= 0) {
      this.organismAssociationCleared.emit(index);
    }
    this.markDirty();
  }

  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }
}
