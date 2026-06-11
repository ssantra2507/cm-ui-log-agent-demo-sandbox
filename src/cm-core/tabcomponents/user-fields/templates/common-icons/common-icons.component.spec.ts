import { ComponentFixture, TestBed, waitForAsync, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { of } from 'rxjs';
import { CommonIconsComponent } from './common-icons.component';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { BaseFieldTypes } from 'projects/cm-midas-api';

describe('CommonIconsComponent', () => {
  let component: CommonIconsComponent;
  let fixture: ComponentFixture<CommonIconsComponent>;
  let fieldRulesServiceSpy: jasmine.SpyObj<FieldRulesService>;
  let breakpointObserverSpy: jasmine.SpyObj<BreakpointObserver>;

  beforeEach(waitForAsync(() => {
    fieldRulesServiceSpy = jasmine.createSpyObj('FieldRulesService', [
      'showHideFieldRulesIcon',
      'checkFieldHasRules',
      'displayRuleData',
    ], {
      showRules$: of(false),
    });

    breakpointObserverSpy = jasmine.createSpyObj('BreakpointObserver', ['observe']);
    breakpointObserverSpy.observe.and.returnValue(of({ matches: false, breakpoints: {} }));

    TestBed.configureTestingModule({
      declarations: [CommonIconsComponent],
      providers: [
        { provide: FieldRulesService, useValue: fieldRulesServiceSpy },
        { provide: BreakpointObserver, useValue: breakpointObserverSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(CommonIconsComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CommonIconsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call showHideFieldRulesIcon with field.data when field has data property', () => {
      const mockFieldData = { fieldType: 'TextSingle', fieldID: '1' };
      component.field = { data: mockFieldData };

      component.ngOnInit();

      expect(fieldRulesServiceSpy.showHideFieldRulesIcon).toHaveBeenCalledWith(mockFieldData);
    });

    it('should call showHideFieldRulesIcon with field directly when no data property', () => {
      const mockField = { fieldType: 'TextSingle', fieldID: '1' };
      component.field = mockField;

      component.ngOnInit();

      expect(fieldRulesServiceSpy.showHideFieldRulesIcon).toHaveBeenCalledWith(mockField);
    });

    it('should not call showHideFieldRulesIcon when field is null', () => {
      component.field = null;

      component.ngOnInit();

      expect(fieldRulesServiceSpy.showHideFieldRulesIcon).not.toHaveBeenCalled();
    });

    it('should not call showHideFieldRulesIcon when field is undefined', () => {
      component.field = undefined;

      component.ngOnInit();

      expect(fieldRulesServiceSpy.showHideFieldRulesIcon).not.toHaveBeenCalled();
    });
  });

  describe('isRadioButton', () => {
    it('should return true for RadioGroup field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.RadioGroup } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for YesNo field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.YesNo } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for YesNoBlank field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.YesNoBlank } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for YesNoNABlank field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.YesNoNABlank } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for YesNoUnknown field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.YesNoUnknown } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for YesNoUnknownBlank field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.YesNoUnknownBlank } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return true for CheckBox field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.CheckBox } };
      expect(component.isRadioButton()).toBeTrue();
    });

    it('should return false for TextSingle field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.TextSingle } };
      expect(component.isRadioButton()).toBeFalse();
    });

    it('should return false for Numeric field type', () => {
      component.field = { data: { fieldType: BaseFieldTypes.Numeric } };
      expect(component.isRadioButton()).toBeFalse();
    });

    it('should return false when field is null', () => {
      component.field = null;
      expect(component.isRadioButton()).toBeFalsy();
    });

    it('should return false when field.data is undefined', () => {
      component.field = {};
      expect(component.isRadioButton()).toBeFalsy();
    });
  });

  describe('hidetootip', () => {
    it('should call breakpointObserver.observe with max-width 1024px', () => {
      component.hidetootip();

      expect(breakpointObserverSpy.observe).toHaveBeenCalledWith(['(max-width: 1024px)']);
    });

    it('should subscribe to breakpoint observer result', () => {
      breakpointObserverSpy.observe.and.returnValue(of({ matches: false, breakpoints: {} }));

      component.hidetootip();

      expect(breakpointObserverSpy.observe).toHaveBeenCalledTimes(1);
    });

    it('should remove tooltip when matches is true and tooltip has "in" class', fakeAsync(() => {
      const mockTooltip = document.createElement('bs-tooltip-container');
      mockTooltip.classList.add('in');
      document.body.appendChild(mockTooltip);

      breakpointObserverSpy.observe.and.returnValue(of({ matches: true, breakpoints: {} }));

      component.hidetootip();
      tick(750);

      expect(document.querySelector('bs-tooltip-container')).toBeNull();
    }));

    it('should not remove tooltip when matches is true but tooltip does not have "in" class', fakeAsync(() => {
      const mockTooltip = document.createElement('bs-tooltip-container');
      document.body.appendChild(mockTooltip);

      breakpointObserverSpy.observe.and.returnValue(of({ matches: true, breakpoints: {} }));

      component.hidetootip();
      tick(750);

      expect(document.querySelector('bs-tooltip-container')).toBeTruthy();
      mockTooltip.remove();
    }));

    it('should not remove tooltip when matches is true but no tooltip element exists', fakeAsync(() => {
      breakpointObserverSpy.observe.and.returnValue(of({ matches: true, breakpoints: {} }));

      component.hidetootip();
      tick(750);

      expect(document.querySelector('bs-tooltip-container')).toBeNull();
    }));
  });
});
