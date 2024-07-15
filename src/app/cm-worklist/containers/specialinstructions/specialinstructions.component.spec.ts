import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { TableModule } from 'primeng/table';
import { TestHarness } from 'src/app/cm-core/classes/testharness';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { SpecialinstructionsComponent } from './specialinstructions.component';
import { HttpClient } from '@angular/common/http';

describe('SpecialinstructionsComponent', () => {
  let component: SpecialinstructionsComponent;
  let fixture: ComponentFixture<SpecialinstructionsComponent>;
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SpecialinstructionsComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        TableModule,
      ],
      providers: [BsModalService, BsModalRef],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SpecialinstructionsComponent);
    component = fixture.componentInstance;
    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
