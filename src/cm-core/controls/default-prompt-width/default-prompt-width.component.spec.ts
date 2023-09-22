import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DefaultPromptWidthComponent } from './default-prompt-width.component';

describe('DefaultPromptWidthComponent', () => {
  let component: DefaultPromptWidthComponent;
  let fixture: ComponentFixture<DefaultPromptWidthComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DefaultPromptWidthComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DefaultPromptWidthComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
