import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Component } from '@angular/core';
import { DateSyntaxValidatorDirective } from './date-syntax-validator.directive';

/** Simple test component that will not in the actual app */
@Component({
  template: '<div appDraggable>Testing Draggable</div>',
})

/** Test Component */
class TestComponent {
  constructor() {}
}

describe('DateSyntaxValidatorDirective', () => {
  let component: TestComponent;
  let fixture: ComponentFixture<TestComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, DateSyntaxValidatorDirective],
    });

    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
  });

  it('should create component', () => {
    expect(component).toBeDefined();
  });
});
