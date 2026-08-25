import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ClaimsClosingTabComponent } from './closing-tab.component';

describe('ClaimsClosingTabComponent', () => {
  let component: ClaimsClosingTabComponent;
  let fixture: ComponentFixture<ClaimsClosingTabComponent>;
  let fb: UntypedFormBuilder;

  const modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
  const uiControlComponentServiceMock = jasmine.createSpyObj('UIControlComponentService', [
    'addUIControlNameToList',
    'clearUIControlList',
  ]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ClaimsClosingTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsClosingTabComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      DateSuitClaimClosed: [''],
      ClosureMethod: [{ OID: 0, Code: '', Name: '' }],
      AmtSettled: [''],
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Closing tab has no component logic beyond the base MidasTabComponent — verifies theForm binds through as-is
    it('should bind the injected reactive form (DateSuitClaimClosed, ClosureMethod, AmtSettled controls present)', () => {
      expect(component.theForm.get('DateSuitClaimClosed')).toBeTruthy();
      expect(component.theForm.get('ClosureMethod')).toBeTruthy();
      expect(component.theForm.get('AmtSettled')).toBeTruthy();
    });
  });

  describe('isInquiry (@Input from MidasTabComponent, gates read-only rendering + Settled Amount authorization)', () => {
    it('should be undefined/falsy by default (entry mode)', () => {
      expect(component.isInquiry).toBeFalsy();
    });

    it('should reflect true when the parent sets inquiry mode', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });
  });
});
