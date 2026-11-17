import { TestBed, ComponentFixture } from '@angular/core/testing';
import { Component, ElementRef, NO_ERRORS_SCHEMA, Renderer2, ChangeDetectionStrategy } from '@angular/core';
import { OutSideClickDirective } from './hide-on-click-outside.directive';

@Component({
  selector: 'app-test',
  template: '<div appOutSideClick (appOutSideClickChange)="onOutsideClick()"></div>',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
class TestComponent {
  onOutsideClick(): void {}
}

describe('OutSideClickDirective', () => {
  let directive: OutSideClickDirective;
  let mockElementRef: ElementRef;
  let mockRenderer: jasmine.SpyObj<Renderer2>;
  let listenerCleanupSpy: jasmine.Spy;

  beforeEach(() => {
    const parentElement = document.createElement('div');
    const nativeElement = document.createElement('div');
    parentElement.appendChild(nativeElement);

    mockElementRef = { nativeElement } as ElementRef;
    listenerCleanupSpy = jasmine.createSpy('listenerCleanup');
    mockRenderer = jasmine.createSpyObj('Renderer2', ['listen']);
    mockRenderer.listen.and.returnValue(listenerCleanupSpy);

    directive = new OutSideClickDirective(mockElementRef, mockRenderer);
  });

  it('should be created', () => {
    expect(directive).toBeTruthy();
  });

  it('ngOnInit should register a document click listener via renderer', () => {
    directive.ngOnInit();

    expect(mockRenderer.listen).toHaveBeenCalledWith('document', 'click', directive.onDocumentClick);
  });

  it('onDocumentClick should emit when click target is outside parent element', () => {
    spyOn(directive.appOutSideClickChange, 'emit');

    const outsideElement = document.createElement('span');
    const event = { target: outsideElement } as unknown as Event;

    directive.onDocumentClick(event);

    expect(directive.appOutSideClickChange.emit).toHaveBeenCalled();
  });

  it('onDocumentClick should NOT emit when click target is inside parent element', () => {
    spyOn(directive.appOutSideClickChange, 'emit');

    const childElement = document.createElement('span');
    mockElementRef.nativeElement.parentElement.appendChild(childElement);
    const event = { target: childElement } as unknown as Event;

    directive.onDocumentClick(event);

    expect(directive.appOutSideClickChange.emit).not.toHaveBeenCalled();
  });

  it('onDocumentClick should handle missing nativeElement gracefully', () => {
    spyOn(directive.appOutSideClickChange, 'emit');
    (directive as any).element = { nativeElement: null };

    const event = { target: document.createElement('div') } as unknown as Event;
    directive.onDocumentClick(event);

    expect(directive.appOutSideClickChange.emit).toHaveBeenCalled();
  });

  it('onDocumentClick should handle missing parentElement gracefully', () => {
    spyOn(directive.appOutSideClickChange, 'emit');
    const orphanElement = document.createElement('div');
    (directive as any).element = { nativeElement: orphanElement };
    // orphanElement has no parent
    Object.defineProperty(orphanElement, 'parentElement', { value: null });

    const event = { target: document.createElement('div') } as unknown as Event;
    directive.onDocumentClick(event);

    expect(directive.appOutSideClickChange.emit).toHaveBeenCalled();
  });

  it('ngOnDestroy should call the listener cleanup function', () => {
    directive.ngOnInit();

    directive.ngOnDestroy();

    expect(listenerCleanupSpy).toHaveBeenCalled();
  });

  it('ngOnDestroy should do nothing if listener is undefined', () => {
    directive.ngOnDestroy();

    expect(listenerCleanupSpy).not.toHaveBeenCalled();
  });

  describe('with TestBed host component', () => {
    let fixture: ComponentFixture<TestComponent>;

    beforeEach(() => {
      TestBed.configureTestingModule({
        declarations: [TestComponent],
        imports: [OutSideClickDirective],
        schemas: [NO_ERRORS_SCHEMA],
      });

      fixture = TestBed.createComponent(TestComponent);
      fixture.detectChanges();
    });

    it('should create the test component with the directive', () => {
      expect(fixture.componentInstance).toBeTruthy();
    });
  });
});
