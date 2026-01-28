import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
  inject,
  signal,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  Agency,
  DictFilter,
  HCMFilterAgency,
  HCMFilterAgencyExtendedData,
  HCMService,
  HCMSupport,
  HCMSupportCertificationPayer,
  HCMSupportPatientSupportServices,
} from 'projects/cm-midas-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, DictionaryService, HomeService, PatientService } from 'src/cm-services/public-api';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { MidasUser } from 'src/cm-model/user';
import { ToastrService } from 'ngx-toastr';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CoreService } from 'src/cm-services/public-api';
import { ViewAgencyDetailsComponent } from './view-agency-details/view-agency-details.component';
@Component({
  selector: 'cm-app-general-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, PopoverModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './general-tab.component.html',
  styleUrl: './general-tab.component.scss',
})
export class GeneralTabComponent
  extends MidasTabPushComponent<HCMSupportPatientSupportServices>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() formStatus: string;
  @Input() isTabDevice: boolean;
  @Input() disableExtFields: boolean;
  @Input() theModel;
  @Output() deleteServiceEntry = new EventEmitter<boolean>();
  @Output() getCheckboxSelected = new EventEmitter<{ chkboxName; chkboxStatus }>();
  @Input() submittedInvalid;
  @Input() disableFields: boolean;
  @Input() multiSelect;

  @Input() certPayer: Array<HCMSupportCertificationPayer>;
  @Input() isStorageData: boolean;

  /** User settings and preferences */
  midasUser = signal<MidasUser>(null);
  userOID: number;
  public coreservice = inject(CoreService);
  agencyFilter = signal<HCMFilterAgency>(null);
  dictAgencyFilter: string = '';

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public asterisksMessage: string;
  public agencyModal: Agency;
  public propDirty: boolean;

  constructor(
    protected modalService: BsModalService,
    protected bsModalRef: BsModalRef,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef,
    private homeService: HomeService,
    public toastr: ToastrService,
    protected toastService: ToastNotificationService,
    private dictionaryService: DictionaryService
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.midasUser.set(this.authenticationService.getUser());
    this.userOID = this.midasUser().OID;
    this.agencyFilter.set({
      FilterAgencyLookupByType: this.midasUser()?.Preferences?.FilterAgencyLookupByType,
      FilterAgencyLookupByRegion: this.midasUser().Preferences.FilterAgencyLookupByRegion,
      FilterAgencyLookupByService: this.midasUser().Preferences.FilterAgencyLookupByService,
      FilterAgencyLookupByPayer: this.midasUser()?.Preferences?.FilterAgencyLookupByPayer,
      CurrentRow: 1,
    });
    this.getCheckboxSelected.emit({
      chkboxName: 'Type',
      chkboxStatus: this.midasUser()?.Preferences?.FilterAgencyLookupByType,
    });
    this.getCheckboxSelected.emit({
      chkboxName: 'Region',
      chkboxStatus: this.midasUser().Preferences.FilterAgencyLookupByRegion,
    });
    this.getCheckboxSelected.emit({
      chkboxName: 'Service',
      chkboxStatus: this.midasUser().Preferences.FilterAgencyLookupByService,
    });
    this.getCheckboxSelected.emit({
      chkboxName: 'Payer',
      chkboxStatus: this.midasUser()?.Preferences?.FilterAgencyLookupByPayer,
    });

    this.ApplyFilterAgency(false);
    this.asterisksMessage = constantRDE.asterisksMessage;
    this.theForm.controls.DateEntered?.valueChanges.subscribe((value) => {
      if (this.theForm.controls.DateOfService.value === '' && !this.theForm.controls.Completed.value) {
        this.theForm.controls.DateOfService.setValue(value);
      }
    });
    this.subSink.sink = this.coreservice.isDirtyPill.subscribe((isdirty) => {
      this.propDirty = isdirty;
    });
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  private UpdateUserPreference() {
    this.midasUser().Preferences.FilterAgencyLookupByPayer = this.agencyFilter()?.FilterAgencyLookupByPayer;
    this.midasUser().Preferences.FilterAgencyLookupByRegion = this.agencyFilter()?.FilterAgencyLookupByRegion;
    this.midasUser().Preferences.FilterAgencyLookupByService = this.agencyFilter()?.FilterAgencyLookupByService;
    this.midasUser().Preferences.FilterAgencyLookupByType = this.agencyFilter()?.FilterAgencyLookupByType;
    this.subSink.sink = this.homeService.setUserPreferences(this.midasUser().Preferences).subscribe((result) => {
      if (!result) {
        this.toastService.genericToast('Failed to apply user preference', '', 'error');
      }
    });
  }

  getAgency(OID: number) {
    this.apiHCMService.getAgency(OID).subscribe((agency) => {
      this.agencyModal = agency;
    });
  }

  ApplyFilterButton() {
    this.UpdateUserPreference();
    this.ApplyFilterAgency(false);
  }

  validatePayer(payerOID: number, selectedPayer: string) {
    let validCertPayer: boolean = false;
    if (this.certPayer?.length > 0) {
      this.certPayer?.forEach((certPayers) => {
        if (certPayers.Payer?.OID.toString() === payerOID.toString()) {
          validCertPayer = true;
        }
      });
      if (payerOID !== 0 && !validCertPayer && !this.isStorageData) {
        this.checkPayerCertification(selectedPayer);
      }
      if (this.isStorageData) this.isStorageData = false;
    }
  }
  private checkPayerCertification(selectedPayer: string) {
    let infoMsg =
      ' Selected Payer: ' +
      selectedPayer +
      ' is not currently included in the HCM certification payers for this encounter.';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Warning',
        message: infoMsg,
        icon: MessageIcon?.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  private isFormValidExceptRecursive(
    formToInvestigate: FormGroup | FormArray,
    controlToExcludeName: string[]
  ): boolean {
    let isValid = true;
    Object.keys(formToInvestigate.controls).forEach((field) => {
      const control = formToInvestigate.get(field);

      // Skip the specified control
      if (controlToExcludeName.includes(field)) {
        return;
      }

      // Check validity and recursively check nested groups/arrays
      if (control.invalid) {
        isValid = false;
      } else {
        if (control instanceof FormGroup || control instanceof FormArray) {
          if (!this.isFormValidExceptRecursive(control, controlToExcludeName)) {
            isValid = false;
          }
        }
      }
    });
    return isValid;
  }

  protected ApplyFilterAgency(dictflag: boolean): void {
    let isDateEnteredValid: boolean = false;
    let isServiceTypeValid: boolean = false;
    let isFormValidExcept = this.isFormValidExceptRecursive(this.theForm, ['DateEntered', 'ServiceType']);
    isDateEnteredValid = this.theForm?.controls?.DateEntered?.valid
      ? true
      : this.theForm?.controls?.DateEntered?.value === ''
      ? true
      : false;
    isServiceTypeValid = this.theForm?.controls?.ServiceType?.valid
      ? true
      : this.theForm?.controls?.ServiceType?.value === ''
      ? true
      : false;

    if (!(isFormValidExcept && isDateEnteredValid && isServiceTypeValid) && this.theForm.touched && this.propDirty) {
      this.toastService.genericToast(
        'Please fix invalid data to check if the agency meets the applied filters',
        '',
        'error'
      );
    } else {
      if (
        !this.agencyFilter().FilterAgencyLookupByType &&
        !this.agencyFilter().FilterAgencyLookupByRegion &&
        !this.agencyFilter().FilterAgencyLookupByService &&
        !this.agencyFilter().FilterAgencyLookupByPayer
      ) {
        this.dictAgencyFilter = DictFilter.DefaultValue;
      } else {
        this.dictAgencyFilter = DictFilter.HCMSupportAgency;
        let hcmAgencyFilterExtended: HCMFilterAgencyExtendedData = {};
        hcmAgencyFilterExtended.agencyFilter = this.agencyFilter();
        hcmAgencyFilterExtended.hCMSupport = {} as HCMSupport;
        this.updateModelFromForm();
        hcmAgencyFilterExtended.hCMSupport.PatientSupportServices = [{ ...this.theModel }];
        if (hcmAgencyFilterExtended.hCMSupport.PatientSupportServices === undefined) {
          hcmAgencyFilterExtended.hCMSupport.PatientSupportServices = [{}];
        }
        this.subSink.sink = this.apiHCMService
          .hCMSupportAgencyFilterInit(hcmAgencyFilterExtended)
          .subscribe((result) => {
            if (!result) this.toastService.genericToast('Failed to apply agency filter', '', 'error');
          });
        if (this.theForm.get('Agency').value?.OID) {
          this.subSink.sink = this.dictionaryService
            ?.getDictionary(DictionaryEnum.Agency, { Filter: DictFilter.HCMSupportAgency }, false)
            ?.subscribe((agencies) => {
              if (
                agencies.Results.Dict.filter(
                  (agency) => agency.OID.toString() === this.theForm.get('Agency').value.OID.toString()
                ).length === 0
              ) {
                if (!dictflag) {
                  this.theForm.get('Agency').setValue({ OID: 0, Name: '', Code: '' });
                }
              }
            });
        }
      }
    }
  }

  private cleanUpForm(): void {
    this.utils.clearEmpty(this.theModel.SupportServices);
  }
  private updateModelFromForm(): void {
    const formValue = this.theForm.value;
    this.theModel = { ...this.theModel, ...formValue };
    this.cleanUpForm();
  }

  filterAgency(customtype, isChecked: boolean) {
    switch (customtype) {
      case 'Type':
        this.agencyFilter().FilterAgencyLookupByType = isChecked;
        this.getCheckboxSelected.emit({ chkboxName: 'Type', chkboxStatus: isChecked });
        break;
      case 'Service':
        this.agencyFilter().FilterAgencyLookupByService = isChecked;
        this.getCheckboxSelected.emit({ chkboxName: 'Service', chkboxStatus: isChecked });
        break;
      case 'Region':
        this.agencyFilter().FilterAgencyLookupByRegion = isChecked;
        this.getCheckboxSelected.emit({ chkboxName: 'Region', chkboxStatus: isChecked });
        break;
      case 'Payer':
        this.agencyFilter().FilterAgencyLookupByPayer = isChecked;
        this.getCheckboxSelected.emit({ chkboxName: 'Payer', chkboxStatus: isChecked });
        break;
    }
    let typeselected = [];
    if (isChecked) {
      typeselected.push({ [customtype]: true });
    } else {
      let index = typeselected.findIndex((x) => x[customtype] === true);
      typeselected.splice(index, 1);
    }
  }
  public viewAgencyDetails(OID: number) {
    this.getAgency(OID);
    const modalOptions = Utilities.getModalOptions<ViewAgencyDetailsComponent>(
      {
        Name: this.agencyModal?.Name,
        Phone: this.agencyModal?.Phone,
        Fax: this.agencyModal?.Fax,
        Addr1: this.agencyModal?.Adr1,
        Addr2: this.agencyModal?.Adr2,
        Addr3: this.agencyModal?.Adr3,
        Contacts: this.agencyModal?.Contacts,
        TotalBeds: this.agencyModal?.TotalBeds,
        PrivateBeds: this.agencyModal?.PrivateBeds,
        MedicareBeds: this.agencyModal?.MedicareBeds,
        IndigentBeds: this.agencyModal?.IndigentBeds,
        Code: this.agencyModal?.Code,
        ExternalCode: this.agencyModal?.ExternalCode,
        DateLastVisit: this.agencyModal?.DateLastVisit,
        Contracts: this.agencyModal?.Contracts,
        ServiceRegions: this.agencyModal?.ServiceRegions,
        SupportServices: this.agencyModal?.SupportServices,
        ServiceTypes: this.agencyModal?.ServiceTypes,
        Accreditation: this.agencyModal?.Accreditation,
        OtherName: this.agencyModal?.OtherName,
        LastVisitBy: this.agencyModal?.LastVisitBy,
      },
      'dictionary-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(ViewAgencyDetailsComponent, modalOptions);
  }

  deleteSupportEntry() {
    this.deleteServiceEntry.emit(true);
  }

  ngAfterViewInit() {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry || this.disableFields ? this.theForm.get('Completed').disable() : null;
  }
}
