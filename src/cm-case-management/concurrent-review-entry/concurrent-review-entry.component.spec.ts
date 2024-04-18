import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConcurrentReviewEntryComponent } from './concurrent-review-entry.component';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConcurrentReviewEntryComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
