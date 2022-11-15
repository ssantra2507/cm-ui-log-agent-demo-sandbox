import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { SmarTrackCompileTrend } from 'projects/cm-midas-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { DropdownDataItem } from 'src/cm-model/core';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { WidgetOption, WidgetType } from 'src/cm-services/app/dashboard.service';

/** Component Declarator for Settings component */
@Component({
  selector: 'cm-indicator-widget-settings',
  templateUrl: './indicatorWidgetSettings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/** Export class for Indicator Widget Settings component */
export class IndicatorWidgetSettingsComponent extends CleanUpComponent implements OnInit, AfterViewInit {
  public widgetsList: Array<WidgetOption>;
  public selectedWidgetType: WidgetType;
  public selectedWidgetOptions: SmarTrackCompile;
  public formSaved = false;
  @Input() isEditMode: boolean;

  public trend: SmarTrackCompileTrend = SmarTrackCompileTrend.Monthly;

  public trends: Array<string> = Object.keys(SmarTrackCompileTrend);
  public widgetSettingForm: UntypedFormGroup;
  public indicatorWidgetSettingModel: SmarTrackCompile = {};
  public _predefinedPeriods: Array<DropdownDataItem>;
  public predefinedPeriods: Array<DropdownDataItem> = [
    { value: 'Last 3 Months', key: 'Last3Months' },
    { value: 'Last 6 Months', key: 'Last6Months' },
    { value: 'This Month', key: 'ThisMonth' },
    { value: 'Last Year', key: 'LastYear' },
    { value: 'Year To Date', key: 'YearToDate' },
  ];

  public chartTypes: Array<DropdownDataItem> = [
    { value: 'Area', key: 'Area' },
    { value: 'Bar', key: 'Bar' },
    { value: 'Line', key: 'Line' },
    { value: 'Spline Area', key: 'splinearea' },
    { value: 'Step Area', key: 'steparea' },
    { value: 'Stacked Area', key: 'stackedarea' },
    { value: 'Full Stacked Area', key: 'fullstackedarea' },
    { value: 'Stacked Bar', key: 'stackedBar' },
    { value: 'Full Stacked Bar', key: 'fullStackedBar' },
    { value: 'Stacked Line', key: 'stackedline' },
    { value: 'Full Stacked Line', key: 'fullstackedline' },
    { value: 'Pie', key: 'pie' },
    { value: 'Doughnut', key: 'doughnut' },
    { value: 'Polar Area', key: 'Polar_Area' },
    { value: 'Polar Bar', key: 'Polar_Bar' },
    { value: 'Polar Line', key: 'Polar_Line' },
    { value: 'Polar scatter', key: 'Polar_scatter' },
    { value: 'Polar Stacked Bar', key: 'Polar_stackedBar' },
  ];
  public chartThemes: Array<DropdownDataItem> = [
    { value: 'Bright', key: 'Bright' },
    { value: 'Harmony Light', key: 'Harmony Light' },
    { value: 'Ocean', key: 'Ocean' },
    { value: 'Pastel', key: 'Pastel' },
    { value: 'Soft', key: 'Soft' },
    { value: 'Soft Pastel', key: 'Soft Pastel' },
    { value: 'Vintage', key: 'Vintage' },
    { value: 'Violet', key: 'Violet' },
    { value: 'Carmine', key: 'Carmine' },
    { value: 'Dark Moon', key: 'Dark Moon' },
    { value: 'Dark Violet', key: 'Dark Violet' },
    { value: 'Green Mist', key: 'Green Mist' },
    { value: 'Soft Blue', key: 'Soft Blue' },
    { value: 'Material', key: 'Material' },
    { value: 'Office', key: 'Office' },
  ];

  // Template Items for Indicators and Facilities MultiDictionary components */
  indicatorParamTemplate = { Indicator: [''], IndicatorName: [''] };
  facilityParamTemplate = { Facility: [''], FacilityName: [''] };

  /** Notify parent of action */
  @Output() savedSettings = new EventEmitter<SmarTrackCompile>();
  emptyDictEntry = { OID: 0, Code: '', Name: '' };

  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  constructor(
    private settingsRef: BsModalRef,
    private helpService: HelpService,
    private customValidators: CMValidators,
    private fb: UntypedFormBuilder,
    private modalRef: BsModalRef,
    private changeDetector: ChangeDetectorRef
  ) {
    super();
    this.widgetSettingForm = this.getDefaultWidgetSettingsForm();
  }
  ngAfterViewInit(): void {
    const chartType = this.widgetSettingForm.get('chartType').value;
    this.setTrendBasedOnChartType(chartType);
    this.filterpredefinedPeriods(chartType);
    this.disableDateOnPredefinedPeriod();
  }
  /**Initialize current instance */
  ngOnInit() {
    this._predefinedPeriods = [...this.predefinedPeriods];
    this.updateWidgetSettingsForm();

    this.subSink.sink = this.widgetSettingForm.get('chartType').valueChanges.subscribe((val: string) => {
      if (val?.startsWith('Polar_')) {
        this.widgetSettingForm.get('Trend').setValue(SmarTrackCompileTrend.Monthly);
        this.widgetSettingForm.get('predefinedPeriod').setValue(null);
      }
      this.setTrendBasedOnChartType(val);
      this.filterpredefinedPeriods(val);
    });

    this.subSink.sink = this.widgetSettingForm.get('predefinedPeriod').valueChanges.subscribe(() => {
      this.disableDateOnPredefinedPeriod();
    });
  }

  /** filter predefinedPeriods based on the chart type */
  private filterpredefinedPeriods(val: string): void {
    if (val?.startsWith('Polar_')) {
      this._predefinedPeriods = [...this.predefinedPeriods.filter((item) => item.value.toLowerCase().includes('year'))];
    } else {
      this._predefinedPeriods = [...this.predefinedPeriods];
    }
    this.changeDetector.detectChanges();
  }

  /** Set Tren Based on charttype */
  private setTrendBasedOnChartType(val: string): void {
    const trend = this.widgetSettingForm.get('Trend');
    if (val?.startsWith('Polar_')) {
      trend.disable();
    } else {
      trend.enable();
    }
    this.changeDetector.detectChanges();
  }

  /** Method to enable/disable Start Date and End Date if the predefined period value is selected */
  private disableDateOnPredefinedPeriod(): void {
    const startDate = this.widgetSettingForm.get('StartDate');
    const endDate = this.widgetSettingForm.get('EndDate');
    if (this.isPredefinedPeriodExists()) {
      startDate.setErrors(null);
      startDate.setValue(null);
      endDate.setErrors(null);
      endDate.setValue(null);
      startDate.disable();
      endDate.disable();
    } else {
      startDate.enable();
      endDate.enable();
    }
    this.changeDetector.detectChanges();
  }
  /** Function to check if the Predefined Period field has value */
  isPredefinedPeriodExists(): boolean {
    return this.widgetSettingForm?.get('predefinedPeriod')?.value ? true : false;
  }

  /** Build the default Indicator Wiget Settings form */
  private getDefaultWidgetSettingsForm(): UntypedFormGroup {
    return this.fb.group({
      ByFiscalYear: false,
      CurrentTypeOID: null,
      EndDate: [
        '',
        [
          Validators.required,
          this.customValidators.noFutureDateValidator(),
          this.customValidators.dateSyntaxValidator(),
        ],
      ],
      StartDate: [
        '',
        [
          Validators.required,
          this.customValidators.noFutureDateValidator(),
          this.customValidators.dateSyntaxValidator(),
        ],
      ],
      WidgetIndicators: this.fb.array(
        [
          this.fb.group({
            Indicator: this.emptyDictEntry,
          }),
        ],
        [
          this.customValidators.multiDictionaryRequiredValidator('Indicator'),
          this.customValidators.noDuplicateValidator('Indicator'),
        ]
      ),

      WidgetFacilities: this.fb.array(
        [
          this.fb.group({
            Facility: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Facility')]
      ),

      ProfileType: null,
      Trend: null,
      predefinedPeriod: null,
      chartType: null,
      chartTheme: null,
      chartTitle: null,
    });
  } /**  method to load the saved Widget Settings on load of the widget settings form */
  public updateWidgetSettingsForm() {
    const indicatorArray = this.widgetSettingForm?.get('WidgetIndicators').value as UntypedFormArray;

    if (this.indicatorWidgetSettingModel?.Indicators) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.indicatorWidgetSettingModel.Indicators.length; i++) {
        indicatorArray.push(this.fb.group(this.indicatorParamTemplate));
      }
    }

    const facArray = this.widgetSettingForm?.get('WidgetFacilities').value as UntypedFormArray;
    if (this.indicatorWidgetSettingModel?.Facilities) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.indicatorWidgetSettingModel.Facilities?.Facilities?.length; i++) {
        facArray.push(this.fb.group(this.facilityParamTemplate));
      }
    }

    this.indicatorWidgetSettingModel.WidgetIndicators = [];

    if (this.indicatorWidgetSettingModel.Indicators?.length) {
      for (let indicator of this.indicatorWidgetSettingModel.Indicators) {
        this.indicatorWidgetSettingModel.WidgetIndicators.push({ Indicator: indicator });
      }
    }
    this.indicatorWidgetSettingModel.WidgetFacilities = [];

    if (this.indicatorWidgetSettingModel.Facilities?.Facilities?.length) {
      for (let facility of this.indicatorWidgetSettingModel.Facilities.Facilities) {
        this.indicatorWidgetSettingModel.WidgetFacilities.push({ Facility: facility });
      }
    }

    this.widgetSettingForm?.patchValue(this.indicatorWidgetSettingModel);
    this.widgetSettingForm?.updateValueAndValidity();
  }

  /** Set the Indicator Widget Setting Model with the form control values
   * @returns Indicator Widget Setting Model
   */
  public setIndicatorWidgetModel(): SmarTrackCompile {
    const formValue = this.widgetSettingForm.getRawValue();

    this.indicatorWidgetSettingModel = { ...this.indicatorWidgetSettingModel, ...formValue };

    this.indicatorWidgetSettingModel.Indicators = [];

    for (let indicator of this.indicatorWidgetSettingModel.WidgetIndicators) {
      if (indicator.Indicator) {
        this.indicatorWidgetSettingModel.Indicators.push(indicator.Indicator);
      }
    }

    this.indicatorWidgetSettingModel.Facilities = { Facilities: [] };

    for (let facility of this.indicatorWidgetSettingModel.WidgetFacilities) {
      this.indicatorWidgetSettingModel.Facilities.Facilities.push(facility.Facility);
    }

    this.indicatorWidgetSettingModel.Facilities.AllFacilities =
      this.indicatorWidgetSettingModel.Facilities.Facilities.length === 0;

    return this.indicatorWidgetSettingModel;
  }
  /** Close Settings panel */
  public close(): void {
    this.settingsRef.hide();
  }
  /** Method to Apply the changed settings to the dashboard */
  public applySettings(): void {
    if (this.widgetSettingForm?.valid) {
      this.indicatorWidgetSettingModel = this.setIndicatorWidgetModel();
      this.selectedWidgetOptions = this.indicatorWidgetSettingModel;
      this.savedSettings.emit(this.selectedWidgetOptions);
      this.modalRef?.hide();
    }
  }
  /** hasError determines if the field has an error. */
  public hasError(field: AbstractControl): boolean {
    //hasError function required submittedInvalid as true for showing required error,
    // same behaviour has been imitated with field.touched and Invalid show the validation msg
    return Utilities.hasError(field, field.touched);
  }

  public isFieldInvalid(field: string): boolean {
    const fld = this.widgetSettingForm?.get(field);
    return this.hasError(fld);
  }

  /** Loads Help Documentation*/
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  /**Refrence to validationError method from Utilities to be used from template */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, field.touched);
  }
}
