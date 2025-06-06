import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusSearchComponent } from './focus-search.component';
import { ActivatedRoute } from '@angular/router';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { HelpService } from 'projects/cm-midas-api/api/help.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';

describe('FocusSearchComponent', () => {
  let component: FocusSearchComponent;
  let fixture: ComponentFixture<FocusSearchComponent>;
  const fakeActivatedRoute = {
    snapshot: {},
  } as ActivatedRoute;
  const DictionaryS = {} as DictionaryService;
  const Help = {} as HelpService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FocusSearchComponent],
      providers: [
        { provide: ActivatedRoute, useValue: fakeActivatedRoute },
        { provide: DictionaryService, useValue: DictionaryS },
        { provide: HelpService, useValue: Help },
        CoreService,
        HelpService,
        BsModalService,
        HttpClient,
        HttpHandler,
        Idle,
        IdleExpiry,
        Keepalive,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
