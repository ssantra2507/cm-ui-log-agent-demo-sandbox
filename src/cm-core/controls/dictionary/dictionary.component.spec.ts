import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { TableModule } from 'primeng/table';
import { CustomTypeaheadDirective } from 'src/cm-core/directives/custom-typeahead.directive';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictFilter } from 'projects/cm-midas-api';
import { DictionaryComponent } from './dictionary.component';

xdescribe('DictionaryComponent', () => {
  let component: DictionaryComponent;
  let fixture: ComponentFixture<DictionaryComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        FormsModule,
        HttpClientTestingModule,
        TypeaheadModule.forRoot(),
        ModalModule.forRoot(),
        TableModule,
        RouterTestingModule.withRoutes([]),
        NgIdleKeepaliveModule.forRoot(),
      ],
      declarations: [DictionaryComponent, DictLookupComponent, CustomTypeaheadDirective],
      providers: [BsModalService, BsModalRef],
    })
    /*  .overrideModule(BrowserDynamicTestingModule, {
        set: {
          entryComponents: [DictLookupComponent],
        },
      })*/
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DictionaryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /* General Component Tests */
  it('disable', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
  });

  it('blur', () => {
    const e = new Event('blur');
    component.onBlur(e);
    expect(component).toBeTruthy();
  });

  it('focus', () => {
    const e = new Event('focus');
    component.onFocus(e);
    expect(component).toBeTruthy();
  });

  it('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  it('cmclass', () => {
    component.cmclass = 'timetest';
    expect(component.cmclass).toEqual('timetest');
  });

  it('autofocus', () => {
    component.autofocus = 'autofocus';
    expect(component.autofocus).toEqual('autofocus');
  });

  it('dictionary getter and setter test', () => {
    component.dictionary = '1';
    expect(component.dictionary).toEqual('1');
    component.dictionary = null;
    expect(component.dictionary).toBeNull();
  });

  it('filter Parameter getter and setter test', () => {
    component.filterParameter = '1';
    expect(component.filterParameter).toEqual('1');
    component.filterParameter = null;
    expect(component.filterParameter).toBeNull();
  });

  xit('value setter test', () => {
    component.value = { OID: 23, Name: 'Test', Code: '12' };
    expect(component.value).toEqual({ OID: 23, Name: 'Test', Code: '12' });
    component.value = { OID: 24, Name: 'Test2', Code: '123' };
    expect(component.value).toEqual({ OID: 24, Name: 'Test2', Code: '123' });
  });

  it('on Change', () => {
    const event = { OID: 23, Name: 'Test', Code: '12' };
    component.onChange(event);
    expect(component).toBeTruthy();
  });

  it('open Dictionary Search Screen', () => {
    component.value = { OID: 23, Name: 'seed', Code: '12' };
    component.filter = DictFilter.SecurityLevelCheckProduct;
    component.filterParameter = 'pa';
    component.openDictionarySearch();
    component.ngOnDestroy(); // close the search.
    expect(component).toBeTruthy();
  });

  it('onSelect', () => {
    const ev = { item: { OID: 23, Name: 'Test', Code: '12' } };
    component.onSelect(ev);
    component.onSelect({ item:{}});
    expect(component).toBeTruthy();
  });
});
