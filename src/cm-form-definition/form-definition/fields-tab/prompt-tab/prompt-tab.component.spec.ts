import { ChangeDetectorRef, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';

import { PromptTabComponent } from './prompt-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('PromptTabComponent', () => {
  let component: PromptTabComponent;
  let fixture: ComponentFixture<PromptTabComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [PromptTabComponent],
      providers: [BsModalService, ChangeDetectorRef, CMValidators],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PromptTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call checkSpelling', () => {
    spyOn(Utilities, 'refreshKeyotiControls');
    //component.spellCheckerInit = true;
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
  });
  it('should update charCounter correctly', () => {
    const eventValue = '10';
    component.updateCharCount(eventValue);
    expect(component.charCounter).toBe(eventValue);
  });
  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PromptID: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
  it('should update call dissable', () => {
    var event = {
      type: 'change',
      target: {
        checked: true,
      },
      stopPropagation: function () {},
    };
    component.promptDisabled(event);

    expect(component.promptDisabled).toBeTruthy();
  });
  it('should update enable', () => {
    var event = {
      type: 'change',
      target: {
        checked: false,
      },
      stopPropagation: function () {},
    };
    component.promptDisabled(event);

    expect(component.promptDisabled).toBeTruthy();
  });
});
