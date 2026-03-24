import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { DictionaryLocalComponent } from './dictionarylocal.component';

xdescribe('DictionaryLocalComponent', () => {
  let component: DictionaryLocalComponent;
  let fixture: ComponentFixture<DictionaryLocalComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [FormsModule, HttpClientTestingModule, TypeaheadModule.forRoot()],
      declarations: [DictionaryLocalComponent],
      providers: [BsModalService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DictionaryLocalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  /* General Component Tests */
  xit('disable', () => {
    component.setDisabledState(true);
    expect(component.disabled).toBeTruthy();
  });

  xit('blur', () => {
    component.onBlur();
    expect(component).toBeTruthy();
  });

  xit('focus', () => {
    const e = new Event('focus');
    component.onFocus(e);
    expect(component).toBeTruthy();
  });
  xit('registerOnTouched', () => {
    const f = () => {};
    component.registerOnTouched(f);
    expect(component).toBeTruthy();
  });

  xit('registerOnChange', () => {
    const f = () => {};
    component.registerOnChange(f);
    expect(component).toBeTruthy();
  });

  xit('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  xit('cmclass', () => {
    component.cmclass = 'timetest';
    expect(component.cmclass).toEqual('timetest');
  });

  xit('autofocus', () => {
    component.autofocus = 'true';
    expect(component.autofocus).toEqual('true');
  });
});
