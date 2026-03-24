import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyTimePickerComponent } from './formly-time-picker.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('FormlyTimePickerComponent', () => {
  let component: FormlyTimePickerComponent;
  let fixture: ComponentFixture<FormlyTimePickerComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyTimePickerComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTimePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
