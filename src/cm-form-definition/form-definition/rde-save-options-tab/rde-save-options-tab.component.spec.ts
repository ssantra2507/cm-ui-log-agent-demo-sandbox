import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SaveOptionsTabComponent } from './rde-save-options-tab.component';

describe('SaveOptionsTabComponent', () => {
  let component: SaveOptionsTabComponent;
  let fixture: ComponentFixture<SaveOptionsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SaveOptionsTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SaveOptionsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
