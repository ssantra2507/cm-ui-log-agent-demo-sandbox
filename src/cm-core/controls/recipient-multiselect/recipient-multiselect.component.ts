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
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DictTerm } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin, take } from 'rxjs';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./recipient-multiselect.component.scss'],
})
export class RecipientMultiselectComponent {
  private scheduleReportingService = inject(ScheduleReportingService);
  private authService = inject(AuthenticationService);
  private coreService = inject(CoreService);
  private destroyRef = inject(DestroyRef);
  private modalService = inject(BsModalService);

  public label = input<string>('Recipients');
  public required = input<boolean>(true);
  public invalid = input<boolean>(false);
  // null = not provided (load default user); Recipient[] = use as-is (even if empty)
  public initialRecipients = input<Recipient[] | null>(null);

  public recipientsChanged = output<Recipient[]>();

  public selectedRecipients = signal<Recipient[]>([]);
  public selectedIds = computed(() => this.selectedRecipients().map((r) => r.id));
  public searchText = new FormControl<string>('');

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

          const defaultRecipient: Recipient = { id: oid, name: resolvedName, sendEmail: hasEmail, hasEmail };
          this.selectedRecipients.set([defaultRecipient]);
          this.recipientsChanged.emit(this.selectedRecipients());
        });
    });
  }

  public openRecipientLookup(): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.UserDefn,
        fieldLabelText: this.label(),
        seedValue: this.searchText.value?.trim() || null,
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        // greys already-picked recipients (dictlookup.component.ts isIgnored)
        ignoreList: this.selectedIds(),
        filterParameter: 'UserDefnUsers',
      },
      'dictionary-lookup-modal',
      false
    );
    const ref = this.modalService.show(DictLookupComponent, modalOptions);

    ref.onHide.pipe(take(1)).subscribe(() => {
      const ids = this.selectedIds().map(Number);
      const picked = ((ref.content?.selectedData ?? []) as DictTerm[]).filter(
        (term) => term?.OID && !ids.includes(Number(term.OID))
      );
      if (!picked.length) return;

      forkJoin(picked.map((term) => this.scheduleReportingService.userDefnCheckMailID(term.OID)))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((emailFlags: boolean[]) => {
          const added: Recipient[] = picked.map((term, i) => ({
            id: Number(term.OID),
            name: term.Name,
            sendEmail: emailFlags[i],
            hasEmail: emailFlags[i],
          }));
          this.selectedRecipients.update((current) => [...current, ...added]);
          this.searchText.setValue('', { emitEvent: false });
          this.recipientsChanged.emit(this.selectedRecipients());
        });
    });
  }

  public onSearchKeyPressed(event: KeyboardEvent): void {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    this.openRecipientLookup();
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
