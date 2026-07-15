import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  Output,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { constantRDE } from 'src/cm-core/classes/constant';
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
export class ManualEntryTabComponent {
  private authService = inject(AuthenticationService);
  private cd = inject(ChangeDetectorRef);

  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() submitted: boolean = false;
  @Input() functionCode: string = '';
  @Input() userOID: number;
  @Input() lookupID: string | number;
  @Input() filterParameter: string = 'R';
  @Input() _functionCode: string = 'RIND';
  @Input() _filter: string = 'FacilitiesForUser';

  @Output() enterValues = new EventEmitter<{
    indicator: DictItem;
    startMonth: string;
    facility: DictItem | null;
    allFacilities: boolean;
  }>();

  public asterisksMessage = constantRDE?.asterisksMessage;
  public showDataEntry = false;
  public activeDataTab: 'Totals' | 'Service' | 'Specialty' | 'Provider' = 'Totals';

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

  onIndicatorChange(_event: unknown): void {}

  onFacilityChange(event: unknown): void {
    const value = event as DictItem;
    if (value?.OID) {
      this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false);
    }
  }

  onSelectAllFacilitiesChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.theForm.get('facility')?.setValue(null);
    } else {
      this.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false);
    }
  }

  isFormValid(): boolean {
    const indicator = this.theForm.get('indicator')?.value;
    const startMonth = this.theForm.get('startMonth')?.value;
    const allFacilities = this.theForm.get('selectAllFacilitiesCheckBox')?.value;
    const facility = this.theForm.get('facility')?.value;

    const hasIndicator = indicator?.OID > 0;
    const hasStartMonth = !!startMonth && !this.theForm.get('startMonth')?.invalid;
    const hasFacility = allFacilities || facility?.OID > 0;

    return hasIndicator && hasStartMonth && hasFacility;
  }

  onEnterValues(): void {
    this.submitted = true;
    this.theForm.markAllAsTouched();
    this.theForm.updateValueAndValidity({ emitEvent: false });

    if (!this.isFormValid()) return;

    this.generateMonthGrid();
    this.showDataEntry = true;
    this.activeDataTab = 'Totals';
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

  onDataTabSelected(event: unknown): void {
    const name = (event as { detail?: { name?: string } })?.detail?.name?.toLowerCase();
    switch (name) {
      case 'totals':
        this.activeDataTab = 'Totals';
        break;
      case 'service':
        this.activeDataTab = 'Service';
        break;
      case 'specialty':
        this.activeDataTab = 'Specialty';
        break;
      case 'provider':
        this.activeDataTab = 'Provider';
        break;
    }
  }

  onServiceAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.serviceEntries.some((e) => e.item.OID === item.OID)) return;

    this.serviceEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedServiceIndex = this.serviceEntries.length - 1;
    this.cd.markForCheck();
  }

  onSpecialtyAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.specialtyEntries.some((e) => e.item.OID === item.OID)) return;

    this.specialtyEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedSpecialtyIndex = this.specialtyEntries.length - 1;
    this.cd.markForCheck();
  }

  onProviderAdded(event: unknown): void {
    const item = event as DictItem;
    if (!item?.OID) return;
    if (this.providerEntries.some((e) => e.item.OID === item.OID)) return;

    this.providerEntries.push({ item, months: this.generateEmptyMonths() });
    this.selectedProviderIndex = this.providerEntries.length - 1;
    this.cd.markForCheck();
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

  resetDataEntry(): void {
    this.showDataEntry = false;
    this.totalMonths = [];
    this.serviceEntries = [];
    this.specialtyEntries = [];
    this.providerEntries = [];
    this.selectedServiceIndex = -1;
    this.selectedSpecialtyIndex = -1;
    this.selectedProviderIndex = -1;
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
