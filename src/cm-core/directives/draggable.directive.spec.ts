import { DraggableDirective } from './draggable.directive';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Component, HostListener } from '@angular/core';

// Simple test component that will not in the actual app
@Component({
  template: '<div appDraggable>Testing Draggable</div>',
})
class TestComponent {
  constructor() {}
}

xdescribe('DraggableDirective', () => {
  let component: TestComponent;
  let fixture: ComponentFixture<TestComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestComponent, DraggableDirective],
    });

    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
  });

  it('should create component', () => {
    expect(component).toBeDefined();
  });
});
