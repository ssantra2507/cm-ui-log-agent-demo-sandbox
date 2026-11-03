import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionIndicatorsTabComponent } from './indicators-tab.component';

describe('UserDefinitionIndicatorsTabComponent', () => {
  let component: UserDefinitionIndicatorsTabComponent;
  let fixture: ComponentFixture<UserDefinitionIndicatorsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionIndicatorsTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionIndicatorsTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({
      IndicatorOIDs: new UntypedFormControl([]),
      FocusOIDs: new UntypedFormControl([]),
    });
  });

  describe('INITIAL STATE', () => {
    // default inputs
    it('should default indicators and focusStudies to empty arrays', () => {
      expect(component.indicators).toEqual([]);
      expect(component.focusStudies).toEqual([]);
    });
  });

  describe('onIndicatorsChange', () => {
    // writes the IndicatorOIDs control and marks it dirty
    it('should set IndicatorOIDs and mark it dirty', () => {
      component['onIndicatorsChange']([1, 2]);
      const control = component.theForm.get('IndicatorOIDs');
      expect(control.value).toEqual([1, 2]);
      expect(control.dirty).toBeTrue();
    });

    // missing control guard
    it('should do nothing when the IndicatorOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onIndicatorsChange']([1])).not.toThrow();
    });
  });

  describe('onFocusChange', () => {
    // writes the FocusOIDs control and marks it dirty, independently of IndicatorOIDs
    it('should set FocusOIDs and mark it dirty without touching IndicatorOIDs', () => {
      component['onFocusChange']([3, 4]);
      expect(component.theForm.get('FocusOIDs').value).toEqual([3, 4]);
      expect(component.theForm.get('FocusOIDs').dirty).toBeTrue();
      expect(component.theForm.get('IndicatorOIDs').dirty).toBeFalse();
    });

    // missing control guard
    it('should do nothing when the FocusOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onFocusChange']([1])).not.toThrow();
    });
  });
});
