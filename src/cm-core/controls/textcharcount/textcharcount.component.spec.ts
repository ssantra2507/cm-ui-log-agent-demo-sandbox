import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TextcharcountComponent } from './textcharcount.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('TextcharcountComponent', () => {
  let component: TextcharcountComponent;
  let fixture: ComponentFixture<TextcharcountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextcharcountComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TextcharcountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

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

  it('should update counter with the value from event', () => {
    const event = '45';
    component.updateCounter(event);
    expect(component.counter).toEqual(event);
  });

  // it('should call navigator.clipboard.writeText with "cut" when cutCounter is called', () => {
  //   spyOn(navigator.clipboard, 'writeText');
  //   component.cutCounter();
  //   expect(navigator.clipboard.writeText).toHaveBeenCalledWith('cut');
  // });
});
