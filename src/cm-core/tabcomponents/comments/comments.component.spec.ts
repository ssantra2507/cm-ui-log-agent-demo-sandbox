import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CommentsComponent } from './comments.component';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Utilities } from '../../classes/utilities';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';

describe('CommentsComponent', () => {
  let component: CommentsComponent;
  let fixture: ComponentFixture<CommentsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CommentsComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: AuthenticationService, useValue: { getUser: () => ({}), getSessionId: () => 1, loggedIn: true } },
        { provide: HomeService, useValue: {} },
        { provide: ApiHomeService, useValue: {} },
      ],
    })
      .overrideComponent(CommentsComponent, {
        set: { template: '<div></div>' },
      })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CommentsComponent);
    component = fixture.componentInstance;
    component.theForm = formBuilder.group({
      _Abstract: '',
      Abstract: '',
      Comment: '',
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call checkSpelling on init', () => {
      spyOn(component, 'checkSpelling');
      component.ngOnInit();
      expect(component.checkSpelling).toHaveBeenCalled();
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls and set spellCheckerInit to true on first call', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = false;

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
      expect(component.spellCheckerInit).toBeTrue();
    });

    it('should not call Utilities.refreshKeyotiControls if spellCheckerInit is already true', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.spellCheckerInit = true;

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).not.toHaveBeenCalled();
    });
  });

  describe('inputs', () => {
    it('should accept secureOverride input', () => {
      component.secureOverride = true;
      expect(component.secureOverride).toBeTrue();
    });

    it('should accept secureAbstract input', () => {
      component.secureAbstract = true;
      expect(component.secureAbstract).toBeTrue();
    });

    it('should accept isInquiryMode input', () => {
      component.isInquiryMode = true;
      expect(component.isInquiryMode).toBeTrue();
    });

    it('should default commentField to _Abstract', () => {
      expect(component.commentField).toBe('_Abstract');
    });

    it('should accept custom commentField', () => {
      component.commentField = 'CustomField';
      expect(component.commentField).toBe('CustomField');
    });

    it('should accept disableCommentsForm input', () => {
      component.disableCommentsForm = true;
      expect(component.disableCommentsForm).toBeTrue();
    });
  });

  describe('spellCheckerInit', () => {
    it('should default to false', () => {
      const newComponent = new CommentsComponent(null);
      expect(newComponent.spellCheckerInit).toBeFalse();
    });
  });
});
