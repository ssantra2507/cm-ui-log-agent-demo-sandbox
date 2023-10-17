import { TestBed, async } from '@angular/core/testing';
import { NumericOnlyDirective } from './numeric-only.directive';
import { Component, ElementRef, NO_ERRORS_SCHEMA } from '@angular/core';

const mockElementRef: any = {
  nativeElement: {  }
};

beforeEach(async(() => TestBed.configureTestingModule({
  imports: [ ],
  declarations: [ Component ],
  providers: [
    { provide: ElementRef, useValue: mockElementRef }
  ],
  schemas: [ NO_ERRORS_SCHEMA ]
}).compileComponents()));

describe('NumericOnlyDirective', () => {
  it('should create an instance', () => {
    const directive = new NumericOnlyDirective(mockElementRef);
    expect(directive).toBeTruthy();
  });
});
