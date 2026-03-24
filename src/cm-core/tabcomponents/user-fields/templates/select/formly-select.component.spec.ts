import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlySelectComponent } from './formly-select.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('FormlySelectComponent', () => {
  let component: FormlySelectComponent;
  let fixture: ComponentFixture<FormlySelectComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlySelectComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlySelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
