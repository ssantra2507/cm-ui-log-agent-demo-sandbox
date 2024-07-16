import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormlyCheckboxComponent } from './formly-checkbox.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('FormlyCheckboxComponent', () => {
  let component: FormlyCheckboxComponent;
  let fixture: ComponentFixture<FormlyCheckboxComponent>;

  beforeEach(async() => {
    await TestBed.configureTestingModule({
      declarations: [FormlyCheckboxComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCheckboxComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
