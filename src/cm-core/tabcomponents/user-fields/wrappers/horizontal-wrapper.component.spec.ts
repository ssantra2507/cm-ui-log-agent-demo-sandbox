import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { HorizontalWrapperComponent } from './horizontal-wrapper.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('HorizontalWrapperComponent', () => {
  let component: HorizontalWrapperComponent;
  let fixture: ComponentFixture<HorizontalWrapperComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [HorizontalWrapperComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HorizontalWrapperComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
