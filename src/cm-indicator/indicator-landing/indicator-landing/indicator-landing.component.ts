import { CommonModule, DatePipe, Location } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, UntypedFormGroup, ValidatorFn, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { HCMService, HCMSupport, MidasFunctions, WorklistService } from 'projects/cm-midas-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMSupportServicesStorageEntity } from 'src/cm-model/case-management';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/';
import { AuthenticationService, OpenitemsService, LockingService, AccessLogService, DictionaryService, CoreService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss'
})
export class IndicatorLandingComponent extends ModuleComponent<HCMSupport, HCMSupportServicesStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit {


  @Input() multiSelect;


  public trendOptions: ISymplDropdownOption[] = [
    { key: 'Monthly', text: 'Monthly' },
    { key: 'Quarterly', text: 'Quarterly' },
    { key: 'Semiannually', text: 'Semiannually' },
    { key: 'Annually', text: 'Annually' }
  ];

  public labelTrend: SymplLabelData = {
    text: 'Trend',
    hoverText: 'Choose how changes over time are calculated based on the selected period.',
  };


  constructor(
    authenticationService: AuthenticationService,
    private apiCoreService: ApiCoreService,
    private datePipe: DatePipe,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    private cmCaseManagementService: CmCaseManagementService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    private navigationPillsService: NavigatePillsService,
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
    private sidebarCommentService: SidebarCommentsService,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private worklistService: WorklistService,
    private location: Location,
    private uiControlService?: UIControlComponentService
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
    this.theForm = this.getDefaultForm();

  }


  getDefaultForm(): UntypedFormGroup {

    const today = new Date();
    const oneYearAgo = new Date(today.getFullYear() - 1, today.getMonth(), 1);

    const graphTab = this.fb.group(
      {

        startMonth: [oneYearAgo, [Validators.required]],
        endMonth: [today, [Validators.required]],

        // Dropdown
        trend: ['', [Validators.required]],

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
        referenceByFiscalYear: [false],
        selectAllFacilities: [false],

        // Lookups (search fields)
        indicator: this.fb.group({
          id: [null, Validators.required], // enforce selection
          display: [''],                   // label shown in the box
          type: [''],                      // optional metadata
        }),

        facility: this.fb.group({
          // id: [null],        // required iff selectAllFacilities = false
          // display: [''],
        }),
      },
      {
        // Group validators
        // validators: [
        //   this.monthRangeValidator('startMonth', 'endMonth'),
        //   this.facilityOrAllValidator('facility', 'selectAllFacilities'),
        // ],
      }
    );


    return this.fb.group({
      GraphTab: graphTab,
    });
  }

  protected toggleSelectAllFacilities(on: boolean): void {
    // const graphTab = this.theForm?.get('GraphTab');
    // if (!graphTab) return;
    // graphTab.get('selectAllFacilities')?.setValue(on, { emitEvent: true });

    // if (on) {
    //   graphTab.get('facility')?.patchValue({ id: null, display: '' });
    // }
    // graphTab.updateValueAndValidity({ emitEvent: true });
  }

  changeTrend(value: string): void {
    // const trendControl = this.theForm.get('GraphTab.trend');
    // if (trendControl) {
    //   trendControl.setValue(value);
    // }
  }




  protected getTabReferences(): { ByField: any; ByTab?: any } {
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

  protected getDataToStore(): string | HCMSupportServicesStorageEntity {
    throw new Error('Method not implemented.');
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

  onViewGraph(): void {

  }

  saveForm(): void {
    // Implement view graph logic here
  }

  cleanUpForm(): void {
    this.theForm.reset();
  }
}
