import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TextareaCharacterCountComponent } from './textarea-character-count.component';

describe('TextareaCharacterCountComponent', () => {
  let component: TextareaCharacterCountComponent;
  let fixture: ComponentFixture<TextareaCharacterCountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ TextareaCharacterCountComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TextareaCharacterCountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
