import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormlyDateComponent } from './date.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('FormlyDateComponent', () => {
  let component: FormlyDateComponent;
  let fixture: ComponentFixture<FormlyDateComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyDateComponent],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyDateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
