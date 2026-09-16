import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { MidasFunctions, MsgBoardMessageDefinition } from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { PillEntity } from 'src/cm-model/public-api';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';

interface MessageBoardState extends PillEntity {
  selectedFilter?: string;
  includeExpired?: boolean;
  searchText?: string;
}

@Component({
  selector: 'cm-app-message-board',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    CmCoreModule,
    TableModule,
  ],
  templateUrl: './message-board.component.html',
  styleUrl: './message-board.component.scss',
})
export class MessageBoardComponent
  extends OpenComponent<MessageBoardState>
  implements OnInit, OnDestroy
{
  private route = inject(ActivatedRoute);
  private messageBoardService = inject(MessageBoardService);
  private sidebarCommentService = inject(SidebarCommentsService);
  private patientService = inject(PatientService);
  private authenticationService = inject(AuthenticationService);
  private helpService = inject(HelpService);
  private cdr = inject(ChangeDetectorRef);

  functionCode: MidasFunctions = 'MBALL' as MidasFunctions;

  /** Display filter: 'all' | 'sentByYou' | 'sentToYou' */
  selectedFilter = signal<string>('sentByYou');
  includeExpired = signal<boolean>(false);
  searchText = signal<string>('');
  messages = signal<MsgBoardMessageDefinition[]>([]);
  isLoading = signal<boolean>(false);
  hasMBALL = signal<boolean>(false);

  /** Handler to store data on page close/refresh */
  @HostListener('window:pagehide')
  pagehideHandler() {
    this.saveDataToSessionStorage();
  }

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode =
      (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? this.functionCode;

    // CF-030: Clear patient context for system-level utility
    this.patientService.clearPatient();

    // Check MBALL security
    this.hasMBALL.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('MBALL' as MidasFunctions)
    );

    // Default filter: users without MBALL only see "sentByYou"
    if (!this.hasMBALL()) {
      this.selectedFilter.set('sentByYou');
    }

    // Initialize pill tracking
    this.initializePageTracking();

    // Subscribe to save events from the sidebar entry panel
    this.subSink.sink = this.sidebarCommentService.messageBoardSaved$.subscribe(() => {
      this.loadMessages();
    });

    // Subscribe to pill close events
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      console.log('[MessageBoard] Pill close event received:', event, 'footerItemIndex:', this.footerItemIndex);
      if (event?.id === this.footerItemIndex) {
        console.log('[MessageBoard] Closing this pill');
        this.closePill();
      }
    });
  }

  loadMessages(): void {
    this.isLoading.set(true);
    const filter = this.selectedFilter();
    const getAll = filter === 'all';
    const sentToYou = filter === 'sentToYou';

    this.subSink.sink = this.messageBoardService
      .getMessageBoardDefinitions(getAll, sentToYou, this.includeExpired(), this.searchText() || undefined)
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          this.messages.set(response?.Definitions ?? []);
          this.isLoading.set(false);
          this.cdr.markForCheck();
        },
        error: () => {
          this.messages.set([]);
          this.isLoading.set(false);
          this.cdr.markForCheck();
        },
      });
  }

  onFilterChange(filter: string): void {
    this.selectedFilter.set(filter);
    this.loadMessages();
    this.saveDataToSessionStorage();
  }

  onIncludeExpiredChange(value: boolean): void {
    this.includeExpired.set(value);
    this.loadMessages();
    this.saveDataToSessionStorage();
  }

  onSearchChange(value: string): void {
    this.searchText.set(value);
    this.loadMessages();
    this.saveDataToSessionStorage();
  }

  openCreatePanel(): void {
    this.sidebarCommentService.setMessageBoardSidebarStatus(true);
    this.sidebarCommentService.setMessageBoardDetails({
      message: null,
      recipients: [],
      isCreateMode: true,
      id: 'sidebarMessageBoard',
    });
  }

  openEditPanel(definition: MsgBoardMessageDefinition): void {
    this.subSink.sink = this.messageBoardService
      .getMessageBoardRecipient(definition.ReferenceID)
      .pipe(take(1))
      .subscribe((recipient) => {
        this.sidebarCommentService.setMessageBoardSidebarStatus(true);
        this.sidebarCommentService.setMessageBoardDetails({
          message: definition,
          recipients: recipient ? [recipient] : [],
          isCreateMode: false,
          id: 'sidebarMessageBoard',
        });
      });
  }

  deleteMessage(definition: MsgBoardMessageDefinition): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Message',
        message: 'Are you sure you want to delete this message?',
        responseButtons: [
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-modal'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      // CF-008: Only proceed on explicit 'Yes'
      if (modalRef.content?.value === 'Yes') {
        this.subSink.sink = this.messageBoardService
          .deleteMessageBoardMessages([definition])
          .pipe(take(1))
          .subscribe({
            next: () => {
              this.loadMessages();
            },
          });
      }
    });
  }

  /** Check if current user is the author of a message */
  isAuthor(message: MsgBoardMessageDefinition): boolean {
    const currentUserOID = this.authenticationService.getUser()?.OID;
    return message?.From?.OID === currentUserOID;
  }

  /** Check if user can edit/delete a message (author OR has MBALL) */
  canModify(message: MsgBoardMessageDefinition): boolean {
    return this.isAuthor(message) || this.hasMBALL();
  }

  /** Initialize pill tracking and restore state if returning to existing pill */
  protected initializePageTracking(): void {
    console.log('[MessageBoard] Initializing page tracking, functionCode:', this.functionCode);

    const foundPill = this.getOrInitializePill({
      Name: 'Message Board',
      Description: 'Message Board',
      Route: `/system-management/message-board/${this.functionCode}`,
      componentKey: `${this.functionCode}`,
    });

    console.log('[MessageBoard] Pill initialized, foundPill:', foundPill, 'footerItemIndex:', this.footerItemIndex);

    // Update footer with current info
    this.updateMyFooter({
      description: 'Message Board',
      selected: true,
    });

    // Restore state if returning to existing pill
    if (foundPill) {
      this.assignDataFromStorage();
    }

    // Load messages with current filters (either restored or default)
    this.loadMessages();
  }

  /** Restore state from session storage */
  protected assignDataFromStorage(): void {
    const storedData = this.getStoredData();
    if (storedData) {
      if (storedData.selectedFilter) {
        this.selectedFilter.set(storedData.selectedFilter);
      }
      if (storedData.includeExpired !== undefined) {
        this.includeExpired.set(storedData.includeExpired);
      }
      if (storedData.searchText) {
        this.searchText.set(storedData.searchText);
      }
    }
  }

  /** Save current state to session storage */
  protected getDataToStore(): MessageBoardState | string {
    return {
      selectedFilter: this.selectedFilter(),
      includeExpired: this.includeExpired(),
      searchText: this.searchText(),
    };
  }

  /** Handle pill close event - called when user clicks X on footer pill */
  private closePill(): void {
    this.cleanupAndNavigate();
  }

  /** Cleanup page and navigate to previously opened pill */
  private cleanupAndNavigate(): void {
    console.log('[MessageBoard] cleanupAndNavigate called');

    // Save current state before closing
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
      console.log('[MessageBoard] Saved data to session storage');
    }

    // Get return route before purging pill (must be called before purgeSelf)
    const returnRoute = this.getReturnRoute();
    console.log('[MessageBoard] Return route:', returnRoute);

    // Close pill and remove pill tracking data from session
    this.purgeSelf();
    console.log('[MessageBoard] Pill purged');

    // Navigate to previously accessed pill or home
    // Ensure we have a valid route, default to /home if none found
    const targetRoute = returnRoute && returnRoute !== '' ? returnRoute : '/home';
    console.log('[MessageBoard] Navigating to:', targetRoute);
    this.router.navigate([targetRoute]);
  }

  ngOnDestroy(): void {
    // Store data in session when leaving the page, unless logging out
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }
    this.subSink.unsubscribe();
  }

  onHelp(): void {
    this.helpService.loadHelpDocument('');
  }
}
