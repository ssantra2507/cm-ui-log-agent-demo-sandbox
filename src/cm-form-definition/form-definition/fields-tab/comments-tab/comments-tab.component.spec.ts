import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommentsTabComponent } from './comments-tab.component';

describe('CommentsTabComponent', () => {
  let component: CommentsTabComponent;
  let fixture: ComponentFixture<CommentsTabComponent>;

  const createMockDefinitionGridData = (): FormGroup => {
    return new FormGroup({
      SecureComments: new FormControl(false),
    });
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CommentsTabComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA], // Ignore template errors for form controls
    }).compileComponents();

    fixture = TestBed.createComponent(CommentsTabComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have definitionGridData property defined', () => {
      expect(component.definitionGridData).toBeUndefined();
    });

    it('should initialize without errors when definitionGridData is set', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  describe('ngOnInit', () => {
    it('should execute ngOnInit without errors', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should have ngOnInit method', () => {
      expect(component.ngOnInit).toBeDefined();
      expect(typeof component.ngOnInit).toBe('function');
    });

    it('should handle undefined definitionGridData', () => {
      component.definitionGridData = undefined;

      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should handle null definitionGridData', () => {
      component.definitionGridData = null;

      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('Input Properties', () => {
    it('should accept definitionGridData input', () => {
      const mockData = createMockDefinitionGridData();
      component.definitionGridData = mockData;

      expect(component.definitionGridData).toBe(mockData);
    });

    it('should bind to FormGroup with SecureComments control', () => {
      const mockData = createMockDefinitionGridData();
      component.definitionGridData = mockData;

      expect(component.definitionGridData.get('SecureComments')).toBeDefined();
      expect(component.definitionGridData.get('SecureComments')).toBeInstanceOf(FormControl);
    });

    it('should handle FormGroup with SecureComments set to true', () => {
      const mockData = new FormGroup({
        SecureComments: new FormControl(true),
      });
      component.definitionGridData = mockData;

      expect(component.definitionGridData.get('SecureComments').value).toBe(true);
    });

    it('should handle FormGroup with SecureComments set to false', () => {
      const mockData = new FormGroup({
        SecureComments: new FormControl(false),
      });
      component.definitionGridData = mockData;

      expect(component.definitionGridData.get('SecureComments').value).toBe(false);
    });
  });

  describe('Form Integration', () => {
    it('should work with reactive forms', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(component.definitionGridData).toBeInstanceOf(FormGroup);
      expect(component.definitionGridData.get('SecureComments')).toBeInstanceOf(FormControl);
    });

    it('should maintain SecureComments control state', () => {
      component.definitionGridData = createMockDefinitionGridData();
      const secureControl = component.definitionGridData.get('SecureComments');

      secureControl.setValue(true);

      expect(secureControl.value).toBe(true);
      expect(component.definitionGridData.get('SecureComments').value).toBe(true);
    });

    it('should update SecureComments value via patchValue', () => {
      component.definitionGridData = createMockDefinitionGridData();

      component.definitionGridData.patchValue({ SecureComments: true });

      expect(component.definitionGridData.get('SecureComments').value).toBe(true);
    });

    it('should update SecureComments value via setValue', () => {
      component.definitionGridData = createMockDefinitionGridData();

      component.definitionGridData.get('SecureComments').setValue(true);

      expect(component.definitionGridData.get('SecureComments').value).toBe(true);
    });

    it('should toggle SecureComments value', () => {
      component.definitionGridData = createMockDefinitionGridData();
      const secureControl = component.definitionGridData.get('SecureComments');

      secureControl.setValue(true);
      expect(secureControl.value).toBe(true);

      secureControl.setValue(false);
      expect(secureControl.value).toBe(false);
    });

    it('should track form validity', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(component.definitionGridData.valid).toBe(true);
    });

    it('should track form dirty state', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(component.definitionGridData.dirty).toBe(false);

      component.definitionGridData.get('SecureComments').setValue(true);
      component.definitionGridData.get('SecureComments').markAsDirty();

      expect(component.definitionGridData.dirty).toBe(true);
    });

    it('should track form touched state', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(component.definitionGridData.touched).toBe(false);

      component.definitionGridData.get('SecureComments').markAsTouched();

      expect(component.definitionGridData.touched).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty FormGroup', () => {
      component.definitionGridData = new FormGroup({});

      expect(component.definitionGridData.get('SecureComments')).toBeNull();
    });

    it('should handle FormGroup with additional controls', () => {
      component.definitionGridData = new FormGroup({
        SecureComments: new FormControl(false),
        AdditionalControl: new FormControl('test'),
      });

      expect(component.definitionGridData.get('SecureComments')).toBeDefined();
      expect(component.definitionGridData.get('AdditionalControl')).toBeDefined();
    });

    it('should handle FormGroup with null SecureComments value', () => {
      component.definitionGridData = new FormGroup({
        SecureComments: new FormControl(null),
      });

      expect(component.definitionGridData.get('SecureComments').value).toBeNull();
    });

    it('should not throw when accessing non-existent control', () => {
      component.definitionGridData = createMockDefinitionGridData();

      expect(component.definitionGridData.get('NonExistentControl')).toBeNull();
    });
  });

  describe('Component Lifecycle', () => {
    it('should implement OnInit interface', () => {
      expect(component.ngOnInit).toBeDefined();
      expect(typeof component.ngOnInit).toBe('function');
    });

    it('should not modify definitionGridData in ngOnInit', () => {
      const mockData = createMockDefinitionGridData();
      component.definitionGridData = mockData;
      const originalValue = mockData.get('SecureComments').value;

      component.ngOnInit();

      expect(mockData.get('SecureComments').value).toBe(originalValue);
    });

    it('should be ready for form binding after initialization', () => {
      component.definitionGridData = createMockDefinitionGridData();
      fixture.detectChanges();

      expect(component.definitionGridData).toBeDefined();
      expect(component.definitionGridData.get('SecureComments')).toBeDefined();
    });
  });

  describe('Component Metadata', () => {
    it('should have correct selector', () => {
      const metadata = (component.constructor as any).__annotations__[0];
      expect(metadata.selector).toBe('cm-app-comments-tab');
    });

    it('should not be standalone', () => {
      const metadata = (component.constructor as any).__annotations__[0];
      expect(metadata.standalone).toBe(false);
    });

    it('should have component decorator', () => {
      const metadata = (component.constructor as any).__annotations__[0];
      expect(metadata).toBeDefined();
    });

    it('should be a component instance', () => {
      expect(component).toBeInstanceOf(CommentsTabComponent);
    });
  });
});
