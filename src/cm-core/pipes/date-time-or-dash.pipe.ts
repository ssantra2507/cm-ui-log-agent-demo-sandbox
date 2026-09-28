import { DatePipe } from '@angular/common';
import { Pipe, PipeTransform, inject } from '@angular/core';

/** dateTimeOrDash — renders a legacy date+time pair (separate `*Date`/`*Time` string fields) as one
 *  unit: both formatted together, or an em dash for the whole cell when either piece is missing. Never
 *  a bare date or a bare time. */
@Pipe({
  name: 'dateTimeOrDash',
  standalone: true,
})
export class DateTimeOrDashPipe implements PipeTransform {
  private readonly datePipe = inject(DatePipe);

  transform(date: string | undefined | null, time: string | undefined | null): string {
    if (!date || !time) {
      return '—';
    }
    const formattedDate = this.datePipe.transform(date, 'MM/dd/yyyy');
    return formattedDate ? `${formattedDate} ${time}` : '—';
  }
}
