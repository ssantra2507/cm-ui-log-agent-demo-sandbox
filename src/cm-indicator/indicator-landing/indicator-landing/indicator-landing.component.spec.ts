import { TestBed } from '@angular/core/testing';
import { IndicatorLandingComponent } from './indicator-landing.component';
import { of, Subject } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Location } from '@angular/common';

// ===== Mock types that the component relies on =====
enum DictionaryEnum {
  Facilities = 'Facilities',
}

// Minimal shape for Dict response
interface DictItem {
  OID: string;
  Code: string;
  DisplayValue: string;
}

interface DictResponse {
  Results?: {
    Dict?: DictItem[];
  };
}

// ===== Mock Services =====
class MockRouter {
  url = '/indicator/landing?FunctionCode=TEST-FN';
  navigate = jasmine.createSpy('navigate');
}

class MockActivatedRoute {
  snapshot = {
    paramMap: {
      get: (key: string) => (key === 'FunctionCode' ? 'TEST-FN' : null),
    },
  };
}

class MockOpenItemsService {
  // Emits when pills are closed
  pillCloseEvent = new Subject<{ id: number }>();
  setItemRoute = jasmine.createSpy('setItemRoute');
}

class MockDictionaryService {
  getDictionary = jasmine.createSpy('getDictionary').and.returnValue(of<DictResponse>({ Results: { Dict: [] } }));
}

class MockApiCoreService {
  getSiteParameter = jasmine.createSpy('getSiteParameter').and.returnValue(of('')); // default, overridden per test
}

class MockToastNotificationService {
  show = jasmine.createSpy('show');
}

class MockBsModalService {}

class MockLocation {
  back = jasmine.createSpy('back');
}

// Minimal test double for DictionaryMultRComponent just to capture placeholder changes
class MockDictionaryMultRComponent {
  placeholder$ = new Subject<string>();
}

