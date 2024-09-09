import { fakeAsync, tick } from '@angular/core/testing';
import { SelectFirstInvalidDirective } from './select-first-invalid.directive';
import { Injectable } from '@angular/core';

@Injectable()
export class MockElementRef {
  nativeElement: {
    querySelector: () => {
      someOtherProperty: '',
      focus: () => {}
    }
  }  
}

describe('SelectFirstInvalidDirective', () => {

  it('should create an instance', fakeAsync(() => {
    const elemRef = new MockElementRef()
    const directive = new SelectFirstInvalidDirective(elemRef);
    const eventSPy = spyOn(directive.appSelectFirstInvalidChange, 'emit').and.callThrough();
    expect(directive).toBeTruthy();
    directive.appSelectFirstInvalid = true
    directive.ngOnChanges();
    tick();
    expect(eventSPy).toHaveBeenCalledWith(false);
  }));
});
