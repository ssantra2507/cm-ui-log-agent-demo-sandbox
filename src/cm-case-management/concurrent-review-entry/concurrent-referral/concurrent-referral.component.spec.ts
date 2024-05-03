import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReferralComponent } from './concurrent-referral.component';

describe('ConcurrentReferralComponent', () => {
  let component: ConcurrentReferralComponent;
  let fixture: ComponentFixture<ConcurrentReferralComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConcurrentReferralComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ConcurrentReferralComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
