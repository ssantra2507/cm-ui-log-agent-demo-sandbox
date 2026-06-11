import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventEmitter } from '@angular/core';
import { FooterComponent } from './footer.component';
import { DashboardService } from 'src/cm-services/app/dashboard.service';

describe('FooterComponent', () => {
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;
  let dashboardService: jasmine.SpyObj<DashboardService>;

  beforeEach(async () => {
    // Create spy object for DashboardService
    const dashboardSpy = jasmine.createSpyObj(
      'DashboardService',
      ['saveDashboard', 'loadDashboard'],
      {
        isDashboardDirty: false,
        isReadOnly: false,
        selectedDashboard: {
          ID: 1,
          Name: 'Test Dashboard',
          Title: 'Test Description',
          Widgets: [],
        },
      }
    );

    await TestBed.configureTestingModule({
      imports: [FooterComponent],
      providers: [{ provide: DashboardService, useValue: dashboardSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    dashboardService = TestBed.inject(DashboardService) as jasmine.SpyObj<DashboardService>;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('saveForm', () => {
    it('should emit saveCallback with true when action is true', (done) => {
      component.saveCallback.subscribe((action: Boolean) => {
        expect(action).toBe(true);
        done();
      });

      component.saveForm(true);
    });

    it('should emit saveCallback with false when action is false', (done) => {
      component.saveCallback.subscribe((action: Boolean) => {
        expect(action).toBe(false);
        done();
      });

      component.saveForm(false);
    });

    it('should emit saveCallback event when called', () => {
      spyOn(component.saveCallback, 'emit');

      component.saveForm(true);

      expect(component.saveCallback.emit).toHaveBeenCalledWith(true);
      expect(component.saveCallback.emit).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancelForm', () => {
    it('should emit cancelCallback when called', (done) => {
      component.cancelCallback.subscribe(() => {
        expect(true).toBe(true); // Verify subscription was triggered
        done();
      });

      component.cancelForm();
    });

    it('should emit cancelCallback event', () => {
      spyOn(component.cancelCallback, 'emit');

      component.cancelForm();

      expect(component.cancelCallback.emit).toHaveBeenCalled();
      expect(component.cancelCallback.emit).toHaveBeenCalledTimes(1);
    });
  });

  describe('dashboardService integration', () => {
    it('should have access to dashboardService', () => {
      expect(component.dashboardService).toBeTruthy();
      expect(component.dashboardService).toBe(dashboardService);
    });

    it('should access isDashboardDirty property from dashboardService', () => {
      expect(component.dashboardService.isDashboardDirty).toBeDefined();
      expect(component.dashboardService.isDashboardDirty).toBe(false);
    });

    it('should access isReadOnly property from dashboardService', () => {
      expect(component.dashboardService.isReadOnly).toBeDefined();
      expect(component.dashboardService.isReadOnly).toBe(false);
    });
  });

  describe('EventEmitters', () => {
    it('should have saveCallback EventEmitter defined', () => {
      expect(component.saveCallback).toBeDefined();
      expect(component.saveCallback instanceof EventEmitter).toBe(true);
    });

    it('should have cancelCallback EventEmitter defined', () => {
      expect(component.cancelCallback).toBeDefined();
      expect(component.cancelCallback instanceof EventEmitter).toBe(true);
    });
  });
});
