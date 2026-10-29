import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  NeonatalService,
  PatientService as ApiPatientService,
  QMService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { RDE_SECTION_DESCRIPTION_MAX_LENGTH } from '../rde-parameters.constants';
import { ParametersTabComponent } from './parameters-tab.component';

describe('ParametersTabComponent', () => {
  let component: ParametersTabComponent;
  let fixture: ComponentFixture<ParametersTabComponent>;
  let form: FormGroup;

  const tooLong = 'x'.repeat(RDE_SECTION_DESCRIPTION_MAX_LENGTH + 1);
  const errors = (): string[] =>
    Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('span.d-block.text-invalid'))
      .map((e) => e.textContent.trim())
      .filter((text) => text.startsWith('Cannot exceed'));

  beforeEach(async () => {
    form = new FormGroup({
      RDERiskScreen: new FormControl(true),
      RDERiskDescription: new FormControl('', Validators.maxLength(RDE_SECTION_DESCRIPTION_MAX_LENGTH)),
      RDEPatrelScreen: new FormControl(true),
      RDEPatrelDescription: new FormControl('', Validators.maxLength(RDE_SECTION_DESCRIPTION_MAX_LENGTH)),
      RDEEmployeeScreen: new FormControl(true),
      RDEEmployeeDescription: new FormControl('', Validators.maxLength(RDE_SECTION_DESCRIPTION_MAX_LENGTH)),
    });

    await TestBed.configureTestingModule({
      imports: [
        ParametersTabComponent,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiHomeService,
        ApiPatientService,
        QMService,
        NeonatalService,
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        { provide: DictionaryService, useValue: {} },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParametersTabComponent);
    component = fixture.componentInstance;
    component.theForm = form;
  });

  it('creates the tab with the legacy description limit', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(component['descriptionMaxLength']).toBe(RDE_SECTION_DESCRIPTION_MAX_LENGTH);
  });

  it('renders a checkbox and a description for each of the three sections', () => {
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('sympl-check-box').length).toBe(3);
    expect(root.querySelectorAll('cm-comment').length).toBe(3);
    expect(Array.from(root.querySelectorAll('sympl-check-box')).map((c) => c.getAttribute('label'))).toEqual([
      'Risk',
      'Patient Relations',
      'Employee Health',
    ]);
  });

  it('shows no error text while every description is within the limit', () => {
    fixture.detectChanges();
    expect(errors()).toEqual([]);
  });

  [
    { control: 'RDERiskDescription', section: 'Risk' },
    { control: 'RDEPatrelDescription', section: 'Patient Relations' },
    { control: 'RDEEmployeeDescription', section: 'Employee Health' },
  ].forEach(({ control, section }) => {
    it(`shows the length error under the ${section} description only`, () => {
      form.get(control).setValue(tooLong);
      fixture.detectChanges();
      expect(errors()).toEqual([`Cannot exceed ${RDE_SECTION_DESCRIPTION_MAX_LENGTH} characters.`]);
    });
  });

  it('renders nothing when there is no form', () => {
    component.theForm = null;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('sympl-check-box')).toBeNull();
  });
});
