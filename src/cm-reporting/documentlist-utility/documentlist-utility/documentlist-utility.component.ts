import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { FormBuilder, FormsModule } from '@angular/forms';
import { ActivatedRoute, ActivatedRouteSnapshot, BaseRouteReuseStrategy, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Encounter, MidasFunctions, ReporTrackDocumentList, UserFormForm } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMModuleFunction } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { Patient } from 'src/cm-model/patient';
import { MidasUser } from 'src/cm-model/user';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-app-documentlist-utility',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxSpinnerModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './documentlist-utility.component.html',
  styleUrl: './documentlist-utility.component.scss',
  providers: [
    AuthenticationService,
    PatientService,
    FormBuilder,
    Router,
    ActivatedRoute,
    ToastrService,
    BsModalService,
    OpenitemsService,
    LockingService,
    CoreService,
    AccessLogService,
    RulesService,
    FieldRulesService,
    LoaderService,
    NgxSpinnerService,
    CMModuleFunction,
    CommonPropertiesService,
    HelpService,
    ToastNotificationService,
  ],
})
export class DocumentlistUtilityComponent extends ModuleComponent<DocList, DocumentListUtil> implements OnInit {
  title: string = 'Document list';
  midasUser: MidasUser;
  constructor(
    protected authenticationService: AuthenticationService,
    patientService: PatientService,
    protected fb: FormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toasstService: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected rulesService: RulesService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected spinner: NgxSpinnerService,
    moduleFunction: CMModuleFunction,
    protected commonPropertiesService: CommonPropertiesService,
    protected helpService: HelpService,
    protected toastService: ToastNotificationService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toasstService,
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
      moduleFunction,
      helpService,
      toastService,
      commonPropertiesService
    );
    console.log('hellodgdgdg');
  }
  ngOnInit() {
    console.log('hellodgdgdg');
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
  }
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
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
      const storedData = this.getStoredData();
      if (storedData) {
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
  }
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }
  protected getDataToStore(): DocumentListUtil {
    //const currentFormValue = this.qualityManagementForm.value;

    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({
      //isDirty: this.qualityManagementForm.dirty
    });
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
    };
  }
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: null };
  }
  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
  }
  public async saveForm() {}
}
export interface DocumentListUtil extends PillEntity {
  functionCode: string;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: Encounter;
}
export interface DocList extends ReporTrackDocumentList {
  /** Extended Screen Data */
  extScreenData?: UserFormForm;
  OID?: number;
  LockID?: number;
}
export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
