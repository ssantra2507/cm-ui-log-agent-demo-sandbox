import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TableModule } from 'primeng/table';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { SpecialinstructionsComponent } from './specialinstructions.component';

describe('SpecialinstructionsComponent', () => {
  let component: SpecialinstructionsComponent;
  let fixture: ComponentFixture<SpecialinstructionsComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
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
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SpecialinstructionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
