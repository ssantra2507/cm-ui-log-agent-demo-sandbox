import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { TextComponent } from './text/text.component';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

xdescribe('UIControlComponent', () => {
  let component: TextComponent; //use text component, as need concreate class with template
  let fixture: ComponentFixture<TextComponent>;

  beforeEach(async() => {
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

  /* General Component Tests */
  it('disable', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBeTruthy();
    component.setDisabledState(false);
    expect(component.disabled).toBeFalsy();
  });

  it('clear', () => {
    component.value = '10:23 AM';
    component.clear();
    expect(component.value).toEqual('');
  });

  it('registerOnTouched', () => {
    const f = () => {};
    component.registerOnTouched(f);
    expect(component.onTouchedFn).toBeDefined();
  });

  it('writeValue', () => {
    component.writeValue('10:23 AM');
    expect(component.value).toEqual('10:23 AM');
  });

  it('registerOnChange', () => {
    const f = () => {};
    component.registerOnChange(f);
    expect(component.onChangeFn).toBeDefined();
  });

  it('readonly', () => {
    component.readonly = true;
    expect(component.readonly).toBeTruthy();
    component.readonly = false;
    expect(component.readonly).toBeFalsy();
  });

  it('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  it('id', () => {
    component.id = 'timetest';
    expect(component.id).toEqual('timetest');
  });

  it('cmclass', () => {
    component.cmclass = 'timetest';
    expect(component.cmclass).toEqual('timetest');
  });

  it('placeholder', () => {
    component.placeholder = 'Enter Time';
    expect(component.placeholder).toEqual('Enter Time');
  });

  it('autofocus', () => {
    component.autofocus = 'true';
    expect(component.autofocus).toEqual('true');
    component.autofocus = 'false';
    expect(component.autofocus).toEqual('false');
  });

  it('afterViewInit', () => {
    component.autofocus = 'true';
    component.ngAfterViewInit();
    expect(component.value).toBeNull();
  });
});
