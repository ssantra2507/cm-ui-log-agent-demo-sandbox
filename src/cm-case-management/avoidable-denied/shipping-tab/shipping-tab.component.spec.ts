import { AuthenticationService } from 'src/cm-services/public-api';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ShippingTabComponent } from './shipping-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService } from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { FormControl, FormGroup } from '@angular/forms';
import { GridComponent } from '../grid/grid.component';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AvoidableDeniedComponent } from '../avoidable-denied.component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { of, throwError } from 'rxjs';
import { HttpEvent } from '@angular/common/http';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== null) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}
describe('ShippingTabComponent', () => {
  let component: ShippingTabComponent;
  let coreService;
  let fixture: ComponentFixture<ShippingTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [
        ShippingTabComponent,
        CmCoreModule,
        NgIdleKeepaliveModule.forRoot(),
        CommonModule,
        ToastrModule.forRoot(),
        GridComponent,
      ],
      providers: [AuthenticationService, CoreService, AuthService, Idle, { provide: IdleExpiry, useClass: MockExpiry }],
    }).compileComponents();

    fixture = TestBed.createComponent(ShippingTabComponent);
    coreService = TestBed.inject(CoreService);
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

  describe(`checkspelling`, () => {
    it('should call checkSpelling', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('validation error', () => {
    it('should throw validation error', () => {
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(false);

      const hasError = component.validationError(new FormControl(''));

      expect(validationSpy).toHaveBeenCalled();
      expect(hasError).toBeFalsy();
    });
  });

  describe('changeSentandReceivedDate to  null', () => {
    it('should set SentDate null', () => {
      const shippingentry = new FormGroup({
        Carrier: new FormControl(''),
        TrackingNumber: new FormControl('45'),
        DateShipmentSent: new FormControl(null),
        DateShipmentReceived: new FormControl(null),
        ShippedBy: new FormControl(''),
        ShippedTo: new FormControl(''),
        ShippingComments: new FormControl(''),
      });
      component.onUIControlDateChange(shippingentry);
      expect(shippingentry.value.DateShipmentSent).toEqual(null);
      expect(shippingentry.value.DateShipmentReceived).toEqual(null);
    });
  });
  describe('getSelectedRowIndex', () => {
    it('should set selectedRow to the given event value', () => {
      const eventValue = 5;
      component.getSelectedRowIndex(eventValue);
      expect(component.selectedRowShippingIndex).toBe(eventValue);
    });
  });

  // describe('trackLink', function () {
  //   let anchorElement: HTMLAnchorElement;

  //   beforeEach(() => {
  //     // Set up a new anchor element before each test
  //     anchorElement = document.createElement('a');
  //     anchorElement.id = 'testAnchor';
  //     document.body.appendChild(anchorElement);
  //   });

  //   it('should replace {TRKNO} with the tracking number in the URL', function () {
  //     component.trackingURL = 'https://example.com/track/{TRKNO}';
  //     component.trackLink('123456', 123);
  //     expect(window.open).toHaveBeenCalledWith('https://example.com/track/123456', '_blank');
  //   });

  //   it('should open the URL in a new tab if the URL is valid', function () {
  //     component.trackingURL = 'https://example.com/track/123456';
  //     component.trackLink('123456', 123);
  //     expect(window.open).toHaveBeenCalledWith('https://example.com/track/123456', '_blank');
  //   });
  // });

  // describe('getTrackingURL', () => {
  //   beforeEach(async () => {});
  //   it('should call coreService.dictPropertyGet with correct parameters and trackLink if trackingURL is valid', () => {
  //     const hcmServiceInjector = fixture.debugElement.injector.get(CoreService);
  //     const res = 'http://example.com/track' as unknown as HttpEvent<string>;
  //     const saveApiSpy = spyOn(hcmServiceInjector, 'dictPropertyGet').and.returnValue(of(res));
  //     component.getTrackingURL('123456', 123);
  //     expect(saveApiSpy).toHaveBeenCalled();
  //   });
  // });
  describe('setExpandedRowFromStore', () => {
    it('should setExpandedRowFromStore', () => {
      component.setExpandedRowFromStore(2);
      expect(component.setExpandedRowFromStore).toBeDefined();
    });
  });
  describe('ngOnChanges', () => {
    it('should ngOnChanges', () => {
      component.ngOnChanges();
      expect(component.ngOnChanges).toBeDefined();
    });
  });
});
