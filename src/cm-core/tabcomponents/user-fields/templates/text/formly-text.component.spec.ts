import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyTextComponent } from './formly-text.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';

xdescribe('TextComponent', () => {
  let component: FormlyTextComponent;
  let fixture: ComponentFixture<FormlyTextComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyTextComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyTextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
