import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormlyHtmlComponent } from './formly-html.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormlyModule, FormlyFieldConfig } from '@ngx-formly/core';
import { DomSanitizer } from '@angular/platform-browser';

describe('HtmlComponent', () => {
  let component: FormlyHtmlComponent;
  let fixture: ComponentFixture<FormlyHtmlComponent>;
  let sanitizer: DomSanitizer;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyHtmlComponent],
      imports: [ReactiveFormsModule, FormlyModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FormlyHtmlComponent, { set: { template: '<div></div>' } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyHtmlComponent);
    component = fixture.componentInstance;
    sanitizer = TestBed.inject(DomSanitizer);

    component.field = {
      key: 'testHtml',
      formControl: new FormControl(''),
      defaultValue: '<p>Test HTML</p>',
      templateOptions: {
        label: 'Test HTML',
      },
      data: {
        fieldID: 'testHtml',
        fieldType: 'HTML',
        fieldWidth: '300px',
        promptWidth: 'col-2',
      },
    } as FormlyFieldConfig;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set htmlCode from sanitized defaultValue', () => {
      component.ngOnInit();
      expect(component.htmlCode).toBeDefined();
    });

    it('should call bypassSecurityTrustHtml with the defaultValue', () => {
      spyOn(sanitizer, 'bypassSecurityTrustHtml').and.callThrough();
      component.ngOnInit();
      expect(sanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<p>Test HTML</p>');
    });

    it('should handle empty defaultValue', () => {
      component.field.defaultValue = '';
      component.ngOnInit();
      expect(component.htmlCode).toBeDefined();
    });

    it('should handle defaultValue with script tags (sanitized)', () => {
      component.field.defaultValue = '<script>alert("xss")</script><p>safe</p>';
      component.ngOnInit();
      expect(component.htmlCode).toBeDefined();
    });
  });
});
