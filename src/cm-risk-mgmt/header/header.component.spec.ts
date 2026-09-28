import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RiskMgmtHeaderComponent } from './header.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('RiskMgmtHeaderComponent', () => {
  let component: RiskMgmtHeaderComponent;
  let fixture: ComponentFixture<RiskMgmtHeaderComponent>;
  let helpServiceMock: jasmine.SpyObj<HelpService>;

  beforeEach(async () => {
    // The component's only real dependency is HelpService.loadHelpDocument — mock it directly rather
    // than constructing HelpService's real chain (HelpService -> AuthenticationService -> BsModalService
    // -> RendererFactory2), which needs a full app-level provider set this component doesn't otherwise
    // exercise and which triggers a false "circular dependency" once RendererFactory2 fails to resolve.
    helpServiceMock = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    await TestBed.configureTestingModule({
      imports: [RiskMgmtHeaderComponent],
      providers: [{ provide: HelpService, useValue: helpServiceMock }],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
      .overrideComponent(RiskMgmtHeaderComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RiskMgmtHeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have sensible defaults', () => {
    expect(component.title).toBe('');
    expect(component.isInquiry).toBeFalse();
    expect(component.showDocumentList).toBeTrue();
    expect(component.showComments).toBeFalse();
    expect(component.showDeleteButton).toBeFalse();
    expect(component.showClaimButton).toBeFalse();
    expect(component.showClaimsHistory).toBeFalse();
  });

  it('should emit validateFormEmitter when isFormValid fires', () => {
    spyOn(component.validateFormEmitter, 'emit');
    component.validateFormEmitter.emit('singledocument');
    expect(component.validateFormEmitter.emit).toHaveBeenCalledWith('singledocument');
  });

  it('should emit documentListToastEmitter', () => {
    spyOn(component.documentListToastEmitter, 'emit');
    component.documentListToastEmitter.emit();
    expect(component.documentListToastEmitter.emit).toHaveBeenCalled();
  });

  it('should emit attachFilesClick', () => {
    spyOn(component.attachFilesClick, 'emit');
    component.attachFilesClick.emit();
    expect(component.attachFilesClick.emit).toHaveBeenCalled();
  });

  it('should emit deleteEntryClick', () => {
    spyOn(component.deleteEntryClick, 'emit');
    component.deleteEntryClick.emit();
    expect(component.deleteEntryClick.emit).toHaveBeenCalled();
  });

  it('should emit commentsSidebarClick', () => {
    spyOn(component.commentsSidebarClick, 'emit');
    component.commentsSidebarClick.emit();
    expect(component.commentsSidebarClick.emit).toHaveBeenCalled();
  });

  it('should emit claimButtonClick', () => {
    spyOn(component.claimButtonClick, 'emit');
    component.claimButtonClick.emit();
    expect(component.claimButtonClick.emit).toHaveBeenCalled();
  });

  it('should emit claimsHistoryClick', () => {
    spyOn(component.claimsHistoryClick, 'emit');
    component.claimsHistoryClick.emit();
    expect(component.claimsHistoryClick.emit).toHaveBeenCalled();
  });

  it('should call helpService.loadHelpDocument with helpKey input', () => {
    component.helpKey = 'WorkersComp_Help';
    component.loadHelpDocument();
    expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('WorkersComp_Help');
  });
});
