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
import { FormsModule, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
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
import { DictItem } from 'projects/cm-midas-api/';

export interface MonthRow {
  month: string;
  value: string;
}

export interface CategoryEntry {
  item: DictItem;
  months: MonthRow[];
}

@Component({
  selector: 'cm-app-manual-entry-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, CmCoreModule],
  templateUrl: './manual-entry-tab.component.html',
  styleUrl: './manual-entry-tab.component.scss',
})
export class ManualEntryTabComponent implements OnInit, OnChanges {
  private authService = inject(AuthenticationService);
  private cd = inject(ChangeDetectorRef);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private messageRef: BsModalRef<MessageComponent> | null = null;

  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() submitted: boolean = false;
  @Input() functionCode: string = '';
  @Input() userOID: number;
  @Input() lookupID: string | number;
  @Input() filterParameter: string = 'R';
  @Input() _functionCode: string = 'RIND';
  @Input() _filter: string = 'FacilitiesForUser';
  @Input() disableAllFacilityCheck: boolean = false;

  @Output() enterValues = new EventEmitter<{
    indicator: DictItem;
    startMonth: string;
    facility: DictItem | null;
    allFacilities: boolean;
  }>();
  @Output() dirty = new EventEmitter<boolean>();

  public asterisksMessage = constantRDE?.asterisksMessage;
  public showDataEntry = false;
  public activeDataTab: 'Totals' | 'Service' | 'Specialty' | 'Provider' = 'Totals';
  private savedFormValues: { indicator: unknown; startMonth: unknown; facility: unknown; selectAllFacilitiesCheckBox: boolean } | null = null;
  private isConfirmDialogOpen = false;
  private suppressWarning = false;

  public totalMonths: MonthRow[] = [];
  public serviceEntries: CategoryEntry[] = [];
  public specialtyEntries: CategoryEntry[] = [];
  public providerEntries: CategoryEntry[] = [];

  public selectedServiceIndex: number = -1;
  public selectedSpecialtyIndex: number = -1;
  public selectedProviderIndex: number = -1;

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
          this.confirmClearDataEntry();
        }
      });

    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.theForm.dirty && !this.suppressWarning) {
        this.dirty.emit(true);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes.disableAllFacilityCheck;
    if (!change) return;

    const control = this.theForm?.get('selectAllFacilitiesCheckBox');
    if (!control) return;

    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    change.currentValue ? control.disable({ emitEvent: false }) : control.enable({ emitEvent: false });
  }

  onIndicatorChange(): void {
    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry();
    }
  }

  onFacilityChange(event: unknown): void {
    const value = event as DictItem;
    if (value?.OID) {
      this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false, { emitEvent: false });
    }
    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry();
    }
  }

  onSelectAllFacilitiesChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.theForm.get('facility')?.setValue(null, { emitEvent: false });
    } else {
      this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false, { emitEvent: false });
    }
    if (this.showDataEntry && !this.isConfirmDialogOpen && !this.suppressWarning) {
      this.confirmClearDataEntry();
    }
  }

  private saveCurrentFormValues(): void {
    this.savedFormValues = {
      indicator: this.theForm.get('indicator')?.value,
      startMonth: this.theForm.get('startMonth')?.value,
      facility: this.theForm.get('facility')?.value,
      selectAllFacilitiesCheckBox: this.theForm.get('selectAllFacilitiesCheckBox')?.value ?? false,
    };
  }

  private restoreFormValues(): void {
    if (!this.savedFormValues) return;
    this.isConfirmDialogOpen = true;
    this.theForm.get('indicator')?.setValue(this.savedFormValues.indicator, { emitEvent: false });
    this.theForm.get('startMonth')?.setValue(this.savedFormValues.startMonth, { emitEvent: false });
    this.theForm.get('facility')?.setValue(this.savedFormValues.facility, { emitEvent: false });
    this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(this.savedFormValues.selectAllFacilitiesCheckBox, { emitEvent: false });
    this.isConfirmDialogOpen = false;
    this.cd.markForCheck();
  }

  private confirmClearDataEntry(): void {
    if (this.isConfirmDialogOpen) return;
    this.isConfirmDialogOpen = true;

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Clear Data Entry',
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
    this.cd.markForCheck();

    this.enterValues.emit({
      indicator: this.theForm.get('indicator')?.value,
      startMonth: this.theForm.get('startMonth')?.value,
      facility: this.theForm.get('selectAllFacilitiesCheckBox')?.value ? null : this.theForm.get('facility')?.value,
      allFacilities: this.theForm.get('selectAllFacilitiesCheckBox')?.value || false,
    });
  }

  selectDataTab(tab: 'Totals' | 'Service' | 'Specialty' | 'Provider'): void {
    this.activeDataTab = tab;
  }


  onServiceAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.serviceEntries.some((e) => e.item.OID === item.OID)) return;

    this.serviceEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedServiceIndex = this.serviceEntries.length - 1;
    this.dirty.emit(true);
    this.cd.markForCheck();
  }

  onSpecialtyAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.specialtyEntries.some((e) => e.item.OID === item.OID)) return;

    this.specialtyEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedSpecialtyIndex = this.specialtyEntries.length - 1;
    this.dirty.emit(true);
    this.cd.markForCheck();
  }

  onProviderAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.providerEntries.some((e) => e.item.OID === item.OID)) return;

    this.providerEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedProviderIndex = this.providerEntries.length - 1;
    this.dirty.emit(true);
    this.cd.markForCheck();
  }

  onGridValueChange(): void {
    this.dirty.emit(true);
  }

  selectService(index: number): void {
    this.selectedServiceIndex = index;
  }

  selectSpecialty(index: number): void {
    this.selectedSpecialtyIndex = index;
  }

  selectProvider(index: number): void {
    this.selectedProviderIndex = index;
  }

  get selectedServiceMonths(): MonthRow[] {
    return this.serviceEntries[this.selectedServiceIndex]?.months ?? [];
  }

  get selectedSpecialtyMonths(): MonthRow[] {
    return this.specialtyEntries[this.selectedSpecialtyIndex]?.months ?? [];
  }

  get selectedProviderMonths(): MonthRow[] {
    return this.providerEntries[this.selectedProviderIndex]?.months ?? [];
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
    this.selectedServiceIndex = -1;
    this.selectedSpecialtyIndex = -1;
    this.selectedProviderIndex = -1;
    if (suppress) {
      setTimeout(() => (this.suppressWarning = false));
    }
  }

  private generateMonthGrid(): void {
    this.totalMonths = this.generateEmptyMonths();
  }

  private generateEmptyMonths(): MonthRow[] {
    const startMonthStr = this.theForm.get('startMonth')?.value as string;
    if (!startMonthStr) return [];

    const parts = startMonthStr.split('/');
    let month = parseInt(parts[0], 10);
    let year = parseInt(parts[1], 10);

    const rows: MonthRow[] = [];
    for (let i = 0; i < 12; i++) {
      rows.push({ month: `${month}/${year}`, value: '' });
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
    }
    return rows;
  }
}
