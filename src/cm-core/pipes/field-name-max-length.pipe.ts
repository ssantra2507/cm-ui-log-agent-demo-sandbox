import { Pipe, PipeTransform } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';

/** fieldNameMaxLength — the `maxlength` for a field (Criteria) name input: `max`, plus room for a
 *  `deact - ` prefix the server put on a deactivated name. Pure, so a grid cell recomputes it only when
 *  the name changes, not on every change-detection pass for every rendered row. */
@Pipe({
  name: 'fieldNameMaxLength',
  standalone: true,
})
export class FieldNameMaxLengthPipe implements PipeTransform {
  transform(name: unknown, max: number): number {
    return CMValidators.fieldNameInputMaxLength(name, max);
  }
}
