import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { constantRDE } from 'src/cm-core/classes/constant';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import {
  DictItem,
  DictTerm,
  IndicatorManual,
  IndicatorManualProvider,
  IndicatorManualService,
  IndicatorManualSpecialty,
  IndicatorValue,
} from 'projects/cm-midas-api/';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { ManualEntryData, ManualEntrySavedFormValues } from 'src/cm-model/indicator';

/**
 * Kind of category grid. Mirrors the three dependent grids in the legacy
 * IndicatorManual form (Service / Specialty / Provider).
 */
export type CategoryKind = 'Service' | 'Specialty' | 'Provider';

/**
 * A single category entry: the selected dictionary term plus its 12 month
 * values. Maps 1:1 to IndicatorManualService / IndicatorManualSpecialty /
 * IndicatorManualProvider (item -> Service/Specialty/Provider, values -> Values).
 */
export interface CategoryEntry {
  item: DictTerm;
  values: IndicatorValue[];
}

@Component({
  selector: 'cm-app-manual-entry-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, CmCoreModule, TooltipModule],
  providers: [IndicatorProfileService],
  templateUrl: './manual-entry-tab.component.html',
  styleUrl: './manual-entry-tab.component.scss',
})
export class ManualEntryTabComponent implements OnInit, OnChanges {
  private authService = inject(AuthenticationService);
  private cd = inject(ChangeDetectorRef);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private indicatorProfileService = inject(IndicatorProfileService);
  private messageRef: BsModalRef<MessageComponent> | null = null;
  private isDataFromStateRestored = false; // Flag to indicate if data is restored from state
  private selectedIndicator: DictItem | null = null; // Store the selected indicator for comparison

  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() submitted: boolean = false;
  @Input() functionCode: string = '';
  @Input() userOID: number;
  @Input() lookupID: string | number;
  @Input() filterParameter: string = 'R';
  @Input() _functionCode: string = 'MIND';
  @Input() _filter: string = 'FacilitiesForUser';
  @Input() disableAllFacilityCheck: boolean = false;
  @Input() disableFacilityLookup: boolean = false; // Disable facility dictionary when single facility site
  @Input() restrictionData: {
    mbSingleFacility: boolean;
    mbHasSecurityForAllFacilities: boolean;
  };

  @Output() enterValues = new EventEmitter<{
    indicator: DictItem;
    startMonth: string;
    facility: DictItem | null;
    allFacilities: boolean;
  }>();
  @Output() dirty = new EventEmitter<boolean>();

  public asterisksMessage = constantRDE?.asterisksMessage;
  public showDataEntry = false;
  public activeDataTab: 'Totals' | CategoryKind = 'Totals';

  // Facility control visibility (for Emp Health/Workers Comp indicators)
  public showFacilityControls = true;
  public showAllFacilitiesCheckbox = true;

  /**
   * Header criteria as of the moment the data-entry session was opened. Used to
   * revert the header when the user cancels the "Update Will Remove Existing Data"
   * prompt. Round-trips through the pill store (see getStateForStorage /
   * applyStoredState) so the revert still works after returning from another module.
   */
  private savedFormValues: ManualEntrySavedFormValues | null = null;
  private isConfirmDialogOpen = false;
  private suppressWarning = false;
  /**
   * Reference counter for dirty emission suppression. Incremented when entering a
   * programmatic operation (data load, state restore, tab switch), decremented when
   * that operation's async events settle. Dirty emissions are suppressed while > 0.
   * Using a counter prevents race conditions when multiple operations overlap.
   */
  private suppressDirtyCount = 0;
  /**
   * Reference counter for provider change tracking suppression. Works identically to
   * suppressDirtyCount but specifically for providerValuesChanged flag updates.
   * Prevents false positive "update from providers" modal during programmatic operations.
   */
  private suppressProviderChangeTrackingCount = 0;

  /** Returns true if dirty emissions should be suppressed (ref count > 0). */
  private get suppressDirty(): boolean {
    return this.suppressDirtyCount > 0;
  }

  /** Returns true if provider change tracking should be suppressed (ref count > 0). */
  private get suppressProviderChangeTracking(): boolean {
    return this.suppressProviderChangeTrackingCount > 0;
  }

  /** Form-array names for the cm-dictionarymultr controls — must match the IndicatorManual model. */
  public readonly serviceArrayName = 'Services';
  public readonly specialtyArrayName = 'Specialties';
  public readonly providerArrayName = 'Providers';

  /** templateItem key must equal the model field name so dictKeyValue lines up (e.g. row.Service). */
  public readonly serviceTemplate = { Service: '', ServiceName: '' };
  public readonly specialtyTemplate = { Specialty: '', SpecialtyName: '' };
  public readonly providerTemplate = { Provider: '', ProviderName: '' };

  /** Seed arrays passed to each cm-dictionarymultr — populated on load of existing data. */
  public serviceParentArray: Array<Record<string, unknown>> = [];
  public specialtyParentArray: Array<Record<string, unknown>> = [];
  public providerParentArray: Array<Record<string, unknown>> = [];

  /** Totals grid — maps to IndicatorManual.Totals. */
  public totalMonths: IndicatorValue[] = [];

  /** Category value grids, keyed by the dictionary item OID — map to *.Values. */
  public serviceEntries: CategoryEntry[] = [];
  public specialtyEntries: CategoryEntry[] = [];
  public providerEntries: CategoryEntry[] = [];

  public selectedServiceIndex: number = -1;
  public selectedSpecialtyIndex: number = -1;
  public selectedProviderIndex: number = -1;

  /** Tracks whether provider values changed — drives the "update from providers" prompt on save. */
  public providerValuesChanged = false;

