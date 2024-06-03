import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PayerInformationComponent } from './payer-information.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CoreService, FocusService } from 'projects/cm-midas-api';
import { Subscription, of } from 'rxjs';
import { SimpleChange, SimpleChanges } from '@angular/core';

describe('PayerInformationComponent', () => {
  let component: PayerInformationComponent;
  let fixture: ComponentFixture<PayerInformationComponent>;
  let CoreServiceMock: CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PayerInformationComponent],
      providers: [CoreService, FocusService],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerInformationComponent);
    component = fixture.componentInstance;
    CoreServiceMock = TestBed.inject(CoreService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call ngOnDestroy', () => {
    component['hcmSub'] = new Subscription();
    component.ngOnDestroy();
    expect(component.ngOnDestroy).toBeDefined();
  });
  it('should call displayPayerInfo', () => {
    const mockResponse = {
      Requirements: 'test',
    } as any;
    const payerInfo = {
      "Payer": {
          "OID": 146,
          "Name": "AXP-Demo",
          "Code": "14"
      },
      "CertificationRequired": true,
      "Status": {
          "OID": 1,
          "Name": "PRINCIPAL",
          "Code": "P"
      },
      "AuthorizationNo": "2321231",
      "PolicyNo": "213"
  }
    spyOn(CoreServiceMock, 'getPayerRequirements').and.returnValue(of(mockResponse));
    component['displayPayerInfo'](payerInfo);
    expect(component['message']).toEqual(mockResponse.Requirements);
    expect(component['showPayerModal']).toBeDefined();
  });
  it('should open payer information modal', () => {
    const payerInfo = {
      "Payer": {
          "OID": 146,
          "Name": "AXP-Demo",
          "Code": "14"
      },
      "CertificationRequired": true,
      "Status": {
          "OID": 1,
          "Name": "PRINCIPAL",
          "Code": "P"
      },
      "AuthorizationNo": "2321231",
      "PolicyNo": "213"
  }
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalShowSpy = spyOn(modalService, 'show').and.callThrough();
    component['showPayerModal'](payerInfo.Payer.Name);
    expect(modalShowSpy).toHaveBeenCalled();
  });

  it('should not update payers if changes.theModel is undefined', () => {
    const changes: SimpleChanges = {};
    component.ngOnChanges(changes);
    expect(component.payers).toBeUndefined();
  });

  it('should not update payers if previousValue and currentValue are the same', () => {
    const changes: SimpleChanges = {
      theModel: {
        previousValue: 'value',
        currentValue: 'value',
        firstChange: false,
        isFirstChange: () => false,
      },
    };
    component.payers = ['initialPayers'];
    component.ngOnChanges(changes);
    expect(component.payers).toEqual(['initialPayers']);
  });

  it('should update payers if previousValue and currentValue are different', () => {
    const changes: SimpleChanges = {
      theModel: {
        previousValue: ['oldValue'],
        currentValue: ['newValue'],
        firstChange: false,
        isFirstChange: () => false,
      },
    };
    component.ngOnChanges(changes);
    expect(component.payers).toEqual(['newValue']);
  });
});
