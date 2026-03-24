import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyHtmlComponent } from './formly-html.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('HtmlComponent', () => {
  let component: FormlyHtmlComponent;
  let fixture: ComponentFixture<FormlyHtmlComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyHtmlComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyHtmlComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
