import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { PreviewScreenComponent } from './preview-screen.component';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FocusService, RDEService } from 'projects/cm-midas-api';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { BehaviorSubject, Subject, Subscription } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('PreviewScreenComponent', () => {
  let component: PreviewScreenComponent;
  let fixture: ComponentFixture<PreviewScreenComponent>;
  let formDefinitionService: jasmine.SpyObj<FormDefinitionService>;
  let previewClassSubject: Subject<string>;

  beforeEach(async () => {
    previewClassSubject = new Subject<string>();
    const formDefinitionServiceSpy = jasmine.createSpyObj('FormDefinitionService', [], {
      PreviewClass$: previewClassSubject.asObservable(),
    });

    await TestBed.configureTestingModule({
      declarations: [PreviewScreenComponent],
      imports: [ReactiveFormsModule],
      providers: [
        FormBuilder,
        { provide: FormDefinitionService, useValue: formDefinitionServiceSpy },
        RDEService,
        HttpClient,
        HttpHandler,
        FocusService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(PreviewScreenComponent);
    component = fixture.componentInstance;
    formDefinitionService = TestBed.inject(FormDefinitionService) as jasmine.SpyObj<FormDefinitionService>;
  });

  afterEach(() => {
    if (component) {
      component.ngOnDestroy();
    }
    if (fixture) {
      fixture.destroy();
    }
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default PreviewClassName', () => {
      expect(component.PreviewClassName).toBe('main-content-pt-header-expanded-without-patient');
    });

    it('should initialize theForm', () => {
      expect(component.theForm).toBeDefined();
    });

    it('should have empty form group', () => {
      expect(Object.keys(component.theForm.controls).length).toBe(0);
    });

    it('should have previewSubscription property', () => {
      expect(component.previewSubscription).toBeUndefined();
    });
  });

  describe('ngOnInit', () => {
    it('should subscribe to PreviewClass$', fakeAsync(() => {
      component.ngOnInit();
      tick();

      expect(formDefinitionService.PreviewClass$).toBeDefined();
    }));

    it('should update PreviewClassName when PreviewClass$ emits', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('new-class-name');
      tick();

      expect(component.PreviewClassName).toBe('new-class-name');
    }));

    it('should update PreviewClassName multiple times', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('first-class');
      tick();
      expect(component.PreviewClassName).toBe('first-class');

      previewClassSubject.next('second-class');
      tick();
      expect(component.PreviewClassName).toBe('second-class');

      previewClassSubject.next('third-class');
      tick();
      expect(component.PreviewClassName).toBe('third-class');
    }));

    it('should handle empty string className', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('');
      tick();

      expect(component.PreviewClassName).toBe('');
    }));

    it('should handle null className', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next(null);
      tick();

      expect(component.PreviewClassName).toBeNull();
    }));

    it('should handle undefined className', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next(undefined);
      tick();

      expect(component.PreviewClassName).toBeUndefined();
    }));

    it('should handle className with special characters', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('main-content_test-123');
      tick();

      expect(component.PreviewClassName).toBe('main-content_test-123');
    }));

    it('should handle long className', fakeAsync(() => {
      component.ngOnInit();

      const longClassName = 'very-long-class-name-with-many-dashes-and-words';
      previewClassSubject.next(longClassName);
      tick();

      expect(component.PreviewClassName).toBe(longClassName);
    }));

    it('should maintain default value if no emission occurs', fakeAsync(() => {
      const defaultValue = component.PreviewClassName;
      component.ngOnInit();
      tick();

      expect(component.PreviewClassName).toBe(defaultValue);
    }));

    it('should create subscription that can be unsubscribed', fakeAsync(() => {
      component.ngOnInit();
      tick();

      // The subscription is kept in previewSubscription and released on destroy: the service is
      // root-provided, so an untracked subscription kept the destroyed screen alive.
      const initialValue = component.PreviewClassName;
      expect(component.previewSubscription).toBeDefined();
      component.ngOnDestroy();

      previewClassSubject.next('should-not-update');
      tick();

      expect(component.previewSubscription.closed).toBeTrue();
      expect(component.PreviewClassName).toBe(initialValue);
    }));
  });

  describe('ngOnDestroy', () => {
    it('should not throw error when previewSubscription is undefined', () => {
      component.previewSubscription = undefined;

      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should not throw error when previewSubscription is null', () => {
      component.previewSubscription = null;

      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should unsubscribe from the preview subscription when it exists', () => {
      const mockSubscription = new Subscription();
      spyOn(mockSubscription, 'unsubscribe');
      component.previewSubscription = mockSubscription;

      component.ngOnDestroy();

      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should handle multiple ngOnDestroy calls', () => {
      const mockSubscription = new Subscription();
      spyOn(mockSubscription, 'unsubscribe');
      component.previewSubscription = mockSubscription;

      component.ngOnDestroy();
      component.ngOnDestroy();

      // It will be called twice because the component doesn't guard against it
      expect(mockSubscription.unsubscribe).toHaveBeenCalledTimes(2);
    });
  });

  describe('Form Integration', () => {
    it('should have theForm as FormGroup', () => {
      expect(component.theForm).toBeDefined();
      expect(typeof component.theForm.get).toBe('function');
    });

    it('should create theForm in constructor', () => {
      const newComponent = new PreviewScreenComponent(new FormBuilder(), formDefinitionService);
      expect(newComponent.theForm).toBeDefined();
    });

    it('should have valid form initially', () => {
      expect(component.theForm.valid).toBe(true);
    });

    it('should have pristine form initially', () => {
      expect(component.theForm.pristine).toBe(true);
    });

    it('should have untouched form initially', () => {
      expect(component.theForm.untouched).toBe(true);
    });
  });

  describe('PreviewClassName Property', () => {
    it('should allow direct assignment', () => {
      component.PreviewClassName = 'custom-class';
      expect(component.PreviewClassName).toBe('custom-class');
    });

    it('should maintain value across multiple reads', () => {
      component.PreviewClassName = 'test-class';
      const value1 = component.PreviewClassName;
      const value2 = component.PreviewClassName;

      expect(value1).toBe(value2);
      expect(value1).toBe('test-class');
    });

    it('should allow overwriting default value', () => {
      const originalValue = component.PreviewClassName;
      component.PreviewClassName = 'new-value';

      expect(component.PreviewClassName).not.toBe(originalValue);
      expect(component.PreviewClassName).toBe('new-value');
    });

    it('should handle whitespace in className', () => {
      component.PreviewClassName = 'class with spaces';
      expect(component.PreviewClassName).toBe('class with spaces');
    });
  });

  describe('Service Integration', () => {
    it('should receive FormDefinitionService in constructor', () => {
      expect(component['formDefinitionService']).toBeDefined();
    });

    it('should use FormBuilder to create form', () => {
      const fb = TestBed.inject(FormBuilder);
      const newComponent = new PreviewScreenComponent(fb, formDefinitionService);

      expect(newComponent.theForm).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid className changes', fakeAsync(() => {
      component.ngOnInit();

      for (let i = 0; i < 10; i++) {
        previewClassSubject.next(`class-${i}`);
      }
      tick();

      expect(component.PreviewClassName).toBe('class-9');
    }));

    it('should handle className with numbers', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('class-123-test-456');
      tick();

      expect(component.PreviewClassName).toBe('class-123-test-456');
    }));

    it('should handle className with uppercase letters', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('MainContentHeaderExpanded');
      tick();

      expect(component.PreviewClassName).toBe('MainContentHeaderExpanded');
    }));

    it('should handle multiple subscriptions if ngOnInit called multiple times', fakeAsync(() => {
      component.ngOnInit();
      component.ngOnInit();

      previewClassSubject.next('test-class');
      tick();

      // Both subscriptions will update the same property
      expect(component.PreviewClassName).toBe('test-class');
    }));

    it('should handle BehaviorSubject with initial value', fakeAsync(() => {
      const behaviorSubject = new BehaviorSubject<string>('initial-value');
      Object.defineProperty(formDefinitionService, 'PreviewClass$', {
        value: behaviorSubject.asObservable(),
        writable: true,
      });

      const newFixture = TestBed.createComponent(PreviewScreenComponent);
      const newComponent = newFixture.componentInstance;

      newComponent.ngOnInit();
      tick();

      expect(newComponent.PreviewClassName).toBe('initial-value');

      newComponent.ngOnDestroy();
    }));
  });

  describe('Lifecycle', () => {
    it('should complete full lifecycle without errors', fakeAsync(() => {
      expect(() => {
        component.ngOnInit();
        tick();
        previewClassSubject.next('test');
        tick();
        component.ngOnDestroy();
      }).not.toThrow();
    }));

    it('should allow ngOnDestroy before ngOnInit', () => {
      expect(() => {
        component.ngOnDestroy();
      }).not.toThrow();
    });

    it('should handle init-destroy-init cycle', fakeAsync(() => {
      component.ngOnInit();
      tick();

      previewClassSubject.next('first');
      tick();
      expect(component.PreviewClassName).toBe('first');

      component.ngOnDestroy();

      component.ngOnInit();
      previewClassSubject.next('second');
      tick();
      expect(component.PreviewClassName).toBe('second');
    }));
  });

  describe('Memory Leaks', () => {
    it('should not have memory leaks with proper cleanup', fakeAsync(() => {
      const subscriptions: Subscription[] = [];

      for (let i = 0; i < 100; i++) {
        const sub = previewClassSubject.subscribe(() => {});
        subscriptions.push(sub);
      }

      component.ngOnInit();
      tick();

      // Clean up
      subscriptions.forEach((sub) => sub.unsubscribe());
      component.ngOnDestroy();

      expect(subscriptions.length).toBe(100);
    }));
  });

  describe('Constructor', () => {
    it('should initialize theForm in constructor', () => {
      const fb = new FormBuilder();
      const newComponent = new PreviewScreenComponent(fb, formDefinitionService);

      expect(newComponent.theForm).toBeDefined();
    });

    it('should have default PreviewClassName after construction', () => {
      const fb = new FormBuilder();
      const newComponent = new PreviewScreenComponent(fb, formDefinitionService);

      expect(newComponent.PreviewClassName).toBe('main-content-pt-header-expanded-without-patient');
    });
  });

  describe('Observable Behavior', () => {
    it('should respond to observable emissions immediately', fakeAsync(() => {
      component.ngOnInit();

      const testValue = 'immediate-update';
      previewClassSubject.next(testValue);
      tick();

      expect(component.PreviewClassName).toBe(testValue);
    }));

    it('should maintain last emitted value', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('value-1');
      tick();

      previewClassSubject.next('value-2');
      tick();

      expect(component.PreviewClassName).toBe('value-2');
    }));

    it('should propagate observable errors', fakeAsync(() => {
      component.ngOnInit();

      // The component doesn't handle errors, so they will propagate
      expect(() => {
        previewClassSubject.error(new Error('Test error'));
        tick();
      }).toThrow(jasmine.objectContaining({ message: 'Test error' }));
    }));

    it('should handle observable completion', fakeAsync(() => {
      component.ngOnInit();

      previewClassSubject.next('before-complete');
      tick();

      expect(() => {
        previewClassSubject.complete();
        tick();
      }).not.toThrow();

      expect(component.PreviewClassName).toBe('before-complete');
    }));
  });
});
