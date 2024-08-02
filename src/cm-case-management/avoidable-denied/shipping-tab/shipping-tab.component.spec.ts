import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShippingTabComponent } from './shipping-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { GridComponent } from '../grid/grid.component';

describe('ShippingTabComponent', () => {
  let component: ShippingTabComponent;
  let fixture: ComponentFixture<ShippingTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [ShippingTabComponent, CmCoreModule, CommonModule, GridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ShippingTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Carrier: new FormControl(''),
      TrackingNumber: new FormControl(''),
      DateShipmentSent: new FormControl(''),
      DateShipmentReceived: new FormControl(''),
      ShippedBy: new FormControl(''),
      ShippedTo: new FormControl(''),
      ShippingComments: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.customID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'Carrier',
          headerCssClass: 'col',
        },
        formControl: 'Carrier',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
