import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { StandardReportTabComponent } from './standard-report-tab.component';
import { ReportService } from 'src/cm-services/reporting/report.service';
import { of } from 'rxjs';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

const mockReports = [
  { key: '1', text: 'Monthly Case Summary' },
  { key: '2', text: 'Quarterly Risk Report' },
];

describe('StandardReportTabComponent', () => {
  let component: StandardReportTabComponent;
  let fixture: ComponentFixture<StandardReportTabComponent>;
  let reportServiceSpy: jasmine.SpyObj<ReportService>;

  beforeEach(async () => {
    reportServiceSpy = jasmine.createSpyObj('ReportService', ['getStandardReportList']);
    reportServiceSpy.getStandardReportList.and.returnValue(of(mockReports));

    await TestBed.configureTestingModule({
      imports: [StandardReportTabComponent],
      providers: [{ provide: ReportService, useValue: reportServiceSpy }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(StandardReportTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call getStandardReportList on init', () => {
    expect(reportServiceSpy.getStandardReportList).toHaveBeenCalledTimes(1);
  });

  it('should populate standardReportList signal', fakeAsync(() => {
    tick(300);
    expect(component.standardReportList().length).toBe(2);
    expect(component.standardReportList()[0].text).toBe('Monthly Case Summary');
  }));

  it('should start with no selected report', () => {
    expect(component.selectedReport()).toBeNull();
  });

  it('should update selectedReport on selection', () => {
    component.onReportSelect('1');
    expect(component.selectedReport()).toBe('1');
  });
});
