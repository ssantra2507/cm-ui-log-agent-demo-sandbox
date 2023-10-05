import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeSaveOptionsTabComponent } from './rde-save-options-tab.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgSelectComponent } from '@ng-select/ng-select';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('RdeSaveOptionsTabComponent', () => {
  let component: RdeSaveOptionsTabComponent;
  let fixture: ComponentFixture<RdeSaveOptionsTabComponent>;
  let mockSelect: NgSelectComponent;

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

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('capturePotrait', () => {
    let originalInnerWidth;
    let originalInnerHeight;

    beforeAll(() => {
      originalInnerWidth = window.innerWidth;
      originalInnerHeight = window.innerHeight;
    });

    afterAll(() => {
      window.innerWidth = originalInnerWidth;
      window.innerHeight = originalInnerHeight;
    });

    it('should return true when window width is less than window height', () => {
      window.innerWidth = 200;
      window.innerHeight = 400;
      const result = component.capturePotrait();
      expect(result).toBe(true);
    });

    it('should return false when window width is greater than or equal to window height', () => {
      window.innerWidth = 400;
      window.innerHeight = 200;
      const result = component.capturePotrait();
      expect(result).toBe(false);
    });
  });

  it('should set the value of appendCheckbox in the form when called with true', () => {
    const event = { currentTarget: { checked: true } };

    component.checkbox(event);

    expect(component.saveOptionForm.get('appendCheckbox').value).toBe(true);
  });

  it('should set the value of appendCheckbox in the form when called with false', () => {
    const event = { currentTarget: { checked: false } };

    component.checkbox(event);

    expect(component.saveOptionForm.get('appendCheckbox').value).toBe(false);
  });

  it('should update charCounter correctly', () => {
    const eventValue = '10'; // Replace with the desired event value for testing

    component.updateCharCount(eventValue);

    expect(component.charCounter).toBe(eventValue);
  });

  it('should close dropdown on Closedropdown', () => {
    component.Closedropdown(mockSelect);

    expect(mockSelect.close).toHaveBeenCalled();
  });

  it('should close dropdown and log orientation on onResize', () => {
    const mockOrientation = 'landscape';

    spyOn(console, 'log'); // Mock console.log to check if it's called

    component.onResize(mockOrientation, mockSelect);

    expect(mockSelect.close).toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith(mockOrientation);
  });

  it('should set showError to true when theModel is not provided', () => {
    component.theModel = null; // Simulating theModel not being provided

    component.ngOnChanges();

    // Expect showError to be true
    expect(component.showError).toBe(true);
  });

  it('should set InvalidUrl to true when URL is invalid and enteredValue is provided', () => {
    const mockEnteredValue = 'invalidurl';
    spyOn(Utilities, 'isValidURL').and.returnValue(false); // Mock isValidURL to return false

    component.saveOptionForm = {
      get: jasmine.createSpy().and.returnValue({ value: mockEnteredValue }),
    } as any;

    component.handleUrlValidation();

    // Expect InvalidUrl to be true when URL is invalid and enteredValue is provided
    expect(component.InvalidUrl).toBe(true);
  });

  it('should not set InvalidUrl to true when URL is valid', () => {
    const mockEnteredValue = 'https://example.com';
    spyOn(Utilities, 'isValidURL').and.returnValue(true); // Mock isValidURL to return true

    component.saveOptionForm = {
      get: jasmine.createSpy().and.returnValue({ value: mockEnteredValue }),
    } as any;

    component.handleUrlValidation();

    // Expect InvalidUrl to remain false when URL is valid
    expect(component.InvalidUrl).toBe(false);
  });
});
