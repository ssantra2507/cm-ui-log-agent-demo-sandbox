import { Component, ViewChild, ChangeDetectionStrategy, computed, signal } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { TypeaheadModule, TypeaheadDirective } from 'ngx-bootstrap/typeahead';
import { CustomTypeaheadDirective } from './custom-typeahead.directive';
import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA } from '@angular/core';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<input [(ngModel)]="selected"
                    [customTypeahead]="items"
                    [adaptivePosition]="true"
                    [typeaheadSearchFields]="['name','code']"
                    typeaheadOptionField="name">`,
})
class TestHostComponent {
  selected = '';
  items = [{ name: 'Alpha', code: 'A' }, { name: 'Beta', code: 'B' }];
  @ViewChild(CustomTypeaheadDirective) directive: CustomTypeaheadDirective;
}

describe('CustomTypeaheadDirective', () => {

  describe('via TestBed host component', () => {
    let fixture: ComponentFixture<TestHostComponent>;
    let component: TestHostComponent;
    let directive: CustomTypeaheadDirective;

    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [FormsModule, TypeaheadModule],
        declarations: [TestHostComponent, CustomTypeaheadDirective],
        schemas: [NO_ERRORS_SCHEMA],
      });

      fixture = TestBed.createComponent(TestHostComponent);
      fixture.detectChanges();
      component = fixture.componentInstance;
      directive = component.directive;
    });

    it('should create the directive', () => {
      expect(directive).toBeTruthy();
    });

    it('should read adaptivePosition from its binding (the dictionary templates bind it to true)', () => {
      expect(directive.adaptivePosition()).toBeTrue();
    });

    it('should feed customTypeahead to the base directive as its typeahead source', () => {
      expect(directive.typeahead()).toEqual(component.items as any);
    });

    it('should initialize typeaheadSearchFields', () => {
      expect(directive.typeaheadSearchFields).toEqual(['name', 'code']);
    });
  });

  describe('class method tests', () => {
    let directive: CustomTypeaheadDirective;
    const setInput = (name: string, value: unknown) => ((directive as any)[name] = signal(value));

    beforeEach(() => {
      directive = Object.create(CustomTypeaheadDirective.prototype);
      directive.customTypeahead = [];
      directive.typeaheadSearchFields = [];
      // Object.create skips field initialisers; stub the signal-based members (ngx-bootstrap 22 inputs are signals).
      const source = signal<unknown>([]);
      (directive as any).customTypeaheadSource = source;
      (directive as any).typeahead = computed(() => source());
      setInput('typeaheadLatinize', true);
      setInput('adaptivePosition', false);
      (directive as any)._matches = null;
      setInput('container', null);
    });

    describe('ngOnChanges', () => {
      it('should set typeahead from customTypeahead changes', () => {
        const newData = [{ id: 1, name: 'test' }];
        const changes: SimpleChanges = {
          customTypeahead: new SimpleChange(null, newData, false),
        };

        directive.ngOnChanges(changes);

        expect(directive.typeahead()).toEqual(newData as any);
      });

      it('should set typeahead to empty array when currentValue is null', () => {
        const changes: SimpleChanges = {
          customTypeahead: new SimpleChange([{ id: 1 }], null, false),
        };

        directive.ngOnChanges(changes);

        expect(directive.typeahead()).toEqual([] as any);
      });

      it('should not modify typeahead for unrelated changes', () => {
        (directive as any).customTypeaheadSource.set([{ id: 99 }]);
        const changes: SimpleChanges = {
          someOtherInput: new SimpleChange(null, 'value', false),
        };

        directive.ngOnChanges(changes);

        expect(directive.typeahead()).toEqual([{ id: 99 }] as any);
      });
    });

    describe('onBlur', () => {
      it('should call super.onBlur when container is defined', () => {
        spyOn(TypeaheadDirective.prototype, 'onBlur').and.stub();
        setInput('container', {});

        directive.onBlur();

        expect(TypeaheadDirective.prototype.onBlur).toHaveBeenCalled();
      });

      it('should call super.onBlur when _matches is defined', () => {
        spyOn(TypeaheadDirective.prototype, 'onBlur').and.stub();
        (directive as any)._matches = [];

        directive.onBlur();

        expect(TypeaheadDirective.prototype.onBlur).toHaveBeenCalled();
      });

      it('should not call super.onBlur when both container and _matches are falsy', () => {
        spyOn(TypeaheadDirective.prototype, 'onBlur').and.stub();
        setInput('container', null);
        (directive as any)._matches = null;

        directive.onBlur();

        expect(TypeaheadDirective.prototype.onBlur).not.toHaveBeenCalled();
      });
    });

    describe('normalizeOption', () => {
      it('should normalize option using typeaheadSearchFields', () => {
        directive.typeaheadSearchFields = ['name', 'code'];
        setInput('typeaheadLatinize', false);

        const option = { name: 'Test Name', code: 'TN', id: 1 };
        const result = directive.normalizeOption(option);

        expect(result).toBe('test name tn');
      });

      it('should use all keys when typeaheadSearchFields is null', () => {
        directive.typeaheadSearchFields = null;

        const option = { name: 'Test', code: 'T' };
        const result = directive.normalizeOption(option);

        expect(result).toContain('test');
        expect(result).toContain('t');
      });

      it('should latinize values when typeaheadLatinize is true', () => {
        directive.typeaheadSearchFields = ['name'];
        setInput('typeaheadLatinize', true);

        const option = { name: 'cafe' };
        const result = directive.normalizeOption(option);

        expect(result).toBe('cafe');
      });

      it('should handle empty search fields array', () => {
        directive.typeaheadSearchFields = [];

        const option = { name: 'Test' };
        const result = directive.normalizeOption(option);

        expect(result).toBe('');
      });

      it('should handle option with undefined field value', () => {
        directive.typeaheadSearchFields = ['name', 'missing'];
        setInput('typeaheadLatinize', false);

        const option = { name: 'Test' };
        const result = directive.normalizeOption(option);

        expect(typeof result).toBe('string');
      });
    });
  });
});
