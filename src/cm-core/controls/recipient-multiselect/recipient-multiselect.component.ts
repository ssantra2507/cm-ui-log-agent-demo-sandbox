import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, input, OnInit, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DictTerm } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { map, switchMap } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/public-api';

export interface Recipient {
  id: number;
  name: string;
  sendEmail: boolean;
  hasEmail: boolean;
}

@Component({
  selector: 'recipient-multiselect',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, CmCoreModule],
  templateUrl: './recipient-multiselect.component.html',
  styleUrls: ['./recipient-multiselect.component.scss'],
})
export class RecipientMultiselectComponent implements OnInit {
  private scheduleReportingService = inject(ScheduleReportingService);
  private authService = inject(AuthenticationService);
  private coreService = inject(CoreService);

  public label = input<string>('Recipients');
  public required = input<boolean>(true);

  public recipientsChanged = output<Recipient[]>();

  public selectedRecipients = signal<Recipient[]>([]);
  public selectedIds = computed(() => this.selectedRecipients().map((r) => r.id));
  public selectedTerm = new FormControl<DictTerm>(null);

  public ngOnInit(): void {
    const oid = this.authService.getUser()?.OID;

    this.coreService
      .dictItemGet(DictionaryEnum.UserDefn, oid, 0)
      .pipe(
        switchMap((userDefn) =>
          this.scheduleReportingService.userDefnCheckMailID(oid).pipe(map((hasEmail) => ({ userDefn, hasEmail })))
        )
      )
      .subscribe(({ userDefn, hasEmail }) => {
        const resolvedName = userDefn?.Name ?? '';
        if (!oid || !resolvedName) return;
        const defaultRecipient: Recipient = { id: oid, name: resolvedName, sendEmail: hasEmail, hasEmail };
        this.selectedRecipients.set([defaultRecipient]);
        this.recipientsChanged.emit(this.selectedRecipients());
      });
  }

  public onRecipientSelected(term: DictTerm): void {
    if (!term?.OID) return;
    if (this.selectedIds().includes(term.OID)) {
      this.selectedTerm.setValue(null, { emitEvent: false });
      return;
    }

    this.scheduleReportingService.userDefnCheckMailID(term.OID).subscribe((hasEmail: boolean) => {
      const newRecipient: Recipient = { id: term.OID, name: term.Name, sendEmail: hasEmail, hasEmail };
      this.selectedRecipients.update((current) => [...current, newRecipient]);
      this.selectedTerm.setValue(null, { emitEvent: false });
      this.recipientsChanged.emit(this.selectedRecipients());
    });
  }

  public onRemoveRecipient(id: number): void {
    this.selectedRecipients.update((current) => current.filter((r) => r.id !== id));
    this.recipientsChanged.emit(this.selectedRecipients());
  }

  public onSendEmailToggle(id: number): void {
    this.selectedRecipients.update((current) =>
      current.map((r) => (r.id === id ? { ...r, sendEmail: !r.sendEmail } : r))
    );
    this.recipientsChanged.emit(this.selectedRecipients());
  }
}
