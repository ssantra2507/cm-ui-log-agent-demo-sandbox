import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ListDropdownComponent } from './list-dropdown.component';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { Router, ActivatedRoute } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { OpenitemsService } from 'src/cm-services/public-api';

xdescribe('ListDropdownComponent', () => {
  let component: ListDropdownComponent;
  let fixture: ComponentFixture<ListDropdownComponent>;
  let mockNavigatePillsService: jasmine.SpyObj<NavigatePillsService>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockActivatedRoute;

  beforeEach(async () => {
    mockNavigatePillsService = jasmine.createSpyObj('NavigatePillsService', ['openReviewInNewPill']);
    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', ['getItemByProp', 'isSameEncounter']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockActivatedRoute = {
      snapshot: { paramMap: { get: jasmine.createSpy().and.returnValue('123') } },
    };
    await TestBed.configureTestingModule({
      imports: [ListDropdownComponent],
      providers: [
        { provide: NavigatePillsService, useValue: mockNavigatePillsService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: Router, useValue: mockRouter },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ListDropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
