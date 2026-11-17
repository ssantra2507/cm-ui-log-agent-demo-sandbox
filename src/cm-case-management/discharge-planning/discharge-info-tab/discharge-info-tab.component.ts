import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMDischPlanning } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
@Component({
  selector: 'cm-discharge-info-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './discharge-info-tab.component.html',
  styleUrl: './discharge-info-tab.component.scss',
  imports: [CmCoreModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DischargeInfoTabComponent
  extends MidasTabPushComponent<HCMDischPlanning>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() multiSelect;
  public isTabDevice: boolean;
  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;

  constructor(
    protected modalService: BsModalService,
    protected authenticationService: AuthenticationService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
  }
}
