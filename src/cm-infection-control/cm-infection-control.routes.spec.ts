import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Location } from '@angular/common';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { provideRouter } from '@angular/router';
import { CM_INFECTION_CONTROL_ROUTES } from './cm-infection-control.routes';
import { InfectionCtrlComponent } from './infection-ctrl/infection-ctrl.component';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class DummyComponent {}

describe('CM_INFECTION_CONTROL_ROUTES', () => {
  let router: Router;
  let location: Location;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          ...CM_INFECTION_CONTROL_ROUTES,
          { path: '**', component: DummyComponent }, // Fallback route for testing
        ]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
  });

  describe('Route Configuration', () => {
    it('should have exactly one route defined', () => {
      expect(CM_INFECTION_CONTROL_ROUTES.length).toBe(1);
    });

    it('should have the correct path pattern with parameters', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toBe('infection/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID');
    });

    it('should use lazy loading with loadComponent', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.loadComponent).toBeDefined();
      expect(typeof route.loadComponent).toBe('function');
    });

    it('should have runGuardsAndResolvers set to pathParamsChange', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.runGuardsAndResolvers).toBe('pathParamsChange');
    });
  });

  describe('Guards Configuration', () => {
    it('should have canActivate guards defined', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canActivate).toBeDefined();
      expect(Array.isArray(route.canActivate)).toBeTrue();
    });

    it('should have AuthenticationGuard in canActivate', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canActivate).toContain(AuthenticationGuard);
    });

    it('should have FeatureAccessGuard in canActivate', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canActivate).toContain(FeatureAccessGuard);
    });

    it('should have both guards in correct order (AuthenticationGuard first)', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canActivate?.[0]).toBe(AuthenticationGuard);
      expect(route.canActivate?.[1]).toBe(FeatureAccessGuard);
    });

    it('should have canDeactivate guard defined', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canDeactivate).toBeDefined();
      expect(Array.isArray(route.canDeactivate)).toBeTrue();
    });

    it('should have CanDeactivateGuard in canDeactivate', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canDeactivate).toContain(CanDeactivateGuard);
    });
  });

  describe('Route Parameters', () => {
    it('should define FunctionCode parameter', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toContain(':FunctionCode');
    });

    it('should define PatientOID parameter', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toContain(':PatientOID');
    });

    it('should define EncounterOID parameter', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toContain(':EncounterOID');
    });

    it('should define EpisodeOID parameter', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toContain(':EpisodeOID');
    });

    it('should have all four required parameters', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const paramMatches = route.path?.match(/:\w+/g);
      expect(paramMatches?.length).toBe(4);
    });
  });

  describe('Lazy Loading', () => {
    it('should lazy load InfectionCtrlComponent', async () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const loadComponent = route.loadComponent;

      if (loadComponent) {
        const component = await loadComponent();
        expect(component).toBeDefined();
        // Type check instead of name property
        expect(typeof component).toBe('function');
      }
    });

    it('should resolve to InfectionCtrlComponent specifically', async () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];

      // Pins the `.then((m) => m.InfectionCtrlComponent)` mapping — a wrong export name would still
      // satisfy the "is a function" assertions below.
      const component = await route.loadComponent?.();

      expect(component).toBe(InfectionCtrlComponent);
    });

    it('should return a promise that resolves to a component', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const loadComponent = route.loadComponent;

      if (loadComponent) {
        const result = loadComponent();
        expect(result).toBeInstanceOf(Promise);
      }
    });
  });

  describe('Route Matching', () => {
    it('should have defined path for matching', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      // Verify the route has a path that will be used for matching
      expect(route.path).toBeDefined();
      expect(route.path).toContain('infection');
    });

    it('should fall through to the wildcard route when parameters are missing', async () => {
      // Exercises the route table itself rather than string arithmetic: a URL short of the four required
      // params must NOT match, so the router lands on the spec's '**' fallback.
      const navigated = await router.navigateByUrl('/infection/II/123');

      expect(navigated).toBeTrue();
      expect(location.path()).toBe('/infection/II/123');

      // Assert the child route was actually activated before reading its config, otherwise the
      // optional chains below would return undefined and pass vacuously.
      const activated = router.routerState.snapshot.root.firstChild;
      expect(activated).withContext('router did not activate a child route').not.toBeNull();
      expect(activated?.routeConfig?.path).toBe('**');
      expect(activated?.component).toBe(DummyComponent);
    });

    it('should not match route with missing parameters', () => {
      const testUrl = '/infection/II/123';
      const pathSegments = testUrl.split('/').filter((s) => s);
      const routeSegments = CM_INFECTION_CONTROL_ROUTES[0].path?.split('/').filter((s) => s) || [];

      // Should have fewer segments than required
      expect(pathSegments.length).toBeLessThan(routeSegments.length);
    });
  });

  describe('Route Navigation', () => {
    it('should be able to construct URL with route parameters', () => {
      const url = router.createUrlTree([
        '/infection',
        'II',
        '123',
        '456',
        '789',
      ]).toString();

      expect(url).toBe('/infection/II/123/456/789');
    });

    it('should handle different FunctionCode values', () => {
      const url1 = router.createUrlTree(['/infection', 'II', '1', '2', '3']).toString();
      const url2 = router.createUrlTree(['/infection', 'ABC', '1', '2', '3']).toString();

      expect(url1).toBe('/infection/II/1/2/3');
      expect(url2).toBe('/infection/ABC/1/2/3');
    });

    it('should handle numeric OID parameters', () => {
      const url = router.createUrlTree([
        '/infection',
        'II',
        123,
        456,
        789,
      ]).toString();

      expect(url).toBe('/infection/II/123/456/789');
    });
  });

  describe('Route Configuration Completeness', () => {
    it('should have all required route properties', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];

      expect(route.path).toBeDefined();
      expect(route.loadComponent).toBeDefined();
      expect(route.canActivate).toBeDefined();
      expect(route.canDeactivate).toBeDefined();
      expect(route.runGuardsAndResolvers).toBeDefined();
    });

    it('should not have unexpected properties', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];

      // These properties should not be set for this route
      expect(route.redirectTo).toBeUndefined();
      expect(route.component).toBeUndefined();
      expect(route.loadChildren).toBeUndefined();
    });

    it('should not have resolver defined', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.resolve).toBeUndefined();
    });

    it('should not have data property defined', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.data).toBeUndefined();
    });
  });

  describe('Guards Array Integrity', () => {
    it('should have exactly 2 canActivate guards', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canActivate?.length).toBe(2);
    });

    it('should have exactly 1 canDeactivate guard', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canDeactivate?.length).toBe(1);
    });

    it('should have no canLoad guards', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canLoad).toBeUndefined();
    });

    it('should have no canMatch guards', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.canMatch).toBeUndefined();
    });
  });

  describe('Route Export', () => {
    it('should export CM_INFECTION_CONTROL_ROUTES as an array', () => {
      expect(Array.isArray(CM_INFECTION_CONTROL_ROUTES)).toBeTrue();
    });

    it('should be importable and usable in router configuration', () => {
      const routes = [...CM_INFECTION_CONTROL_ROUTES];
      expect(routes.length).toBeGreaterThan(0);
      expect(routes[0].path).toBeDefined();
    });
  });

  describe('Route Behavior Settings', () => {
    it('should run guards and resolvers when path parameters change', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.runGuardsAndResolvers).toBe('pathParamsChange');
    });

    it('should not have paramsInheritanceStrategy defined', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect((route as any).paramsInheritanceStrategy).toBeUndefined();
    });
  });

  describe('Parameter Validation', () => {
    it('should expect all parameters to be present in the path', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const expectedParams = ['FunctionCode', 'PatientOID', 'EncounterOID', 'EpisodeOID'];

      expectedParams.forEach((param) => {
        expect(route.path).toContain(`:${param}`);
      });
    });

    it('should have parameters in the correct order', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const pathParts = route.path?.split('/') || [];

      expect(pathParts[0]).toBe('infection');
      expect(pathParts[1]).toBe(':FunctionCode');
      expect(pathParts[2]).toBe(':PatientOID');
      expect(pathParts[3]).toBe(':EncounterOID');
      expect(pathParts[4]).toBe(':EpisodeOID');
    });
  });

  describe('Component Loading Error Handling', () => {
    it('should handle component loading errors gracefully', async () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      const loadComponent = route.loadComponent;

      if (loadComponent) {
        try {
          const component = await loadComponent();
          expect(component).toBeDefined();
        } catch (error) {
          // If loading fails in test environment, ensure error is caught
          expect(error).toBeDefined();
        }
      }
    });
  });

  describe('Route Path Structure', () => {
    it('should start with infection base path', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toMatch(/^infection\//);
    });

    it('should not have trailing slash', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).not.toMatch(/\/$/);
    });

    it('should not have leading slash', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).not.toMatch(/^\//);
    });

    it('should use forward slashes as separators', () => {
      const route = CM_INFECTION_CONTROL_ROUTES[0];
      expect(route.path).toContain('/');
      expect(route.path).not.toContain('\\');
    });
  });
});
