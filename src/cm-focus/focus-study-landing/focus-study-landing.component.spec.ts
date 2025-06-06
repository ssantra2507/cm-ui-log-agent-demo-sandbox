import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusStudyLandingComponent } from './focus-study-landing.component';

describe('FocusStudyLandingComponent', () => {
  let component: FocusStudyLandingComponent;
  let fixture: ComponentFixture<FocusStudyLandingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FocusStudyLandingComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FocusStudyLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
