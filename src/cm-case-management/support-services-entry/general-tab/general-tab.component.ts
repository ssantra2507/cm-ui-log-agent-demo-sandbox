import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Agency, HCMService, HCMSupportPatientSupportServices } from 'projects/cm-midas-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { PopoverModule } from 'ngx-bootstrap/popover';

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
  @Input() isTabDevice: boolean;
  @Input() disableExtFields: boolean;
  @Input() theModel;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public asterisksMessage: string;
  public agencyModal: Agency;
  public infoData: string;
  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.asterisksMessage = constantRDE.asterisksMessage;
    this.theForm.controls.DateEntered?.valueChanges.subscribe((value) => {
      if (this.theForm.controls.DateOfService.value === '' && !this.theForm.controls.Completed.value) {
        this.theForm.controls.DateOfService.setValue(value);
      }
    });
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  getAgency(OID: number) {
    this.apiHCMService.getAgency(OID).subscribe((agency) => {
      this.agencyModal = agency;
    });
  }

  filterAgency(type, isChecked: boolean) {
    let typeselected = [];
    if (isChecked) {
      typeselected.push({ [type]: true });
    } else {
      let index = typeselected.findIndex((x) => x[type] === true);
      typeselected.splice(index, 1);
    }
  }
}