  /**
   * Serialized snapshot of the data-entry grids at the last clean point (fresh
   * session, load, save-reload, or reset). isDataEntryDirty() compares the live
   * grids against this so dirtiness reflects actual data — not just whether the
   * data-entry section is open. Null means no data-entry session is active.
   */
  private cleanGridSnapshot: string | null = null;

  baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date',
  };

  monthYearDpConfig: Partial<BsDatepickerConfig> = {
    dateInputFormat: 'MM/YYYY',
    minMode: 'month',
  };

  get monthYearConfig(): Partial<BsDatepickerConfig> {
    return {
      ...this.baseDpConfig,
      ...this.monthYearDpConfig,
    };
  }

  ngOnInit(): void {
    this.theForm
      .get('startMonth')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
          this.confirmClearDataEntry('month-change');
        }
      });

    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.theForm.dirty && !this.suppressWarning && !this.suppressDirty) {
        this.dirty.emit(true);
      }
    });
  }

  /** Emits the dirty event unless a programmatic (re)build is in progress. */
  private emitDirty(): void {
    if (!this.suppressDirty) {
      this.dirty.emit(true);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes.disableAllFacilityCheck;
    if (change) {
      const control = this.theForm?.get('selectAllFacilitiesCheckBox');
      if (control) {
        // When parent disables the checkbox (due to mbSingleFacility or lack of security),
        // the checkbox state is already set by parent's setAndDisableSelectAllFacilities().
        // We just need to handle the enable/disable state here.
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions
        change.currentValue ? control.disable({ emitEvent: false }) : control.enable({ emitEvent: false });

        // When checkbox is checked (single facility mode), clear the facility field
        // This ensures the facility dictionary doesn't hold a stale value
        if (control.value === true && change.currentValue === true) {
          const facilityControl = this.theForm?.get('facility');
          if (facilityControl?.value) {
            facilityControl.setValue(null, { emitEvent: false });
            // Remove facility 'required' error when all facilities is checked
            const errors = { ...facilityControl.errors };
            delete errors.required;
            facilityControl.setErrors(Object.keys(errors).length ? errors : null);
          }
        }
      }
    }

    // Handle facility dictionary disable state (single facility site parameter)
    const disableChange = changes.disableFacilityLookup;
    if (disableChange) {
      const facilityControl = this.theForm?.get('facility');
      if (facilityControl) {
        // Disable/enable the FormControl - this triggers setDisabledState in cm-dictionary
        if (disableChange.currentValue) {
          facilityControl.disable({ emitEvent: false });
        } else {
          facilityControl.enable({ emitEvent: false });
        }
        this.cd.markForCheck();
      }
    }
  }

  onIndicatorChange(): void {
    // Check if data entry is active - prompt to clear if changing indicator
    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry('indicator-change');
      return;
    }
    if (
      this.isDataFromStateRestored &&
      this.selectedIndicator?.OID > 0 &&
      this.selectedIndicator?.OID === (this.theForm.get('indicator')?.value as DictItem)?.OID
    ) {
      this.isDataFromStateRestored = false; // Reset the flag after handling restored data
      return;
    }
    // Check if this is an Employee Health or Workers Comp indicator
    // Legacy: dicIndicator_Validated in IndicatorManual.vb lines 1542-1568
    const indicator = this.theForm.get('indicator')?.value as DictItem | null;
    if (!indicator?.OID || indicator.OID <= 0) {
      // No indicator selected - reset to default visibility
      this.showFacilityControls = true;
      this.showAllFacilitiesCheckbox = true;
      if (this.restrictionData?.mbSingleFacility) {
        this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(true, { emitEvent: false });
      } else {
        this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false, { emitEvent: false });
      }

      this.cd.markForCheck();
      return;
    }

    this.indicatorProfileService
      .getIndicatorIsEmpHealthWorkCompRule(indicator.OID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (isEmpHealthWorkComp) => {
          const selectAllControl = this.theForm.get('selectAllFacilitiesCheckBox');
          const facilityControl = this.theForm.get('facility');

          if (isEmpHealthWorkComp) {
            // This is a workers comp or employee health indicator
            // Specific facilities do not apply - hide facility controls
            // Legacy VB lines 1547-1551
            this.showFacilityControls = false; // Hide facility dictionary
            this.showAllFacilitiesCheckbox = false; // Hide "All Facilities" checkbox
            selectAllControl?.setValue(true, { emitEvent: false }); // Check "All Facilities"
            facilityControl?.setValue(null, { emitEvent: false }); // Clear facility

            // Remove facility 'required' error since all facilities is now checked
            const errors = { ...facilityControl?.errors };
            delete errors.required;
            facilityControl?.setErrors(Object.keys(errors).length ? errors : null);
          } else {
            // This is not a workers comp or employee health indicator
            // Specific facilities may be relevant - show facility controls
            // Legacy VB lines 1553-1558
            this.showFacilityControls = true; // Show facility dictionary
            this.showAllFacilitiesCheckbox = true; // Show "All Facilities" checkbox
            // Uncheck "All Facilities" unless single facility site parameter is set
            if (!this.isDataFromStateRestored) {
              if (!this.restrictionData?.mbSingleFacility) {
                selectAllControl?.setValue(false, { emitEvent: false });
              }
            }
          }

          this.cd.markForCheck();
        },
        error: (err) => {
          console.error('Error checking indicator type:', err);
          // On error, default to showing controls
          this.showFacilityControls = true;
          this.showAllFacilitiesCheckbox = true;
          this.cd.markForCheck();
        },
      });
  }

  onFacilityChange(event: unknown): void {
    const value = event as DictItem;
    const selectAllControl = this.theForm.get('selectAllFacilitiesCheckBox');

    // Uncheck "All Facilities" when a specific facility is selected
    if (value?.OID && value.OID > 0) {
      selectAllControl?.setValue(false, { emitEvent: false });
    }

    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry('facility-change');
    }
  }

  onSelectAllFacilitiesChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const facilityControl = this.theForm.get('facility');
    const selectAllControl = this.theForm.get('selectAllFacilitiesCheckBox');

    if (checked) {
      // Clear facility field when "All facilities" is checked
      facilityControl?.setValue(null, { emitEvent: false });
      // Remove facility 'required' error when all facilities is checked
      const errors = { ...facilityControl?.errors };
      delete errors.required;
      facilityControl?.setErrors(Object.keys(errors).length ? errors : null);
    } else {
      selectAllControl?.setValue(false, { emitEvent: false });
    }

    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry('selectAllFacilitiesCheckBox-change');
    }
  }

  private saveCurrentFormValues(): void {
    this.savedFormValues = this.cloneSavedFormValues({
      indicator: this.theForm.get('indicator')?.value,
      startMonth: this.theForm.get('startMonth')?.value,
      facility: this.theForm.get('facility')?.value,
      selectAllFacilitiesCheckBox: this.theForm.get('selectAllFacilitiesCheckBox')?.value ?? false,
    });
  }

  /**
   * Copies the header snapshot so neither the live form controls nor the persisted
   * pill state share object references with it — an in-place edit of a dictionary
   * value would otherwise corrupt the value the cancel-revert restores.
   */
  private cloneSavedFormValues(
    values: ManualEntrySavedFormValues | null | undefined
  ): ManualEntrySavedFormValues | null {
    if (!values) return null;
    return {
      indicator: this.cloneDictValue(values.indicator),
      startMonth: values.startMonth,
      facility: this.cloneDictValue(values.facility),
      selectAllFacilitiesCheckBox: values.selectAllFacilitiesCheckBox ?? false,
    };
  }

  /** Shallow-copies a dictionary control value (DictItem-shaped object); passes through primitives/null. */
  private cloneDictValue(value: unknown): unknown {
    return value && typeof value === 'object' ? { ...(value as Record<string, unknown>) } : value;
  }

  private restoreFormValues(): void {
    if (!this.savedFormValues) return;
    this.isDataFromStateRestored = true; // Set the flag to indicate data is restored from state
    this.isConfirmDialogOpen = true;
    this.theForm.get('indicator')?.setValue(this.savedFormValues.indicator, { emitEvent: false });
    this.theForm.get('startMonth')?.setValue(this.savedFormValues.startMonth, { emitEvent: false });
    this.theForm.get('facility')?.setValue(this.savedFormValues.facility, { emitEvent: false });
    this.theForm
      .get('selectAllFacilitiesCheckBox')
      ?.setValue(this.savedFormValues.selectAllFacilitiesCheckBox, { emitEvent: false });
    this.isConfirmDialogOpen = false;
    this.cd.markForCheck();
  }

  private confirmClearDataEntry(path: string): void {
    if (this.isConfirmDialogOpen) return;
    this.isConfirmDialogOpen = true;

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Update Will Remove Existing Data',
        message: 'This will clear the data entry section. Do you want to continue?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const subscription = this.messageRef.onHidden?.subscribe(() => {
      if (this.messageRef?.content?.value === 'OK') {
        this.resetDataEntry();
        if (path === 'indicator-change') {
          this.onIndicatorChange();
        }
        this.savedFormValues = null;
      } else {
        this.restoreFormValues();
      }
      this.isConfirmDialogOpen = false;
      this.cd.markForCheck();
      subscription?.unsubscribe();
    });
  }

  isFormValid(): boolean {
    const indicator = this.theForm.get('indicator')?.value as DictItem | null;
    const startMonth = this.theForm.get('startMonth')?.value as string;
    const allFacilities = this.theForm.get('selectAllFacilitiesCheckBox')?.value as boolean;
    const facility = this.theForm.get('facility')?.value as DictItem | null;

    const hasIndicator = (indicator?.OID ?? 0) > 0;
    const hasStartMonth = !!startMonth && !this.theForm.get('startMonth')?.invalid;
    const hasFacility = allFacilities || (facility?.OID ?? 0) > 0;

    return Boolean(hasIndicator && hasStartMonth && hasFacility);
  }

  onEnterValues(): void {
    this.submitted = true;
    this.theForm.markAllAsTouched();
    this.theForm.updateValueAndValidity({ emitEvent: false });

    if (!this.isFormValid()) return;

    this.generateMonthGrid();
    this.showDataEntry = true;
    this.activeDataTab = 'Totals';
    this.saveCurrentFormValues();
    // Fresh session: empty grids are the clean baseline until data is entered/loaded.
    this.markGridsClean();
    this.cd.markForCheck();

    this.enterValues.emit({
      indicator: this.theForm.get('indicator')?.value,
      startMonth: this.theForm.get('startMonth')?.value,
      facility: this.theForm.get('selectAllFacilitiesCheckBox')?.value ? null : this.theForm.get('facility')?.value,
      allFacilities: this.theForm.get('selectAllFacilitiesCheckBox')?.value || false,
    });
  }

  selectDataTab(tab: 'Totals' | CategoryKind): void {
    this.activeDataTab = tab;

    // Increment ref counters before tab switch to suppress async rebuild events.
    // The @if in the template destroys/recreates the entire tab section, triggering
    // initialization events that look identical to user edits. Using ref-counting
    // prevents race conditions when multiple overlapping operations occur.
    this.suppressDirtyCount++;
    this.suppressProviderChangeTrackingCount++;
    setTimeout(() => {
      // Decrement after async events settle; only release when count reaches zero
      this.suppressDirtyCount--;
      this.suppressProviderChangeTrackingCount--;
    });
  }

  /**
   * Category kind ↔ backing FormArray name pairs, in the order the sub-tabs appear
   * (Service, Specialty, Provider). Used to locate the first tab with a duplicate.
   */
  private readonly categoryTabs: ReadonlyArray<{ kind: CategoryKind; arrayName: string }> = [
    { kind: 'Service', arrayName: this.serviceArrayName },
    { kind: 'Specialty', arrayName: this.specialtyArrayName },
    { kind: 'Provider', arrayName: this.providerArrayName },
  ];

  /**
   * Activates the first category sub-tab (Service → Specialty → Provider) whose
   * dictionary has a duplicate entry, so the inline error is visible when a save is
   * blocked from another tab. Returns the activated kind, or null when none has a
   * duplicate.
   */
  focusFirstDuplicateTab(): CategoryKind | null {
    const firstDup = this.categoryTabs.find(
      (tab) => this.categoryControl(tab.arrayName)?.hasError('duplicates') === true
    );
    if (!firstDup) return null;
    this.selectDataTab(firstDup.kind);
    this.cd.markForCheck();
    return firstDup.kind;
  }

  /** Returns the FormArray backing a category's cm-dictionarymultr (Services/Specialties/Providers). */
  categoryControl(name: string): AbstractControl | null {
    return this.theForm?.get(name) ?? null;
  }

  /** Surfaces the duplicate (and any other) validation message for a category dictionary. */
  validationError(field: AbstractControl | null): string | boolean {
    return field ? Utilities.validationError(field) : '';
  }

  // ---------------------------------------------------------------------------
  // cm-dictionarymultr integration
  // ---------------------------------------------------------------------------

  /**
   * Reacts to changes in a category's cm-dictionarymultr form array. Keeps the
   * value grids in sync with the selected dictionary rows: new rows get 12 empty
   * months, and rows that were removed have their grid data dropped as well.
   */
  onCategoryChanged(kind: CategoryKind, faValue: unknown): void {
    const rows = Array.isArray(faValue) ? (faValue as Array<Record<string, unknown>>) : [];
    const items = rows.map((row) => row?.[kind] as DictTerm).filter((item): item is DictTerm => (item?.OID ?? 0) > 0);

    const existing = this.getEntries(kind);
    const byOid = new Map<number, CategoryEntry>(existing.map((e) => [e.item.OID, e]));

    // Rebuild in the order the multr presents rows, reusing prior values when the
    // item is unchanged and creating a fresh 12-month grid for newly added items.
    const seen = new Set<number>();
    const next: CategoryEntry[] = [];
    for (const item of items) {
      if (seen.has(item.OID)) continue;
      seen.add(item.OID);
      next.push(byOid.get(item.OID) ?? { item, values: this.createIndicatorValues() });
    }

    const removed = existing.some((e) => !seen.has(e.item.OID));
    if (removed && kind === 'Provider' && !this.suppressProviderChangeTracking) {
      this.providerValuesChanged = true;
    }

    // Only a genuine change in the item set is dirtying. When the multr is merely
    // recreated (e.g. switching sub-tabs), it re-emits (changed) with the same
    // items — that must not mark the form dirty.
    const changed = this.itemsDiffer(existing, next);

    this.setEntries(kind, next);
    this.reconcileSelection(kind, next);
    if (changed) {
      this.emitDirty();
    }
    this.cd.markForCheck();
  }

  /** True when two entry lists differ by item OID or order (ignoring value edits). */
  private itemsDiffer(a: CategoryEntry[], b: CategoryEntry[]): boolean {
    if (a.length !== b.length) return true;
    return a.some((entry, i) => entry.item.OID !== b[i].item.OID);
  }

  /**
   * Selects the value grid for the category row the user interacted with (click
   * or focus). The row index is resolved from the DOM position of the row within
   * the multr — the multr renders one `.multi-dict-item` per FormArray control in
   * order, so its index lines up with the emitted FormArray value.
   */
  onCategoryRowSelect(kind: CategoryKind, event: Event): void {
    const target = event.target as HTMLElement | null;
    const rowEl = target?.closest('.multi-dict-item') as HTMLElement | null;
    if (!rowEl?.parentElement) return;

    const rowIndex = Array.prototype.indexOf.call(rowEl.parentElement.children, rowEl);
    if (rowIndex < 0) return;

    const faValue = this.getArrayValue(kind);
    const item = faValue[rowIndex]?.[kind] as DictTerm | undefined;

    // Clicking the trailing empty row (or any row without a selected item) clears
    // the value grid so the right side shows the default empty grid.
    if (!(item?.OID > 0)) {
      if (this.getSelectedIndex(kind) !== -1) {
        this.setSelectedIndex(kind, -1);
        this.cd.markForCheck();
      }
      return;
    }

    const entryIndex = this.getEntries(kind).findIndex((e) => e.item.OID === item.OID);
    if (entryIndex >= 0 && entryIndex !== this.getSelectedIndex(kind)) {
      this.setSelectedIndex(kind, entryIndex);
      this.cd.markForCheck();
    }
  }

  onGridValueChange(kind?: CategoryKind): void {
    if (kind === 'Provider' && !this.suppressProviderChangeTracking) {
      this.providerValuesChanged = true;
    }
    this.emitDirty();
  }

  /** Sanitizes a value cell by removing only forbidden characters, preserving all other data. */
  onValueInput(row: IndicatorValue, value: string, kind?: CategoryKind): void {
    row.Value = this.sanitizeForbiddenCharacters(value ?? '');
    this.onGridValueChange(kind);
  }

  /**
   * Blocks only forbidden keystrokes. All other characters (letters, digits, special
   * characters) are allowed. Navigation, editing and shortcut keys pass through.
   *
   * Forbidden characters (per integration requirement): ~ ^ \
   * Note: Comma was removed from forbidden list - it's now allowed.
   */
  onValueKeydown(event: KeyboardEvent): void {
    // Allow control/navigation keys and any keyboard shortcut (Ctrl/Cmd + key).
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) {
      return;
    }
    // Block ONLY the three forbidden characters: ~, ^, \
    if (event.key === '~' || event.key === '^' || event.key === '\\') {
      event.preventDefault();
      return;
    }
    // All other characters (letters, digits, punctuation, symbols) are allowed
  }

  /**
   * Handles paste events to prevent forbidden characters from ever appearing in the input.
   * Strips ~ ^ \ from pasted content immediately.
   *
   * Forbidden characters (per integration requirement): ~ ^ \
   */
  onValuePaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pastedText = event.clipboardData?.getData('text') ?? '';
    const cleaned = this.sanitizeForbiddenCharacters(pastedText);

    // Insert the cleaned text at the current cursor position
    const input = event.target as HTMLInputElement;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    const currentValue = input.value;

    const newValue = currentValue.substring(0, start) + cleaned + currentValue.substring(end);
    input.value = newValue;

    // Trigger ngModel update manually since we prevented default
    const changeEvent = new Event('input', { bubbles: true });
    input.dispatchEvent(changeEvent);

    // Set cursor position after pasted content
    const newCursorPos = start + cleaned.length;
    input.setSelectionRange(newCursorPos, newCursorPos);
  }

  /**
   * Removes ONLY the three forbidden characters from the value string.
   * All other characters (letters, digits, punctuation, symbols) are preserved.
   *
   * Forbidden characters (per integration requirement): ~ ^ \
   *
   * Examples:
   * - "A&B~C^D\E#F" → "A&B CDE#F" (only ~ ^ \ removed)
   * - "Test-123:Value" → "Test-123:Value" (unchanged)
   * - "Price: $45.99" → "Price: $45.99" (unchanged)
   */
  private sanitizeForbiddenCharacters(value: string): string {
    // Remove ONLY the three forbidden characters: ~ ^ \
    // All other characters (including spaces, punctuation, symbols) are kept
    return value.replace(/[~^\\]/g, '');
  }

  get selectedServiceValues(): IndicatorValue[] {
    return this.serviceEntries[this.selectedServiceIndex]?.values ?? [];
  }

  get selectedSpecialtyValues(): IndicatorValue[] {
    return this.specialtyEntries[this.selectedSpecialtyIndex]?.values ?? [];
  }

  get selectedProviderValues(): IndicatorValue[] {
    return this.providerEntries[this.selectedProviderIndex]?.values ?? [];
  }

  get selectedServiceName(): string {
    return this.serviceEntries[this.selectedServiceIndex]?.item?.Name ?? '';
  }

  get selectedSpecialtyName(): string {
    return this.specialtyEntries[this.selectedSpecialtyIndex]?.item?.Name ?? '';
  }

  get selectedProviderName(): string {
    return this.providerEntries[this.selectedProviderIndex]?.item?.Name ?? '';
  }

  // ---------------------------------------------------------------------------
  // Load / Save mapping (IndicatorManualGet / IndicatorManualSet)
  // ---------------------------------------------------------------------------

  /**
   * Populates the grids from an IndicatorManual payload returned by
   * IndicatorManualGet. Mirrors the legacy IndicatorFormDataLoad behavior.
   */
  applyLoadedData(model: IndicatorManual | null | undefined): void {
    if (!model) return;

    // Increment ref counters before loading data to suppress async rebuild events.
    // Using ref-counting prevents race conditions if selectDataTab() or other
    // operations overlap with this data load.
    this.suppressDirtyCount++;
    this.suppressProviderChangeTrackingCount++;

    this.totalMonths = (model.Totals ?? []).map((v) => this.sanitizeLoadedValue(v));

    this.serviceEntries = this.mapToEntries<IndicatorManualService>(model.Services ?? [], (s) => s.Service);
    this.specialtyEntries = this.mapToEntries<IndicatorManualSpecialty>(model.Specialties ?? [], (s) => s.Specialty);
    this.providerEntries = this.mapToEntries<IndicatorManualProvider>(model.Providers ?? [], (p) => p.Provider);

    // Clear the FormArrays the multr registered on a prior render. With
    // loadfromform=true the multr rebuilds from the form control when it has
    // data; clearing them forces it to fall back to the fresh parentArray below,
    // so a reload after save renders the latest server data instead of stale rows.
    this.resetCategoryFormArray(this.serviceArrayName);
    this.resetCategoryFormArray(this.specialtyArrayName);
    this.resetCategoryFormArray(this.providerArrayName);

    // New array references trigger the multr's ngOnChanges → buildControl rebuild.
    this.serviceParentArray = this.toParentArray('Service', this.serviceEntries);
    this.specialtyParentArray = this.toParentArray('Specialty', this.specialtyEntries);
    this.providerParentArray = this.toParentArray('Provider', this.providerEntries);

    this.selectedServiceIndex = this.serviceEntries.length ? 0 : -1;
    this.selectedSpecialtyIndex = this.specialtyEntries.length ? 0 : -1;
    this.selectedProviderIndex = this.providerEntries.length ? 0 : -1;

    // If no facility came back, treat it as "All facilities" (legacy parity).
    const facility = this.theForm.get('facility')?.value as DictItem | null;
    if (!(facility?.OID > 0)) {
      this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(true, { emitEvent: false });
    }

    this.providerValuesChanged = false;
    // Freshly loaded (or reloaded after save) data is the clean baseline.
    this.markGridsClean();
    this.cd.markForCheck();

    // Decrement after async events settle; only release when count reaches zero
    setTimeout(() => {
      this.suppressDirtyCount--;
      this.suppressProviderChangeTrackingCount--;
    });
  }

  /**
   * Builds the IndicatorManual payload for IndicatorManualSet from the current
   * form and grids. updateFromProviders lets the caller optionally roll provider
   * values up into service/specialty totals (legacy FormDataSave behavior).
   */
  getModel(updateFromProviders = false): IndicatorManual {
    const allFacilities = this.theForm.get('selectAllFacilitiesCheckBox')?.value as boolean;
    const facility = this.theForm.get('facility')?.value as DictItem | null;

    return {
      Indicator: this.theForm.get('indicator')?.value as DictTerm,
      StartMonth: this.theForm.get('startMonth')?.value as string,
      Facility: allFacilities ? null : facility,
      Totals: this.totalMonths.map((v) => ({ ...v })),
      Services: this.serviceEntries.map<IndicatorManualService>((e) => ({ Service: e.item, Values: e.values })),
      Specialties: this.specialtyEntries.map<IndicatorManualSpecialty>((e) => ({
        Specialty: e.item,
        Values: e.values,
      })),
      Providers: this.providerEntries.map<IndicatorManualProvider>((e) => ({ Provider: e.item, Values: e.values })),
      UpdateFromProviders: updateFromProviders,
    };
  }

  /** True when the user changed any provider value — parent uses this to prompt for the totals rollup. */
  hasProviderValueChanges(): boolean {
    return this.providerValuesChanged;
  }

  /**
   * True when the open data-entry session has real unsaved changes: the grids
   * differ from the last clean snapshot. Returns false when no session is open
   * or when an opened session was left untouched (no values entered) — so closing
   * an empty session does not trigger a spurious discard warning.
   */
  isDataEntryDirty(): boolean {
    if (!this.showDataEntry) return false;
    if (this.cleanGridSnapshot === null) return false;
    return this.snapshotGrids() !== this.cleanGridSnapshot;
  }

  /** Serializes the grid data used for dirty comparison (totals + category values). */
  private snapshotGrids(): string {
    return JSON.stringify({
      totals: this.totalMonths,
      services: this.serviceEntries,
      specialties: this.specialtyEntries,
      providers: this.providerEntries,
    });
  }

  /** Marks the current grids as the clean baseline (called at load / save-reload / fresh session). */
  private markGridsClean(): void {
    this.cleanGridSnapshot = this.showDataEntry ? this.snapshotGrids() : null;
  }

  /**
   * Serializes the full manual-entry state (header criteria + data-entry grids) so
   * the parent can persist it in the pill store and survive tab/module navigation.
   */
  getStateForStorage(): ManualEntryData {
    return {
      indicator: this.theForm.get('indicator')?.value,
      startMonth: this.theForm.get('startMonth')?.value,
      facility: this.theForm.get('facility')?.value,
      selectAllFacilitiesCheckBox: this.theForm.get('selectAllFacilitiesCheckBox')?.value ?? false,
      showDataEntry: this.showDataEntry,
      activeDataTab: this.activeDataTab,
      showFacilityControls: this.showFacilityControls, // Persist visibility (Emp Health/Workers Comp)
      showAllFacilitiesCheckbox: this.showAllFacilitiesCheckbox, // Persist visibility (Emp Health/Workers Comp)
      disableFacilityLookup: this.disableFacilityLookup, // Persist disable state (Single facility site)
      totalMonths: this.totalMonths.map((v) => ({ ...v })),
      serviceEntries: this.cloneEntries(this.serviceEntries),
      specialtyEntries: this.cloneEntries(this.specialtyEntries),
      providerEntries: this.cloneEntries(this.providerEntries),
      // Raw multr rows preserve duplicate selections so the duplicate validation
      // error round-trips across navigation (the deduped *Entries above cannot).
      serviceRows: this.snapshotArrayRows(this.serviceArrayName),
      specialtyRows: this.snapshotArrayRows(this.specialtyArrayName),
      providerRows: this.snapshotArrayRows(this.providerArrayName),
      selectedServiceIndex: this.selectedServiceIndex,
      selectedSpecialtyIndex: this.selectedSpecialtyIndex,
      selectedProviderIndex: this.selectedProviderIndex,
      providerValuesChanged: this.providerValuesChanged,
      submittedMEForm: this.submitted,
      cleanGridSnapshot: this.cleanGridSnapshot,
      // Header snapshot taken at "Enter Values" — persisted so the cancel-revert on
      // the clear-data prompt still restores the right criteria after navigation.
      savedFormValues: this.cloneSavedFormValues(this.savedFormValues),
    };
  }

  /**
   * Restores manual-entry state produced by getStateForStorage() after the
   * component is recreated (tab switch / return to module). Patches the header
   * form and rebuilds the grids and cm-dictionarymultr seed arrays.
   */
  applyStoredState(state: ManualEntryData | null | undefined): void {
    this.isDataFromStateRestored = true;
    if (!state) return;

    this.selectedIndicator = state.indicator ?? null;
    // Increment ref counters before state restoration to suppress async rebuild events.
    // Using ref-counting prevents race conditions if selectDataTab() or other
    // operations overlap with this state restoration.
    this.suppressDirtyCount++;
    this.suppressProviderChangeTrackingCount++;
    this.theForm.patchValue(
      {
        indicator: state.indicator ?? '',
        startMonth: state.startMonth ?? '',
        facility: state.facility ?? '',
        selectAllFacilitiesCheckBox: state.selectAllFacilitiesCheckBox ?? false,
      },
      { emitEvent: false }
    );

    this.showDataEntry = state.showDataEntry ?? false;
    this.activeDataTab = state.activeDataTab ?? 'Totals';
    this.submitted = state.submittedMEForm ?? false;
    this.providerValuesChanged = state.providerValuesChanged ?? false;

    // Restore facility control visibility (for Employee Health/Workers Comp indicators)
    this.showFacilityControls = state.showFacilityControls ?? true;
    this.showAllFacilitiesCheckbox = state.showAllFacilitiesCheckbox ?? true;

    // Restore facility dictionary disable state (for Single facility site)
    this.disableFacilityLookup = state.disableFacilityLookup ?? false;

    // Apply the disable state to the facility FormControl
    const facilityControl = this.theForm.get('facility');
    if (facilityControl && this.disableFacilityLookup) {
      facilityControl.disable({ emitEvent: false });
    } else if (facilityControl && !this.disableFacilityLookup) {
      facilityControl.enable({ emitEvent: false });
    }

    // Trigger change detection to update template bindings
    this.cd.markForCheck();

    this.totalMonths = (state.totalMonths ?? []).map((v: IndicatorValue) => ({ ...v }));
    this.serviceEntries = this.cloneEntries(state.serviceEntries ?? []);
    this.specialtyEntries = this.cloneEntries(state.specialtyEntries ?? []);
    this.providerEntries = this.cloneEntries(state.providerEntries ?? []);

    // Clear the FormArrays the multr registered on a prior render so it rebuilds
    // from the parentArray below (loadfromform falls back to parentArray when the
    // form array is empty). Without this the multr keeps its stale controls and
    // the restored duplicate rows never re-register.
    this.resetCategoryFormArray(this.serviceArrayName);
    this.resetCategoryFormArray(this.specialtyArrayName);
    this.resetCategoryFormArray(this.providerArrayName);

    // Seed the multr from the raw rows when present so duplicate selections are
    // rebuilt and the noDuplicateValidator re-fires (surfacing the saved error);
    // fall back to the deduped entries for older stored state without raw rows.
    this.serviceParentArray = this.parentArrayFromState('Service', state.serviceRows, this.serviceEntries);
    this.specialtyParentArray = this.parentArrayFromState('Specialty', state.specialtyRows, this.specialtyEntries);
    this.providerParentArray = this.parentArrayFromState('Provider', state.providerRows, this.providerEntries);

    this.selectedServiceIndex = this.clampIndex(state.selectedServiceIndex, this.serviceEntries.length);
    this.selectedSpecialtyIndex = this.clampIndex(state.selectedSpecialtyIndex, this.specialtyEntries.length);
    this.selectedProviderIndex = this.clampIndex(state.selectedProviderIndex, this.providerEntries.length);

    // Restore the clean baseline so dirtiness round-trips across navigation:
    // if the session had unsaved edits before leaving, it stays dirty on return.
    this.cleanGridSnapshot = this.showDataEntry ? state.cleanGridSnapshot ?? null : null;

    // Restore the header snapshot the cancel-revert relies on. Only meaningful while
    // a data-entry session is open (resetDataEntry clears it otherwise). For state
    // stored before this was persisted, fall back to the restored header values so
    // cancelling the clear-data prompt still reverts instead of doing nothing.
    this.savedFormValues = this.showDataEntry
      ? this.cloneSavedFormValues(state.savedFormValues) ?? this.headerSnapshotFromState(state)
      : null;

    this.cd.markForCheck();

    // Decrement after async events settle; only release when count reaches zero
    setTimeout(() => {
      this.suppressDirtyCount--;
      this.suppressProviderChangeTrackingCount--;
    });
  }

  /**
   * Derives a header snapshot from the persisted header criteria. Used only as a
   * fallback for state saved before savedFormValues was persisted, so an open
   * session restored from older storage still has something to revert to.
   */
  private headerSnapshotFromState(state: ManualEntryData): ManualEntrySavedFormValues | null {
    return this.cloneSavedFormValues({
      indicator: state.indicator,
      startMonth: state.startMonth,
      facility: state.facility,
      selectAllFacilitiesCheckBox: state.selectAllFacilitiesCheckBox ?? false,
    });
  }

  /** Deep-copies category entries so stored state never shares references with the live grids. */
  private cloneEntries(entries: CategoryEntry[]): CategoryEntry[] {
    return (entries ?? []).map((e) => ({ item: { ...e.item }, values: (e.values ?? []).map((v) => ({ ...v })) }));
  }

  /** Keeps a restored selection index within the current entry bounds. */
  private clampIndex(index: number | undefined, length: number): number {
    if (length <= 0) return -1;
    if (index == null || index < 0 || index >= length) return length ? 0 : -1;
    return index;
  }

  resetDataEntry(suppress = false): void {
    if (suppress) {
      this.suppressWarning = true;
    }
    this.showDataEntry = false;
    this.submitted = false;
    this.savedFormValues = null;
    this.totalMonths = [];
    this.serviceEntries = [];
    this.specialtyEntries = [];
    this.providerEntries = [];
    this.serviceParentArray = [];
    this.specialtyParentArray = [];
    this.providerParentArray = [];
    this.selectedServiceIndex = -1;
    this.selectedSpecialtyIndex = -1;
    this.selectedProviderIndex = -1;
    this.providerValuesChanged = false;
    this.showFacilityControls = true;
    this.showAllFacilitiesCheckbox = true;
    // No session open — nothing to compare against.
    this.cleanGridSnapshot = null;
    if (suppress) {
      setTimeout(() => (this.suppressWarning = false));
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private generateMonthGrid(): void {
    this.totalMonths = this.createIndicatorValues();
  }

  /** Creates 12 empty month values starting at the form's startMonth (legacy CreateIndicatorValues). */
  private createIndicatorValues(): IndicatorValue[] {
    const startMonthStr = this.theForm.get('startMonth')?.value as string;
    if (!startMonthStr) return [];

    const parts = startMonthStr.split('/');
    let month = parseInt(parts[0], 10);
    let year = parseInt(parts[1], 10);

    const rows: IndicatorValue[] = [];
    for (let i = 0; i < 12; i++) {
      rows.push({ Month: `${month}/${year}`, Value: '' });
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
    }
    return rows;
  }

  private mapToEntries<T>(list: T[], pick: (item: T) => DictTerm | undefined): CategoryEntry[] {
    return list
      .map((row) => ({ item: pick(row), values: this.pickValues(row) }))
      .filter((e): e is CategoryEntry => (e.item?.OID ?? 0) > 0);
  }

  private pickValues(row: unknown): IndicatorValue[] {
    const values = (row as { Values?: IndicatorValue[] })?.Values;
    return (values ?? []).map((v) => this.sanitizeLoadedValue(v));
  }

  /**
   * Sanitizes a loaded value by removing only the three forbidden characters.
   * All other data is preserved exactly as received from the backend API.
   * Blank values remain blank (an untouched month).
   *
   * Forbidden characters removed: ~ ^ \
   */
  private sanitizeLoadedValue(value: IndicatorValue): IndicatorValue {
    const raw = String(value?.Value ?? '');
    if (raw === '') return { ...value, Value: '' };

    // Remove ONLY forbidden characters, preserve everything else
    const cleaned = this.sanitizeForbiddenCharacters(raw);
    return { ...value, Value: cleaned };
  }

  private toParentArray(kind: CategoryKind, entries: CategoryEntry[]): Array<Record<string, unknown>> {
    return entries.map((e) => ({ [kind]: e.item, [`${kind}Name`]: e.item?.Name ?? '' }));
  }

  /**
   * Builds the multr seed array from persisted state. Prefers the raw rows (which
   * retain duplicate selections so the validator re-fires and the error is
   * restored); falls back to the deduped entries for legacy state without rows.
   */
  private parentArrayFromState(
    kind: CategoryKind,
    rows: Array<Record<string, unknown>> | undefined,
    entries: CategoryEntry[]
  ): Array<Record<string, unknown>> {
    const selectedRows = (rows ?? []).filter((row) => ((row?.[kind] as DictTerm)?.OID ?? 0) > 0);
    if (selectedRows.length) {
      return selectedRows.map((row) => ({ ...row }));
    }
    return this.toParentArray(kind, entries);
  }

  private getEntries(kind: CategoryKind): CategoryEntry[] {
    if (kind === 'Service') return this.serviceEntries;
    if (kind === 'Specialty') return this.specialtyEntries;
    return this.providerEntries;
  }

  private setEntries(kind: CategoryKind, entries: CategoryEntry[]): void {
    if (kind === 'Service') this.serviceEntries = entries;
    else if (kind === 'Specialty') this.specialtyEntries = entries;
    else this.providerEntries = entries;
  }

  private getSelectedIndex(kind: CategoryKind): number {
    if (kind === 'Service') return this.selectedServiceIndex;
    if (kind === 'Specialty') return this.selectedSpecialtyIndex;
    return this.selectedProviderIndex;
  }

  private setSelectedIndex(kind: CategoryKind, index: number): void {
    if (kind === 'Service') this.selectedServiceIndex = index;
    else if (kind === 'Specialty') this.selectedSpecialtyIndex = index;
    else this.selectedProviderIndex = index;
  }

  /** Empties the category FormArray the multr registered so a reload rebuilds from fresh parentArray. */
  private resetCategoryFormArray(name: string): void {
    const fa = this.theForm.get(name) as UntypedFormArray | null;
    if (fa) {
      fa.clear({ emitEvent: false });
    }
  }

  /**
   * Deep-clones the raw rows of a category FormArray (as registered by the multr),
   * preserving duplicate selections and the trailing empty row so the multr can
   * rebuild an identical control set — including the duplicate that drives the error.
   */
  private snapshotArrayRows(name: string): Array<Record<string, unknown>> {
    const fa = this.theForm.get(name) as UntypedFormArray | null;
    const rows = (fa?.getRawValue() as Array<Record<string, unknown>>) ?? [];
    return rows.map((row) => ({ ...row }));
  }

  private getArrayValue(kind: CategoryKind): Array<Record<string, unknown>> {
    const name =
      kind === 'Service'
        ? this.serviceArrayName
        : kind === 'Specialty'
        ? this.specialtyArrayName
        : this.providerArrayName;
    const fa = this.theForm.get(name) as UntypedFormArray | null;
    return (fa?.value as Array<Record<string, unknown>>) ?? [];
  }

  /** Keeps the selected grid pointing at a valid entry after add/remove. */
  private reconcileSelection(kind: CategoryKind, entries: CategoryEntry[]): void {
    if (!entries.length) {
      this.setSelectedIndex(kind, -1);
      return;
    }
    const current = this.getSelectedIndex(kind);
    if (current < 0 || current >= entries.length) {
      this.setSelectedIndex(kind, entries.length - 1);
    }
  }
}
