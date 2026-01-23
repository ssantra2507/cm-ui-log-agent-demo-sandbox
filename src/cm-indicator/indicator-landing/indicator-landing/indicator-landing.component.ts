import { CommonModule, Location } from '@angular/common';
import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService as ApiCoreService, DictLookupParameters } from 'projects/cm-midas-api/';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { SubSink } from 'subsink';
import { NgxSpinnerModule } from 'ngx-spinner';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DictionaryMultRComponent } from 'src/cm-core/controls/dictionarymultr/dictionarymultr.component';

export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}
@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss',
})
export class IndicatorLandingComponent
  extends OpenComponent<IndicatorStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  @ViewChild('facilityDict') facilityDict?: DictionaryMultRComponent;
  facilityList = [];
  facilityListLength: number = 0;
  public addlParams: DictLookupParameters = {};
  disableFacilityLookup: boolean;

  protected getDataToStore(): string | IndicatorStorageEntity {
    return this.title;
  }

  title: string = 'Indicator';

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
    protected modalService: BsModalService,
    protected router: Router,
    private route: ActivatedRoute,
    protected openItemsService: OpenitemsService,
    private dictionaryService: DictionaryService,
    private apiCoreService: ApiCoreService,
    protected toastService: ToastNotificationService,
    private location: Location
  ) {
    super(openItemsService, modalService, router);
  }

  ngOnInit(): void {
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.initializePageTracking({ FunctionCode: functionCode });
    this.theForm = this.getDefaultForm();
    this.getSiteParameters();
  }

  getSiteParameters(): void {
    this.subSink.sink = this.apiCoreService?.getSiteParameter('IND-FISCAL YEAR START MONTH').subscribe((response) => {
      const sp = (response ?? '').toString().trim();
      this.spHasValue = sp.length > 0;
      this.updateReferenceByFYControl(this.getTrendName(this.theForm.get('GraphTab.trend')?.value));
    });
  }

  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Indicator',
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'Graph' });
  }

  getDefaultForm(): UntypedFormGroup {
    const graphTab = this.fb.group({
      startMonth: ['', [Validators.required]],
      endMonth: ['', [Validators.required]],
      trend: ['Monthly', [Validators.required]],
      numberOfComparisonYears: [0, [Validators.min(0), Validators.max(9), Validators.pattern(/^\d+$/)]],
      referenceByFiscalYear: [{ value: false, disabled: false }],
      selectAllFacilities: [],
      indicator: this.fb.array([]),
      facilities: this.fb.array([]),
    });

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

  protected getTabReferences(): { ByField; ByTab? } {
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
    this.subSink.unsubscribe();
  }

  ngAfterViewInit(): void {}

  onClear(): void {
    this.theForm.reset();
  }

  onSelectAllToggle(checked: boolean) {
    if (checked) {
      this.setFacilityList();
    } else {
      this.disableFacilityLookup = false;
      this.facilityDict?.placeholder$.next('');
    }
  }

  setFacilityList() {
    const additionalParameters: DictLookupParameters = { ...this.addlParams };

    if (additionalParameters.PageSize == null) {
      additionalParameters.PageSize = 50; // default page size
    }

    if (additionalParameters.SearchColumn == null) {
      additionalParameters.SearchColumn = 'Description';
    }

    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.Facilities, additionalParameters, false)
      .subscribe((response) => {
        if (!response?.Results?.Dict) {
          // Optionally push a “no data” placeholder
          this.facilityDict?.placeholder$.next('No facilities found');
          return;
        }

        this.facilityList = response.Results.Dict.map((item) => ({
          OID: item.OID,
          Code: item.Code,
          Name: item.DisplayValue,
        }));

        this.onFacilityAllSelect(this.facilityList);
        const placeholder = `All Facilities Selected (${this.facilityList.length})`;

        // If the child is not yet instantiated, defer until it is.
        if (this.facilityDict) {
          this.facilityDict.placeholder$.next(placeholder);
        } else {
          // In case setFacilityList runs before the view is ready
          queueMicrotask(() => this.facilityDict?.placeholder$.next(placeholder));
        }
        this.disableFacilityLookup = true;
      });
  }

  onIndicatorChange(selected): void {
    const indicators = this.extractIndicators(selected);
    const fa = this.theForm.get('GraphTab.indicator') as UntypedFormArray;
    this.createformArrayItems(indicators, fa);
  }

  onFacilityAllSelect(facilityList): void {
    const fa = this.theForm.get('GraphTab.facilities') as UntypedFormArray;
    this.createformArrayItems(facilityList, fa);
  }

  onFacilityChange(selected): void {
    const facilities = this.extractFacilities(selected);

    const fa = this.theForm.get('GraphTab.facilities') as UntypedFormArray;
    this.createformArrayItems(facilities, fa);
  }

  createformArrayItems(selectedItems, formArrayName): void {
    selectedItems.forEach((f) => {
      formArrayName?.push(
        this.fb.group({
          OID: f.OID,
          Code: f.Code,
          Name: f.Name,
        })
      );
    });
  }

  private extractFacilities(selected) {
    if (!Array.isArray(selected)) return [];
    return selected
      .filter((r) => r?.facility && r.facility.OID)
      .map((r) => ({
        OID: r.facility.OID,
        Code: r.facility.Code,
        Name: r.facility.Name,
      }));
  }

  private extractIndicators(selected) {
    if (!Array.isArray(selected)) return [];
    return selected
      .filter((r) => r?.SmarTrackRules && r.SmarTrackRules.OID)
      .map((r) => ({
        OID: r.SmarTrackRules.OID,
        Code: r.SmarTrackRules.Code,
        Name: r.SmarTrackRules.Name,
      }));
  }

  formatMonthYear(event: Event, field: string) {
    const input = event.target as HTMLInputElement;

    //  Keep only digits and limit to 6 (MMYYYY)
    let digits = (input.value || '').replace(/\D/g, '').slice(0, 6);

    // Split into month and year parts
    let mm = digits.slice(0, 2);
    const yyyy = digits.slice(2, 6);

    // Enforce month constraints only when we have at least one digit for month
    if (mm.length === 2) {
      let monthNum = parseInt(mm, 10);

      // Handle "00" or NaN → default to "01"
      if (!monthNum) {
        monthNum = 1;
      }

      // Clamp month to [1..12]
      if (monthNum < 1) monthNum = 1;
      if (monthNum > 12) monthNum = 12;

      // Re-pad to 2 digits
      mm = monthNum.toString().padStart(2, '0');
    }

    // Build formatted value as MM/YYYY (only insert "/" after 2 digits)
    let formatted = mm;
    if (digits.length > 2) {
      formatted += '/' + yyyy;
    }

    // Reflect to the input without re-triggering form events
    input.value = formatted;
    this.theForm.get(`GraphTab.${field}`)?.setValue(formatted, { emitEvent: false });
  }

  onViewGraph(): void {
    const graph = this.theForm.get('GraphTab')?.getRawValue();

    console.log('Graph Form Values:', graph, this.multiSelect);

    // Build your payload here…
  }

  cleanUpForm(): void {
    this.theForm.reset();
  }
}
