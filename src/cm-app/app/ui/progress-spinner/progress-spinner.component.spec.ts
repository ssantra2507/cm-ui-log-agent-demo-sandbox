import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { ProgressSpinnerComponent } from './progress-spinner.component';
import { LoaderService } from 'src/cm-services/core/loader.service';

describe('ProgressSpinnerComponent', () => {
  let component: ProgressSpinnerComponent;
  let fixture: ComponentFixture<ProgressSpinnerComponent>;
  let isLoading$: BehaviorSubject<boolean>;

  beforeEach(async () => {
    isLoading$ = new BehaviorSubject<boolean>(false);

    await TestBed.configureTestingModule({
      declarations: [ProgressSpinnerComponent],
      providers: [
        { provide: LoaderService, useValue: { isLoading: isLoading$ } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ProgressSpinnerComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should set loading to false from initial BehaviorSubject value', () => {
      expect(component.loading).toBeFalse();
    });
  });

  describe('constructor - isLoading subscription', () => {
    it('should set loading to true when isLoading emits true', () => {
      isLoading$.next(true);
      expect(component.loading).toBeTrue();
    });

    it('should set loading to false when isLoading emits false', () => {
      isLoading$.next(true);
      expect(component.loading).toBeTrue();
      isLoading$.next(false);
      expect(component.loading).toBeFalse();
    });

    it('should track multiple emissions', () => {
      isLoading$.next(true);
      expect(component.loading).toBeTrue();
      isLoading$.next(false);
      expect(component.loading).toBeFalse();
      isLoading$.next(true);
      expect(component.loading).toBeTrue();
    });
  });

  describe('ngOnInit', () => {
    it('should execute without error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });
});
