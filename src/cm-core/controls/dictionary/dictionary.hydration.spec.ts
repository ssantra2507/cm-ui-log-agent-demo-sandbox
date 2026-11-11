import { Component, ChangeDetectionStrategy } from '@angular/core';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { CoreService as ApiCoreService, HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { DictionaryComponent } from './dictionary.component';

// Reproduces the rule-builder scenario: a hydrated DictTerm shown when the edit block is
// freshly created (readOnly false). Tests whether [value] vs formControlName renders the input text.
@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (!readOnly) {
      <cm-dictionary id="viaValue" [displayFields]="['Name']" [value]="term" [readonly]="false"></cm-dictionary>
      <div [formGroup]="fg">
        <cm-dictionary id="viaFcn" [displayFields]="['Name']" formControlName="FieldTerm" [readonly]="false"></cm-dictionary>
      </div>
    }
  `,
})
class HostComponent {
  readOnly = true;
  term = { OID: 5, Name: 'Diagnosis', Code: '' };
  fg = new FormGroup({ FieldTerm: new FormControl<any>({ OID: 5, Name: 'Diagnosis', Code: '' }) });
}

describe('cm-dictionary hydration ([value] vs formControlName)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        TypeaheadModule,
        ModalModule,
        TooltipModule,
        RouterTestingModule.withRoutes([]),
        NgIdleKeepaliveModule.forRoot(),
      ],
      declarations: [DictionaryComponent, HostComponent],
      providers: [
        BsModalService,
        BsModalRef,
        ApiCoreService,
        ApiHomeService,
        Utilities,
        TypeaheadService,
        {
          provide: AuthenticationService,
          useValue: { getUser: () => ({}), getSessionId: () => 1, loggedIn: true, Config: { DictLookupMaxToReturn: 100 } },
        },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges(); // renders with readOnly=true → blocks not present
  });

  it('reveals whether a freshly-created edit block shows the hydrated value', async () => {
    host.readOnly = false; // mimic clicking Edit — @else block created fresh
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const viaValueInput = fixture.nativeElement.querySelector('#viaValue input') as HTMLInputElement;
    const viaFcnInput = fixture.nativeElement.querySelector('#viaFcn input') as HTMLInputElement;

    expect(viaValueInput).toBeTruthy();
    expect(viaFcnInput).toBeTruthy();

    // A one-way `[value]` binding must hydrate the visible input just as `formControlName` does — the
    // rule-builder field pickers bind `[value]` to a computed getter, not a form control. Regression for
    // the "fields blank on entering edit mode" defect: `@Input()` moved from the `_value` field onto the
    // `set value` accessor so `[value]` runs the setter that composes `valueName`.
    expect(viaValueInput.value).toBe('Diagnosis');
    expect(viaFcnInput.value).toBe('Diagnosis');
  });
});
