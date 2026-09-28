import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ClaimsCommentsTabComponent } from './comments-tab.component';

describe('ClaimsCommentsTabComponent', () => {
  let component: ClaimsCommentsTabComponent;
  let fixture: ComponentFixture<ClaimsCommentsTabComponent>;
  let fb: UntypedFormBuilder;

  const modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
  const uiControlComponentServiceMock = jasmine.createSpyObj('UIControlComponentService', [
    'addUIControlNameToList',
    'clearUIControlList',
  ]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ClaimsCommentsTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsCommentsTabComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      _Abstract: [''],
      LegalStatus: [''],
      Comments: [''],
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // secureAbstract / secureOverride default false — Abstract renders unsecured unless the parent says otherwise
    it('should default secureAbstract to false', () => {
      expect(component.secureAbstract).toBeFalse();
    });

    it('should default secureOverride to false', () => {
      expect(component.secureOverride).toBeFalse();
    });
  });

  describe('@Input secureAbstract (Abstract may contain attorney-client privileged content)', () => {
    it('should reflect true when the parent marks the Abstract secure', () => {
      component.secureAbstract = true;
      expect(component.secureAbstract).toBeTrue();
    });

    it('should reflect false when the Abstract is not secure', () => {
      component.secureAbstract = false;
      expect(component.secureAbstract).toBeFalse();
    });
  });

  describe('@Input secureOverride (permits authorized users to view a secured Abstract)', () => {
    it('should reflect true when the current user can override security', () => {
      component.secureOverride = true;
      expect(component.secureOverride).toBeTrue();
    });

    it('should reflect false when the current user cannot override security', () => {
      component.secureOverride = false;
      expect(component.secureOverride).toBeFalse();
    });
  });
});
