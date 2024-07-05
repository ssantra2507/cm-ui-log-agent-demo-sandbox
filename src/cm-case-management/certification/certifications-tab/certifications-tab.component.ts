import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormGroup, UntypedFormBuilder } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Table } from 'primeng/table';

@Component({
  selector: 'cm-app-certifications-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './certifications-tab.component.html',
  styleUrl: './certifications-tab.component.scss',
})
export class CertificationsTabComponent implements AfterViewInit, OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @ViewChild('certificationTable') certificationTable: Table;
  private patientData;
  public isTabDevice: boolean;
  asterisksMessage: string;
  isExpanded: boolean = false;
  constructor(
    private patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private uiControlService: UIControlComponentService,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService
  ) {
    this.patientData = this.patientService.getPatient();
    this.isTabDevice = isIOSDevice();
  }

  ngAfterViewInit() {}

  ngOnInit(): void {
    //for the cm-comment component to enable add comment template
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.CertificationPayer,
      templateFunction: 'CertificationPayer',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'CertPayerStatus',
    });
    this.asterisksMessage = constantRDE?.asterisksMessage;

    setTimeout(() => {
      this.rowExpand(0);
    }, 0);
  }

  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public rowExpand(index) {
    if (this?.certificationTable?.value && this?.certificationTable?.value?.length > 0) {
      this.certificationTable.toggleRow(this.certificationTable.value[index]);
    }
  }
  public closeRowExpansion(index): void {
    let Btn: string = 'cm_rowId' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
  }

  public onRowExpand(state) {
    this.isExpanded = this.isTabDevice && state === true ? true : false;
  }
}
