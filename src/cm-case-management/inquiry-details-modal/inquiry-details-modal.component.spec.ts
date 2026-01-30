import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InquiryDetailsModalComponent } from './inquiry-details-modal.component';

describe('InquiryDetailsModalComponent', () => {
  let component: InquiryDetailsModalComponent;
  let fixture: ComponentFixture<InquiryDetailsModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InquiryDetailsModalComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(InquiryDetailsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
