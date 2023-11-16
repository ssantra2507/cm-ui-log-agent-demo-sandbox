import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyDateTimeComponent } from './date-time.component';

xdescribe('DateTimeComponent', () => {
  let component: FormlyDateTimeComponent;
  let fixture: ComponentFixture<FormlyDateTimeComponent>;

  beforeEach(async() => {
    await TestBed.configureTestingModule({
      declarations: [FormlyDateTimeComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyDateTimeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
