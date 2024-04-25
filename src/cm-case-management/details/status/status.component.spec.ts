import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatusComponent } from './status.component';
import { FormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('StatusComponent', () => {
  let component: StatusComponent;
  let fixture: ComponentFixture<StatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusComponent],
      providers: [CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(StatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize in ngOnInit', () => {
    component.ngOnInit();
    expect(component.maxlength).toBe(600);
  });
  it('should create a reactive form with pendingreason control', () => {
    const form = component.getReactiveForm();
    expect(form.get('pendingreason')).toBeTruthy();
  });
  it('should set pending to true and Complete to false when status is true', () => {
    component.OnStateChange(true);
    expect(component.pending).toBe(true);
    expect(component.complete).toBe(false);
  });
  it('should set pending to false and Complete to true when status is false', () => {
    component.OnStateChange(false);
    expect(component.pending).toBe(false);
    expect(component.complete).toBe(true);
  });
  it('should call validationError', () => {
    component.validationError(component.theDetails.get('pendingreason'));
    spyOn(Utilities, 'validationError').and.callThrough();
  });
});
