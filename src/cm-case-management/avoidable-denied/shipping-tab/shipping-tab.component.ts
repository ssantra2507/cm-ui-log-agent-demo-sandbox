import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, ViewEncapsulation } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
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
      },
      {
        tableHeader: {
          headerName: 'Tracking number',
          headerCssClass: 'tracking-width',
        },
        formControl: 'TrackingNumber',
      },
      {
        tableHeader: {
          headerName: 'Sent date',
          headerCssClass: 'carrier-width',
        },
        formControl: 'DateShipmentSent',
      },
      {
        tableHeader: {
          headerName: 'Received date',
          headerCssClass: 'carrier-width',
        },
        formControl: 'DateShipmentReceived',
      },
      {
        tableHeader: {
          headerName: 'Shipped by',
          headerCssClass: 'tracking-width',
        },
        formControl: 'ShippedBy',
      },
      {
        tableHeader: {
          headerName: 'Shipped to',
          headerCssClass: 'tracking-width',
        },
        formControl: 'ShippedTo',
        isComments: true,
      },
      {
        tableHeader: {
          headerName: 'Comments',
          headerCssClass: 'tracking-width',
        },
        formControl: 'ShippingComments',
        isComments: true,
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'ShippingInformation',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add new shipping row',
      addShippingButton: 'Add shipping entry',
      editEntry: 'Edit shipping row',
    };
  }

  public favouriteToggle() {
    return this.authenticationService.getSideBarState();
  }
}
