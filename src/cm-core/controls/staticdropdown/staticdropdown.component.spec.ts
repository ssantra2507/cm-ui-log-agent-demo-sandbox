import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StaticdropdownComponent } from './staticdropdown.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('StaticdropdownComponent', () => {
  let component: StaticdropdownComponent;
  let fixture: ComponentFixture<StaticdropdownComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [StaticdropdownComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(StaticdropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Input properties', () => {
    it('should accept Id input', () => {
      component.Id = 'dropdown1';
      expect(component.Id).toEqual('dropdown1');
    });

    it('should accept className input', () => {
      component.className = 'custom-class';
      expect(component.className).toEqual('custom-class');
    });

    it('should accept labelName input', () => {
      component.labelName = 'Select Option';
      expect(component.labelName).toEqual('Select Option');
    });

    it('should accept optionList input', () => {
      const options = [['a', 'b'], ['c', 'd']] as any;
      component.optionList = options;
      expect(component.optionList).toEqual(options);
    });

    it('should accept value input as string', () => {
      component.value = 'option1';
      expect(component.value).toEqual('option1');
    });

    it('should accept value input as number', () => {
      component.value = 42;
      expect(component.value).toEqual(42);
    });

    it('should have default Isdisabled as false', () => {
      expect(component.Isdisabled).toBeFalsy();
    });

    it('should accept Isdisabled input', () => {
      component.Isdisabled = true;
      expect(component.Isdisabled).toBeTruthy();
    });

    it('should have default readonly as false', () => {
      expect(component.readonly).toBeFalsy();
    });

    it('should accept readonly input', () => {
      component.readonly = true;
      expect(component.readonly).toBeTruthy();
    });

    it('should have default showClear as false', () => {
      expect(component.showClear).toBeFalsy();
    });

    it('should accept showClear input', () => {
      component.showClear = true;
      expect(component.showClear).toBeTruthy();
    });

    it('should have default searchable as false', () => {
      expect(component.searchable).toBeFalsy();
    });

    it('should accept searchable input', () => {
      component.searchable = true;
      expect(component.searchable).toBeTruthy();
    });

    it('should have default required as false', () => {
      expect(component.required).toBeFalsy();
    });

    it('should accept required input', () => {
      component.required = true;
      expect(component.required).toBeTruthy();
    });

    it('should accept errorMessage input', () => {
      component.errorMessage = 'This field is required';
      expect(component.errorMessage).toEqual('This field is required');
    });

    it('should accept an empty errorMessage', () => {
      component.errorMessage = '';
      expect(component.errorMessage).toEqual('');
    });
  });

  describe('onselectdropdownOption', () => {
    it('should emit dropdownValueChanged event with the event', () => {
      spyOn(component.dropdownValueChanged, 'emit');
      const mockEvent = { detail: { value: 'test' } };
      component.onselectdropdownOption(mockEvent);
      expect(component.dropdownValueChanged.emit).toHaveBeenCalledWith(mockEvent);
    });

    it('should emit dropdownValueChanged event with null', () => {
      spyOn(component.dropdownValueChanged, 'emit');
      component.onselectdropdownOption(null);
      expect(component.dropdownValueChanged.emit).toHaveBeenCalledWith(null);
    });
  });

  // AB#1808881 — `forceValue` must write straight onto the native `sympl-dropdown` element, not just the
  // component's own `@Input() value`, since a normal `[value]` re-binding can be a no-op from Angular's
  // own change-detection diffing when the logical value hasn't changed (see the method's doc comment).
  describe('forceValue', () => {
    it('should update the value input', () => {
      component.forceValue('option2');
      expect(component.value).toEqual('option2');
    });

    it('should write the value directly onto the native sympl-dropdown element', () => {
      component.forceValue('option2');
      const dropdownEl: HTMLElement & { value: unknown } = fixture.nativeElement.querySelector('sympl-dropdown');
      expect(dropdownEl.value).toEqual('option2');
    });
  });
});
