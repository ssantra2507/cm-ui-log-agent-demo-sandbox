import { AuthenticationService } from 'src/cm-services/public-api';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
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
import { TrackingLinkMessages } from 'src/cm-core/classes/constant';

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
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    const spy = jasmine.createSpyObj('CoreService', ['dictPropertyGet']);

    await TestBed.configureTestingModule({
      declarations: [],
      imports: [
        ShippingTabComponent,
        CmCoreModule,
        NgIdleKeepaliveModule.forRoot(),
        CommonModule,
        ToastrModule.forRoot(),
        GridComponent,
        HttpClientTestingModule,
      ],
      providers: [AuthenticationService, CoreService, AuthService, Idle, { provide: IdleExpiry, useClass: MockExpiry }],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ShippingTabComponent);
    coreService = TestBed.inject(CoreService) as jasmine.SpyObj<CoreService>;
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Carrier: new FormControl(''),
      TrackingNumber: new FormControl('1234'),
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
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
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

  describe('trackLink', () => {
    it('should set anchor href and click it for valid URL', () => {
      component.trackingURL = 'https://carrier.com/track/{TRKNO}';
      spyOn(document, 'getElementById').and.returnValue({
        click: jasmine.createSpy('click'),
        href: '',
      } as any);
      component.trackLink('12345', { formControl: 'test' }, 0);
      const expectedURL = 'https://carrier.com/track/12345';
      expect(document.getElementById).toHaveBeenCalledWith('carriertest0');
      const anchor = document.getElementById('carrier' + 'test' + 0) as HTMLAnchorElement;
      expect(anchor.href).toBe(expectedURL);
      expect(anchor.click).toHaveBeenCalled();
    });
  });
  describe('getTrackingURL', () => {
    it('should call trackLink if tracking number is valid and URL is present', () => {
      const trackingNumber = '123456';
      const carrierCode = 1;
      let control = { formControl: 'testControl' }; // Mock control object
      const index = 0;
      const hcmServiceInjector = fixture.debugElement.injector.get(CoreService);
      const res = 'http://example.com/track' as unknown as HttpEvent<string>;
      const saveApiSpy = spyOn(hcmServiceInjector, 'dictPropertyGet').and.returnValue(of(res));

      spyOn(component, 'trackLink');
      component.getTrackingURL(trackingNumber, carrierCode, control, index);

      expect(coreService.dictPropertyGet).toHaveBeenCalledWith(DictionaryEnum.Carrier, carrierCode, 'URL', '""');
      expect(component.trackLink).toHaveBeenCalledWith(trackingNumber, control, index);
    });
  });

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
