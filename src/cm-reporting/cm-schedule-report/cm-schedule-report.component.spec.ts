import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CmScheduleReportComponent } from './cm-schedule-report.component';

describe('CmScheduleReportComponent', () => {
  let component: CmScheduleReportComponent;
  let fixture: ComponentFixture<CmScheduleReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CmScheduleReportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CmScheduleReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
