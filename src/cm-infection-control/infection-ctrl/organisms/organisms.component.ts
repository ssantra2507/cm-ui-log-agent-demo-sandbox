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
  theForm = input.required<FormGroup>();
  theModel = input<InfectionControl>();
  isInquiry = input(false);

  dataChanged = output<void>();
  organismAssociationCleared = output<number>();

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
    const index = this.selectedOrganismIndex();
    if (index < 0) return this.emptyFormArray;
    const organismGroup = this.getOrganismGroupByIndex(index);
    if (!organismGroup) return this.emptyFormArray;
    return (organismGroup.get('Sensitivities') as UntypedFormArray) || this.emptyFormArray;
  });

  isOrganismSelected = computed<boolean>(() => this.selectedOrganismIndex() >= 0);

  /** Checks if the form structure is properly initialized */
  isFormReady = computed<boolean>(() => {
    const form = this.theForm();
    if (!form) return false;
    const organismsGroup = form.get('Organisms');
    return !!organismsGroup;
  });

  /** Bumped on every Organisms FormArray value change */
  private organismsValueVersion = signal<number>(0);

  /** Name of the selected organism */
  selectedOrganismName = computed<string>(() => {
    this.organismsValueVersion();
    const index = this.selectedOrganismIndex();
    if (index < 0) return '';
    const organismGroup = this.getOrganismGroupByIndex(index);
    if (!organismGroup) return '';
    const organismValue = organismGroup.get('Organism')?.value as { Name?: string } | undefined;
    return organismValue?.Name || '';
  });

  constructor() {
    effect(() => {
      const form = this.theForm();
      const model = this.theModel();
      if (form && model) {
        this.populateOrganisms();
        this.applyFormEnabledState();
      }
    });

    effect(
      (onCleanup) => {
        const arr = this.organismsArray();
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => this.organismsValueVersion.update((v) => v + 1));
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );

    // Subscribe to all grid additions in the Organisms tab - fieldId provided by grid component
    const newRowSub = this.cmCaseManagementService.getNewRow().subscribe((value: { length: number; pTableId: string }) => {
      const fieldId = value?.length;
      if (value?.pTableId === ORGANISMS_TABLE_ID) {
        this.addNewOrganism(fieldId);
      } else if (value?.pTableId === SENSITIVITIES_TABLE_ID) {
        this.addNewSensitivity(fieldId);
      } else if (value?.pTableId === ANTIMICROBIALS_TABLE_ID) {
        this.addNewAntimicrobial(fieldId);
      } else if (value?.pTableId === ISOLATIONS_TABLE_ID) {
        this.addNewIsolation(fieldId);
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

    const organisms = this.organismsArray();
    if (organisms) {
      organisms.clear();
      const data = model.Organisms || [];
      data.forEach((organism, index) => {
        organisms.push(this.buildOrganismGroup(organism, index));
      });
    }

    const antimicrobials = this.antimicrobialsArray();
    if (antimicrobials) {
      antimicrobials.clear();
      const data = model.Antimicrobials || [];
      data.forEach((item, index) => {
        antimicrobials.push(this.buildAntimicrobialGroup(item, index));
      });
    }

    const isolations = this.isolationsArray();
    if (isolations) {
      isolations.clear();
      const data = model.Isolations || [];
      data.forEach((item, index) => {
        isolations.push(this.buildIsolationGroup(item, index));
      });
    }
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

  private addNewOrganism(fieldId: number): void {
    const formArray = this.organismsArray();
    if (!formArray) return;
    formArray.push(this.buildOrganismGroup({ isNew: true }, fieldId));
    this.markDirty();
  }

  private addNewSensitivity(fieldId: number): void {
    const sensitivities = this.selectedSensitivitiesArray();
    if (!sensitivities) return;
    sensitivities.push(this.buildSensitivityGroup({ isNew: true }, fieldId));
    this.markDirty();
    this.onSensitivityChanged();
  }

  private addNewAntimicrobial(fieldId: number): void {
    const formArray = this.antimicrobialsArray();
    if (!formArray) return;
    formArray.push(this.buildAntimicrobialGroup({ isNew: true }, fieldId));
    this.markDirty();
  }

  private addNewIsolation(fieldId: number): void {
    const formArray = this.isolationsArray();
    if (!formArray) return;
    formArray.push(this.buildIsolationGroup({ isNew: true }, fieldId));
    this.markDirty();
  }

  private markDirty(): void {
    this.theForm()?.markAsTouched();
    this.theForm()?.markAsDirty();
    this.dataChanged.emit();
    this.cdRef.markForCheck();
  }

  getSelectedRowIndex(index: number): void {
    this.sensitivitiesLoading.set(true);
    this.selectedOrganismIndex.set(index);
    this.sensitivitiesExpandedRowIndex.set(NO_ROW_EXPANDED);
    this.ngZone.onStable.pipe(take(1)).subscribe(() => this.sensitivitiesLoading.set(false));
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

  getDeletedOrganism(): void {
    this.selectedOrganismIndex.set(-1);
    this.sensitivitiesExpandedRowIndex.set(NO_ROW_EXPANDED);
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
