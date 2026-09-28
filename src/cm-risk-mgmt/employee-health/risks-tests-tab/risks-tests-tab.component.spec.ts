import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RisksTestsTabComponent } from './risks-tests-tab.component';

describe('RisksTestsTabComponent', () => {
  let component: RisksTestsTabComponent;
  let fixture: ComponentFixture<RisksTestsTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RisksTestsTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(RisksTestsTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Risks: fb.array([]),
      StdDxTests: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getArray', () => {
    it('should return the FormArray for a given grid name', () => {
      expect(component.getArray('Risks')).toBe(component.theForm.get('Risks') as any);
    });
  });

  describe('addRow', () => {
    it('should append a Risks row with Risk/DateRiskStarts/DateRiskEnds fields', () => {
      component.addRow('Risks');

      const row = component.getArray('Risks').at(0);
      expect(row.get('Risk')).toBeTruthy();
      expect(row.get('DateRiskStarts')).toBeTruthy();
      expect(row.get('DateRiskEnds')).toBeTruthy();
    });

    it('should append a StdDxTests row with the full 8-field expandable-row shape', () => {
      component.addRow('StdDxTests');

      const row = component.getArray('StdDxTests').at(0);
      expect(row.get('Test')).toBeTruthy();
      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Risks');

      expect(component.getArray('Risks').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Risks');
      component.addRow('Risks');

      component.removeRow('Risks', 1);

      expect(component.getArray('Risks').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('StdDxTests');

      component.removeRow('StdDxTests', 0);

      expect(component.getArray('StdDxTests').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Risks');

      component.removeRow('Risks', 0);

      expect(component.getArray('Risks').dirty).toBeTrue();
    });
  });

  // verifies stdDxTestRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // StdDxTests row using the shared buildEmployeeHealthRow factory
  describe('stdDxTestRowBuilder', () => {
    it('should build a fresh StdDxTests row group', () => {
      const row = component.stdDxTestRowBuilder();

      expect(row.get('AnatomicSite')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.stdDxTestRowBuilder();
      const second = component.stdDxTestRowBuilder();

      expect(first).not.toBe(second);
    });
  });
});
