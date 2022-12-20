import { SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';

import { SaveOptionTabComponent } from './save-option-tab.component';

describe('SaveOptionTabComponent', () => {
  let component: SaveOptionTabComponent;
  let fixture: ComponentFixture<SaveOptionTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SaveOptionTabComponent],
      providers: [FormBuilder],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SaveOptionTabComponent);
    component = fixture.componentInstance;
    component.rDESaveText = 'Test';
    component.rDESaveLinkUrl = 'Test';
    component.rDESaveLinkLabel = 'Test';
    component.rDESaveLinkPtName = true;
    component.rDESaveButtonDisplay = 'Test';
    component.searchSelectors = [
      {
        label: 'CloseRDE',
        value: 'Close RDE',
      },
      {
        label: 'Make Another Entry',
        value: 'MakeAnotherEntry',
      },
      {
        label: 'Make Another Entry & Close RDE',
        value: 'MakeAnotherEntryCloseRDE',
      },
    ];

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      component.ngOnInit();
    });
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      const changes: SimpleChanges = {
        rDESaveText: {
          currentValue: 'Test',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
        rDESaveLinkUrl: {
          currentValue: 'Test',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
        rDESaveLinkLabel: {
          currentValue: 'Test',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
        rDESaveLinkPtName: {
          previousValue: false,
          currentValue: true,
          firstChange: false,
          isFirstChange: undefined,
        },
        rDESaveButtonDisplay: {
          currentValue: 'Test',
          firstChange: false,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };
      fixture.detectChanges();
      component.ngOnChanges(changes);
    });
  });
});
