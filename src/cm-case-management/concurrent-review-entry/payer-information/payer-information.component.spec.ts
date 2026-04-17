import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { PayerInformationComponent } from './payer-information.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CoreService, FocusService } from 'projects/cm-midas-api';
import { Subscription, of } from 'rxjs';
import { SimpleChanges } from '@angular/core';

describe('PayerInformationComponent', () => {
  let component: PayerInformationComponent;
  let fixture: ComponentFixture<PayerInformationComponent>;
  let coreServiceMock: jasmine.SpyObj<CoreService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let modalRefMock: jasmine.SpyObj<BsModalRef>;

  const samplePayerInfo = {
    Payer: { OID: 146, Name: 'AXP-Demo', Code: '14' },
    CertificationRequired: true,
    Status: { OID: 1, Name: 'PRINCIPAL', Code: 'P' },
    AuthorizationNo: '2321231',
    PolicyNo: '213',
  };

  beforeEach(async () => {
    coreServiceMock = jasmine.createSpyObj('CoreService', ['getPayerRequirements']);
    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
    modalRefMock = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [PayerInformationComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: CoreService, useValue: coreServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: BsModalRef, useValue: modalRefMock },
        FocusService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerInformationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should have payers undefined by default', () => {
      expect(component.payers).toBeUndefined();
    });

    it('should have message undefined by default', () => {
      expect(component['message']).toBeUndefined();
    });

    it('should have theModel undefined by default', () => {
      expect(component.theModel).toBeUndefined();
    });

    it('should have patientOID undefined by default', () => {
      expect(component.patientOID).toBeUndefined();
    });
  });

  // ─── ngOnChanges ────────────────────────────────────────────────────────────

  describe('ngOnChanges', () => {
    it('should not update payers if changes.theModel is absent', () => {
      const changes: SimpleChanges = {};
      component.ngOnChanges(changes);
      expect(component.payers).toBeUndefined();
    });

    it('should not update payers when previousValue and currentValue are identical', () => {
      component.payers = ['initialPayers'] as any;
      const changes: SimpleChanges = {
        theModel: {
          previousValue: 'value',
          currentValue: 'value',
          firstChange: false,
          isFirstChange: () => false,
        },
      };
      component.ngOnChanges(changes);
      expect(component.payers).toEqual(['initialPayers'] as any);
    });

    it('should update payers when currentValue differs from previousValue', () => {
      const changes: SimpleChanges = {
        theModel: {
          previousValue: ['oldValue'],
          currentValue: ['newValue'],
          firstChange: false,
          isFirstChange: () => false,
        },
      };
      component.ngOnChanges(changes);
      expect(component.payers).toEqual(['newValue'] as any);
    });

    it('should not update payers when currentValue is null (falsy)', () => {
      component.payers = ['existing'] as any;
      const changes: SimpleChanges = {
        theModel: {
          previousValue: ['oldValue'],
          currentValue: null,
          firstChange: false,
          isFirstChange: () => false,
        },
      };
      component.ngOnChanges(changes);
      expect(component.payers).toEqual(['existing'] as any);
    });

    it('should not update payers when currentValue is undefined (falsy)', () => {
      component.payers = ['existing'] as any;
      const changes: SimpleChanges = {
        theModel: {
          previousValue: ['oldValue'],
          currentValue: undefined,
          firstChange: false,
          isFirstChange: () => false,
        },
      };
      component.ngOnChanges(changes);
      expect(component.payers).toEqual(['existing'] as any);
    });

    it('should update payers on first change when currentValue differs', () => {
      const changes: SimpleChanges = {
        theModel: {
          previousValue: undefined,
          currentValue: ['firstData'],
          firstChange: true,
          isFirstChange: () => true,
        },
      };
      component.ngOnChanges(changes);
      expect(component.payers).toEqual(['firstData'] as any);
    });
  });

  // ─── ngOnDestroy ────────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should unsubscribe hcmSub when it exists', () => {
      const sub = new Subscription();
      const spy = spyOn(sub, 'unsubscribe');
      component['hcmSub'] = sub;
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when hcmSub is undefined', () => {
      component['hcmSub'] = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw when hcmSub is null', () => {
      component['hcmSub'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ─── displayPayerInfo ───────────────────────────────────────────────────────

  describe('displayPayerInfo', () => {
    it('should call getPayerRequirements and set message when Requirements present', () => {
      const mockResponse = { Requirements: 'test requirement' } as any;
      coreServiceMock.getPayerRequirements.and.returnValue(of(mockResponse));

      component['displayPayerInfo'](samplePayerInfo);

      expect(coreServiceMock.getPayerRequirements).toHaveBeenCalledWith(
        component.patientOID,
        samplePayerInfo.Payer.OID
      );
      expect(component['message']).toBe('test requirement');
    });

    it('should call showPayerModal after getPayerRequirements resolves', () => {
      const mockResponse = { Requirements: 'info' } as any;
      coreServiceMock.getPayerRequirements.and.returnValue(of(mockResponse));
      const showModalSpy = spyOn<any>(component, 'showPayerModal');

      component['displayPayerInfo'](samplePayerInfo);

      expect(showModalSpy).toHaveBeenCalledWith(samplePayerInfo.Payer.Name);
    });

    it('should not set message when response.Requirements is undefined', () => {
      const mockResponse = {} as any;
      coreServiceMock.getPayerRequirements.and.returnValue(of(mockResponse));
      component['message'] = undefined;

      component['displayPayerInfo'](samplePayerInfo);

      expect(component['message']).toBeUndefined();
    });

    it('should still call showPayerModal when response.Requirements is absent', () => {
      const mockResponse = {} as any;
      coreServiceMock.getPayerRequirements.and.returnValue(of(mockResponse));
      const showModalSpy = spyOn<any>(component, 'showPayerModal');

      component['displayPayerInfo'](samplePayerInfo);

      expect(showModalSpy).toHaveBeenCalledWith(samplePayerInfo.Payer.Name);
    });

    it('should NOT call getPayerRequirements when payerInfo.Payer.OID is falsy (0)', () => {
      const noOidPayer = { ...samplePayerInfo, Payer: { OID: 0, Name: 'Test', Code: '01' } };
      component['displayPayerInfo'](noOidPayer);
      expect(coreServiceMock.getPayerRequirements).not.toHaveBeenCalled();
    });

    it('should NOT call getPayerRequirements when payerInfo.Payer is null', () => {
      const noPayer = { ...samplePayerInfo, Payer: null };
      component['displayPayerInfo'](noPayer);
      expect(coreServiceMock.getPayerRequirements).not.toHaveBeenCalled();
    });

    it('should NOT call getPayerRequirements when payerInfo is null', () => {
      component['displayPayerInfo'](null);
      expect(coreServiceMock.getPayerRequirements).not.toHaveBeenCalled();
    });

    it('should NOT call getPayerRequirements when payerInfo is undefined', () => {
      component['displayPayerInfo'](undefined);
      expect(coreServiceMock.getPayerRequirements).not.toHaveBeenCalled();
    });

    it('should set hcmSub from subscription', () => {
      coreServiceMock.getPayerRequirements.and.returnValue(of({ Requirements: 'x' } as any));
      component['displayPayerInfo'](samplePayerInfo);
      expect(component['hcmSub']).toBeDefined();
    });
  });

});
