import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorDrilldownComponent } from './indicator-drilldown.component';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject } from 'rxjs';

describe('IndicatorDrilldownComponent', () => {
  let component: IndicatorDrilldownComponent;
  let fixture: ComponentFixture<IndicatorDrilldownComponent>;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/reporting/indicator-drilldown/GIND',
    events: new Subject(),
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: (key: string) => 'GIND',
      },
    },
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),
    accessArray: [],
    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => {},
    getItemIndexByProp: () => -1,
    selectItem: () => {},
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  };

  beforeEach(() => {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
      return null;
    });
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndicatorDrilldownComponent],
      providers: [
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: {} },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorDrilldownComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial state', () => {
    it('should have default activeTab as encounters', () => {
      expect(component.activeTab).toBe('encounters');
    });

    it('should have default pageSize as 7', () => {
      expect(component.pageSize).toBe(7);
    });

    it('should have default currentPage as 1', () => {
      expect(component.currentPage).toBe(1);
    });

    it('should have encounters data', () => {
      expect(component.encounters.length).toBeGreaterThan(0);
    });

    it('should have nonPatients data', () => {
      expect(component.nonPatients.length).toBeGreaterThan(0);
    });
  });

  describe('facilitiesDisplay', () => {
    it('should return comma-separated facilities', () => {
      const result = component.facilitiesDisplay;
      expect(result).toContain('Facility 1');
      expect(result).toContain(', ');
    });
  });

  describe('selectTab', () => {
    it('should set activeTab to encounters', () => {
      component.selectTab('encounters');
      expect(component.activeTab).toBe('encounters');
    });

    it('should set activeTab to nonPatient', () => {
      component.selectTab('nonPatient');
      expect(component.activeTab).toBe('nonPatient');
    });

    it('should reset currentPage to 1 when switching tabs', () => {
      component.currentPage = 3;
      component.selectTab('nonPatient');
      expect(component.currentPage).toBe(1);
    });

    it('should reset sortField and sortOrder when switching tabs', () => {
      component.sortField = 'name';
      component.sortOrder = -1;
      component.selectTab('nonPatient');
      expect(component.sortField).toBe('');
      expect(component.sortOrder).toBe(1);
    });

    it('should load paged data after switching tabs', () => {
      component.selectTab('encounters');
      expect(component.pagedEncounters.length).toBeGreaterThan(0);
    });
  });

  describe('onPageChange', () => {
    it('should update currentPage and pageSize from event', () => {
      const event = { detail: { page: 2, pageSize: 5 } } as CustomEvent<any>;
      component.onPageChange(event);
      expect(component.currentPage).toBe(2);
      expect(component.pageSize).toBe(5);
    });

    it('should load correct page of data', () => {
      component.selectTab('encounters');
      const event = { detail: { page: 2, pageSize: 3 } } as CustomEvent<any>;
      component.onPageChange(event);
      expect(component.pagedEncounters.length).toBeLessThanOrEqual(3);
    });
  });

  describe('onSortChange', () => {
    it('should set sortField and sortOrder', () => {
      component.onSortChange({ field: 'name', order: 1 } as any);
      expect(component.sortField).toBe('name');
      expect(component.sortOrder).toBe(1);
    });

    it('should update sortOrder to descending', () => {
      component.onSortChange({ field: 'name', order: -1 } as any);
      expect(component.sortField).toBe('name');
      expect(component.sortOrder).toBe(-1);
    });

    it('should allow sorting by different fields', () => {
      component.onSortChange({ field: 'acctNumber', order: 1 } as any);
      expect(component.sortField).toBe('acctNumber');
      component.onSortChange({ field: 'facility', order: -1 } as any);
      expect(component.sortField).toBe('facility');
      expect(component.sortOrder).toBe(-1);
    });
  });

  describe('totalEncounterPages', () => {
    it('should calculate total encounter pages correctly', () => {
      component.pageSize = 7;
      const expected = Math.ceil(component.encounters.length / 7);
      expect(component.totalEncounterPages).toBe(expected);
    });
  });

  describe('totalNonPatientPages', () => {
    it('should calculate total non-patient pages correctly', () => {
      component.pageSize = 7;
      const expected = Math.ceil(component.nonPatients.length / 7);
      expect(component.totalNonPatientPages).toBe(expected);
    });
  });

  describe('activeTotal', () => {
    it('should return encounters length when activeTab is encounters', () => {
      component.activeTab = 'encounters';
      expect(component.activeTotal).toBe(component.encounters.length);
    });

    it('should return nonPatients length when activeTab is nonPatient', () => {
      component.activeTab = 'nonPatient';
      expect(component.activeTotal).toBe(component.nonPatients.length);
    });
  });

  describe('getDataToStore', () => {
    it('should return current state for storage', () => {
      component.activeTab = 'nonPatient';
      component.currentPage = 2;
      component.pageSize = 5;

      const stored = (component as any).getDataToStore();
      expect(stored.activeTab).toBe('nonPatient');
      expect(stored.currentPage).toBe(2);
      expect(stored.pageSize).toBe(5);
    });
  });

  describe('ngOnInit', () => {
    it('should call initializePageTracking and load page data', () => {
      spyOn<any>(component, 'initializePageTracking').and.callThrough();
      component.ngOnInit();
      expect((component as any).initializePageTracking).toHaveBeenCalled();
      expect(component.pagedEncounters.length).toBeGreaterThan(0);
    });
  });

  describe('ngOnDestroy', () => {
    it('should save data to session storage on destroy', () => {
      spyOn(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });
});