describe('IndicatorLandingComponent', () => {
  let component: IndicatorLandingComponent;

  // Mocks
  let router: MockRouter;
  let activatedRoute: MockActivatedRoute;
  let openItemsService: MockOpenItemsService;
  let dictionaryService: MockDictionaryService;
  let apiCoreService: MockApiCoreService;
  let toastService: MockToastNotificationService;
  let modalService: MockBsModalService;
  let locationSvc: MockLocation;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndicatorLandingComponent], // standalone component
      providers: [
        { provide: Router, useClass: MockRouter },
        { provide: ActivatedRoute, useClass: MockActivatedRoute },
        { provide: 'OpenitemsService', useClass: MockOpenItemsService }, // in case you alias differently, adjust accordingly
        { provide: 'DictionaryService', useClass: MockDictionaryService },
        { provide: 'ApiCoreService', useClass: MockApiCoreService },
        { provide: 'ToastNotificationService', useClass: MockToastNotificationService },
        { provide: BsModalService, useClass: MockBsModalService },
        { provide: Location, useClass: MockLocation },
      ],
      // If your test bed can resolve the OpenComponent base and
      // template URLs, NO_ERRORS_SCHEMA is enough to ignore unknown tags.
      // If your project uses strict templates, consider declaring a dummy child.
      schemas: [NO_ERRORS_SCHEMA],
    })
      // The component expects DI tokens with actual classes (not strings), so we retrieve instances from TestBed
      .compileComponents();

    // Resolve actual instances
    router = TestBed.inject(Router) as unknown as MockRouter;
    activatedRoute = TestBed.inject(ActivatedRoute) as unknown as MockActivatedRoute;
    openItemsService = TestBed.inject('OpenitemsService' as any) as MockOpenItemsService;
    dictionaryService = TestBed.inject('DictionaryService' as any) as MockDictionaryService;
    apiCoreService = TestBed.inject('ApiCoreService' as any) as MockApiCoreService;
    toastService = TestBed.inject('ToastNotificationService' as any) as MockToastNotificationService;
    modalService = TestBed.inject(BsModalService) as unknown as MockBsModalService;
    locationSvc = TestBed.inject(Location) as unknown as MockLocation;

    // Create Component Fixture
    const fixture = TestBed.createComponent(IndicatorLandingComponent);
    component = fixture.componentInstance;

    // Provide a mock @ViewChild to capture placeholder changes
    (component as any).facilityDict = new MockDictionaryMultRComponent();

    // Standard init
    component.ngOnInit();
  });

  afterEach(() => {
    component?.ngOnDestroy();
  });

  it('should create and initialize the default form', () => {
    expect(component).toBeTruthy();
    expect(component.theForm).toBeTruthy();

    const graph = component.theForm.get('GraphTab');
    expect(graph).toBeTruthy();

    // Default controls present
    expect(graph?.get('startMonth')).toBeTruthy();
    expect(graph?.get('endMonth')).toBeTruthy();
    expect(graph?.get('trend')?.value).toBe('Monthly');

    // Numeric control with validators
    const compYearsCtrl = graph?.get('numberOfComparisonYears');
    expect(compYearsCtrl).toBeTruthy();
    compYearsCtrl?.setValue(-1);
    expect(compYearsCtrl?.valid).toBeFalse();
    compYearsCtrl?.setValue(10);
    expect(compYearsCtrl?.valid).toBeFalse();
    compYearsCtrl?.setValue(3.5);
    expect(compYearsCtrl?.valid).toBeFalse();
    compYearsCtrl?.setValue(3);
    expect(compYearsCtrl?.valid).toBeTrue();

    // Checkboxes and arrays
    expect(graph?.get('referenceByFiscalYear')).toBeTruthy();
    expect(graph?.get('indicator')).toBeTruthy();
    expect(graph?.get('facilities')).toBeTruthy();
  });

  it('getSiteParameters → disables referenceByFiscalYear when SP is empty', () => {
    // default of('') is returned from mock
    // updateReferenceByFYControl is called inside getSiteParameters during ngOnInit
    const refFiscalCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(refFiscalCtrl?.disabled).toBeTrue(); // because spHasValue=false
  });

  it('getSiteParameters → enables/disables referenceByFiscalYear based on trend and SP', () => {
    // Return a non-empty site parameter
    apiCoreService.getSiteParameter.and.returnValue(of('  10 '));
    component.getSiteParameters();

    // With trend = Monthly → should be disabled
    let refFiscalCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(refFiscalCtrl?.disabled).toBeTrue();

    // Change trend to Quarterly → should enable
    component.onTrendChange('Quarterly');
    refFiscalCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(refFiscalCtrl?.disabled).toBeFalse();

    // Change to Period → should disable
    component.onTrendChange('Period');
    expect(refFiscalCtrl?.disabled).toBeTrue();
  });

  it('onTrendChange should call updateReferenceByFYControl with the trend name', () => {
    const spy = spyOn(component as any, 'updateReferenceByFYControl').and.callThrough();
    component.onTrendChange('Annually');
    expect(spy).toHaveBeenCalledWith('Annually');
  });

  it('formatMonthYear should sanitize and pad month, insert "/" and clamp month between 01..12', () => {
    const inputEl = document.createElement('input');

    // Case: "00" → becomes "01"
    inputEl.value = '00/2024';
    component.formatMonthYear({ target: inputEl } as any, 'startMonth');
    expect(inputEl.value).toBe('01/2024');
    expect(component.theForm.get('GraphTab.startMonth')?.value).toBe('01/2024');

    // Case: "13" → becomes "12"
    inputEl.value = '132024';
    component.formatMonthYear({ target: inputEl } as any, 'endMonth');
    expect(inputEl.value).toBe('12/2024');
    expect(component.theForm.get('GraphTab.endMonth')?.value).toBe('12/2024');

    // Case: single-digit month and fewer digits → "5" -> "5" (no slash)
    inputEl.value = '5';
    component.formatMonthYear({ target: inputEl } as any, 'startMonth');
    expect(inputEl.value).toBe('5');
    expect(component.theForm.get('GraphTab.startMonth')?.value).toBe('5');

    // Case: non-digits are stripped; max 6 digits kept
    inputEl.value = 'ab12-20xx24!!99';
    component.formatMonthYear({ target: inputEl } as any, 'startMonth');
    // digits kept = "122024" => "12/2024"
    expect(inputEl.value).toBe('12/2024');
  });

  it('onIndicatorChange populates FormArray indicator with OID/Code/Name', () => {
    const selected = [
      { SmarTrackRules: { OID: 'I1', Code: 'IC1', Name: 'Ind 1' } },
      { SmarTrackRules: { OID: 'I2', Code: 'IC2', Name: 'Ind 2' } },
      { SmarTrackRules: null }, // filtered out
    ];

    component.onIndicatorChange(selected);

    const fa = component.theForm.get('GraphTab.indicator') as any;
    expect(fa.length).toBe(2);
    expect(fa.at(0).value).toEqual({ OID: 'I1', Code: 'IC1', Name: 'Ind 1' });
    expect(fa.at(1).value).toEqual({ OID: 'I2', Code: 'IC2', Name: 'Ind 2' });
  });

  it('onFacilityChange populates FormArray facilities with OID/Code/Name', () => {
    const selected = [
      { facility: { OID: 'F1', Code: 'FC1', Name: 'Fac 1' } },
      { facility: { OID: 'F2', Code: 'FC2', Name: 'Fac 2' } },
      { facility: null }, // filtered out
    ];

    component.onFacilityChange(selected);

    const fa = component.theForm.get('GraphTab.facilities') as any;
    expect(fa.length).toBe(2);
    expect(fa.at(0).value).toEqual({ OID: 'F1', Code: 'FC1', Name: 'Fac 1' });
    expect(fa.at(1).value).toEqual({ OID: 'F2', Code: 'FC2', Name: 'Fac 2' });
  });

  it('setFacilityList loads facilities, populates form, sets placeholder, and disables lookup', (done) => {
    const dictResults: DictItem[] = [
      { OID: 'F1', Code: 'C1', DisplayValue: 'Facility One' },
      { OID: 'F2', Code: 'C2', DisplayValue: 'Facility Two' },
    ];

    dictionaryService.getDictionary.and.returnValue(
      of<DictResponse>({
        Results: { Dict: dictResults },
      })
    );

    const placeholders: string[] = [];
    (component as any).facilityDict.placeholder$.subscribe((p: string) => {
      placeholders.push(p);
    });

    component.setFacilityList();

    // setFacilityList uses synchronous .subscribe and queueMicrotask in one branch.
    // Allow microtasks to flush.
    setTimeout(() => {
      expect(component.facilityList.length).toBe(2);
      expect(component.facilityList[0]).toEqual({ OID: 'F1', Code: 'C1', Name: 'Facility One' });

      const fa = component.theForm.get('GraphTab.facilities') as any;
      expect(fa.length).toBe(2);

      // Placeholder should reflect count
      expect(placeholders[placeholders.length - 1]).toBe('All Facilities Selected (2)');

      // Lookup disabled
      expect(component.disableFacilityLookup).toBeTrue();
      done();
    }, 0);
  });

  it('setFacilityList with no data sets "No facilities found" placeholder', (done) => {
    dictionaryService.getDictionary.and.returnValue(of<DictResponse>({ Results: { Dict: undefined } }));

    const placeholders: string[] = [];
    (component as any).facilityDict.placeholder$.subscribe((p: string) => placeholders.push(p));

    component.setFacilityList();

    setTimeout(() => {
      expect(placeholders[placeholders.length - 1]).toBe('No facilities found');
      done();
    }, 0);
  });

  it('onSelectAllToggle(false) re-enables lookup and clears placeholder', () => {
    const placeholders: string[] = [];
    (component as any).facilityDict.placeholder$.subscribe((p: string) => placeholders.push(p));

    component.onSelectAllToggle(false);

    expect(component.disableFacilityLookup).toBeFalse();
    expect(placeholders[placeholders.length - 1]).toBe('');
  });

  it('onSelectAllToggle(true) triggers setFacilityList', () => {
    const spy = spyOn(component, 'setFacilityList').and.callThrough();
    component.onSelectAllToggle(true);
    expect(spy).toHaveBeenCalled();
  });

  it('onClear resets the form', () => {
    component.theForm.get('GraphTab.startMonth')?.setValue('01/2024');
    component.theForm.get('GraphTab.endMonth')?.setValue('02/2024');
    component.theForm.get('GraphTab.trend')?.setValue('Quarterly');

    component.onClear();

    const graph = component.theForm.get('GraphTab')!;
    // After reset, these will be null or default control states
    expect(graph.get('startMonth')?.value).toBeNull();
    expect(graph.get('endMonth')?.value).toBeNull();
    // trend may reset to null depending on Angular Forms behavior for reset()
    expect(graph.get('trend')?.value).toBeNull();
  });

  it('closeForm and cancelForm navigate back via Location', () => {
    component.closeForm();
    expect(locationSvc.back).toHaveBeenCalled();

    component.cancelForm();
    expect(locationSvc.back).toHaveBeenCalledTimes(2);
  });

  it('onViewGraph logs graph form values (non-throwing)', () => {
    spyOn(console, 'log');
    component.onViewGraph();
    expect(console.log).toHaveBeenCalled();
  });
});
