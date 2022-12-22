import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PromptTabComponent } from './prompt-tab.component';

describe('PromptTabComponent', () => {
  let component: PromptTabComponent;
  let fixture: ComponentFixture<PromptTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PromptTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PromptTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
