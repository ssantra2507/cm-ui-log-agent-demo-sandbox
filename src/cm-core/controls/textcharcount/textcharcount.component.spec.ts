import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TextcharcountComponent } from './textcharcount.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('TextcharcountComponent', () => {
  let component: TextcharcountComponent;
  let fixture: ComponentFixture<TextcharcountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextcharcountComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(TextcharcountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('default values', () => {
    it('should have maxlen of 32500', () => {
      expect(component.maxlen).toEqual(32500);
    });

    it('should have textHolder as empty string', () => {
      expect(component.textHolder).toEqual('');
    });

    it('should have spellCheckerInit as false', () => {
      expect(component.spellCheckerInit).toBeFalsy();
    });

    it('should have initial counter string', () => {
      expect(component.counter).toEqual('0/32500 characters');
    });
  });

  describe('checkSpelling', () => {
    it('should initialize spellChecker if not already initialized', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = false;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should not reinitialize if already initialized', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });

    it('should call checkSpelling multiple times without error', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = false;
      component.checkSpelling();
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateCounter', () => {
    it('should update counter with the value from event', () => {
      component.updateCounter('45/32500 characters');
      expect(component.counter).toEqual('45/32500 characters');
    });

    it('should update counter with empty string', () => {
      component.updateCounter('');
      expect(component.counter).toEqual('');
    });
  });

  describe('cutCounter', () => {
    it('should call navigator.clipboard.writeText with "cut" and update counter', () => {
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      component.cutCounter('10/32500 characters');
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('cut');
      expect(component.counter).toEqual('10/32500 characters');
    });

    it('should handle empty event', () => {
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      component.cutCounter('');
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('cut');
      expect(component.counter).toEqual('');
    });
  });

  describe('textHolder input', () => {
    it('should accept textHolder input', () => {
      component.textHolder = 'Enter text here';
      expect(component.textHolder).toEqual('Enter text here');
    });
  });
});
