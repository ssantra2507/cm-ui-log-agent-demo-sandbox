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

  constructor() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Carrier',
          headerCssClass: 'col-2',
        },
        formControl: 'Carrier',
        isHyperLink: true,
      },
      {
        tableHeader: {
          headerName: 'Tracking number',
          headerCssClass: 'col',
        },
        formControl: 'TrackingNumber',
      },
      {
        tableHeader: {
          headerName: 'Sent date',
          headerCssClass: 'col',
        },
        formControl: 'DateShipmentSent',
      },
      {
        tableHeader: {
          headerName: 'Received date',
          headerCssClass: 'col',
        },
        formControl: 'DateShipmentReceived',
      },
      {
        tableHeader: {
          headerName: 'Shipped by',
          headerCssClass: 'col',
        },
        formControl: 'ShippedBy',
      },
      {
        tableHeader: {
          headerName: 'Shipped to',
          headerCssClass: 'col',
        },
        formControl: 'ShippedTo',
      },
      {
        tableHeader: {
          headerName: 'Comments',
          headerCssClass: 'col-2',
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
      editEntry: 'Edit shipping row',
    };
  }
}
