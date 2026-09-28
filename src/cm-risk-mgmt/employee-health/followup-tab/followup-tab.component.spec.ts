import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FollowupTabComponent } from './followup-tab.component';

describe('FollowupTabComponent', () => {
  let component: FollowupTabComponent;
  let fixture: ComponentFixture<FollowupTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        FollowupTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(FollowupTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Followup: fb.array([]),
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
    it('should return the FormArray for the Followup grid', () => {
      expect(component.getArray('Followup')).toBe(component.theForm.get('Followup') as any);
    });
  });

  describe('addRow', () => {
    it('should append a Followup row with Followup + DateOfFollowup fields', () => {
      component.addRow('Followup');

      const row = component.getArray('Followup').at(0);
      expect(row.get('Followup')).toBeTruthy();
      expect(row.get('DateOfFollowup')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Followup');

      expect(component.getArray('Followup').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Followup');
      component.addRow('Followup');

      component.removeRow('Followup', 1);

      expect(component.getArray('Followup').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('Followup');

      component.removeRow('Followup', 0);

      expect(component.getArray('Followup').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Followup');

      component.removeRow('Followup', 0);

      expect(component.getArray('Followup').dirty).toBeTrue();
    });
  });
});
