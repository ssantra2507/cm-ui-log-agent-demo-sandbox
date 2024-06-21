import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';
import { ScrollBarDirective } from './scroll-bar.directive';
import { Component, DebugElement, ElementRef } from '@angular/core';
import { By } from '@angular/platform-browser';

@Component({
  selector: 'cm-app-certification',
  template: `<div cmAppScrollBar></div>`,
})
class DummyComponent {}
describe('ScrollBarDirective', () => {
  let fixture: ComponentFixture<DummyComponent>;
  let component: DummyComponent;
  let ele: DebugElement;
  let directive: ScrollBarDirective;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DummyComponent],
      imports: [ScrollBarDirective],
    }).compileComponents();
    fixture = TestBed.createComponent(DummyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    ele = fixture.debugElement.query(By.directive(ScrollBarDirective));
  });

  it('should check if scroll is not present', fakeAsync(() => {
    directive = ele.injector.get(ScrollBarDirective);
    const clickEvent = new Event('click');
    ele.nativeElement.dispatchEvent(clickEvent);
    tick();
    expect(directive.isScrollEnabled).toBe(false);
  }));
});
