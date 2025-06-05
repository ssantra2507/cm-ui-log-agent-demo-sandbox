import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusStudyDashboardComponent } from './focus-study-dashboard.component';

describe('FocusStudyDashboardComponent', () => {
  let component: FocusStudyDashboardComponent;
  let fixture: ComponentFixture<FocusStudyDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FocusStudyDashboardComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(FocusStudyDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
