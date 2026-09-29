import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FollowupTabComponent } from './followup-tab.component';

describe('FollowupTabComponent', () => {
  let component: FollowupTabComponent;
  let fixture: ComponentFixture<FollowupTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        FollowupTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(FollowupTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Followup: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getArray', () => {
    it('should return the FormArray for the Followup grid', () => {
      expect(component.getArray('Followup')).toBe(component.theForm.get('Followup') as any);
    });
  });

  describe('addRow', () => {
    it('should append a Followup row with Followup + DateOfFollowup fields', () => {
      component.addRow('Followup');

      const row = component.getArray('Followup').at(0);
      expect(row.get('Followup')).toBeTruthy();
      expect(row.get('DateOfFollowup')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Followup');

      expect(component.getArray('Followup').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Followup');
      component.addRow('Followup');

      component.removeRow('Followup', 1);

      expect(component.getArray('Followup').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('Followup');

      component.removeRow('Followup', 0);

      expect(component.getArray('Followup').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Followup');

      component.removeRow('Followup', 0);

      expect(component.getArray('Followup').dirty).toBeTrue();
    });
  });

  // verifies duplicateRow clones the row in place (the modern analog of legacy MGrid Cut+Paste,
  // AB#1711218). Followup is a plain grid, so the clone is a straight value/validator copy.
  describe('duplicateRow', () => {
    it('should insert the clone directly after the source row', () => {
      component.addRow('Followup');
      component.getArray('Followup').at(0).get('Followup').setValue('Recheck titre');
      component.addRow('Followup');

      component.duplicateRow('Followup', 0);

      expect(component.getArray('Followup').length).toEqual(3);
      expect(component.getArray('Followup').at(1).get('Followup').value).toEqual('Recheck titre');
    });

    it('should clone independently of the source row', () => {
      component.addRow('Followup');
      component.getArray('Followup').at(0).get('Followup').setValue('Recheck titre');

      component.duplicateRow('Followup', 0);
      component.getArray('Followup').at(1).get('Followup').setValue('Repeat test');

      expect(component.getArray('Followup').at(0).get('Followup').value).toEqual('Recheck titre');
    });

    it('should mark the target array dirty', () => {
      component.addRow('Followup');
      component.getArray('Followup').markAsPristine();

      component.duplicateRow('Followup', 0);

      expect(component.getArray('Followup').dirty).toBeTrue();
    });
  });

  // verifies the sympl-quick-menu row-action keys route to the right handler — a renamed key silently
  // turns the menu item into a no-op
  describe('onRowMenuSelected', () => {
    it('should duplicate the row on the Duplicate key', () => {
      component.addRow('Followup');

      component.onRowMenuSelected('Duplicate', 'Followup', 0);

      expect(component.getArray('Followup').length).toEqual(2);
    });

    it('should remove the row on the Delete key', () => {
      component.addRow('Followup');

      component.onRowMenuSelected('Delete', 'Followup', 0);

      expect(component.getArray('Followup').length).toEqual(0);
    });

    it('should ignore an unrecognized menu key', () => {
      component.addRow('Followup');

      component.onRowMenuSelected('Something', 'Followup', 0);

      expect(component.getArray('Followup').length).toEqual(1);
    });
  });

  // Refactor guard: Followup is deliberately dictionary-free — Follow-up is a free-text field in legacy.
  // Asserted so a tab move that "helpfully" swaps it for a lookup shows up as a test change.
  describe('field controls (refactor contract)', () => {
    it('should render no cm-dictionary lookups on this tab', () => {
      component.addRow('Followup');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelectorAll('cm-dictionary').length).toEqual(0);
    });
  });

  // The tab-consolidation redesign wrapped the General follow-ups grid in the outer "Follow-Up"
  // section-name layer this tab previously lacked, mirroring medical-tab's sectionExpanded/toggleSection.
  // This tab now shares one tab-bar entry with Interviews but remains a separate component.
  describe('collapsible section', () => {
    it('should default the Follow-Up section to expanded', () => {
      expect(component.sectionExpanded.followUp).toBeTrue();
    });

    it('should collapse the section on toggleSection', () => {
      component.toggleSection('followUp');
      expect(component.sectionExpanded.followUp).toBeFalse();
    });

    it('should re-expand the section on a second toggleSection', () => {
      component.toggleSection('followUp');
      component.toggleSection('followUp');
      expect(component.sectionExpanded.followUp).toBeTrue();
    });

    it('should render the Followup grid while the section is expanded', () => {
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('p-table[formArrayName="Followup"]')).not.toBeNull();
    });

    // Mutates before the single detectChanges(): the component uses push change detection, so a
    // post-render mutation trips NG0100 instead of re-rendering.
    it('should remove the Followup grid while the section is collapsed', () => {
      component.sectionExpanded.followUp = false;
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('p-table[formArrayName="Followup"]')).toBeNull();
    });

    it('should collapse the section when its header is clicked', () => {
      fixture.detectChanges();

      (fixture.nativeElement.querySelector('.eh-section-header') as HTMLElement).click();

      expect(component.sectionExpanded.followUp).toBeFalse();
    });

    it('should point the chevron up while expanded', () => {
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-up');
    });

    it('should point the chevron down while collapsed', () => {
      component.sectionExpanded.followUp = false;
      fixture.detectChanges();

      expect(chevronName()).toEqual('si-chevron-down');
    });
  });

  /** The `name` the section chevron is currently rendering. `sympl-icon` is an Alloy custom element, so
   *  Angular writes `[name]` as a DOM property rather than an attribute. */
  function chevronName(): string {
    const icon = fixture.nativeElement.querySelector('.eh-section-header sympl-icon') as Element;
    return (icon as unknown as { name?: string }).name ?? icon.getAttribute('name') ?? '';
  }
});
