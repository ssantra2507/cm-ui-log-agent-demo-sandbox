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
import { RDE_HELP_TEXT_MAX_LENGTH } from '../rde-parameters.constants';
import { FieldHelpTabComponent } from './field-help-tab.component';

describe('FieldHelpTabComponent', () => {
  let component: FieldHelpTabComponent;
  let fixture: ComponentFixture<FieldHelpTabComponent>;
  let form: FormGroup;

  const tooLong = 'x'.repeat(RDE_HELP_TEXT_MAX_LENGTH + 1);
  const errors = (): string[] =>
    Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('span.d-block.text-invalid'))
      .map((e) => e.textContent.trim())
      .filter((text) => text.startsWith('Cannot exceed'));

  beforeEach(async () => {
    form = new FormGroup({
      FacilityHelpText: new FormControl('', Validators.maxLength(RDE_HELP_TEXT_MAX_LENGTH)),
      EventDateHelpText: new FormControl('', Validators.maxLength(RDE_HELP_TEXT_MAX_LENGTH)),
      OccurredOnHelpText: new FormControl('', Validators.maxLength(RDE_HELP_TEXT_MAX_LENGTH)),
      RDEGeneralInstructions: new FormControl('', Validators.maxLength(RDE_HELP_TEXT_MAX_LENGTH)),
    });

    await TestBed.configureTestingModule({
      imports: [
        FieldHelpTabComponent,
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

    fixture = TestBed.createComponent(FieldHelpTabComponent);
    component = fixture.componentInstance;
    component.theForm = form;
  });

  it('creates the tab with the legacy help-text limit', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(component['helpTextMaxLength']).toBe(RDE_HELP_TEXT_MAX_LENGTH);
  });

  it('lists the three prompt help texts in legacy order, "Affected individual" backed by OccurredOnHelpText', () => {
    expect(component['helpFields'].map((f) => [f.label, f.control])).toEqual([
      ['Facility', 'FacilityHelpText'],
      ['Event date', 'EventDateHelpText'],
      ['Affected individual', 'OccurredOnHelpText'],
    ]);
  });

  it('renders a box per help text plus the general instructions', () => {
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('cm-comment').length).toBe(4);
    expect(Array.from(root.querySelectorAll('label')).map((l) => l.textContent.trim())).toEqual([
      'Facility',
      'Event date',
      'Affected individual',
    ]);
  });

  it('shows no error text while every text is within the limit', () => {
    fixture.detectChanges();
    expect(errors()).toEqual([]);
  });

  ['FacilityHelpText', 'EventDateHelpText', 'OccurredOnHelpText', 'RDEGeneralInstructions'].forEach((control) => {
    it(`shows the length error for ${control} only`, () => {
      form.get(control).setValue(tooLong);
      fixture.detectChanges();
      expect(errors()).toEqual([`Cannot exceed ${RDE_HELP_TEXT_MAX_LENGTH} characters.`]);
    });
  });

  it('renders nothing when there is no form', () => {
    component.theForm = null;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('cm-comment')).toBeNull();
  });
});
