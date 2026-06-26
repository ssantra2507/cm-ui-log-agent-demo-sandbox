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

  describe('onDocumentFunctionChange', () => {
    it('should set the function and clear selected episodes on a real change', () => {
      component.documentFunction.set('A');
      component.selectedEpisodes.set([{ patientName: 'P', patientOID: 1 }]);

      component.onDocumentFunctionChange('B');

      expect(component.documentFunction()).toBe('B');
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should ignore a no-op emit of the current value and keep selected episodes', () => {
      component.documentFunction.set('A');
      const episodes = [{ patientName: 'P', patientOID: 1 }];
      component.selectedEpisodes.set(episodes);

      component.onDocumentFunctionChange('A');

      expect(component.documentFunction()).toBe('A');
      expect(component.selectedEpisodes()).toBe(episodes);
    });
  });
});
