import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { of } from 'rxjs';
import { map, startWith, switchMap } from 'rxjs/operators';

import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Bumps on every event of the form `form` holds (`AbstractControl.events`). Call in an injection context. */
export const formEventTick = (form: Signal<AbstractControl | null | undefined>): Signal<number> => {
  let count = 0;
  return toSignal(
    toObservable(form).pipe(
      switchMap((value) => (value ? value.events.pipe(startWith(null)) : of(null))),
      map(() => ++count)
    ),
    { initialValue: 0 }
  );
};

/** A control's inline error: `Utilities.hasError` holds a lone `required` until `submitted`, and any error waits for touch. */
export const inlineError = (control: AbstractControl | null | undefined, label: string, submitted: boolean): string => {
  if (!control || control.disabled || !(control.touched || submitted) || !Utilities.hasError(control, submitted)) {
    return '';
  }
  return control.hasError('required') ? constantRDE.required : `${Utilities.validationError(control, label, true) || ''}`;
};
