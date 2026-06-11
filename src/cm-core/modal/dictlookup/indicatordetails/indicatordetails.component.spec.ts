import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatordetailsComponent } from './indicatordetails.component';
import { of } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { IndicatorGraphResponse } from 'src/cm-model/indicator';

describe('IndicatordetailsComponent', () => {
  let component: IndicatordetailsComponent;
  let fixture: ComponentFixture<IndicatordetailsComponent>;
  let dashboardServiceApiSpy: jasmine.SpyObj<DashboardServiceAPI>;
  let modalRefSpy: jasmine.SpyObj<BsModalRef>;

  const mockNonRateResponse: IndicatorGraphResponse = {
    QualifyingConditions: [{ id: 1 }],
    IndicatorRestrictions: [{ id: 2 }],
    TypeOfRule: 'Count',
    TargetTable: { Name: 'TestTable' },
    Code: 'IND001',
    IndicatorIdentifier: 'TestIndicator',
    Name: 'Test Indicator',
    Active: 'Yes',
    ReferenceDateVar: { Name: 'RefDate' },
    ReferenceProviderVar: { Name: 'RefProvider' },
    CrosstabulateVariable: { Name: 'CrossTab' },
  } as any;

  const mockRateResponse: IndicatorGraphResponse = {
    QualifyingConditions: [],
    IndicatorRestrictions: [],
    TypeOfRule: 'Rate',
    TargetTable: { Name: 'RateTable' },
    Numerator: { OID: 100, Name: 'Numerator1' },
    Denominator: { OID: 200, Name: 'Denominator1' },
    NumeratorOtherVars: [
      { NumeratorOtherVars: { OID: 101, Name: 'Numerator2' } },
      { OID: 102, Name: 'Numerator3' },
    ],
    DenominatorOtherVars: [
      { DenominatorOtherVars: { OID: 201, Name: 'Denominator2' } },
      { OID: 202, Name: 'Denominator3' },
    ],
    Code: 'RATE001',
  } as any;

  const mockNumeratorResponse: IndicatorGraphResponse = {
    QualifyingConditions: [{ id: 'nq1' }],
    IndicatorRestrictions: [{ id: 'nr1' }],
    TypeOfRule: 'Sum',
    SumVariable: { Name: 'SumVar' },
    Code: 'NUM001',
    IndicatorIdentifier: 'NumeratorIndicator',
    Name: 'Num Name',
    Active: 'Yes',
    ReferenceDateVar: { Name: 'NumRefDate' },
    ReferenceProviderVar: { Name: 'NumProvider' },
    CrosstabulateVariable: { Name: 'NumCrossTab' },
  } as any;

  const mockDenominatorResponse: IndicatorGraphResponse = {
    QualifyingConditions: [{ id: 'dq1' }],
    IndicatorRestrictions: [{ id: 'dr1' }],
    TypeOfRule: 'DaysAtRisk',
    DaysAtRiskVariable: { Name: 'DaysVar' },
    Code: 'DEN001',
    IndicatorIdentifier: 'DenominatorIndicator',
    Name: 'Den Name',
    Active: 'No',
    ReferenceDateVar: { Name: 'DenRefDate' },
    ReferenceProviderVar: { Name: 'DenProvider' },
    CrosstabulateVariable: { Name: 'DenCrossTab' },
  } as any;

  beforeEach(async () => {
    dashboardServiceApiSpy = jasmine.createSpyObj('DashboardServiceAPI', ['getIndicatorGraph']);
    modalRefSpy = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      declarations: [IndicatordetailsComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: DashboardServiceAPI, useValue: dashboardServiceApiSpy },
        { provide: BsModalRef, useValue: modalRefSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatordetailsComponent);
    component = fixture.componentInstance;
    component.oid = 123;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should load indicator details for non-rate type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(mockNonRateResponse as any));

      component.ngOnInit();

      expect(dashboardServiceApiSpy.getIndicatorGraph).toHaveBeenCalledWith(123, 'body' as any, true);
      expect(component.indicatorDetails).toEqual(mockNonRateResponse);
      expect(component.code).toBe('IND001');
      expect(component.indicatorQualifyingDetails).toEqual([{ id: 1 }] as any);
      expect(component.IndicatorRestrictionsArr).toEqual([{ id: 2 }] as any);
      expect(component.showTypeOfRuleField).toBeTrue();
      expect(component.typeOfRuleLabel).toBe('Count');
      expect(component.typeOfRuleValue).toBe('TestTable');
    });

    it('should keep existing code when response Code is empty', () => {
      component.code = 'EXISTING';
      const responseNoCode = { ...mockNonRateResponse, Code: '' } as any;
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(responseNoCode));

      component.ngOnInit();

      expect(component.code).toBe('EXISTING');
    });

    it('should keep existing code when response Code is undefined', () => {
      component.code = 'EXISTING';
      const responseNoCode = { ...mockNonRateResponse, Code: undefined } as any;
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(responseNoCode));

      component.ngOnInit();

      expect(component.code).toBe('EXISTING');
    });

    it('should set empty arrays when response has no qualifying conditions or restrictions', () => {
      const emptyResponse = {} as any;
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(emptyResponse));

      component.ngOnInit();

      expect(component.indicatorQualifyingDetails).toEqual([]);
      expect(component.IndicatorRestrictionsArr).toEqual([]);
    });

    it('should load numerator and denominator details for Rate type', () => {
      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake((_oid: any) => {
        callCount++;
        if (callCount === 1) return of(mockRateResponse as any);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      // Main call + numerator + denominator = 3 calls
      expect(dashboardServiceApiSpy.getIndicatorGraph).toHaveBeenCalledTimes(3);
      expect(component.code).toBe('RATE001');
      expect(component.numeratorOptions.length).toBeGreaterThanOrEqual(1);
      expect(component.denominatorOptions.length).toBeGreaterThanOrEqual(1);
      expect(component.numeratorDetails).toBeTruthy();
      expect(component.denominatorDetails).toBeTruthy();
    });

    it('should build numerator options including OtherVars with nested OID', () => {
      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(mockRateResponse as any);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.numeratorOptions.length).toBe(3);
      expect(component.numeratorOptions[0].key).toBe('100');
      expect(component.numeratorOptions[1].key).toBe('101');
      expect(component.numeratorOptions[2].key).toBe('102');
    });

    it('should build denominator options including OtherVars with nested OID', () => {
      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(mockRateResponse as any);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.denominatorOptions.length).toBe(3);
      expect(component.denominatorOptions[0].key).toBe('200');
      expect(component.denominatorOptions[1].key).toBe('201');
      expect(component.denominatorOptions[2].key).toBe('202');
    });

    it('should not add duplicate OIDs to numerator options', () => {
      const rateResponseWithDuplicates = {
        ...mockRateResponse,
        NumeratorOtherVars: [
          { NumeratorOtherVars: { OID: 100, Name: 'DuplicateNumerator' } },
        ],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponseWithDuplicates);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.numeratorOptions.length).toBe(1);
    });

    it('should handle rate response with no default numerator or denominator', () => {
      const noDefaultResponse = {
        ...mockRateResponse,
        Numerator: null,
        Denominator: null,
        NumeratorOtherVars: [],
        DenominatorOtherVars: [],
      } as any;

      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(noDefaultResponse));

      component.ngOnInit();

      expect(component.numeratorOptions.length).toBe(0);
      expect(component.denominatorOptions.length).toBe(0);
      expect(component.selectedNumeratorOID).toBeNull();
      expect(component.selectedDenominatorOID).toBeNull();
    });
  });

  describe('isRateIndicator', () => {
    it('should return true for Rate type', () => {
      component.indicatorDetails = { TypeOfRule: 'Rate' };
      expect(component.isRateIndicator()).toBeTrue();
    });

    it('should return true for rate (lowercase)', () => {
      component.indicatorDetails = { TypeOfRule: 'rate' };
      expect(component.isRateIndicator()).toBeTrue();
    });

    it('should return false for non-Rate type', () => {
      component.indicatorDetails = { TypeOfRule: 'Count' };
      expect(component.isRateIndicator()).toBeFalse();
    });

    it('should return false when no details', () => {
      component.indicatorDetails = null;
      expect(component.isRateIndicator()).toBeFalse();
    });
  });

  describe('close', () => {
    it('should hide modal on close', () => {
      component.close();
      expect(modalRefSpy.hide).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should call close on destroy', () => {
      spyOn(component, 'close');
      component.ngOnDestroy();
      expect(component.close).toHaveBeenCalled();
    });
  });

  describe('onNumeratorRowSelect', () => {
    it('should update numerator when a new row is selected', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(mockNumeratorResponse as any));
      component.selectedNumeratorOID = 100;

      component.onNumeratorRowSelect({ data: { key: '101', name: 'Num2' } });

      expect(component.selectedNumeratorOID).toBe(101);
      expect(dashboardServiceApiSpy.getIndicatorGraph).toHaveBeenCalledWith(101, 'body' as any, true);
    });

    it('should not reload if same numerator is selected', () => {
      component.selectedNumeratorOID = 101;

      component.onNumeratorRowSelect({ data: { key: '101', name: 'Num2' } });

      expect(dashboardServiceApiSpy.getIndicatorGraph).not.toHaveBeenCalled();
    });

    it('should not reload if key is NaN', () => {
      component.selectedNumeratorOID = 100;

      component.onNumeratorRowSelect({ data: { key: 'invalid', name: 'Num2' } });

      expect(dashboardServiceApiSpy.getIndicatorGraph).not.toHaveBeenCalled();
    });
  });

  describe('onDenominatorRowSelect', () => {
    it('should update denominator when a new row is selected', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(mockDenominatorResponse as any));
      component.selectedDenominatorOID = 200;

      component.onDenominatorRowSelect({ data: { key: '201', name: 'Den2' } });

      expect(component.selectedDenominatorOID).toBe(201);
      expect(dashboardServiceApiSpy.getIndicatorGraph).toHaveBeenCalledWith(201, 'body' as any, true);
    });

    it('should not reload if same denominator is selected', () => {
      component.selectedDenominatorOID = 201;

      component.onDenominatorRowSelect({ data: { key: '201', name: 'Den2' } });

      expect(dashboardServiceApiSpy.getIndicatorGraph).not.toHaveBeenCalled();
    });
  });

  describe('getTableScrollHeight', () => {
    it('should return height for 1 option', () => {
      expect(component.getTableScrollHeight(1)).toBe('50px');
    });

    it('should return height for 3 options (max visible)', () => {
      expect(component.getTableScrollHeight(3)).toBe('146px');
    });

    it('should cap at 3 rows for more than 3 options', () => {
      expect(component.getTableScrollHeight(10)).toBe('146px');
    });
  });

  describe('selectedTabWithInfo', () => {
    it('should set active tab from detail key', () => {
      component.selectedTabWithInfo({ detail: { key: 'denominator' } });
      expect(component.activeRateTab).toBe('denominator');
    });

    it('should set active tab from direct key', () => {
      component.selectedTabWithInfo({ key: 'numerator' });
      expect(component.activeRateTab).toBe('numerator');
    });

    it('should not change tab for invalid key', () => {
      component.activeRateTab = 'numerator';
      component.selectedTabWithInfo({ detail: { key: 'invalid' } });
      expect(component.activeRateTab).toBe('numerator');
    });

    it('should handle null event gracefully', () => {
      component.activeRateTab = 'numerator';
      component.selectedTabWithInfo({});
      expect(component.activeRateTab).toBe('numerator');
    });
  });

  describe('getRateTabData', () => {
    beforeEach(() => {
      component.numeratorDetails = mockNumeratorResponse;
      component.numeratorQualifyingDetails = [{ id: 'nq1' }] as any;
      component.numeratorRestrictionsArr = [{ id: 'nr1' }] as any;
      component.denominatorDetails = mockDenominatorResponse;
      component.denominatorQualifyingDetails = [{ id: 'dq1' }] as any;
      component.denominatorRestrictionsArr = [{ id: 'dr1' }] as any;
    });

    it('should return numerator data', () => {
      const data = component.getRateTabData('numerator');

      expect(data.title).toBe('NumeratorIndicator');
      expect(data.code).toBe('NUM001');
      expect(data.ruleType).toBe('Sum');
      expect(data.description).toBe('Num Name');
      expect(data.showTypeOfRuleField).toBeTrue();
      expect(data.typeOfRuleLabel).toBe('Sum');
      expect(data.typeOfRuleValue).toBe('SumVar');
      expect(data.restrictions).toEqual([{ id: 'nr1' }] as any);
      expect(data.qualifyingDetails).toEqual([{ id: 'nq1' }] as any);
    });

    it('should return denominator data', () => {
      const data = component.getRateTabData('denominator');

      expect(data.title).toBe('DenominatorIndicator');
      expect(data.code).toBe('DEN001');
      expect(data.ruleType).toBe('DaysAtRisk');
      expect(data.showTypeOfRuleField).toBeTrue();
      expect(data.typeOfRuleLabel).toBe('Days');
      expect(data.typeOfRuleValue).toBe('DaysVar');
      expect(data.restrictions).toEqual([{ id: 'dr1' }] as any);
    });

    it('should handle missing details gracefully', () => {
      component.numeratorDetails = null;
      const data = component.getRateTabData('numerator');

      expect(data.title).toBe('--');
      expect(data.code).toBe('--');
      expect(data.ruleType).toBe('--');
    });
  });

  describe('calculateTypeOfRuleFields (via setMainIndicatorTypeOfRuleFields)', () => {
    it('should hide for Rate type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'Rate', QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.showTypeOfRuleField).toBeFalse();
    });

    it('should hide for ManualIndicator type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'ManualIndicator', QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.showTypeOfRuleField).toBeFalse();
    });

    it('should show for Count type and use TargetTable', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'Count', TargetTable: { Name: 'MyTable' }, QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.showTypeOfRuleField).toBeTrue();
      expect(component.typeOfRuleLabel).toBe('Count');
      expect(component.typeOfRuleValue).toBe('MyTable');
    });

    it('should show Days label for DaysAtRisk and use DaysAtRiskVariable', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'DaysAtRisk', DaysAtRiskVariable: { Name: 'DaysVar' }, QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.typeOfRuleLabel).toBe('Days');
      expect(component.typeOfRuleValue).toBe('DaysVar');
    });

    it('should use SumVariable for Sum type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'Sum', SumVariable: { Name: 'SumField' }, QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.typeOfRuleLabel).toBe('Sum');
      expect(component.typeOfRuleValue).toBe('SumField');
    });

    it('should return -- when TypeOfRule is missing', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.showTypeOfRuleField).toBeFalse();
      expect(component.typeOfRuleValue).toBe('--');
    });

    it('should return -- when TargetTable is missing for Count type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'Count', QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.typeOfRuleValue).toBe('--');
    });

    it('should return -- when DaysAtRiskVariable is missing for DaysAtRisk type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'DaysAtRisk', QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.typeOfRuleValue).toBe('--');
    });

    it('should return -- when SumVariable is missing for Sum type', () => {
      dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(
        of({ TypeOfRule: 'Sum', QualifyingConditions: [], IndicatorRestrictions: [] } as any)
      );
      component.ngOnInit();

      expect(component.typeOfRuleValue).toBe('--');
    });
  });

  describe('loadNumeratorDenominatorDetails fallback names', () => {
    it('should use fallback name for Numerator when Name is missing', () => {
      const rateResponseNoName = {
        ...mockRateResponse,
        Numerator: { OID: 100 },
        Denominator: { OID: 200, Name: 'Den1' },
        NumeratorOtherVars: [],
        DenominatorOtherVars: [],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponseNoName);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.numeratorOptions[0].name).toBe('Numerator 100');
    });

    it('should use fallback name for NumeratorOtherVars when Name is missing', () => {
      const rateResponseOtherNoName = {
        ...mockRateResponse,
        Numerator: { OID: 100, Name: 'Num1' },
        Denominator: { OID: 200, Name: 'Den1' },
        NumeratorOtherVars: [{ OID: 150 }],
        DenominatorOtherVars: [],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponseOtherNoName);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.numeratorOptions[1].name).toBe('Numerator 150');
    });

    it('should use fallback name for Denominator when Name is missing', () => {
      const rateResponseNoName = {
        ...mockRateResponse,
        Numerator: { OID: 100, Name: 'Num1' },
        Denominator: { OID: 200 },
        NumeratorOtherVars: [],
        DenominatorOtherVars: [],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponseNoName);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.denominatorOptions[0].name).toBe('Denominator 200');
    });

    it('should use fallback name for DenominatorOtherVars when Name is missing', () => {
      const rateResponseOtherNoName = {
        ...mockRateResponse,
        Numerator: { OID: 100, Name: 'Num1' },
        Denominator: { OID: 200, Name: 'Den1' },
        NumeratorOtherVars: [],
        DenominatorOtherVars: [{ OID: 250 }],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponseOtherNoName);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.denominatorOptions[1].name).toBe('Denominator 250');
    });
  });

  describe('numerator and denominator detail responses with missing fields', () => {
    it('should default to empty arrays when numerator response has no QualifyingConditions or IndicatorRestrictions', () => {
      const numeratorResponseNoArrays = {
        TypeOfRule: 'Count',
        Code: 'NUM002',
      } as any;

      const rateResponse = {
        ...mockRateResponse,
        NumeratorOtherVars: [],
        DenominatorOtherVars: [],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponse);
        if (callCount === 2) return of(numeratorResponseNoArrays);
        return of(mockDenominatorResponse as any);
      });

      component.ngOnInit();

      expect(component.numeratorQualifyingDetails).toEqual([]);
      expect(component.numeratorRestrictionsArr).toEqual([]);
    });

    it('should default to empty arrays when denominator response has no QualifyingConditions or IndicatorRestrictions', () => {
      const denominatorResponseNoArrays = {
        TypeOfRule: 'Count',
        Code: 'DEN002',
      } as any;

      const rateResponse = {
        ...mockRateResponse,
        NumeratorOtherVars: [],
        DenominatorOtherVars: [],
      } as any;

      let callCount = 0;
      dashboardServiceApiSpy.getIndicatorGraph.and.callFake(() => {
        callCount++;
        if (callCount === 1) return of(rateResponse);
        if (callCount === 2) return of(mockNumeratorResponse as any);
        return of(denominatorResponseNoArrays);
      });

      component.ngOnInit();

      expect(component.denominatorQualifyingDetails).toEqual([]);
      expect(component.denominatorRestrictionsArr).toEqual([]);
    });
  });
});
