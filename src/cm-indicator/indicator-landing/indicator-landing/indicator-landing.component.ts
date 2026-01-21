import { CommonModule, Location } from '@angular/common';
import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { SubSink } from 'subsink';
import { NgxSpinnerModule } from 'ngx-spinner';

@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss'
})

export class IndicatorLandingComponent
  implements OnInit, OnDestroy, AfterViewInit {


  @Input() multiSelect;


  public trendOptions: ISymplDropdownOption[] = [
    { key: 'Monthly', text: 'Monthly' },
    { key: 'Quarterly', text: 'Quarterly' },
    { key: 'Semiannually', text: 'Semiannually' },
    { key: 'Annually', text: 'Annually' },
    { key: 'Period', text: 'Period' },
  ];

  public labelTrend: SymplLabelData = {
    text: 'Trend',
    hoverText: 'Choose how changes over time are calculated based on the selected period.',
  };

  theForm: UntypedFormGroup;
  fb: FormBuilder = new FormBuilder();
  protected subSink = new SubSink();
  disableFiscalYearOptions: boolean = true;
  spHasValue: boolean = false;
  selectAllFacilities: boolean;
  selectAllFacilitiesChange: boolean;


  constructor(
    private apiCoreService: ApiCoreService,
    protected toastService: ToastNotificationService,
    private location: Location,
  ) {

  }


  ngOnInit(): void {
    this.theForm = this.getDefaultForm();
    this.getSiteParameters();
  }

  getSiteParameters(): void {
    this.subSink.sink = this.apiCoreService?.getSiteParameter('IND-FISCAL YEAR START MONTH').subscribe((response) => {
      const sp = (response ?? '').toString().trim();
      this.spHasValue = sp.length > 0;
      // Apply enable/disable after SP state is known

      this.updateReferenceByFYControl(
        this.getTrendName(this.theForm.get('GraphTab.trend')?.value)
      );

    });

  }


  getDefaultForm(): UntypedFormGroup {

    const graphTab = this.fb.group(
      {
        startMonth: ['', [Validators.required]],
        endMonth: [' ', [Validators.required]],

        // Dropdown
        trend: [this.trendOptions[0].key, [Validators.required]],

        // Numeric input
        numberOfComparisonYears: [
          0,
          [
            Validators.min(0),
            Validators.max(9),
            Validators.pattern(/^\d+$/), // integer only
          ],
        ],

        // Checkboxes
        referenceByFiscalYear: [{ value: false, disabled: false }],
        selectAllFacilities: [],

        // Lookups (search fields)
        indicator: this.fb.array([]),

        facility: this.fb.array([]),
      }
    );


    return this.fb.group({
      GraphTab: graphTab,
    });
  }


  onTrendChange(value): void {
    const trendName = this.getTrendName(value);
    this.updateReferenceByFYControl(trendName);
  }


  getTrendName(value?): string {
    if (value) {
      return typeof value === 'string' ? value : '';
    }
  }

  updateReferenceByFYControl(trendValue) {

    const shouldDisable = this.shouldDisableRefByFY(trendValue);
    const refFiscalCtrl = this.theForm?.get('GraphTab.referenceByFiscalYear');
    if (refFiscalCtrl) {
      if (shouldDisable) {
        refFiscalCtrl.disable({ emitEvent: true });
      } else {
        refFiscalCtrl.enable({ emitEvent: false });
      }
    }
  }


  private shouldDisableRefByFY(trendValue): boolean {
    // If site param doesn't exist → always disable
    if (!this.spHasValue) {
      return true;
    }

    const trend = this.getTrendName(trendValue);

    // Disable only for Monthly & Period
    return trend === 'Monthly' || trend === 'Period';
  }



  protected getTabReferences(): { ByField; ByTab?} {
    const ByField: Record<string, string> = {
      'GraphTab.startMonth': 'graph',
      'GraphTab.endMonth': 'graph',
      'GraphTab.trend': 'graph',
      'GraphTab.numberOfComparisonYears': 'graph',
      'GraphTab.referenceByFiscalYear': 'graph',
      'GraphTab.indicator.id': 'graph',
      'GraphTab.indicator.display': 'graph',
      'GraphTab.indicator.type': 'graph',
      'GraphTab.facility.id': 'graph',
      'GraphTab.facility.display': 'graph',
      'GraphTab.selectAllFacilities': 'graph',
    };

    const ByTab: Record<string, string[]> = Object.entries(ByField).reduce((acc, [field, tab]) => {
      (acc[tab] ??= []).push(field);
      return acc;
    }, {} as Record<string, string[]>);

    return { ByField, ByTab };
  }



  closeForm(): void {
    this.location.back();
  }
  cancelForm(): void {
    this.location.back();
  }


  ngOnDestroy(): void {

  }
  ngAfterViewInit(): void {
  }

  onClear(): void {
    this.theForm.reset();
  }

  clearFacility(): void {
    //this.setFacility(null, { forceSelectAllOff: true });
  }

  openFacilityLookup(): void {
    // Implement facility lookup logic here
  }

  openIndicatorLookup(): void {
    // Implement indicator lookup logic here
  }

  onSelectAllToggle(checked: boolean) {
    this.selectAllFacilities = checked;
    //this.selectAllFacilitiesChange.emit(checked);
  }


  onIndicatorChange(selected): void {
    const indicators = this.extractIndicators(selected);

    const fa = this.theForm.get('GraphTab.indicator') as UntypedFormArray;
    indicators.forEach(i => {
      fa.push(
        this.fb.group({
          OID: i.OID,
          Code: i.Code,
          Name: i.Name,
        })
      );
    });
  }


  private extractIndicators(selected) {
    if (!Array.isArray(selected)) return [];

    return selected
      .filter(r => r?.SmarTrackRules && r.SmarTrackRules.OID)
      .map(r => ({
        OID: r.SmarTrackRules.OID,
        Code: r.SmarTrackRules.Code,
        Name: r.SmarTrackRules.Name,
      }));
  }

  formatMonthYear(event: Event, field) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/[^0-9]/g, '');

    if (value.length > 2) {
      value = value.slice(0, 2) + '/' + value.slice(2, 6);
    }
    input.value = value;
    this.theForm.get(`GraphTab.${field}`)?.setValue(value, { emitEvent: false });
  }

  onViewGraph(): void {
    // Implement view graph logic here

    // if (this.theForm.invalid) {
    //   this.theForm.markAllAsTouched();
    //   return;
    // }
    const graph = this.theForm.get('GraphTab')?.getRawValue();

    console.log('Graph Form Values:', graph, this.multiSelect);

    // Build your payload here…
  }

  cleanUpForm(): void {
    this.theForm.reset();
  }
}
