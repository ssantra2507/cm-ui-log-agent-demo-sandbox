import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TextTabComponent } from './text-tab.component';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/app/cm-core/classes/utilities';

describe('TextTabComponent', () => {
  let component: TextTabComponent;
  let fixture: ComponentFixture<TextTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [TextTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TextTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      DefaultAreaCode: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
});
