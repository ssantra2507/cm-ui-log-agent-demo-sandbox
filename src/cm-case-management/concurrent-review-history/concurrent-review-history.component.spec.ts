import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReviewHistoryComponent } from './concurrent-review-history.component';

describe('ConcurrentReviewHistoryComponent', () => {
  let component: ConcurrentReviewHistoryComponent;
  let fixture: ComponentFixture<ConcurrentReviewHistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConcurrentReviewHistoryComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ConcurrentReviewHistoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
