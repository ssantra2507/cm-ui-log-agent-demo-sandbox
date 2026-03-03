import { Directive, ElementRef, HostListener, AfterViewInit } from '@angular/core';

/** Draggable directive allows an element to be dragged for positioning changes. */
@Directive({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: '[appDraggable]',
})

/** Draggable directive allows an element to be dragged for positioning changes. */
export class DraggableDirective implements AfterViewInit {
  /** modalElement is a pointer to the element being moved. */
  private modalElement: HTMLElement;
  /** topStart is the top starting location in px according to the browser */
  private topStart: number;
  /** leftStart is the left starting location in px according to the browser */
  private leftStart: number;
  /** isDraggable is a boolean indicating if the control is currently being dragged. */
  private isDraggable: boolean;
  /** handleElement is the element being used as the grab handle for moving the dialog. */
  private handleElement: HTMLElement;

  /** constructor for the draggable directive
   * @param element is the element which has the draggable directive on it.
   */
  constructor(public element: ElementRef) {}

  /** after the view is initialized this runs and sets the object properties for the draggable directive */
  ngAfterViewInit() {
    let element = this.element.nativeElement;

    // only make the modal header draggable
    this.handleElement = this.element.nativeElement;

    // change cursor on the header
    if (this.handleElement) {
      this.handleElement.style.cursor = 'pointer';
    }

    // get the modal parent container element: that's the element we're going to move around; must have the modal-content class..
    for (let level = 8; level > 0; level--) {
      if (element) {
        element = element.parentNode;
        if (element) {
          if (element.classList) {
            if (element.classList.contains('modal-content') === true) {
              break;
            }
          }
        }
      }
    }

    if (element) {
      this.modalElement = element;
      this.modalElement.style.position = 'relative';
    }
  }

  private isElementDraggable(clickElement: HTMLElement): boolean {
    // eslint-disable-next-line no-constant-condition
    while (1 > 0) {
      if (clickElement === this.handleElement) {
        return true;
      }
      if (!clickElement) {
        return false;
      }
      clickElement = clickElement.parentElement;
    }
  }

  /** host listener for mouse down event on the draggable element - starts the drag event */
  @HostListener('document:mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    if (event.button === 2 || !this.isElementDraggable(event.target as HTMLElement)) {
      return; // prevents right click drag
    }
    // enable dragging
    this.isDraggable = true;

    // store original position
    this.topStart = event.clientY - Number(this.modalElement.style.top.replace('px', ''));
    this.leftStart = event.clientX - Number(this.modalElement.style.left.replace('px', ''));
    event.preventDefault();
  }

  /** host listener for the mouse up element - stops the drag event */
  @HostListener('document:mouseup')
  onMouseUp() {
    this.isDraggable = false;
  }

  /** host listener for the mouse move event - stops the event and sets element's top and left settings */
  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    if (this.isDraggable) {
      // on moving the mouse, reposition the modal
      let tTop = event.clientY - this.topStart;
      if (tTop > document.documentElement.clientHeight - 80) {
        tTop = document.documentElement.clientHeight - 80;
      }
      if (tTop < -40) {
        tTop = -40;
      }
      this.modalElement.style.top = tTop + 'px';

      let tLeft = event.clientX - this.leftStart;
      if (tLeft > document.documentElement.clientWidth - 80) {
        tLeft = document.documentElement.clientWidth - 80;
      }
      if (tLeft < 80 - this.modalElement.clientWidth) {
        tLeft = 80 - this.modalElement.clientWidth;
      }
      this.modalElement.style.left = tLeft + 'px';
    }
  }

  /** host listener for the mouse leave event - event sets the draggable state to off */
  @HostListener('document:mouseleave')
  onMouseLeave() {
    this.isDraggable = false;
  }
}
