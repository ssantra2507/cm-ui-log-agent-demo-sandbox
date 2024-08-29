import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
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
export class ShippingTabComponent {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isTabDevice: boolean;
  @Input() openModalWindow: (args: any) => void;
  @Input() focusTrackingNumber: boolean;

  public tableData: Array<customTable> = [];

  public tableParam: pTableParameters;
  trackingURL: string;
  isLink: boolean;
  trackingNumber: any;
  CarrierCode: any;
  messageRef: any;

  constructor(protected coreService: CoreService, protected modalService: BsModalService) {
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
        },
        formControl: 'DateShipmentSent',
        rowCssClass: 'nowrap nowrapipad',
      },
      {
        tableHeader: {
          headerName: 'Received date',
          headerCssClass: 'carrier-width nowrap',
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
      tableHeight: '272px',
      heightPro: '272px',
      deleteTitle: 'shipping entry?',
    };
  }

  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }

  trackLink({ trackingNumber, CarrierCode }) {
    this.trackingNumber = trackingNumber;
    this.CarrierCode = CarrierCode;
    let trackURL = this.trackingURL.includes('{TRKNO}')
      ? this.trackingURL.replace('{TRKNO}', this.trackingNumber)
      : this.trackingURL;
    console.log(trackURL);
    console.log(this.isValidUrl(this.trackingURL));
    const urlPattern =
      /^((http|https):\/\/)[-a-zA-Z0-9@:%._\+~#?&//=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%._\+~#?&//=]*)$/;
    console.log(urlPattern.test(trackURL));
    if (!urlPattern.test(trackURL)) {
      this.openModalWindow('The tracking URL entered for this carrier is invalid');
    } else {
      this.isLink = true;
      window.open(trackURL, '_blank');
    }
  }

  getTrackingURL({ trackingNumber, CarrierCode }) {
    if (trackingNumber) {
      this.coreService.dictPropertyGet(DictionaryEnum.Carrier, CarrierCode, 'URL', '""').subscribe(async (data) => {
        this.trackingURL = data;
        if (this.trackingURL) {
          await this.trackLink({ trackingNumber, CarrierCode });
        } else {
          this.openModalWindow('This carrier does not have a tracking URL');
        }
      });
    } else {
      this.openModalWindow('Please enter a tracking number in order to track this shipment.');
    }
  }

  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (err) {
      return false;
    }
  }
}
