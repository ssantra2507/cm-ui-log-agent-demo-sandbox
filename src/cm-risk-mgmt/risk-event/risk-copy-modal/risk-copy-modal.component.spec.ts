import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RiskCopyModalComponent } from './risk-copy-modal.component';

describe('RiskCopyModalComponent', () => {
  let component: RiskCopyModalComponent;
  let fixture: ComponentFixture<RiskCopyModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RiskCopyModalComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(RiskCopyModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
