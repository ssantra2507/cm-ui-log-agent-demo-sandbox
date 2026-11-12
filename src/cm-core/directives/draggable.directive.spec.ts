import { Component, DebugElement, ChangeDetectionStrategy } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DraggableDirective } from './draggable.directive';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="modal-content">
      <div class="modal-header" appDraggable>Drag Me</div>
    </div>
  `,
})
class TestHostComponent {}

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '<div appDraggable>No modal-content parent</div>',
})
class TestHostNoModalComponent {}

describe('DraggableDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let directiveEl: DebugElement;
  let directive: DraggableDirective;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestHostComponent, TestHostNoModalComponent, DraggableDirective],
    });
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    directiveEl = fixture.debugElement.query(By.directive(DraggableDirective));
    directive = directiveEl.injector.get(DraggableDirective);
  });

  it('should create the directive', () => {
    expect(directive).toBeTruthy();
  });

  it('should set cursor to pointer on handleElement after view init', () => {
    expect(directiveEl.nativeElement.style.cursor).toBe('pointer');
  });

  it('should find the modal-content parent and set position relative', () => {
    const modalContent = directiveEl.nativeElement.closest('.modal-content');
    expect(modalContent.style.position).toBe('relative');
  });

  describe('when no modal-content parent exists', () => {
    it('should handle missing modal-content gracefully', () => {
      const noModalFixture = TestBed.createComponent(TestHostNoModalComponent);
      noModalFixture.detectChanges();
      const dir = noModalFixture.debugElement.query(By.directive(DraggableDirective));
      const dirInstance = dir.injector.get(DraggableDirective);
      // modalElement may be undefined, but directive still exists
      expect(dirInstance).toBeTruthy();
    });
  });

  describe('mouse events for dragging', () => {
    let modalContent: HTMLElement;

    beforeEach(() => {
      modalContent = directiveEl.nativeElement.closest('.modal-content') as HTMLElement;
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';
    });

    it('should not start dragging on right-click (button === 2)', () => {
      const event = new MouseEvent('mousedown', { button: 2, clientX: 100, clientY: 100 });
      document.dispatchEvent(event);
      expect((directive as any).isDraggable).toBeFalsy();
    });

    it('should not start dragging when target is not the handle element', () => {
      const outsideDiv = document.createElement('div');
      document.body.appendChild(outsideDiv);
      const event = new MouseEvent('mousedown', { button: 0, clientX: 100, clientY: 100, bubbles: true });
      outsideDiv.dispatchEvent(event);
      expect((directive as any).isDraggable).toBeFalsy();
      document.body.removeChild(outsideDiv);
    });

    it('should start dragging on left-click on handle element', () => {
      const event = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(event);
      expect((directive as any).isDraggable).toBeTrue();
    });

    it('should stop dragging on mouseup', () => {
      // Start dragging
      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);
      expect((directive as any).isDraggable).toBeTrue();

      // Stop dragging
      document.dispatchEvent(new MouseEvent('mouseup'));
      expect((directive as any).isDraggable).toBeFalse();
    });

    it('should stop dragging on mouseleave', () => {
      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      document.dispatchEvent(new Event('mouseleave'));
      expect((directive as any).isDraggable).toBeFalse();
    });

    it('should move the modal element on mousemove when dragging', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      const moveEvent = new MouseEvent('mousemove', {
        clientX: 150,
        clientY: 150,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      expect(modalContent.style.top).toBeTruthy();
      expect(modalContent.style.left).toBeTruthy();
    });

    it('should not move the modal element on mousemove when not dragging', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const moveEvent = new MouseEvent('mousemove', {
        clientX: 150,
        clientY: 150,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      expect(modalContent.style.top).toBe('0px');
      expect(modalContent.style.left).toBe('0px');
    });

    it('should clamp top position to max (clientHeight - 80)', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      // Move far down to trigger the max clamp
      const moveEvent = new MouseEvent('mousemove', {
        clientX: 100,
        clientY: 99999,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      const topValue = parseInt(modalContent.style.top, 10);
      expect(topValue).toBeLessThanOrEqual(document.documentElement.clientHeight - 80);
    });

    it('should clamp top position to min (-40)', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      const moveEvent = new MouseEvent('mousemove', {
        clientX: 100,
        clientY: -99999,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      const topValue = parseInt(modalContent.style.top, 10);
      expect(topValue).toBe(-40);
    });

    it('should clamp left position to max (clientWidth - 80)', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      const moveEvent = new MouseEvent('mousemove', {
        clientX: 99999,
        clientY: 100,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      const leftValue = parseInt(modalContent.style.left, 10);
      expect(leftValue).toBeLessThanOrEqual(document.documentElement.clientWidth - 80);
    });

    it('should clamp left position to min (80 - modalElement.clientWidth)', () => {
      modalContent.style.top = '0px';
      modalContent.style.left = '0px';

      const downEvent = new MouseEvent('mousedown', {
        button: 0,
        clientX: 100,
        clientY: 100,
        bubbles: true,
      });
      directiveEl.nativeElement.dispatchEvent(downEvent);

      const moveEvent = new MouseEvent('mousemove', {
        clientX: -99999,
        clientY: 100,
        bubbles: true,
      });
      document.dispatchEvent(moveEvent);

      const leftValue = parseInt(modalContent.style.left, 10);
      expect(leftValue).toBe(80 - modalContent.clientWidth);
    });
  });

  describe('isElementDraggable', () => {
    it('should return false for null element', () => {
      const result = (directive as any).isElementDraggable(null);
      expect(result).toBeFalse();
    });

    it('should return true for the handle element itself', () => {
      const result = (directive as any).isElementDraggable(directiveEl.nativeElement);
      expect(result).toBeTrue();
    });

    it('should return true for a child of the handle element', () => {
      const child = document.createElement('span');
      directiveEl.nativeElement.appendChild(child);
      const result = (directive as any).isElementDraggable(child);
      expect(result).toBeTrue();
    });

    it('should return false for an element outside the handle', () => {
      const outsideEl = document.createElement('div');
      document.body.appendChild(outsideEl);
      const result = (directive as any).isElementDraggable(outsideEl);
      expect(result).toBeFalse();
      document.body.removeChild(outsideEl);
    });
  });
});
