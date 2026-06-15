import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RulesTabComponent } from './rules-tab.component';

describe('RulesTabComponent', () => {
  let component: RulesTabComponent;
  let fixture: ComponentFixture<RulesTabComponent>;
  let modalService: jasmine.SpyObj<BsModalService>;

  beforeEach(async () => {
    const modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);

    await TestBed.configureTestingModule({
      declarations: [RulesTabComponent],
      providers: [{ provide: BsModalService, useValue: modalServiceSpy }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RulesTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default columns', () => {
      expect(component.columns).toEqual(['Apply Rule', 'Rule Name', 'Active ', 'Apply Always']);
    });

    it('should have undefined rulesData initially', () => {
      expect(component.rulesData).toBeUndefined();
    });

    it('should have undefined selectedRule initially', () => {
      expect(component.selectedRule).toBeUndefined();
    });
  });

  describe('ngOnInit', () => {
    it('should not throw error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('ngOnChanges', () => {
    it('should set rulesData and selectedRule when theModel changes with valid data', () => {
      const mockRules = [
        { RuleName: 'Rule 1', IsActive: true },
        { RuleName: 'Rule 2', IsActive: false },
      ];
      component.theModel = mockRules;
      component.displayDeactivatedItems = false;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, mockRules, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBe(mockRules);
      expect(component.selectedRule).toBe(mockRules[0]);
    });

    it('should set rulesData and selectedRule when displayDeactivatedItems changes', () => {
      const mockRules = [{ RuleName: 'Rule 1', IsActive: true }];
      component.theModel = mockRules;
      component.displayDeactivatedItems = true;

      const changes: SimpleChanges = {
        displayDeactivatedItems: new SimpleChange(undefined, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBe(mockRules);
      expect(component.selectedRule).toBe(mockRules[0]);
    });

    it('should handle both theModel and displayDeactivatedItems changes', () => {
      const mockRules = [
        { RuleName: 'Rule A', IsActive: true },
        { RuleName: 'Rule B', IsActive: false },
      ];
      component.theModel = mockRules;
      component.displayDeactivatedItems = false;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, mockRules, false),
        displayDeactivatedItems: new SimpleChange(undefined, false, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBe(mockRules);
      expect(component.selectedRule).toBe(mockRules[0]);
    });

    it('should not update when theModel is undefined', () => {
      component.theModel = undefined;
      component.displayDeactivatedItems = false;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, undefined, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBeUndefined();
      expect(component.selectedRule).toBeUndefined();
    });

    it('should not update when displayDeactivatedItems is undefined', () => {
      const mockRules = [{ RuleName: 'Rule 1', IsActive: true }];
      component.theModel = mockRules;
      component.displayDeactivatedItems = undefined;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, mockRules, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBeUndefined();
    });

    it('should not update when neither theModel nor displayDeactivatedItems is in changes', () => {
      component.rulesData = undefined;
      component.selectedRule = undefined;

      const changes: SimpleChanges = {
        someOtherProperty: new SimpleChange('old', 'new', false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBeUndefined();
      expect(component.selectedRule).toBeUndefined();
    });

    it('should handle empty array for theModel', () => {
      const mockRules = [];
      component.theModel = mockRules;
      component.displayDeactivatedItems = false;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, mockRules, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBe(mockRules);
      expect(component.selectedRule).toBeUndefined();
    });

    it('should handle single rule in theModel', () => {
      const mockRules = [{ RuleName: 'Single Rule', IsActive: true }];
      component.theModel = mockRules;
      component.displayDeactivatedItems = true;

      const changes: SimpleChanges = {
        theModel: new SimpleChange(null, mockRules, false),
      };

      component.ngOnChanges(changes);

      expect(component.rulesData).toBe(mockRules);
      expect(component.selectedRule).toBe(mockRules[0]);
    });
  });

  describe('getTableHeight', () => {
    it('should return default height when rulesTableWrapper is undefined', () => {
      component.rulesTableWrapper = undefined;

      const height = component.getTableHeight();

      expect(height).toBe('250px');
    });

    it('should return default height when rulesTableWrapper.el is undefined', () => {
      component.rulesTableWrapper = {} as any;

      const height = component.getTableHeight();

      expect(height).toBe('250px');
    });

    it('should calculate height from parent element clientHeight', () => {
      component.rulesTableWrapper = {
        el: {
          nativeElement: {
            parentElement: {
              clientHeight: 500,
            },
          },
        },
      } as any;

      const height = component.getTableHeight();

      expect(height).toBe('480px');
    });

    it('should handle zero clientHeight', () => {
      component.rulesTableWrapper = {
        el: {
          nativeElement: {
            parentElement: {
              clientHeight: 0,
            },
          },
        },
      } as any;

      const height = component.getTableHeight();

      expect(height).toBe('-20px');
    });

    it('should handle large clientHeight values', () => {
      component.rulesTableWrapper = {
        el: {
          nativeElement: {
            parentElement: {
              clientHeight: 1000,
            },
          },
        },
      } as any;

      const height = component.getTableHeight();

      expect(height).toBe('980px');
    });
  });

  describe('Input Properties', () => {
    it('should accept theModel input', () => {
      const mockRules = [{ RuleName: 'Test Rule', IsActive: true }];
      component.theModel = mockRules;

      expect(component.theModel).toBe(mockRules);
    });

    it('should accept displayDeactivatedItems input', () => {
      component.displayDeactivatedItems = true;

      expect(component.displayDeactivatedItems).toBe(true);
    });
  });
});
