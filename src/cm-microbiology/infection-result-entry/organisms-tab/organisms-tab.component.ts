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
  viewChild,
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
  theForm = input.required<FormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);

  dataChanged = output<void>();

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
  private readonly organismsGridRef = viewChild<GridComponent>('organismsGridRef');

  /** Table config for the Organism grid (master) */
  readonly tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Organism', headerCssClass: 'typeWidth', isMandatory: true },
      formControl: 'Organism',
    },
    {
      tableHeader: { headerName: 'Method', headerCssClass: 'typeWidth' },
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

  /** Live FormArray reference — re-read whenever theForm() changes identity. */
  organismsArray = computed<UntypedFormArray>(() => this.theForm()?.get('Organisms') as UntypedFormArray);

  private readonly emptySusceptibilitiesArray = this.fb.array([]);

  selectedSusceptibilitiesArray = computed<UntypedFormArray>(() => {
    const index = this.selectedOrganismIndex();
    if (index < 0) return this.emptySusceptibilitiesArray;
    return (this.getOrganismGroupByIndex(index)?.get('Susceptibilities') as UntypedFormArray) || this.emptySusceptibilitiesArray;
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
          this.organismsGridRef()?.setDefaultMenuItems();
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );

    const newRowSub = this.cmCaseManagementService.getNewRow().subscribe((value: { pTableId: string }) => {
      if (value?.pTableId === ORGANISMS_TABLE_ID) {
        this.addNewOrganism();
      } else if (value?.pTableId === SUSCEPTIBILITIES_TABLE_ID) {
        this.addNewSusceptibility();
      }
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
    organisms.clear();
    const data = this.theModel()?.Organisms || [];
    data.forEach((organism, index) => {
      organisms.push(this.buildOrganismGroup(organism, index));
    });

    // `isExpandInError` (tableParam above) forbids collapsing a row while it is invalid, but that
    // guard only fires on a user's collapse click — it does nothing to RE-expand an invalid row when
    // this component is torn down and rebuilt from scratch (e.g. navigating home and back), unlike
    // switching tabs, which never destroys this instance and so never loses `expandedRowIndex`.
    // Re-derive it here so a freshly (re)populated grid opens back on its still-invalid row.
    const firstInvalidIndex = organisms.controls.findIndex((control) => control.invalid);
    this.expandedRowIndex.set(firstInvalidIndex >= 0 ? { ID: firstInvalidIndex, Status: true } : NO_ROW_EXPANDED);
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

  /**
   * PrimeNG's `dataKey="value.FieldID"` grids track expanded rows in an internal map keyed by
   * FieldID that never gets pruned when a row is deleted. If a freshly-added row reuses a FieldID
   * (e.g. `Math.max(...) + 1` resets to 0 once the array is empty), the grid sees a stale
   * "already expanded" entry for that key and collapses the new row instead of expanding it. This
   * high-water mark — kept per FormArray instance, surviving deletes — guarantees FieldIDs are
   * never reused within the array's lifetime.
   */
  private readonly fieldIdHighWaterMarks = new Map<UntypedFormArray, number>();

  private getFieldID(formArray: UntypedFormArray): number {
    const values: number[] = (formArray?.value || []).map((v: { FieldID?: number }) => v?.FieldID ?? -1);
    const currentMax = values.length ? Math.max(...values) : -1;
    const priorHighWaterMark = this.fieldIdHighWaterMarks.get(formArray) ?? -1;
    const nextId = Math.max(currentMax, priorHighWaterMark) + 1;
    this.fieldIdHighWaterMarks.set(formArray, nextId);
    return nextId;
  }

  private addNewOrganism(): void {
    const formArray = this.organismsArray();
    if (!formArray) return;
    formArray.push(this.buildOrganismGroup({ isNew: true }, this.getFieldID(formArray)));
    this.markDirty();
  }

  private addNewSusceptibility(): void {
    const susceptibilities = this.selectedSusceptibilitiesArray();
    if (!susceptibilities) return;
    susceptibilities.push(this.buildSusceptibilityGroup({ isNew: true }, this.getFieldID(susceptibilities)));
    this.markDirty();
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
   * `ngOnChanges` re-expand of an invalid organism row on a freshly (re)constructed component (see
   * `populateOrganisms()`'s `expandedRowIndex` derivation above). So this runs not just on a user's
   * click but also right after that auto re-expand — meaning it MUST derive the susceptibility
   * expand state from validity here rather than unconditionally collapsing it, or it would immediately
   * re-collapse the very row `populateOrganisms()` needs to keep open (e.g. a blank Lab Antimicrobial
   * surviving a home-navigation destroy/recreate).
   */
  getSelectedRowIndex(index: number): void {
    this.susceptibilitiesLoading.set(true);
    this.selectedOrganismIndex.set(index);
    const susceptibilities = this.getOrganismGroupByIndex(index)?.get('Susceptibilities') as UntypedFormArray;
    const invalidSubIndex = susceptibilities?.controls.findIndex((control) => control.invalid) ?? -1;
    this.susceptibilityExpandedRowIndex.set(
      invalidSubIndex >= 0 ? { ID: invalidSubIndex, Status: true } : NO_ROW_EXPANDED
    );
    this.ngZone.onStable.pipe(take(1)).subscribe(() => this.susceptibilitiesLoading.set(false));
  }

  setExpandedRow(selectedObject: expandRowDetail): void {
    this.expandedRowIndex.set(selectedObject);
  }

  setSusceptibilityExpandedRow(selectedObject: expandRowDetail): void {
    this.susceptibilityExpandedRowIndex.set(selectedObject);
  }

  getDeletedOrganism(): void {
    this.selectedOrganismIndex.set(-1);
    this.susceptibilityExpandedRowIndex.set(NO_ROW_EXPANDED);
    this.markDirty();
  }

  getDeletedSusceptibility(): void {
    this.markDirty();
  }

  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }
}
