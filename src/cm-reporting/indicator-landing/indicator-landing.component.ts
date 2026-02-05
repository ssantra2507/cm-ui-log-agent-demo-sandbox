import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService as ApiCoreService, DictLookupParameters, MidasFunctions } from 'projects/cm-midas-api/';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { PillEntity } from 'src/cm-model/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { BehaviorSubject } from 'rxjs';
import { IndicatorGraphComponent } from './indicator-graph/indicator-graph.component';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ProfileTabComponent } from './profile-tab/profile-tab.component';
import { PillParameter } from 'src/cm-core/classes/opencomponent';

export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}

export interface IndicatorEntity {
  OID?: number;
  LockID?: number;
  LockMessage?: string;
  ExtScreenID?: string;
}
@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    IndicatorGraphComponent,
    ProfileTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss',
})
export class IndicatorLandingComponent
  extends ModuleComponent<IndicatorEntity, IndicatorStorageEntity>
  implements OnInit, OnDestroy
{
  placeholderSubject = new BehaviorSubject<string>('');
  placeholder$ = this.placeholderSubject.asObservable();

  facilityList = [];
  facilityListLength: number = 0;
  public addlParams: DictLookupParameters = {};
  disableFacilityLookup: boolean;
  private allFacilitiesCountCache?: number;
  private isCountingAll = false;

  protected getDataToStore(): string | IndicatorStorageEntity {
    return this.title;
  }

  title: string = 'Indicator';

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

  fb: FormBuilder = new FormBuilder();
  disableFiscalYearOptions: boolean = true;
  spHasValue: boolean = false;
  selectAllFacilities: boolean;

  protected tabAccess = {
    graphs: false,
    profiles: false,
    manualEntry: false,
  };

  constructor(
    authenticationService: AuthenticationService,
    private apiCoreService: ApiCoreService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    protected toastService: ToastNotificationService,
    private dictionaryService: DictionaryService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.SupportServices,
      helpService,
      toastService
    );
  }

  ngOnInit(): void {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.functionCode = functionCode;
    // clear patient
    this.patientService.clearPatient();
    this.initializePageTracking({ FunctionCode: functionCode });
    this.theForm = this.getDefaultForm();
    this.getSiteParameters();
    this.tabAccess.graphs = this.getIndicatorTabAccess('GIND');
    this.tabAccess.profiles = this.getIndicatorTabAccess('RIND');
    this.tabAccess.manualEntry = this.getIndicatorTabAccess('MIND');
  }

  protected getIndicatorTabAccess(funCode: string): boolean {
    return this.commonPropertiesService.getMidasUser().AuthFunctionsObj[funCode] >= 0;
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
      Name: this.title,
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
      selectAllFacilitiesCheckBox: [false],
      indicator: this.fb.array([]),
      facilities: this.fb.array([]),
    });

    const profileTab = this.fb.group({
      startMonth: ['', [Validators.required]],
      endMonth: ['', [Validators.required]],
      trend: ['Monthly', [Validators.required]],
      numberOfComparisonYears: [0, [Validators.min(0), Validators.max(9), Validators.pattern(/^\d+$/)]],
      referenceByFiscalYear: [{ value: false, disabled: false }],
      selectAllFacilitiesCheckBox: [false],
      profileType: ['', [Validators.required]],
      profile: ['', [Validators.required]],
      facilities: this.fb.array([]),
    });

    return this.fb.group({
      GraphTab: graphTab,
      ProfileTab: profileTab,
    });
  }

  onTrendChange(value): void {
    const trendName = this.getTrendName(value);
    this.theForm.get('GraphTab.trend')?.setValue(value);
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
    if (!this.spHasValue) {
      return true;
    }
    const trend = this.getTrendName(trendValue);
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
      'GraphTab.selectAllFacilitiesCheckBox': 'graph',
    };

    const ByTab: Record<string, string[]> = Object.entries(ByField).reduce((acc, [field, tab]) => {
      (acc[tab] ??= []).push(field);
      return acc;
    }, {} as Record<string, string[]>);

    return { ByField, ByTab };
  }

  onIndicatorChange(selected): void {
    const indicators = this.extractIndicators(selected);
    const fa = this.theForm.get('GraphTab.indicator') as UntypedFormArray;
    this.createformArrayItems(indicators, fa);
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

  onFacilityChange(selected): void {
    const facilities = this.extractFacilities(selected);
    console.log(facilities);
    const fa = this.theForm.get('GraphTab.facilities') as UntypedFormArray;
    this.createformArrayItems(facilities, fa);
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

  createformArrayItems(selectedItems, formArrayName): void {
    if (!Array.isArray(selectedItems)) return;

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

  setFacilityList() {
    const additionalParameters: DictLookupParameters = { ...this.addlParams };

    if (additionalParameters.PageSize == null) {
      additionalParameters.PageSize = 50;
    }

    if (additionalParameters.SearchColumn == null) {
      additionalParameters.SearchColumn = 'Description';
    }

    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.Facilities, additionalParameters, false)
      .subscribe((response) => {
        if (!response?.Results?.Dict) {
          this.placeholderSubject.next('No facilities found');
          return;
        }

        this.facilityList = response.Results.Dict.map((item) => ({
          OID: item.OID,
          Code: item.Code,
          Name: item.DisplayValue,
        }));

        this.onFacilityAllSelect(this.facilityList);
        this.disableFacilityLookup = true;
      });
  }

  onFacilityAllSelect(facilityList): void {
    const placeholder = `All Facilities Selected (${this.facilityList.length})`;
    this.placeholderSubject.next(placeholder);
    const fa = this.theForm.get('GraphTab.facilities') as UntypedFormArray;
    this.createformArrayItems(facilityList, fa);
  }

  onSelectAllToggle = (checked: boolean) => {
    if (checked) {
      this.placeholderSubject.next('Selecting all facilities...');
      this.disableFacilityLookup = true;
      if (this.allFacilitiesCountCache != null) {
        this.placeholderSubject.next(`All facilities selected (${this.allFacilitiesCountCache})`);
        return;
      }

      this.fetchAllFacilitiesCount()
        .then((count) => {
          this.allFacilitiesCountCache = count;
          this.placeholderSubject.next(`All facilities selected (${count})`);
        })
        .catch((err) => {
          console.error('Failed to get facilities count', err);
          this.placeholderSubject.next('All facilities selected');
        });
    } else {
      this.placeholderSubject.next('');
      this.disableFacilityLookup = false;
    }
  };

  fetchAllFacilitiesCount(): Promise<number> {
    if (this.isCountingAll) {
      return Promise.resolve(this.allFacilitiesCountCache ?? 0);
    }
    this.isCountingAll = true;

    const additionalParameters: DictLookupParameters = { ...this.addlParams };

    if (additionalParameters.PageSize == null) additionalParameters.PageSize = 50;
    if (additionalParameters.SearchColumn == null) additionalParameters.SearchColumn = 'Description';

    return new Promise<number>((resolve, reject) => {
      const sub = this.dictionaryService
        .getDictionary(DictionaryEnum.Facilities, additionalParameters, false)
        .subscribe({
          next: (response) => {
            const total = Array.isArray(response?.Results?.Dict) ? response.Results.Dict.length : 0;

            resolve(Number(total) || 0);
          },
          error: (err) => reject(err),
          complete: () => {
            this.isCountingAll = false;
            sub?.unsubscribe();
          },
        });

      this.subSink.sink = sub;
    });
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  cleanUpForm(): void {
    this.onReset();
    this.onSelectAllToggle(false);
  }

  formatMonthYear(event: Event, field: string) {
    const input = event.target as HTMLInputElement;
    let digits = (input.value || '').replace(/\D/g, '').slice(0, 6);
    // Split into month and year parts
    let mm = digits.slice(0, 2);
    const yyyy = digits.slice(2, 6);
    // Enforce month constraints only when we have at least one digit for month
    if (mm.length === 2) {
      let monthNum = parseInt(mm, 10);
      if (!monthNum) {
        monthNum = 1;
      }
      if (monthNum < 1) monthNum = 1;
      if (monthNum > 12) monthNum = 12;
      mm = monthNum.toString().padStart(2, '0');
    }

    let formatted = mm;
    if (digits.length > 2) {
      formatted += '/' + yyyy;
    }

    input.value = formatted;
    this.theForm.get(`GraphTab.${field}`)?.setValue(formatted, { emitEvent: false });
  }

  onReset(): void {
    this.theForm.reset(
      {
        startMonth: '',
        endMonth: '',
        trend: 'Monthly',
        numberOfComparisonYears: 0,
        referenceByFiscalYear: false,
        selectAllFacilitiesCheckBox: false,
      },
      { emitEvent: false }
    );
    this.theForm.setControl('indicator', this.fb.array([]));
    this.theForm.setControl('facilities', this.fb.array([]));
    this.theForm.markAsPristine();
    this.theForm.markAsUntouched();
    this.theForm.updateValueAndValidity({ emitEvent: true });
    this.cd.markForCheck();
  }

  onViewGraph(): void {
    const pillParams: PillParameter = {
      Name: 'Graph',
      Description: 'Indicator Graph',
      Route: `/reporting/display-graph/${this.functionCode}`,
      componentKey: 'INDICATOR_GRAPH',
    };
    this.getOrInitializePill(pillParams);
    this.router.navigate([pillParams.Route]);
  }

  public saveForm(): void {
    //will implement later
  }
}
