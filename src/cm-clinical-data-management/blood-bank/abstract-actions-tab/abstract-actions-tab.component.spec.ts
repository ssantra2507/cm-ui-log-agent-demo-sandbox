import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA, Component, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { AbstractActionsTabComponent } from './abstract-actions-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Stub cm-comment: supplies the value accessor the real control provides, so formControlName binds. */
@Component({
  selector: 'cm-comment',
  template: '',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubCommentComponent), multi: true }],
})
class StubCommentComponent implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('AbstractActionsTabComponent', () => {
  let component: AbstractActionsTabComponent;
  let fixture: ComponentFixture<AbstractActionsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AbstractActionsTabComponent],
      providers: [{ provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show']) }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      // Swap the heavy CmCoreModule import for the bare modules the template needs; cm-comment renders
      // as an unknown element under CUSTOM_ELEMENTS_SCHEMA, which is all this tab's logic requires.
      .overrideComponent(AbstractActionsTabComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, StubCommentComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AbstractActionsTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({
      _Abstract: new UntypedFormControl(''),
      Action: new UntypedFormControl(''),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default the three secure flags to false', () => {
    expect(component.secureAbstract).toBeFalse();
    expect(component.secureAction).toBeFalse();
    expect(component.secureOverride).toBeFalse();
  });

  it('should refresh the Keyoti spell-check controls on checkSpelling()', () => {
    const spy = spyOn(Utilities, 'refreshKeyotiControls');
    component.checkSpelling();
    expect(spy).toHaveBeenCalled();
  });

  it('should render both comment fields once theForm is present', () => {
    fixture.detectChanges();
    const comments = fixture.nativeElement.querySelectorAll('cm-comment');
    expect(comments.length).toBe(2);
  });

  it('should not render the form until theForm is set', () => {
    component.theForm = undefined as any;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
