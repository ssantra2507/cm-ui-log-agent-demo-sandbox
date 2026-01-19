import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IndicatorLandingComponent } from './indicator-landing.component';

describe('IndicatorLandingComponent', () => {
  let component: IndicatorLandingComponent;
  let fixture: ComponentFixture<IndicatorLandingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndicatorLandingComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(IndicatorLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
