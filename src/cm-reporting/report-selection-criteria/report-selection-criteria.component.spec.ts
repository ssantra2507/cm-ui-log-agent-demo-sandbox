import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReportSelectionCriteriaComponent } from './report-selection-criteria.component';

describe('ReportSelectionCriteriaComponent', () => {
  let component: ReportSelectionCriteriaComponent;
  let fixture: ComponentFixture<ReportSelectionCriteriaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportSelectionCriteriaComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportSelectionCriteriaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should hide criteria when parameters input is empty', () => {
    expect(component.showSelectionCriteria()).toBeFalse();
    expect(component.buildPayload().parameters.length).toBe(0);
    expect(component.isValid()).toBeTrue();
  });
});
