import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HistoryTabComponent } from './history-tab.component';

describe('HistoryTabComponent', () => {
  let component: HistoryTabComponent;
  let fixture: ComponentFixture<HistoryTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        HistoryTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(HistoryTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      PastHistory: fb.array([]),
      Visits: fb.array([]),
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
      expect(component.getArray('Visits')).toBe(component.theForm.get('Visits') as any);
    });
  });

  // verifies addRow appends the correct row shape per plain grid and marks it dirty
  describe('addRow', () => {
    it('should append a PastHistory row with PastHistory + Restriction fields', () => {
      component.addRow('PastHistory');

      const row = component.getArray('PastHistory').at(0);
      expect(row.get('PastHistory')).toBeTruthy();
      expect(row.get('Restriction')).toBeTruthy();
    });

    it('should append a Visits row with Visit/DateOfVisit/Disposition fields', () => {
      component.addRow('Visits');

      const row = component.getArray('Visits').at(0);
      expect(row.get('Visit')).toBeTruthy();
      expect(row.get('DateOfVisit')).toBeTruthy();
      expect(row.get('Disposition')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Visits');

      expect(component.getArray('Visits').dirty).toBeTrue();
    });
  });

  // verifies removeRow deletes at the given index (including index 0) and marks the array dirty
  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('PastHistory');
      component.addRow('PastHistory');

      component.removeRow('PastHistory', 1);

      expect(component.getArray('PastHistory').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('Visits');

      component.removeRow('Visits', 0);

      expect(component.getArray('Visits').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('PastHistory');

      component.removeRow('PastHistory', 0);

      expect(component.getArray('PastHistory').dirty).toBeTrue();
    });
  });

  // Refactor guard: the field -> dictionary pairing is the contract a tab move must preserve. A
  // template relocated into another tab file that loses or mistypes `dictionary="..."` renders an
  // empty lookup silently, so the pairing is asserted off the rendered DOM rather than assumed.
  describe('dictionary bindings (refactor contract)', () => {
    it('should bind each dictionary-backed field to its established dictionary', () => {
      component.addRow('PastHistory');
      component.addRow('Visits');
      fixture.detectChanges();

      const bindings = new Map<string, string>(
        Array.from(fixture.nativeElement.querySelectorAll('cm-dictionary')).map((el: Element) => [
          el.getAttribute('formControlName') ?? '',
          el.getAttribute('dictionary') ?? '',
        ])
      );

      expect(bindings.get('PastHistory')).toEqual('EmpHlthPastHistory');
      expect(bindings.get('Restriction')).toEqual('EmpHlthRestrictions');
      expect(bindings.get('Visit')).toEqual('EmpHlthVisit');
      expect(bindings.get('Disposition')).toEqual('EmpHlthDisposition');
    });
  });
});
