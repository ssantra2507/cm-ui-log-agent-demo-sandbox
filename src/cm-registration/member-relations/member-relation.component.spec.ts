import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MemberRelationsComponent } from './member-relation.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DebugElement } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';

xdescribe('MemberRelationsComponent', () => {
  let component: MemberRelationsComponent;
  let fixture: ComponentFixture<MemberRelationsComponent>;
  let httpClient: HttpClient;
  let httpTestingController: HttpClientTestingModule;
  let autheService: AuthenticationService;
  let debugElement: DebugElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MemberRelationsComponent],
      imports: [ModalModule.forRoot(), HttpClientTestingModule, RouterTestingModule],
      providers: [BsModalRef, BsModalService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MemberRelationsComponent);
    component = fixture.componentInstance;
    httpTestingController = HttpClientTestingModule;
    // httpClient = HttpClient;
    autheService = debugElement.injector.get(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
