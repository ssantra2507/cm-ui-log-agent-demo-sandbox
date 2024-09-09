import { AuthenticationService } from 'src/cm-services/public-api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  AfterViewInit,
  Input,
  Output,
  ViewEncapsulation,
  OnChanges,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SubSink } from 'subsink';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { GridComponent } from '../grid/grid.component';
import {
  CoreService,
  HCMAvoidDeniedDays,
  HCMAvoidDeniedDaysAvoidableDeniedDays,
  HCMAvoidDeniedDaysAvoidableDeniedDaysShippingInformation,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { HCMAvoidableDeniedStorageEntity } from 'src/cm-model/case-management';

@Component({
  selector: 'cm-shipping-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, GridComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './shipping-tab.component.html',
  styleUrl: './shipping-tab.component.scss',
})
export class ShippingTabComponent implements AfterViewInit, OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isTabDevice: boolean;
  @Input() isNotEmptyForm: boolean;

  public tableData: Array<customTable> = [];
  expandedRowIndex = -1;

  public tableParam: pTableParameters;
  protected subSink = new SubSink();
  selectedRowShippingIndex: number = -1;
  @Input() selectedRowIndex: number;
  @Input() expandRow: boolean = false;
  @Output() selectedRow = new EventEmitter<number>();

  constructor(
    protected authenticationService: AuthenticationService,
    private commonProperties: CommonPropertiesService,
    protected cmCaseManagementService: CmCaseManagementService
  ) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Carrier',
          headerCssClass: 'carrier-link-width',
        },
        formControl: 'Carrier',
        isHyperLink: true,
        rowCssClass: 'nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Tracking number',
          headerCssClass: 'nowrap',
        },
        formControl: 'TrackingNumber',
        rowCssClass: 'wrap',
      },
      {
        tableHeader: {
          headerName: 'Sent date',
          headerCssClass: 'carrier-width nowrap',
          isSortEnabled: true,
        },
        formControl: 'DateShipmentSent',
        rowCssClass: 'nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Received date',
          headerCssClass: 'carrier-width nowrap',
          isSortEnabled: true,
        },
        formControl: 'DateShipmentReceived',
        rowCssClass: 'nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Shipped by',
          headerCssClass: 'tracking-width',
        },
        formControl: 'ShippedBy',
        rowCssClass: 'nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Shipped to',
          headerCssClass: 'tracking-width hide-shipping-column',
        },
        formControl: 'ShippedTo',
        rowCssClass: 'shipping-width hide-shipping-column nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Comments',
          headerCssClass: 'tracking-width hide-column',
        },
        formControl: 'ShippingComments',
        rowCssClass: 'comments hide-column nowrap nowrapipad',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'ShippingInformation',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add shipping entry',
      editText: 'Edit shipping entry',
      deleteText: 'shipping entry',
      headerConfigSort: [
        { field: 'DateShipmentSent', dataType: 'date' },
        { field: 'DateShipmentReceived', dataType: 'date' },
      ],
      tableHeight: '272px',
      heightPro: '272px',
      deleteTitle: 'shipping entry?',
    };
  }

  ngAfterViewInit() {
    /**Comment invalid state not reflecting form status */
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      const controls = this.theForm.controls as unknown as FormArray;
      if (data && this.theForm?.status === 'VALID') {
        controls?.at(this.selectedRowShippingIndex)?.get('ShippingComments')?.setErrors({ incorrect: true });
      } else if (!data && this.theForm?.status === 'INVALID') {
        controls?.at(this.selectedRowShippingIndex)?.get('ShippingComments')?.setErrors(null);
      }
    });
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  public onUIControlDateChange(rowData): void {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData?.controls['DateShipmentSent']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData.controls['DateShipmentReceived']?.updateValueAndValidity();
  }

  getSelectedRowIndex(event?: number) {
    this.selectedRowShippingIndex = event;
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.ShippingInformation;
  }

  public setExpandedRowFromStore(index) {
    this.selectedRow.emit(index);
    this.cmCaseManagementService.customGridState.ShippingInformation = index;
  }
}
