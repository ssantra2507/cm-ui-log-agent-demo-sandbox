import { CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';

import { SaveOptionTabComponent } from './save-option-tab.component';

describe('SaveOptionTabComponent', () => {
  let component: SaveOptionTabComponent;
  let fixture: ComponentFixture<SaveOptionTabComponent>;
  let change: SimpleChange;
  let changes: SimpleChanges;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SaveOptionTabComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA,CUSTOM_ELEMENTS_SCHEMA],
      providers: [{ provide: UntypedFormBuilder, useValue: FormBuilder }],
    }).compileComponents();

    fixture = TestBed.createComponent(SaveOptionTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // const nameValidationErrorSpy = spyOn(component, 'nameValidationError').and.callThrough();
      //     component.description = 'Test';

      //     component.rDESaveText = 'Test';
      //     component.rDESaveLinkUrl = 'Test';
      //     component.rDESaveLinkLabel = 'Test';
      //     component.rDESaveLinkPtName = true;
      //     component.rDESaveButtonDisplay = 'Test';

      // change = new SimpleChange(null, component.description, true);
      // changes = { Description: change };
      fixture.detectChanges();
      // // Act
      component.ngOnChanges(changes);

      // component.theForm.get('Description').setValue(changes);
      // expect(component.theForm.get('Description').value).toEqual(changes);

      // component.ngOnChanges({
      //   Description: changes,
      // });
      // // Assert
      // expect(nameValidationErrorSpy).not.toHaveBeenCalled();
    });
  });
});
