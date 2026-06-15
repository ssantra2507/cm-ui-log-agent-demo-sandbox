import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DomSanitizer } from '@angular/platform-browser';
import { FieldRulesMessageComponent } from './fieldrulesmessage.component';
import { HelpService } from 'src/cm-help/service/help.service';

describe('FieldRulesMessageComponent', () => {
  let component: FieldRulesMessageComponent;
  let fixture: ComponentFixture<FieldRulesMessageComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockSanitizer: jasmine.SpyObj<DomSanitizer>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockSanitizer = jasmine.createSpyObj('DomSanitizer', ['bypassSecurityTrustHtml']);
    mockSanitizer.bypassSecurityTrustHtml.and.returnValue('<p>safe html</p>');

    await TestBed.configureTestingModule({
      declarations: [FieldRulesMessageComponent],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: HelpService, useValue: mockHelpService },
        { provide: DomSanitizer, useValue: mockSanitizer },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FieldRulesMessageComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should sanitize detailText into data', () => {
      component.detailText = '<b>Bold text</b>';
      component.ngOnInit();
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<b>Bold text</b>');
      expect(component.data).toBeTruthy();
    });

    it('should handle empty detailText', () => {
      component.detailText = '';
      component.ngOnInit();
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('');
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with empty string', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('default property values', () => {
    it('should have default title', () => {
      expect(component.title).toBe('');
    });

    it('should have default subTitle', () => {
      expect(component.subTitle).toBe('');
    });

    it('should have default detailText', () => {
      expect(component.detailText).toBe('');
    });
  });
});
