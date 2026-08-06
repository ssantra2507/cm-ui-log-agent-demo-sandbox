import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DictTerm } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { forkJoin } from 'rxjs';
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
export class RecipientMultiselectComponent {
  private scheduleReportingService = inject(ScheduleReportingService);
  private authService = inject(AuthenticationService);
  private coreService = inject(CoreService);
  private destroyRef = inject(DestroyRef);

  public label = input<string>('Recipients');
  public required = input<boolean>(true);
  public invalid = input<boolean>(false);
  // null = not provided (load default user); Recipient[] = use as-is (even if empty)
  public initialRecipients = input<Recipient[] | null>(null);

  public recipientsChanged = output<Recipient[]>();

  public selectedRecipients = signal<Recipient[]>([]);
  public selectedIds = computed(() => this.selectedRecipients().map((r) => r.id));
  public selectedTerm = new FormControl<DictTerm>(null);

  private recipientsInitialized = false;
  // undefined = first run (never seen a value yet)
  private prevInitial: Recipient[] | null | undefined = undefined;

  constructor() {
    effect(() => {
      const oid = this.authService.getUser()?.OID;
      const initial = this.initialRecipients();

      if (initial !== null) {
        // Apply when: null→non-null transition (restore after reset) OR new reference
        // (guards against re-emitting on routine user add/remove which would loop).
        const current = untracked(() => this.selectedRecipients());
        if (this.prevInitial === null || current !== initial) {
          this.selectedRecipients.set(initial);
          this.recipientsChanged.emit(initial);
        }
        this.prevInitial = initial;
        return;
      }

      // initial === null
      // non-null → null transition means parent called resetState(); reset the gate
      // so the default-user load runs again when the sidebar next opens.
      if (this.prevInitial !== null && this.prevInitial !== undefined) {
        this.recipientsInitialized = false;
      }
      this.prevInitial = null;

      if (!oid || this.recipientsInitialized) return;
      this.recipientsInitialized = true;

      forkJoin({
        userDefn: this.coreService.dictItemGet(DictionaryEnum.UserDefn, oid, 0),
        hasEmail: this.scheduleReportingService.userDefnCheckMailID(oid),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(({ userDefn, hasEmail }) => {
          const resolvedName = userDefn?.Name ?? '';
          if (!oid || !resolvedName) return;
          // initialRecipients may have been set while the HTTP call was in flight (edit mode);
          // if so, don't overwrite the already-applied recipient list with the default user.
          if (this.initialRecipients() !== null) return;

          const defaultRecipient: Recipient = { id: oid, name: resolvedName, sendEmail: hasEmail, hasEmail };
          this.selectedRecipients.set([defaultRecipient]);
          this.recipientsChanged.emit(this.selectedRecipients());
        });
    });
  }

  public onRecipientSelected(term: DictTerm): void {
    if (!term?.OID) return;

    if (this.selectedIds().includes(Number(term.OID)) || this.selectedIds().includes(term.OID)) {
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
