import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root',
})
export class OktaLogoutService {
  constructor(private router: Router) {}

  /**
   * Performs SAML logout for Okta
   * @param email User email to include in the SAML logout request
   * @param sloURL Single Logout URL for Okta
   * @param thumbprint Certificate thumbprint for signing the request
   */
  logoutOkta(email: string, sloURL: string, thumbprint: string): void {
    if (!email) {
      this.logout();
      return;
    }

    const id = 'pfx' + this.generateGuid();
    const issueInstant = new Date().toISOString();
    const spIssuer = 'urn:symplr:clientonlyweb';
    const nameIDFormat = 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress';

    const logoutRequestXml = `
      <samlp:LogoutRequest 
          xmlns:samlp='urn:oasis:names:tc:SAML:2.0:protocol'
          xmlns:saml='urn:oasis:names:tc:SAML:2.0:assertion'
          xmlns:ds='http://www.w3.org/2000/09/xmldsig#'
          ID='${id}' 
          Version='2.0' 
          IssueInstant='${issueInstant}' 
          Destination='${sloURL}'>
        <saml:Issuer>${spIssuer}</saml:Issuer>
        <saml:NameID SPNameQualifier='${spIssuer}' Format='${nameIDFormat}'>${email}</saml:NameID>
      </samlp:LogoutRequest>`;

    const signingCert = this.getCertificateFromStore(thumbprint);

    if (signingCert && signingCert.hasPrivateKey) {
      const signedXml = this.signLogoutRequest(logoutRequestXml, signingCert);
      const samlRequest = btoa(signedXml);

      // Clear session storage
      sessionStorage.clear();
      localStorage.removeItem('user-token'); // Adjust based on your token storage approach

      // Create and submit form
      this.submitSamlRequest(sloURL, samlRequest);
    } else {
      this.logout();
    }
  }

  /**
   * Regular logout without SAML
   */
  private logout(): void {
    // Clear local session data
    sessionStorage.clear();
    localStorage.removeItem('user-token'); // Adjust based on your token storage

    // Redirect to login page
    this.router.navigate(['/login']);
  }

  /**
   * Creates a GUID
   */
  private generateGuid(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /**
   * Retrieves certificate from store
   * Note: In a browser environment, you'll likely need to store/retrieve
   * certificates differently. This is a placeholder for the equivalent functionality.
   */
  private getCertificateFromStore(thumbprint: string): any {
    // In Angular/browser, you'd likely have the certificate information
    // stored or retrieved differently, possibly via an API call
    // This is a placeholder that you'll need to implement based on your specific setup

    // Example implementation:
    return this.certificateService.getCertificateByThumbprint(thumbprint);
  }

  /**
   * Signs the SAML logout request
   * Note: Actual XML signing in browser environments requires specific libraries
   */
  private signLogoutRequest(xmlString: string, certificate: any): string {
    // This is a placeholder - actual XML signing in browser requires specific libraries
    // You'll need to implement this using a library like jsrsasign or forge

    // Example conceptual implementation (not actual working code):
    // return xmlSigner.signXml(xmlString, certificate.privateKey);

    // Until you implement real signing:
    console.warn('XML signing not fully implemented');
    return xmlString;
  }

  /**
   * Creates and submits a form with the SAML request
   */
  private submitSamlRequest(sloURL: string, samlRequest: string): void {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = sloURL;
    form.style.display = 'none';

    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'SAMLRequest';
    input.value = samlRequest;

    form.appendChild(input);
    document.body.appendChild(form);
    form.submit();
  }
}
