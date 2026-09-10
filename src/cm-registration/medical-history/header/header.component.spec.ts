import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MedicalHistoryHeaderComponent } from './header.component';
import { HelpService } from 'src/cm-help/service/help.service';

describe('MedicalHistoryHeaderComponent', () => {
  let component: MedicalHistoryHeaderComponent;
  let fixture: ComponentFixture<MedicalHistoryHeaderComponent>;
  let mockHelpService: jasmine.SpyObj<HelpService>;

  beforeEach(async () => {
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [MedicalHistoryHeaderComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: HelpService, useValue: mockHelpService }],
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryHeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('loadHelpDocument', () => {
    // loadHelpDocument is the Help button's click handler, wired to the placeholder
    // 'PatientMedicalHistory_PatMedHx' help key pending confirmation of the real key
    it('should call helpService.loadHelpDocument with the Medical History key', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('PatientMedicalHistory_PatMedHx');
    });
  });
});
