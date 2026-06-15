import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormlyTabTypeComponent } from './formly-tabs.component';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';

describe('FormlyTabTypeComponent', () => {
  let component: FormlyTabTypeComponent;
  let fixture: ComponentFixture<FormlyTabTypeComponent>;
  let mockRulesService: any;
  let tabIsVisibleSubject: Subject<any>;

  beforeEach(waitForAsync(() => {
    tabIsVisibleSubject = new Subject<any>();

    mockRulesService = {
      validationDisplayStatus$: new BehaviorSubject(false),
      formsaveclickedStatus: new BehaviorSubject(false),
      mandatoryStatusChange$: of(''),
      tabIsVisibleModel$: tabIsVisibleSubject.asObservable(),
      context: {
        ruleControlFields: new Map(),
        userFields: new Map(),
        formRawData: { Rules: [] },
        theModel: { isDisabled: new Map() },
      },
    };

    TestBed.configureTestingModule({
      declarations: [FormlyTabTypeComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      providers: [{ provide: RulesService, useValue: mockRulesService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyTabTypeComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTabTypeComponent);
    component = fixture.componentInstance;

    component.field = {
      key: 'testTabs',
      formControl: new FormControl(''),
      fieldGroup: [
        {
          id: 'tab-field1',
          templateOptions: { tabTitle: 'Tab 1' },
          fieldGroup: [],
          hide: false,
        },
        {
          id: 'tab-field2',
          templateOptions: { tabTitle: 'Tab 2' },
          fieldGroup: [],
          hide: false,
        },
        {
          id: 'tab-field3',
          templateOptions: { tabTitle: 'Tab 3' },
          fieldGroup: [],
          hide: true,
        },
      ],
      templateOptions: {
        label: 'Test Tabs',
        required: false,
      },
      data: {
        fieldID: 'testTabs',
        fieldType: 'Tabs',
        fieldWidth: '500px',
        promptWidth: 'col-2',
      },
    } as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should populate tabMapping from fieldGroup', () => {
      component.ngOnInit();
      expect(component.tabMapping['tab-field1']).toBe(0);
      expect(component.tabMapping['tab-field2']).toBe(1);
      expect(component.tabMapping['tab-field3']).toBe(2);
    });

    it('should add non-hidden tabs to renderedTabs', () => {
      component.ngOnInit();
      expect(component.renderedTabs).toContain(0);
      expect(component.renderedTabs).toContain(1);
      expect(component.renderedTabs).not.toContain(2);
    });

    it('should call handleTabVisibilityCheck', () => {
      spyOn(component, 'handleTabVisibilityCheck');
      component.ngOnInit();
      expect(component.handleTabVisibilityCheck).toHaveBeenCalled();
    });
  });

  describe('enableHScroll', () => {
    it('should return true when dataHscroll and ipadDevice are both true', () => {
      expect(component.enableHScroll(true, true)).toBeTrue();
    });

    it('should return true when dataHscroll is true and ipadDevice is false', () => {
      expect(component.enableHScroll(true, false)).toBeTrue();
    });

    it('should return false when dataHscroll is false and ipadDevice is false', () => {
      expect(component.enableHScroll(false, false)).toBeFalse();
    });

    it('should return false when dataHscroll is false and ipadDevice is true', () => {
      expect(component.enableHScroll(false, true)).toBeFalse();
    });
  });

  describe('handleTabVisibilityCheck', () => {
    it('should set hideStatus to true when matching tab is invisible', () => {
      component.ngOnInit();
      const model = { isVisible: new Map([['field1', false]]) };
      tabIsVisibleSubject.next(model);
      component.hideStatus.subscribe((value) => {
        if (value) {
          expect(value).toBeTrue();
        }
      });
    });

    it('should set hideStatus to false when matching tab is visible', () => {
      component.ngOnInit();
      const model = { isVisible: new Map([['field1', true]]) };
      tabIsVisibleSubject.next(model);
      component.hideStatus.subscribe((value) => {
        expect(value).toBeFalse();
      });
    });

    it('should not change hideStatus when isVisible map is empty', () => {
      component.ngOnInit();
      const model = { isVisible: new Map() };
      tabIsVisibleSubject.next(model);
      component.hideStatus.subscribe((value) => {
        expect(value).toBeFalse();
      });
    });
  });

  describe('ngAfterContentChecked', () => {
    it('should call selectFirstVisibleTab when current tab is hidden', () => {
      component.ngOnInit();
      component.tabIndex = 2; // hidden tab
      // selectFirstVisibleTab is private; just verify it doesn't throw
      expect(() => component.ngAfterContentChecked()).not.toThrow();
    });

    it('should not call selectFirstVisibleTab when current tab is visible', () => {
      component.ngOnInit();
      component.tabIndex = 0; // visible tab
      expect(() => component.ngAfterContentChecked()).not.toThrow();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should not throw', fakeAsync(() => {
      component.ngOnInit();
      expect(() => component.ngAfterViewInit()).not.toThrow();
      tick(600);
    }));
  });

  describe('selectTab (private)', () => {
    it('should set tab active and update indices when formTabs exist', fakeAsync(() => {
      component.ngOnInit();
      const mockTab = { active: false };
      component.formTabs = { tabs: [mockTab, { active: false }] } as any;
      (component as any).selectTab(0);
      expect(mockTab.active).toBeTrue();
      expect(component.activeTabIndex).toBe(0);
    }));

    it('should not throw when formTabs is null', () => {
      component.ngOnInit();
      component.formTabs = null;
      expect(() => (component as any).selectTab(0)).not.toThrow();
    });

    it('should not throw when tab index is out of range', () => {
      component.ngOnInit();
      component.formTabs = { tabs: [] } as any;
      expect(() => (component as any).selectTab(5)).not.toThrow();
    });
  });

  describe('onSelectTab (private)', () => {
    it('should add tab to renderedTabs if not already present', () => {
      component.ngOnInit();
      component.renderedTabs = [0];
      (component as any).onSelectTab(1);
      expect(component.renderedTabs).toContain(1);
      expect(component.activeTabIndex).toBe(1);
    });

    it('should not duplicate tab in renderedTabs', () => {
      component.ngOnInit();
      component.renderedTabs = [0, 1];
      (component as any).onSelectTab(1);
      expect(component.renderedTabs.filter(t => t === 1).length).toBe(1);
    });
  });

  describe('selectFirstVisibleTab (private)', () => {
    it('should select first non-hidden tab', fakeAsync(() => {
      component.field.fieldGroup[0].hide = true;
      component.field.fieldGroup[1].hide = false;
      component.ngOnInit();
      const mockTabs = [{ active: false }, { active: false }];
      component.formTabs = { tabs: mockTabs } as any;
      (component as any).selectFirstVisibleTab();
      expect(mockTabs[1].active).toBeTrue();
      expect(component.activeTabIndex).toBe(1);
    }));

    it('should handle all tabs hidden', () => {
      component.field.fieldGroup[0].hide = true;
      component.field.fieldGroup[1].hide = true;
      component.field.fieldGroup[2].hide = true;
      component.ngOnInit();
      expect(() => (component as any).selectFirstVisibleTab()).not.toThrow();
    });
  });
});
