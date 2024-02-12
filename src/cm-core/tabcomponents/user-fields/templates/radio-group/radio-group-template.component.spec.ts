import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { RadioGroupTemplateComponent } from './radio-group-template.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('RadioGroupTemplateComponent', () => {
  let component: RadioGroupTemplateComponent;
  let fixture: ComponentFixture<RadioGroupTemplateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RadioGroupTemplateComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RadioGroupTemplateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
