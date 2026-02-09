import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatordetailsComponent } from './indicatordetails.component';
import { of } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';

describe('IndicatordetailsComponent', () => {
  let component: IndicatordetailsComponent;
  let fixture: ComponentFixture<IndicatordetailsComponent>;
  let dashboardServiceApiSpy: jasmine.SpyObj<DashboardServiceAPI>;
  let modalRefSpy: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    dashboardServiceApiSpy = jasmine.createSpyObj('DashboardServiceAPI', ['getIndicatorGraph']);
    modalRefSpy = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      declarations: [IndicatordetailsComponent],
      providers: [
        { provide: DashboardServiceAPI, useValue: dashboardServiceApiSpy },
        { provide: BsModalRef, useValue: modalRefSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatordetailsComponent);
    component = fixture.componentInstance;
    component.oid = 123; // set a test oid
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call getIndicatorGraph on init and set indicatorDetails', () => {
    const mockResponse = { QualifyingConditions: ['Condition1', 'Condition2'] };
    (dashboardServiceApiSpy.getIndicatorGraph as any).and.returnValue(of(mockResponse));

    component.ngOnInit();

    expect(component.indicatorDetails).toEqual(mockResponse);
    expect(component.indicatorQualifyingDetails as any).toEqual(['Condition1', 'Condition2']);
  });

  it('should set indicatorQualifyingDetails to empty array if QualifyingConditions is missing', () => {
    const mockResponse: any = {};
    dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(mockResponse));

    dashboardServiceApiSpy.getIndicatorGraph.and.returnValue(of(mockResponse));

    component.ngOnInit();

    expect(component.indicatorQualifyingDetails).toEqual([]);
  });

  it('should hide modal on close', () => {
    component.close();
    expect(modalRefSpy.hide).toHaveBeenCalled();
  });

  it('should call close on destroy', () => {
    spyOn(component, 'close');
    component.ngOnDestroy();
    expect(component.close).toHaveBeenCalled();
  });
});
