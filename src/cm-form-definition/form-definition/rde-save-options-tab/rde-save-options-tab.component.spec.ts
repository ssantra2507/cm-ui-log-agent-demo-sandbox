import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RdeSaveOptionsTabComponent } from './rde-save-options-tab.component';

describe('RdeSaveOptionsTabComponent', () => {
  let component: RdeSaveOptionsTabComponent;
  let fixture: ComponentFixture<RdeSaveOptionsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RdeSaveOptionsTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RdeSaveOptionsTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
