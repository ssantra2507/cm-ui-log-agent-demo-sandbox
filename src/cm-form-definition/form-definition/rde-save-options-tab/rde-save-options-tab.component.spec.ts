import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeSaveOptionsTabComponent } from './rde-save-options-tab.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgSelectComponent } from '@ng-select/ng-select';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

xdescribe('RdeSaveOptionsTabComponent', () => {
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

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe('capturePotrait', () => {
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

    xit('should return true when window width is less than window height', () => {
      window.innerWidth = 200;
      window.innerHeight = 400;
      const result = component.capturePotrait();
      expect(result).toBe(true);
    });

    xit('should return false when window width is greater than or equal to window height', () => {
      window.innerWidth = 400;
      window.innerHeight = 200;
      const result = component.capturePotrait();
      expect(result).toBe(false);
    });
  });

  xit('should set the value of appendCheckbox in the form when called with true', () => {
    const event = { currentTarget: { checked: true } };

    component.checkbox(event);

    expect(component.saveOptionForm.get('appendCheckbox').value).toBe(true);
  });

  xit('should set the value of appendCheckbox in the form when called with false', () => {
    const event = { currentTarget: { checked: false } };

    component.checkbox(event);

    expect(component.saveOptionForm.get('appendCheckbox').value).toBe(false);
  });

  xit('should update charCounter correctly', () => {
    const eventValue = '10'; // Replace with the desired event value for testing

    //component.updateCharCount(eventValue);

   // expect(component.charCounter).toBe(eventValue);
  });

  xit('should close dropdown on Closedropdown', () => {
    component.Closedropdown(mockSelect);

    expect(mockSelect.close).toHaveBeenCalled();
  });
});
