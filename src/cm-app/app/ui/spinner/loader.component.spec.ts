import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { LoaderComponent } from './loader.component';

describe('LoaderComponent', () => {
  let component: LoaderComponent;
  let fixture: ComponentFixture<LoaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoaderComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LoaderComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have open as undefined by default', () => {
      expect(component.open).toBeUndefined();
    });

    it('should have progress default to 0', () => {
      expect(component.progress).toBe(0);
    });

    it('should have default title', () => {
      expect(component.title).toBe('Compiling document');
    });

    it('should have default subtitle', () => {
      expect(component.subtitle).toBe('This may take some time. Please wait a while.');
    });
  });

  describe('@Input bindings', () => {
    it('should accept open input', () => {
      component.open = true;
      expect(component.open).toBeTrue();
    });

    it('should accept progress input', () => {
      component.progress = 50;
      expect(component.progress).toBe(50);
    });

    it('should accept title input', () => {
      component.title = 'Custom title';
      expect(component.title).toBe('Custom title');
    });

    it('should accept subtitle input', () => {
      component.subtitle = 'Custom subtitle';
      expect(component.subtitle).toBe('Custom subtitle');
    });
  });
});
