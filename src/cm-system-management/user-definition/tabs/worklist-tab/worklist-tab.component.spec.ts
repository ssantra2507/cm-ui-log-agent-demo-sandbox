import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionWorklistTabComponent } from './worklist-tab.component';

describe('UserDefinitionWorklistTabComponent', () => {
  let component: UserDefinitionWorklistTabComponent;
  let fixture: ComponentFixture<UserDefinitionWorklistTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionWorklistTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionWorklistTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({
      WorklistOIDs: new UntypedFormControl([]),
      ReviewerOIDs: new UntypedFormControl([]),
    });
  });

  describe('INITIAL STATE', () => {
    // default inputs
    it('should default securities, treeDefinitions, excludedNamePrefixes, reviewers and hasPasswordSecurityOnly', () => {
      expect(component.securities).toEqual([]);
      expect(component.treeDefinitions).toEqual([]);
      expect(component.excludedNamePrefixes).toEqual([]);
      expect(component.reviewers).toEqual([]);
      expect(component.hasPasswordSecurityOnly).toBeFalse();
    });
  });

  describe('onWorklistChange', () => {
    // writes the WorklistOIDs control and marks it dirty
    it('should set WorklistOIDs and mark it dirty', () => {
      component['onWorklistChange']([1, 2]);
      const control = component.theForm.get('WorklistOIDs');
      expect(control.value).toEqual([1, 2]);
      expect(control.dirty).toBeTrue();
    });

    // missing control guard
    it('should do nothing when the WorklistOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onWorklistChange']([1])).not.toThrow();
    });
  });

  describe('onReviewersChange', () => {
    // writes the ReviewerOIDs control and marks it dirty, independently of WorklistOIDs
    it('should set ReviewerOIDs and mark it dirty without touching WorklistOIDs', () => {
      component['onReviewersChange']([3, 4]);
      expect(component.theForm.get('ReviewerOIDs').value).toEqual([3, 4]);
      expect(component.theForm.get('ReviewerOIDs').dirty).toBeTrue();
      expect(component.theForm.get('WorklistOIDs').dirty).toBeFalse();
    });

    // missing control guard
    it('should do nothing when the ReviewerOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onReviewersChange']([1])).not.toThrow();
    });
  });
});
