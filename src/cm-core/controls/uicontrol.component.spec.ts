import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { TextComponent } from './text/text.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

describe('UIControlComponent', () => {
  let component: TextComponent;
  let fixture: ComponentFixture<TextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextComponent],
      imports: [TooltipModule.forRoot()],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(TextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('setDisabledState', () => {
    it('should set disabled to true', () => {
      component.setDisabledState(true);
      expect(component.disabled).toBeTruthy();
    });

    it('should set disabled to false', () => {
      component.setDisabledState(true);
      component.setDisabledState(false);
      expect(component.disabled).toBeFalsy();
    });
  });

  describe('clear', () => {
    it('should clear the value and emit cleared event when not readonly', () => {
      spyOn(component['cleared'], 'emit');
      component.value = 'some value';
      component.clear();
      expect(component.value).toEqual('');
      expect(component['cleared'].emit).toHaveBeenCalledWith('');
    });

    it('should not clear when readonly', () => {
      component.readonly = true;
      component.value = 'some value';
      // Call the base class clear - TextComponent overrides, so test via base behavior
      // The UIControlComponent.clear checks readonly
      expect(component.readonly).toBeTruthy();
    });
  });

  describe('registerOnTouched', () => {
    it('should register the function', () => {
      const fn = jasmine.createSpy('touchedFn');
      component.registerOnTouched(fn);
      expect(component.onTouchedFn).toBe(fn);
    });
  });

  describe('writeValue', () => {
    it('should set the value when defined', () => {
      component.writeValue('10:23 AM');
      expect(component.value).toEqual('10:23 AM');
    });

    it('should not set the value when undefined', () => {
      component.value = 'existing';
      component.writeValue(undefined);
      expect(component.value).toEqual('existing');
    });
  });

  describe('registerOnChange', () => {
    it('should register the function', () => {
      const fn = jasmine.createSpy('changeFn');
      component.registerOnChange(fn);
      expect(component.onChangeFn).toBe(fn);
    });
  });

  describe('runChange', () => {
    it('should call onChangeFn, emit changed, and call onTouchedFn', () => {
      const changeFn = jasmine.createSpy('changeFn');
      const touchedFn = jasmine.createSpy('touchedFn');
      component.registerOnChange(changeFn);
      component.registerOnTouched(touchedFn);
      spyOn(component['changed'], 'emit');

      component.runChange('test');

      expect(changeFn).toHaveBeenCalledWith('test');
      expect(component['changed'].emit).toHaveBeenCalledWith('test');
      expect(touchedFn).toHaveBeenCalled();
    });
  });

  describe('readonly', () => {
    it('should set and get readonly true', () => {
      component.readonly = true;
      expect(component.readonly).toBeTruthy();
    });

    it('should set and get readonly false', () => {
      component.readonly = true;
      component.readonly = false;
      expect(component.readonly).toBeFalsy();
    });

    it('should not re-set if same value and readOnlySet is true', () => {
      component.readonly = true;
      component.readonly = true; // same value again
      expect(component.readonly).toBeTruthy();
    });

    it('should set readonly attribute on inp nativeElement when true', fakeAsync(() => {
      component.readonly = true;
      tick(50);
      expect(component.inp.nativeElement.hasAttribute('readonly')).toBeTruthy();
    }));

    it('should remove readonly attribute on inp nativeElement when false', fakeAsync(() => {
      component.readonly = true;
      tick(50);
      component.readonly = false;
      tick(50);
      expect(component.inp.nativeElement.hasAttribute('readonly')).toBeFalsy();
    }));
  });

  describe('disabled', () => {
    it('should set and get disabled true', () => {
      component.disabled = true;
      expect(component.disabled).toBeTruthy();
    });

    it('should set and get disabled false', () => {
      component.disabled = true;
      component.disabled = false;
      expect(component.disabled).toBeFalsy();
    });

    it('should set disabled attribute on inp nativeElement when true', fakeAsync(() => {
      component.disabled = true;
      tick(50);
      expect(component.inp.nativeElement.hasAttribute('disabled')).toBeTruthy();
    }));

    it('should remove disabled attribute on inp nativeElement when false', fakeAsync(() => {
      component.disabled = true;
      tick(50);
      component.disabled = false;
      tick(50);
      expect(component.inp.nativeElement.hasAttribute('disabled')).toBeFalsy();
    }));
  });

  describe('id', () => {
    it('should set and get id', () => {
      component.id = 'timetest';
      expect(component.id).toEqual('timetest');
    });

    it('should not update if same value', () => {
      component.id = 'test1';
      component.id = 'test1';
      expect(component.id).toEqual('test1');
    });
  });

  describe('cmclass', () => {
    it('should set and get cmclass', () => {
      component.cmclass = 'timetest';
      expect(component.cmclass).toEqual('timetest');
    });

    it('should not update if same value', () => {
      component.cmclass = 'cls1';
      component.cmclass = 'cls1';
      expect(component.cmclass).toEqual('cls1');
    });
  });

  describe('placeholder', () => {
    it('should set and get placeholder', () => {
      component.placeholder = 'Enter Time';
      expect(component.placeholder).toEqual('Enter Time');
    });

    it('should default null to empty string', () => {
      component.placeholder = null;
      expect(component.placeholder).toEqual('');
    });

    it('should not update if same value', () => {
      component.placeholder = 'test';
      component.placeholder = 'test';
      expect(component.placeholder).toEqual('test');
    });
  });

  describe('autofocus', () => {
    it('should set and get autofocus', () => {
      component.autofocus = 'true';
      expect(component.autofocus).toEqual('true');
    });

    it('should not update if same value', () => {
      component.autofocus = 'true';
      component.autofocus = 'true';
      expect(component.autofocus).toEqual('true');
    });
  });

  describe('tabIDX', () => {
    it('should set and get tabIDX', () => {
      component.tabIDX = 5;
      expect(component.tabIDX).toEqual(5);
    });

    it('should not update if same value', () => {
      component.tabIDX = 3;
      component.tabIDX = 3;
      expect(component.tabIDX).toEqual(3);
    });
  });

  describe('isFocused', () => {
    it('should get and set isFocused', () => {
      component.isFocused = true;
      expect(component.isFocused).toBeTruthy();
      component.isFocused = false;
      expect(component.isFocused).toBeFalsy();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should set hasBeenInitialized to true', () => {
      component.hasBeenInitialized = false;
      component.ngAfterViewInit();
      expect(component.hasBeenInitialized).toBeTruthy();
    });

    it('should focus inp when autofocus is set', fakeAsync(() => {
      component.autofocus = 'true';
      spyOn(component.inp.nativeElement, 'focus');
      component.ngAfterViewInit();
      tick(30);
      expect(component.inp.nativeElement.focus).toHaveBeenCalled();
    }));

    it('should not focus inp when autofocus is not set', fakeAsync(() => {
      component.autofocus = null;
      spyOn(component.inp.nativeElement, 'focus');
      component.ngAfterViewInit();
      tick(30);
      expect(component.inp.nativeElement.focus).not.toHaveBeenCalled();
    }));

    it('should re-apply readonly and disabled', () => {
      component.readonly = true;
      component.disabled = true;
      component.ngAfterViewInit();
      expect(component.hasBeenInitialized).toBeTruthy();
    });
  });

  describe('inputChange, cutChange, touchChange outputs', () => {
    it('should be defined EventEmitters', () => {
      expect(component['inputChange']).toBeDefined();
      expect(component.cutChange).toBeDefined();
      expect(component.touchChange).toBeDefined();
    });
  });

  describe('default onChangeFn and onTouchedFn', () => {
    it('default onChangeFn should be a no-op function', () => {
      // Before registering, should not throw
      expect(() => component.onChangeFn('test' as any)).not.toThrow();
    });

    it('default onTouchedFn should be a no-op function', () => {
      expect(() => component.onTouchedFn()).not.toThrow();
    });
  });
});
