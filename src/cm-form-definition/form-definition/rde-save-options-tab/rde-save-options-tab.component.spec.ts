import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeSaveOptionsTabComponent } from './rde-save-options-tab.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgSelectComponent } from '@ng-select/ng-select';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ElementRef, SimpleChange, SimpleChanges } from '@angular/core';

describe('RdeSaveOptionsTabComponent', () => {
  let component: RdeSaveOptionsTabComponent;
  let fixture: ComponentFixture<RdeSaveOptionsTabComponent>;
  let mockSelect: NgSelectComponent;
  let elementRef: ElementRef;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RdeSaveOptionsTabComponent],
      providers: [CMValidators],
    }).compileComponents();
    fixture = TestBed.createComponent(RdeSaveOptionsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    mockSelect = jasmine.createSpyObj('NgSelectComponent', ['close']);
  });

  beforeEach(() => {
    elementRef = new ElementRef(document.createElement('div'));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('capturePotrait', () => {
    const originalWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const originalHeightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');

    afterEach(() => {
      if (originalWidthDescriptor) {
        Object.defineProperty(window, 'innerWidth', originalWidthDescriptor);
      }
      if (originalHeightDescriptor) {
        Object.defineProperty(window, 'innerHeight', originalHeightDescriptor);
      }
    });

    it('should return true when window width is less than window height', () => {
      Object.defineProperty(window, 'innerWidth', { value: 200, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 400, configurable: true });
      const result = component.capturePotrait();
      expect(result).toBe(true);
    });

    it('should return false when window width is greater than or equal to window height', () => {
      Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: 200, configurable: true });
      const result = component.capturePotrait();
      expect(result).toBe(false);
    });
  });

  describe('classToggleRDE', () => {
    it('should clear the web-only classes on a tablet device', () => {
      component.classToggleRDE(true);

      expect(component.checkboxContainer).toBe('');
      expect(component.customLinkURL).toBe('');
    });

    it('should apply the web classes on a non-tablet device', () => {
      component.classToggleRDE(false);

      expect(component.checkboxContainer).toBe('checkbox-text-web');
      expect(component.customLinkURL).toBe('customLinkWidth-web');
    });
  });

  it('should close dropdown on Closedropdown', () => {
    component.Closedropdown(mockSelect);

    expect(mockSelect.close).toHaveBeenCalled();
  });

  it('should set default value for RDESaveButtonDisplay when theModel is undefined', () => {
    const changes: SimpleChanges = {
      theModel: new SimpleChange(null, undefined, true),
    };

    spyOn(component.saveOptionForm.get('RDESaveButtonDisplay'), 'setValue');
    component.ngOnChanges(changes);

    expect(component.saveOptionForm.get('RDESaveButtonDisplay').setValue).toHaveBeenCalledWith('MakeAnotherEntry');
  });

  it('should call Utilities.refreshKeyotiControls()', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    component.checkSpelling();

    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });

  it('should toggle form control value when clicked', () => {
    const event = {
      currentTarget: {
        checked: true,
      },
    };
    component.checkbox(event);

    expect(component.saveOptionForm.get('RDESaveLinkPtName').value).toBe(true);
  });

  it('should set form control value to false when unchecked', () => {
    const event = {
      currentTarget: {
        checked: false,
      },
    };
    component.checkbox(event);

    expect(component.saveOptionForm.get('RDESaveLinkPtName').value).toBe(false);
  });

  it('should set urlDisabled to false if url tooltip overflows', () => {
    // mock tooltip element width/scroll width
    elementRef.nativeElement.querySelector = jasmine.createSpy().and.returnValue({
      offsetWidth: 100,
      scrollWidth: 80,
    });

    const result = component.disableTooltip('url', 'tooltip-1');

    expect(component.urlTooltip).toBeFalse();
  });

  it('should set labelDisabled to false if label tooltip overflows', () => {
    // mock tooltip element width/scroll width
    elementRef.nativeElement.querySelector = jasmine.createSpy().and.returnValue({
      offsetWidth: 120,
      scrollWidth: 90,
    });

    const result = component.disableTooltip('label', 'tooltip-2');

    expect(component.labelTooltip).toBeFalse();
  });

  describe('saveOptionsSelected', () => {
    it('should update control value when event detail differs from current value', () => {
      const controlLabel = 'RDESaveButtonDisplay';
      const currentValue = 'CloseRDE';
      const newValue = 'MakeAnotherEntry';

      component.saveOptionForm.controls[controlLabel].setValue(currentValue);
      const event = { detail: newValue };

      spyOn(component.saveOptionForm.controls[controlLabel], 'setValue').and.callThrough();
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsTouched');
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsDirty');

      component.saveOptionsSelected(event, controlLabel);

      expect(component.saveOptionForm.controls[controlLabel].setValue).toHaveBeenCalledWith(newValue);
      expect(component.saveOptionForm.controls[controlLabel].markAsTouched).toHaveBeenCalled();
      expect(component.saveOptionForm.controls[controlLabel].markAsDirty).toHaveBeenCalled();
    });

    it('should not update control when event detail matches current value', () => {
      const controlLabel = 'RDESaveButtonDisplay';
      const sameValue = 'MakeAnotherEntry';

      component.saveOptionForm.controls[controlLabel].setValue(sameValue);
      const event = { detail: sameValue };

      spyOn(component.saveOptionForm.controls[controlLabel], 'setValue');
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsTouched');
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsDirty');

      component.saveOptionsSelected(event, controlLabel);

      expect(component.saveOptionForm.controls[controlLabel].setValue).not.toHaveBeenCalled();
      expect(component.saveOptionForm.controls[controlLabel].markAsTouched).not.toHaveBeenCalled();
      expect(component.saveOptionForm.controls[controlLabel].markAsDirty).not.toHaveBeenCalled();
    });

    it('should handle undefined event gracefully', () => {
      const controlLabel = 'RDESaveButtonDisplay';

      expect(() => component.saveOptionsSelected(undefined, controlLabel)).not.toThrow();
    });

    it('should handle null event gracefully', () => {
      const controlLabel = 'RDESaveButtonDisplay';

      expect(() => component.saveOptionsSelected(null, controlLabel)).not.toThrow();
    });

    it('should handle undefined controlLabel gracefully', () => {
      const event = { detail: 'MakeAnotherEntry' };

      expect(() => component.saveOptionsSelected(event, undefined)).not.toThrow();
    });

    it('should handle non-existent control gracefully', () => {
      const event = { detail: 'someValue' };
      const nonExistentControl = 'NonExistentControl';

      expect(() => component.saveOptionsSelected(event, nonExistentControl)).not.toThrow();
    });

    it('should handle undefined event detail', () => {
      const controlLabel = 'RDESaveButtonDisplay';
      const event = { detail: undefined };

      component.saveOptionForm.controls[controlLabel].setValue('CloseRDE');

      spyOn(component.saveOptionForm.controls[controlLabel], 'setValue').and.callThrough();

      component.saveOptionsSelected(event, controlLabel);

      expect(component.saveOptionForm.controls[controlLabel].setValue).toHaveBeenCalledWith(undefined);
    });

    it('should handle null event detail', () => {
      const controlLabel = 'RDESaveButtonDisplay';
      const event = { detail: null };

      component.saveOptionForm.controls[controlLabel].setValue('CloseRDE');

      spyOn(component.saveOptionForm.controls[controlLabel], 'setValue').and.callThrough();

      component.saveOptionsSelected(event, controlLabel);

      expect(component.saveOptionForm.controls[controlLabel].setValue).toHaveBeenCalledWith(null);
    });

    it('should work with different form controls', () => {
      const controlLabel = 'RDESaveText';
      const event = { detail: 'New text value' };

      component.saveOptionForm.controls[controlLabel].setValue('Old text');

      spyOn(component.saveOptionForm.controls[controlLabel], 'setValue').and.callThrough();
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsTouched');
      spyOn(component.saveOptionForm.controls[controlLabel], 'markAsDirty');

      component.saveOptionsSelected(event, controlLabel);

      expect(component.saveOptionForm.controls[controlLabel].setValue).toHaveBeenCalledWith('New text value');
      expect(component.saveOptionForm.controls[controlLabel].markAsTouched).toHaveBeenCalled();
      expect(component.saveOptionForm.controls[controlLabel].markAsDirty).toHaveBeenCalled();
    });
  });
});
