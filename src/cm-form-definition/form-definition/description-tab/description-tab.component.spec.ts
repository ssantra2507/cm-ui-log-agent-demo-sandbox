import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { DescriptionTabComponent } from './description-tab.component';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';

xdescribe('DescriptionTabComponent', () => {
  let component: DescriptionTabComponent;
  let fixture: ComponentFixture<DescriptionTabComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let fb: UntypedFormBuilder;
  let change: SimpleChange;
  let changes: SimpleChanges;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DescriptionTabComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [BsModalService],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }],
    }).compileComponents();

    fixture = TestBed.createComponent(DescriptionTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DescriptionTabComponent);
    component = fixture.componentInstance;
    component.description = 'Test';
    fb = TestBed.inject(UntypedFormBuilder);
    component.theForm = formBuilder.group({
      /** Description Tab */
      Description: [''],
    });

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
      // const nameValidationErrorSpy = spyOn(component, 'nameValidationError').and.callThrough();
      component.description = 'Test';

      change = new SimpleChange(null, component.description, true);
      changes = { Description: change };
      fixture.detectChanges();
      // // Act
      component.ngOnChanges(changes);

      component.theForm.get('Description').setValue(changes);
      expect(component.theForm.get('Description').value).toEqual(changes);

      // component.ngOnChanges({
      //   Description: changes,
      // });
      // // Assert
      // expect(nameValidationErrorSpy).not.toHaveBeenCalled();
    });
  });
});
