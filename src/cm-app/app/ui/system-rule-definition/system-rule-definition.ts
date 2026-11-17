import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, Input, NgZone, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DictTerm } from 'projects/cm-midas-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/public-api';

@Component({
  selector: 'cm-app-system-rule-definition',
  imports: [FormsModule,CommonModule],
  schemas:[CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './system-rule-definition.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './system-rule-definition.scss',
})
export class SystemRuleDefinitionSideBarComponent implements OnInit {
  @Input() sysRuleFunctionsDetails;
 @Input() sidebarState;
 @Input() popOutStatus;
  lookupID: number;
  public sysRuleFunctionsPage: number = 1;
  public readonly sysRuleFunctionsPageSize: number = 10;

  get sysRuleFunctionsTotal() {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.sysRuleFunctionsDetails?.functions?.length ?? 0;
  }

  get sysRuleFunctionsPagedRows() {
    const rows = this.sysRuleFunctionsDetails?.functions ?? [];
    const start = (this.sysRuleFunctionsPage - 1) * this.sysRuleFunctionsPageSize;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return rows.slice(start, start + this.sysRuleFunctionsPageSize);
  }

  private sysRuleZone = inject(NgZone);
  private sysRuleCdRef = inject(ChangeDetectorRef);
  private sidebarCommentStatus= inject(SidebarCommentsService);
  private authenticationService = inject(AuthenticationService)

  onSysRuleFunctionsPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    const nextPage = detail.page ?? detail.current ?? 1;
    this.sysRuleZone.run(() => {
      this.sysRuleFunctionsPage = nextPage;
      this.sysRuleCdRef.detectChanges();
    });
  }


  ngOnInit(): void {
    this.lookupID = this.authenticationService.getSessionId();

  }

  removeSysRuleFunction(row: unknown): void {
    const index = this.sysRuleFunctionsDetails?.functions?.indexOf(row);
    if (index !== undefined && index !== -1) {
      this.sysRuleFunctionsDetails.functions.splice(index, 1);
      this.sysRuleCdRef.detectChanges();
    }
  }

  addSysRuleFunctionRow(): void {
    this.sysRuleFunctionsDetails ??= {
      title: 'Rule Functions',
      functions: [],
    };

    // Add at beginning
    this.sysRuleFunctionsDetails.functions.unshift({
      Function: '',
      FunctionDictTerm: {} as DictTerm,
      FocusOrReportName: '',
    });

    // Always show first page since new row is inserted at the top
    this.sysRuleFunctionsPage = 1;

    this.sysRuleCdRef.detectChanges();
  }

    closeSysRuleFunctionsSidebar() {
    this.sidebarCommentStatus.setSysRuleFunctionsSidebarStatus(false);
  }

}
