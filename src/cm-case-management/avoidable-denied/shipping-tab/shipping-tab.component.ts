import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, ViewEncapsulation } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-shipping-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, GridComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './shipping-tab.component.html',
  styleUrl: './shipping-tab.component.scss',
})
export class ShippingTabComponent {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isTabDevice: boolean;

  public tableData: Array<customTable> = [];

  public tableParam: pTableParameters;

  constructor(protected authenticationService: AuthenticationService) {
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

  public favouriteToggle() {
    return this.authenticationService.getSideBarState();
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
}
