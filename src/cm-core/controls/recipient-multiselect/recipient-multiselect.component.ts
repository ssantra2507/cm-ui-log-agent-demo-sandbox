import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { forkJoin } from 'rxjs';
import { DictTerm } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';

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
  imports: [FormsModule],
  templateUrl: './recipient-multiselect.component.html',
  styleUrls: ['./recipient-multiselect.component.scss'],
})
export class RecipientMultiselectComponent {
  private modalService = inject(BsModalService);
  private scheduleReportingService = inject(ScheduleReportingService);

  public label = input<string>('Recipients');
  public required = input<boolean>(true);

  public recipientsChanged = output<Recipient[]>();

  public selectedRecipients = signal<Recipient[]>([]);
  public searchText = '';

  public onBrowseRecipients(): void {
    const ignoreList = this.selectedRecipients().map((r) => r.id);

    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.UserDefn,
        seedValue: this.searchText || '',
        selectionMode: 'multiple',
        ignoreList,
        searchSelectors: ['Code', 'Description'],
        addlParams: { FilterParameter: 'UserDefnUsers' },
        fieldLabelText: this.label(),
        filter: 'UserDefnUsers',
        filterParameter: 'UserDefnUsers',
      },
      'dictionary-lookup-modal',
      false
    );

    const bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const subscription = this.modalService.onHide.subscribe(() => {
      subscription.unsubscribe();

      if (bsModalRef.content?.selectedData?.length > 0) {
        const selectedItems: DictTerm[] = bsModalRef.content.selectedData;
        const emailChecks$ = selectedItems.map((item) =>
          this.scheduleReportingService.userDefnCheckMailID(item.OID)
        );

        forkJoin(emailChecks$).subscribe((results: boolean[]) => {
          const newRecipients: Recipient[] = selectedItems.map((item, index) => ({
            id: item.OID,
            name: item.Name,
            sendEmail: results[index],
            hasEmail: results[index],
          }));

          this.selectedRecipients.update((current) => [...current, ...newRecipients]);
          this.searchText = '';
          this.recipientsChanged.emit(this.selectedRecipients());
        });
      }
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
