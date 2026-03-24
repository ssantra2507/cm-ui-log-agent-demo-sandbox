import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { DateTimeWrapperComponent } from './date-time-wrapper.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('HorizontalWrapperComponent', () => {
  let component: DateTimeWrapperComponent;
  let fixture: ComponentFixture<DateTimeWrapperComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DateTimeWrapperComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DateTimeWrapperComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
