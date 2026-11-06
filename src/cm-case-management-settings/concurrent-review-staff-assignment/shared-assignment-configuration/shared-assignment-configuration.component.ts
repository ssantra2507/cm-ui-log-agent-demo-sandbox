import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, NgZone, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { forkJoin, Observable, tap } from 'rxjs';
import { DictTerm, HCMService, HCMStaffAssignMethod, HCMStaffAssignMethodAssignment } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { readAssignmentFieldOptions } from '../assignment-lookups';
import { assignmentTerm, emptyTerm, sharedAssignmentFacility } from '../assignment-payload';

/** How many encounter fields the shared configuration splits work on. */
export type AssignByMode = 'single' | 'two';

/** An option for the Assign staff by radio group and the assignment field dropdowns. */
interface SelectOption {
  key: string | number;
  text: string;
}

@Component({
  selector: 'cm-shared-assignment-configuration',
  templateUrl: './shared-assignment-configuration.component.html',
  styleUrls: ['./shared-assignment-configuration.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, ReactiveFormsModule],
})
export class SharedAssignmentConfigurationComponent extends CleanUpComponent implements OnInit {
  theForm: FormGroup;

  readonly assignByOptions: SelectOption[] = [
    { key: 'single', text: 'Single Encounter Field' },
    { key: 'two', text: 'Two Encounter Fields' },
  ];

  /** Encounter fields that can be used as an assignment variable. */
  assignmentFieldOptions: SelectOption[] = [];

  /**
   * Whether the dictionary read has come back, however many terms it found.
   *
   * The dropdowns are kept out of the DOM until then, so their `options` are in place before the web
   * component first renders and the fields never appear briefly empty.
   */
  assignmentFieldsLoaded = false;

  /**
   * Height of the open dropdown panel, in pixels.
   *
   * Deliberately shorter than Alloy's 300px default. The panel is pinned below the field in the
   * stylesheet, and the card is a clipping box, so `.sac-form` reserves this much room under the fields
   * for the panel to open into. Longer lists scroll inside it. Raising this means raising that padding
   * to match.
   */
  readonly assignmentFieldMenuHeight = 180;

  /**
   * Whether the user has been in and out of the Second Assignment dropdown without answering it.
   *
   * Choosing "Two Encounter Fields" makes the field mandatory, but the user has not failed to fill it in
   * merely by revealing it, so the field only reports being empty once they have left it that way.
   */
  secondAssignmentTouched = false;

  /** The same, for the First Assignment dropdown, which the site always has to answer. */
  firstAssignmentTouched = false;

  /**
   * The assignment record the last read returned, kept so the form can be filled from it. Null until the
   * first read comes back with one.
   */
  private storedAssignment: HCMStaffAssignMethodAssignment | null = null;

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private toastService: ToastNotificationService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {
    super();
  }

  ngOnInit(): void {
    this.theForm = this.fb.group(
      {
        AssignBy: ['single' as AssignByMode],
        FirstAssignment: [null as number | null],
        SecondAssignment: [null as number | null],
      },
      { validators: (group: AbstractControl) => this.configurationValidator(group) }
    );

    this.subSink.sink = this.theForm.get('AssignBy').valueChanges.subscribe((mode: AssignByMode) => {
      // A field that has only just been asked for has not been left empty by the user, and one that no
      // longer applies has nothing to report — either way the dropdown starts clean.
      this.secondAssignmentTouched = false;
      if (mode === 'single') {
        // Dropping back to one field would otherwise leave a stale second value in the payload.
        this.theForm.get('SecondAssignment').setValue(null);
      }
    });

    // The page always opens on empty dropdowns, even when a site-wide method is already stored.
    this.load(false);
  }

  get assignByMode(): AssignByMode {
    return this.theForm?.get('AssignBy')?.value as AssignByMode;
  }

  /** The second dropdown only applies when work is split on two fields. */
  get showSecondAssignment(): boolean {
    return this.assignByMode === 'two';
  }

  /**
   * What the Second Assignment dropdown states under itself, empty while it has nothing to report.
   *
   * Held back until the field has been left empty rather than shown the moment two fields are asked for:
   * revealing a mandatory field is not the same as failing to answer it, and Save stays shut until it is
   * answered either way. See `secondAssignmentTouched`.
   */
  get secondAssignmentError(): string {
    const missing = this.showSecondAssignment && !this.theForm?.get('SecondAssignment')?.value;
    return missing && this.secondAssignmentTouched ? 'Required' : '';
  }

  /**
   * What the First Assignment dropdown states under itself. The site assigns on at least one encounter
   * field, so an empty one is reported once the user has left it that way — or once Save has been clicked
   * on it, which is the same unanswered field reached from the other direction.
   */
  get firstAssignmentError(): string {
    return !this.theForm?.get('FirstAssignment')?.value && this.firstAssignmentTouched ? 'Required' : '';
  }

  /** The user has left the First Assignment dropdown; from here on an empty one is reported as such. */
  onFirstAssignmentBlur(): void {
    // The web component emits outside Angular's zone, so the write is brought back in by hand.
    this.ngZone.run(() => {
      this.firstAssignmentTouched = true;
      this.cdr.markForCheck();
    });
  }

  /**
   * States every dropdown the configuration is still waiting on, raised by the Save click.
   *
   * The fields are held back from reporting themselves until they have been left empty, so a Save that
   * cannot go out would otherwise be refused with nothing shown on screen.
   */
  reportUnanswered(): void {
    this.firstAssignmentTouched = true;
    this.secondAssignmentTouched = true;
    this.cdr.markForCheck();
  }

  /** The user has left the Second Assignment dropdown; from here on an empty one is reported as such. */
  onSecondAssignmentBlur(): void {
    // The web component emits outside Angular's zone, so the write is brought back in by hand.
    this.ngZone.run(() => {
      this.secondAssignmentTouched = true;
      this.cdr.markForCheck();
    });
  }

  /**
   * The fields the second dropdown offers: the dictionary less the one already chosen as the first, so
   * the site cannot be set to split its work on one field twice.
   */
  get secondAssignmentOptions(): SelectOption[] {
    const first = Number(this.theForm?.get('FirstAssignment')?.value) || 0;
    return this.assignmentFieldOptions.filter((option) => Number(option.key) !== first);
  }

  /**
   * Identity of that list, for the `@for` block the second dropdown sits in.
   *
   * sympl-dropdown copies `options` as it renders and only watches `value`, so handing a live element a
   * newly filtered list does nothing at all. Keying the block on the excluded field rebuilds the element
   * whenever the first assignment changes, which is the only way the shorter list reaches the DOM.
   */
  get secondAssignmentOptionsKey(): string[] {
    return [String(this.theForm?.get('FirstAssignment')?.value ?? '')];
  }

  onAssignmentFieldChange(
    controlName: 'FirstAssignment' | 'SecondAssignment',
    selected: string | number | null
  ): void {
    // The web component emits outside Angular's zone, so the write is brought back in by hand.
    // Clearing sends a nullish key, which falls through to null.
    this.ngZone.run(() => {
      const value = Number(selected) || null;
      this.theForm.get(controlName).setValue(value);
      // The field just taken on first is no longer offered on second, so a second already sitting on it
      // is dropped rather than left showing a choice its own list no longer has.
      if (controlName === 'FirstAssignment' && value && this.theForm.get('SecondAssignment').value === value) {
        this.theForm.get('SecondAssignment').setValue(null);
      }
      this.theForm.markAsDirty();
      this.cdr.markForCheck();
    });
  }

  /**
   * The form as the payload the set endpoint takes: a single assignment, since this side of the toggle
   * defines one for the whole site rather than one per facility. One field goes in `SingleAssignment`,
   * two in `FirstAssignment` / `SecondAssignment`, and whichever of the two the site is not using is
   * written as a zero term — see `assignment-payload`.
   *
   * `Facility` is the site-wide one — see `sharedAssignmentFacility`. The endpoint reads a facility off
   * every entry whichever side of the toggle wrote it, so leaving it out fails the write.
   */
  getConfiguration(): HCMStaffAssignMethod {
    const raw = this.theForm.getRawValue() as {
      AssignBy: AssignByMode;
      FirstAssignment: number | null;
      SecondAssignment: number | null;
    };
    const twoFields = raw.AssignBy === 'two';
    const assignment: HCMStaffAssignMethodAssignment = {
      Facility: sharedAssignmentFacility(),
      SingleAssignment: twoFields ? emptyTerm() : this.termFor(raw.FirstAssignment),
      FirstAssignment: twoFields ? this.termFor(raw.FirstAssignment) : emptyTerm(),
      SecondAssignment: twoFields ? this.termFor(raw.SecondAssignment) : emptyTerm(),
    };
    return {
      MultipleAssignment: false,
      Assignments: [assignment],
    };
  }

  private termFor(oid: number | null): DictTerm {
    return assignmentTerm(this.assignmentFieldOptions, oid);
  }

  /**
   * A field cannot be used twice, and every visible dropdown has to be answered.
   *
   * `duplicateAssignment` is not reachable by picking now that the first field is kept out of the second
   * dropdown; it stands as a guard on a stored pair read back already colliding.
   */
  private configurationValidator(group: AbstractControl): ValidationErrors | null {
    const mode = group.get('AssignBy')?.value as AssignByMode;
    const first = Number(group.get('FirstAssignment')?.value) || 0;
    const second = Number(group.get('SecondAssignment')?.value) || 0;

    if (!first) {
      return { firstAssignmentRequired: true };
    }
    if (mode === 'two') {
      if (!second) {
        return { secondAssignmentRequired: true };
      }
      if (first === second) {
        return { duplicateAssignment: true };
      }
    }
    return null;
  }

  get isDirty(): boolean {
    return this.theForm.dirty;
  }

  get saveDisabled(): boolean {
    return this.theForm.invalid;
  }

  /**
   * Whether the configuration is too incomplete to write, regardless of whether it has been edited.
   *
   * Separate from `saveDisabled` because the "Multiple Facility Assignments" selection changing is a
   * change to save on its own, and that still must not post an unanswered dropdown.
   */
  get saveIncomplete(): boolean {
    return this.theForm.invalid;
  }

  /** Writes the site's one assignment method, then reads it back so the form matches what was stored. */
  save(): Observable<number> {
    return this.hcmApiService.hCMStaffAssignMethodSet(this.getConfiguration()).pipe(
      tap(() => {
        this.theForm.markAsPristine();
        this.load(true);
      })
    );
  }

  /**
   * The dropdown options and the stored assignment method, read together so the form is only populated
   * once its options are in hand — a selected dictionary number has no label to show before then.
   *
   * The options come from `readAssignmentFieldOptions`, shared with the per-facility screen: the two
   * sides of the toggle have to offer the same fields, and the dictionary the list stands in for is
   * documented in one place rather than in each caller.
   *
   * `fillFromStored` is false on the initial load: the page opens on empty dropdowns whatever is stored,
   * so the site's assignment fields are chosen afresh. The re-read after a save passes true, so the
   * form shows what was just written.
   */
  private load(fillFromStored: boolean): void {
    this.subSink.sink = forkJoin({
      options: readAssignmentFieldOptions(this.dictionaryService),
      assignMethod: this.hcmApiService.hCMStaffAssignMethodGet(),
    }).subscribe({
      next: ({ options, assignMethod }) => {
        if (!options.length) {
          this.toastService.ErrorToast(
            'No assignment fields are available',
            'The assignment field dictionary returned no entries.'
          );
        }
        this.assignmentFieldOptions = options;
        this.assignmentFieldsLoaded = true;
        if (fillFromStored) {
          this.applyAssignMethod(assignMethod);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.assignmentFieldsLoaded = true;
        this.toastService.ErrorToast('Failed to load the assignment configuration', 'Please try again.');
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * Fills the form from the stored method. An unset method leaves the form on its defaults.
   *
   * Only a method stored on this side of the toggle is shown. A per-facility one — `MultipleAssignment`
   * true — belongs to one facility rather than the whole site, so switching "Multiple Facility
   * Assignments" off starts the dropdowns empty, the same way the per-facility grid ignores a site-wide
   * method when the toggle is switched on.
   */
  private applyAssignMethod(assignMethod: HCMStaffAssignMethod): void {
    this.storedAssignment = assignMethod?.MultipleAssignment ? null : assignMethod?.Assignments?.[0] ?? null;
    const single = Number(this.storedAssignment?.SingleAssignment?.OID) || null;
    const first = single ?? (Number(this.storedAssignment?.FirstAssignment?.OID) || null);
    if (!first) {
      return;
    }
    this.theForm.patchValue(
      {
        AssignBy: single ? 'single' : 'two',
        FirstAssignment: first,
        SecondAssignment: single ? null : Number(this.storedAssignment?.SecondAssignment?.OID) || null,
      },
      { emitEvent: false }
    );
    // Mark pristine after change detection completes to prevent race conditions
    this.ngZone.run(() => {
      setTimeout(() => {
        this.theForm.markAsPristine();
      });
    });
    // What was read back is the stored setup, not a field this user has left empty.
    this.secondAssignmentTouched = false;
    this.firstAssignmentTouched = false;
  }
}
