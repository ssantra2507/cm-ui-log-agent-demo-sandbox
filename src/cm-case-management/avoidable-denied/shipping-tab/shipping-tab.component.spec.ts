import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ShippingTabComponent } from './shipping-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { TrackingLinkMessages } from 'src/cm-core/classes/constant';
import { AuthenticationService, CoreService as CoreServiceAPI } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CoreService } from 'projects/cm-midas-api';

describe('ShippingTabComponent', () => {
  let component: ShippingTabComponent;
  let fixture: ComponentFixture<ShippingTabComponent>;

  const inlineErrorSubject = new BehaviorSubject<boolean>(false);

  const authServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine
      .createSpy('hasFunctionOrWorklistFunctionSecurity')
      .and.returnValue(true),
  };

  const commonPropertiesMock = {
    inlineError: inlineErrorSubject,
  };

  const cmCaseManagementServiceMock = {
    customGridState: {
      ShippingInformation: { ID: 1, Status: true },
    } as any,
  };

  const coreServiceAPIMock = {
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: false })),
  };

  const coreServiceMock = {
    dictPropertyGet: jasmine.createSpy('dictPropertyGet').and.returnValue(of('https://carrier.com/track/{TRKNO}')),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShippingTabComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesMock },
        { provide: CmCaseManagementService, useValue: cmCaseManagementServiceMock },
        { provide: CoreServiceAPI, useValue: coreServiceAPIMock },
        { provide: CoreService, useValue: coreServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ShippingTabComponent);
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
    component.openModalWindow = jasmine.createSpy('openModalWindow');
  });

  beforeEach(() => {
    authServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    coreServiceAPIMock.getSecureComment.calls.reset();
    coreServiceMock.dictPropertyGet.calls.reset();
    inlineErrorSubject.next(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should initialize tableData with 7 columns', () => {
      expect(component.tableData.length).toBe(7);
      expect(component.tableData[0].formControl).toBe('Carrier');
      expect(component.tableData[1].formControl).toBe('TrackingNumber');
      expect(component.tableData[6].formControl).toBe('ShippingComments');
    });

    it('should initialize tableParam with correct defaults', () => {
      expect(component.tableParam.id).toBe('ShippingInformation');
      expect(component.tableParam.addText).toBe('Add shipping entry');
      expect(component.tableParam.deleteTitle).toBe('shipping entry?');
      expect(component.tableParam.lazy).toBeTrue();
    });

    it('should have default selectedRowShippingIndex of -1', () => {
      expect(component.selectedRowShippingIndex).toBe(-1);
    });

    it('should have default securePayerComments as true', () => {
      expect(component.securePayerComments).toBeTrue();
    });

    it('should have default commentOverride as false', () => {
      expect(component.commentOverride).toBeFalse();
    });

    it('should have default expandedRowIndex as empty object', () => {
      expect(component.expandedRowIndex).toEqual({});
    });

    it('should accept isTabSelected @Input with default false', () => {
      expect(component.isTabSelected).toBeFalse();
    });

    it('should accept expandRow @Input with default false', () => {
      expect(component.expandRow).toBeFalse();
    });

    it('should accept isInquiry @Input', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept isTabDevice @Input', () => {
      component.isTabDevice = true;
      expect(component.isTabDevice).toBeTrue();
    });

    it('should accept isNotEmptyForm @Input', () => {
      component.isNotEmptyForm = true;
      expect(component.isNotEmptyForm).toBeTrue();
    });

    it('should accept selectedRowIndex @Input', () => {
      component.selectedRowIndex = 3;
      expect(component.selectedRowIndex).toBe(3);
    });

    it('should accept focusTrackingNumber @Input', () => {
      component.focusTrackingNumber = true;
      expect(component.focusTrackingNumber).toBeTrue();
    });

    it('should accept openModalWindow @Input as function', () => {
      expect(component.openModalWindow).toBeDefined();
      expect(typeof component.openModalWindow).toBe('function');
    });

    it('should have selectedRow @Output that emits', () => {
      let emittedValue: number;
      component.selectedRow.subscribe((val) => (emittedValue = val));
      component.selectedRow.emit(5);
      expect(emittedValue).toBe(5);
    });
  });

  describe('ngOnInit', () => {
    it('should call getSecureComments', () => {
      spyOn(component, 'getSecureComments');
      component.ngOnInit();
      expect(component.getSecureComments).toHaveBeenCalled();
    });
  });

  // AB#1804621 - inlineError is a root BehaviorSubject; release the subscription on destroy.
  describe('ngOnDestroy (AB#1804621)', () => {
    it('should release the inlineError subscription and ignore later emissions', () => {
      const shippingCommentsControl = new FormControl('');
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'VALID' } as any;
      component.isTabSelected = true;
      component.selectedRowShippingIndex = 1;
      component.ngAfterViewInit();
      const before = inlineErrorSubject.observers.length;

      component.ngOnDestroy();
      inlineErrorSubject.next(true);

      expect(inlineErrorSubject.observers.length).toBe(before - 1);
      expect(shippingCommentsControl.errors).toBeNull();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set ShippingComments errors when data is true and form is VALID', () => {
      const shippingCommentsControl = new FormControl('');
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'VALID' } as any;
      component.isTabSelected = true;
      component.selectedRowShippingIndex = 1;

      component.ngAfterViewInit();
      inlineErrorSubject.next(true);

      expect(shippingCommentsControl.errors).toEqual({ incorrect: true });
    });

    it('should clear ShippingComments errors when data is false and form is INVALID', () => {
      const shippingCommentsControl = new FormControl('');
      shippingCommentsControl.setErrors({ incorrect: true });
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'INVALID' } as any;
      component.isTabSelected = true;
      component.selectedRowShippingIndex = 1;

      component.ngAfterViewInit();
      inlineErrorSubject.next(false);

      expect(shippingCommentsControl.errors).toBeNull();
    });

    it('should not modify errors when data is true but form is INVALID', () => {
      const shippingCommentsControl = new FormControl('');
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'INVALID' } as any;
      component.isTabSelected = true;

      component.ngAfterViewInit();
      inlineErrorSubject.next(true);

      expect(shippingCommentsControl.errors).toBeNull();
    });

    it('should not modify errors when data is false but form is VALID', () => {
      const shippingCommentsControl = new FormControl('');
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'VALID' } as any;
      component.isTabSelected = true;

      component.ngAfterViewInit();
      inlineErrorSubject.next(false);

      expect(shippingCommentsControl.errors).toBeNull();
    });

    it('should filter out emissions when isTabSelected is false', () => {
      const shippingCommentsControl = new FormControl('');
      const innerGroup = new FormGroup({ ShippingComments: shippingCommentsControl });
      const mockControls = { at: (_index: number) => innerGroup } as any;
      component.theForm = { controls: mockControls, status: 'VALID' } as any;
      component.isTabSelected = false;

      component.ngAfterViewInit();
      inlineErrorSubject.next(true);

      expect(shippingCommentsControl.errors).toBeNull();
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError and return result', () => {
      const validationSpy = spyOn(Utilities, 'validationError').and.returnValue('Required field');
      const control = new FormControl('');
      const result = component.validationError(control);
      expect(validationSpy).toHaveBeenCalledWith(control);
      expect(result).toBe('Required field');
    });

    it('should return false when no validation error', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(new FormControl(''));
      expect(result).toBeFalse();
    });
  });

  describe('onUIControlDateChange', () => {
    it('should call updateValueAndValidity on DateShipmentSent and DateShipmentReceived', () => {
      const rowData = new FormGroup({
        DateShipmentSent: new FormControl(null),
        DateShipmentReceived: new FormControl(null),
      });
      spyOn(rowData.controls['DateShipmentSent'], 'updateValueAndValidity');
      spyOn(rowData.controls['DateShipmentReceived'], 'updateValueAndValidity');

      component.onUIControlDateChange(rowData);

      expect(rowData.controls['DateShipmentSent'].updateValueAndValidity).toHaveBeenCalled();
      expect(rowData.controls['DateShipmentReceived'].updateValueAndValidity).toHaveBeenCalled();
    });

    it('should handle rowData with missing date controls', () => {
      const rowData = new FormGroup({
        Carrier: new FormControl(''),
      });
      expect(() => component.onUIControlDateChange(rowData)).not.toThrow();
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set selectedRowShippingIndex to the event value', () => {
      component.getSelectedRowIndex(5);
      expect(component.selectedRowShippingIndex).toBe(5);
    });

    it('should handle undefined event', () => {
      component.getSelectedRowIndex(undefined);
      expect(component.selectedRowShippingIndex).toBeUndefined();
    });
  });

  describe('ngOnChanges', () => {
    it('should set expandedRowIndex from customGridState.ShippingInformation', () => {
      cmCaseManagementServiceMock.customGridState.ShippingInformation = { ID: 2, Status: false };
      component.ngOnChanges();
      expect(component.expandedRowIndex).toEqual({ ID: 2, Status: false });
    });

    it('should handle undefined customGridState gracefully', () => {
      const original = cmCaseManagementServiceMock.customGridState;
      (component as any).cmCaseManagementService = { customGridState: undefined };
      expect(() => component.ngOnChanges()).not.toThrow();
      (component as any).cmCaseManagementService = { customGridState: original };
    });
  });

  describe('setExpandedRowFromStore', () => {
    it('should emit selectedRow with the object ID', () => {
      spyOn(component.selectedRow, 'emit');
      const selectedObject = { ID: 3, Status: true };
      component.setExpandedRowFromStore(selectedObject);
      expect(component.selectedRow.emit).toHaveBeenCalledWith(3);
    });

    it('should update customGridState.ShippingInformation', () => {
      const selectedObject = { ID: 7, Status: false };
      component.setExpandedRowFromStore(selectedObject);
      expect(cmCaseManagementServiceMock.customGridState.ShippingInformation).toEqual(selectedObject);
    });
  });

  describe('trackLink', () => {
    it('should replace {TRKNO} in URL and open valid link', () => {
      component['trackingURL'] = 'https://carrier.com/track/{TRKNO}';
      const mockAnchor = { href: '', click: jasmine.createSpy('click') } as any;
      spyOn(document, 'getElementById').and.returnValue(mockAnchor);

      component.trackLink('12345', { formControl: 'Carrier' }, 0);

      expect(component.trackingNumber).toBe('12345');
      expect(mockAnchor.href).toBe('https://carrier.com/track/12345');
      expect(mockAnchor.click).toHaveBeenCalled();
    });

    it('should use URL as-is when it does not contain {TRKNO}', () => {
      component['trackingURL'] = 'https://carrier.com/track/fixed';
      const mockAnchor = { href: '', click: jasmine.createSpy('click') } as any;
      spyOn(document, 'getElementById').and.returnValue(mockAnchor);

      component.trackLink('12345', { formControl: 'Carrier' }, 1);

      expect(mockAnchor.href).toBe('https://carrier.com/track/fixed');
      expect(mockAnchor.click).toHaveBeenCalled();
    });

    it('should open modal for invalid URL', () => {
      component['trackingURL'] = 'not-a-valid-url';

      component.trackLink('12345', { formControl: 'Carrier' }, 0);

      expect(component.openModalWindow).toHaveBeenCalledWith('Invalid Carrier URL', TrackingLinkMessages.InvalidURL);
    });

    it('should open modal when trackingURL is undefined', () => {
      component['trackingURL'] = undefined;

      component.trackLink('12345', { formControl: 'Carrier' }, 0);

      expect(component.openModalWindow).toHaveBeenCalledWith('Invalid Carrier URL', TrackingLinkMessages.InvalidURL);
    });
  });

  describe('getTrackingURL', () => {
    it('should call dictPropertyGet and trackLink when URL is returned', () => {
      coreServiceMock.dictPropertyGet.and.returnValue(of('https://carrier.com/track/{TRKNO}'));
      spyOn(component, 'trackLink');

      component.getTrackingURL('123', 1, { formControl: 'Carrier' }, 0);

      expect(coreServiceMock.dictPropertyGet).toHaveBeenCalledWith(DictionaryEnum.Carrier, 1, 'URL', '""');
      expect(component.trackLink).toHaveBeenCalledWith('123', { formControl: 'Carrier' }, 0);
    });

    it('should open modal with EmptyURL when service returns empty URL', () => {
      coreServiceMock.dictPropertyGet.and.returnValue(of(''));

      component.getTrackingURL('123', 1, { formControl: 'Carrier' }, 0);

      expect(component.openModalWindow).toHaveBeenCalledWith('No Carrier URL', TrackingLinkMessages.EmptyURL);
    });

    it('should open modal with EmptyURL when service returns null', () => {
      coreServiceMock.dictPropertyGet.and.returnValue(of(null));

      component.getTrackingURL('123', 1, { formControl: 'Carrier' }, 0);

      expect(component.openModalWindow).toHaveBeenCalledWith('No Carrier URL', TrackingLinkMessages.EmptyURL);
    });

    it('should open modal with EmptyTrackingNumber when trackingNumber is empty', () => {
      component.getTrackingURL('', 1, { formControl: 'Carrier' }, 0);

      expect(coreServiceMock.dictPropertyGet).not.toHaveBeenCalled();
      expect(component.openModalWindow).toHaveBeenCalledWith(
        'Add tracking number',
        TrackingLinkMessages.EmptyTrackingNumber
      );
    });

    it('should open modal with EmptyTrackingNumber when trackingNumber is null', () => {
      component.getTrackingURL(null, 1, { formControl: 'Carrier' }, 0);

      expect(component.openModalWindow).toHaveBeenCalledWith(
        'Add tracking number',
        TrackingLinkMessages.EmptyTrackingNumber
      );
    });
  });

  describe('getSecureComments', () => {
    it('should set commentOverride from authenticationService', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      coreServiceAPIMock.getSecureComment.and.returnValue(of({ Secured: false }));

      component.getSecureComments();

      expect(authServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect(component.commentOverride).toBeTrue();
    });

    it('should set commentOverride to false when security check fails', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      coreServiceAPIMock.getSecureComment.and.returnValue(of({ Secured: false }));

      component.getSecureComments();

      expect(component.commentOverride).toBeFalse();
    });

    it('should set securePayerComments from getSecureComment response', () => {
      coreServiceAPIMock.getSecureComment.and.returnValue(of({ Secured: true }));

      component.getSecureComments();

      expect(coreServiceAPIMock.getSecureComment).toHaveBeenCalledWith(
        'HCMAVOIDDENIEDDAYS_AVOIDABLEDENIEDDAYS_SHIPPINGINFORMATION.SHIPPINGCOMMENTS'
      );
      expect(component.securePayerComments).toBeTrue();
    });

    it('should set securePayerComments to false when response.Secured is false', () => {
      coreServiceAPIMock.getSecureComment.and.returnValue(of({ Secured: false }));

      component.getSecureComments();

      expect(component.securePayerComments).toBeFalse();
    });

    it('should handle null response gracefully', () => {
      coreServiceAPIMock.getSecureComment.and.returnValue(of(null));

      component.getSecureComments();

      expect(component.securePayerComments).toBeUndefined();
    });

    it('should log error on getSecureComment failure', () => {
      spyOn(console, 'log');
      coreServiceAPIMock.getSecureComment.and.returnValue(throwError(() => new Error('API error')));

      component.getSecureComments();

      expect(console.log).toHaveBeenCalled();
    });
  });
});
