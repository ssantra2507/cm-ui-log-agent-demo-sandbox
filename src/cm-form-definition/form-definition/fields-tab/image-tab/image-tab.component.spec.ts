import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ImageTabComponent } from './image-tab.component';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('ImageTabComponent', () => {
  let component: ImageTabComponent;
  let fixture: ComponentFixture<ImageTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ImageTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ImageTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit without errors', () => {
    spyOn(component, 'ngOnInit').and.callThrough();
    component.ngOnInit();
    expect(component.ngOnInit).toHaveBeenCalled();
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PromptWidth: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
});
