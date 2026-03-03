import { TestBed, waitForAsync } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { NumericOnlyDirective } from './numeric-only.directive';
import { Component, ElementRef, NO_ERRORS_SCHEMA } from '@angular/core';

const mockElementRef: any = {
  nativeElement: {},
};
@Component({
  selector: 'app-test',
  template: '<input appNumbersOnly>',
})
class TestComponent {}
describe('NumbersOnlyDirective', () => {
  beforeEach(waitForAsync(() =>
    TestBed.configureTestingModule({
      imports: [],
      declarations: [TestComponent, NumericOnlyDirective],
      providers: [{ provide: ElementRef, useValue: mockElementRef }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents()));

  describe('NumericOnlyDirective', () => {
    it('should create an instance', () => {
      const directive = new NumericOnlyDirective(mockElementRef);
      expect(directive).toBeTruthy();
    });
  });
});
