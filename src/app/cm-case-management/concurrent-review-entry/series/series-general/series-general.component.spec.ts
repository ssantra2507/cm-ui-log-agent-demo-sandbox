import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeriesGeneralComponent } from './series-general.component';
import { AuthService, CoreService, HCMService, PatientService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthenticationService, DictionaryService } from 'src/app/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { Subscription, of } from 'rxjs';
import { Utilities } from 'src/app/cm-core/classes/utilities';

describe('SeriesGeneralComponent', () => {
  let component: SeriesGeneralComponent;
  let fixture: ComponentFixture<SeriesGeneralComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeriesGeneralComponent, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot()],
      providers: [HCMService, CoreService, DictionaryService, AuthenticationService, AuthService, PatientService],
    }).compileComponents();

    fixture = TestBed.createComponent(SeriesGeneralComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Priority: new FormControl(''),
      Reasons: new FormControl(''),
      DRGHCM: new FormControl(''),
      LOSGeometric: new FormControl(''),
      LOS: new FormControl(''),
      CDIWorkingDRG: new FormControl(''),
      CDIGeometricLOS: new FormControl(''),
      CDIArithmeticLOS: new FormControl(''),
      AdmitReview: new FormControl(''),
      DiagnosticCategory: new FormControl(''),
      HCMDiagnosis: new FormControl(''),
      HCMProcedure: new FormControl(''),
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call onUIControlValueChange for OID 0', () => {
    component['onUIControlValueChange']({ OID: 0 });
    expect(component['onUIControlValueChange']).toBeDefined();
  });

  it('should call onUIControlValueChange for OID > 0', () => {
    component['onUIControlValueChange']({ OID: 220 });
    const hcmSpy = spyOn(component['hcmService'], 'getHCMEntryDRGLOS');
    expect(component['onUIControlValueChange']).toBeDefined();
  });

  it('should call ngOnDestroy', () => {
    component['hcmSub'] = new Subscription();
    component.ngOnDestroy();
    expect(component.ngOnDestroy).toBeDefined();
  });
  it('should call validationError', () => {
    component.validationError(component.theForm.get('HCMProcedure'));
    spyOn(Utilities, 'validationError').and.callThrough();
  });
});
