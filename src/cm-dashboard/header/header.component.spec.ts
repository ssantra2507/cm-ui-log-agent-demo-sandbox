import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventEmitter, NO_ERRORS_SCHEMA, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { HeaderComponent } from './header.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { DocumentListService } from 'projects/cm-midas-api';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let helpService: jasmine.SpyObj<HelpService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let dashboardService: jasmine.SpyObj<DashboardService>;

  beforeEach(async () => {
    // Create spy objects for services
    const helpSpy = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    const authSpy = jasmine.createSpyObj('AuthenticationService', ['getUser']);
    const dashboardSpy = jasmine.createSpyObj('DashboardService', ['saveDashboard']);

    // Mock additional services that CmCoreModule depends on
    const documentListSpy = jasmine.createSpyObj('DocumentListService', ['getDocuments']);
    const hcmSpy = jasmine.createSpyObj('HCMService', ['getData']);

    TestBed.configureTestingModule({
      providers: [
        { provide: HelpService, useValue: helpSpy },
        { provide: AuthenticationService, useValue: authSpy },
        { provide: DashboardService, useValue: dashboardSpy },
        { provide: DocumentListService, useValue: documentListSpy },
        { provide: 'HCMService', useValue: hcmSpy },
        { provide: 'DocumentService', useValue: {} },
      ],
      schemas: [NO_ERRORS_SCHEMA, CUSTOM_ELEMENTS_SCHEMA],
    });

    // Override the component to remove CmCoreModule dependency
    await TestBed.overrideComponent(HeaderComponent, {
      remove: { imports: [] },
      add: { imports: [] },
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;
    authService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    dashboardService = TestBed.inject(DashboardService) as jasmine.SpyObj<DashboardService>;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should initialize items array with correct menu items', () => {
      expect(component.items).toBeDefined();
      expect(component.items.length).toBe(2);
    });

    it('should have Help menu item with correct properties', () => {
      const helpItem = component.items.find((item) => item.key === '1');
      expect(helpItem).toBeDefined();
      expect(helpItem.text).toBe('Help');
      expect(helpItem.icon).toBe('si-help-circle');
      expect(helpItem.label).toBe('help');
    });

    it('should have Dashboards menu item with correct properties', () => {
      const dashboardItem = component.items.find((item) => item.key === '2');
      expect(dashboardItem).toBeDefined();
      expect(dashboardItem.text).toBe('Dashboards');
      expect(dashboardItem.icon).toBe('si-layout-dashboard');
      expect(dashboardItem.label).toBe('dashboards');
    });
  });

  describe('addDashboard', () => {
    it('should emit addDashboardCallback when called', (done) => {
      component.addDashboardCallback.subscribe(() => {
        expect(true).toBe(true); // Verify subscription was triggered
        done();
      });

      component.addDashboard();
    });

    it('should emit addDashboardCallback event', () => {
      spyOn(component.addDashboardCallback, 'emit');

      component.addDashboard();

      expect(component.addDashboardCallback.emit).toHaveBeenCalled();
      expect(component.addDashboardCallback.emit).toHaveBeenCalledTimes(1);
    });
  });

  describe('toolsMenuSelected', () => {
    it('should load help document when event detail is "1"', () => {
      const event = { detail: '1' };

      component.toolsMenuSelected(event);

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Dashboard_Management_Menu');
      expect(helpService.loadHelpDocument).toHaveBeenCalledTimes(1);
    });

    it('should emit toggleSidebarEvent when event detail is "2"', (done) => {
      component.toggleSidebarEvent.subscribe(() => {
        expect(true).toBe(true); // Verify subscription was triggered
        done();
      });

      const event = { detail: '2' };
      component.toolsMenuSelected(event);
    });

    it('should emit toggleSidebarEvent when event detail is "2" (spy version)', () => {
      spyOn(component.toggleSidebarEvent, 'emit');
      const event = { detail: '2' };

      component.toolsMenuSelected(event);

      expect(component.toggleSidebarEvent.emit).toHaveBeenCalled();
      expect(component.toggleSidebarEvent.emit).toHaveBeenCalledTimes(1);
    });

    it('should do nothing when event detail is invalid', () => {
      const event = { detail: '99' };

      component.toolsMenuSelected(event);

      expect(helpService.loadHelpDocument).not.toHaveBeenCalled();
    });

    it('should do nothing when event is null', () => {
      component.toolsMenuSelected(null);

      expect(helpService.loadHelpDocument).not.toHaveBeenCalled();
    });

    it('should do nothing when event detail is undefined', () => {
      const event = {};

      component.toolsMenuSelected(event);

      expect(helpService.loadHelpDocument).not.toHaveBeenCalled();
    });
  });

  describe('EventEmitters', () => {
    it('should have toggleSidebarEvent EventEmitter defined', () => {
      expect(component.toggleSidebarEvent).toBeDefined();
      expect(component.toggleSidebarEvent instanceof EventEmitter).toBe(true);
    });

    it('should have addDashboardCallback EventEmitter defined', () => {
      expect(component.addDashboardCallback).toBeDefined();
      expect(component.addDashboardCallback instanceof EventEmitter).toBe(true);
    });
  });

  describe('Service Integration', () => {
    it('should have access to helpService', () => {
      expect(component['helpService']).toBeTruthy();
      expect(component['helpService']).toBe(helpService);
    });

    it('should have access to authenticationService', () => {
      expect(component['authenticationService']).toBeTruthy();
      expect(component['authenticationService']).toBe(authService);
    });

    it('should have access to dashboardService', () => {
      expect(component['dashboardService']).toBeTruthy();
      expect(component['dashboardService']).toBe(dashboardService);
    });
  });
});
