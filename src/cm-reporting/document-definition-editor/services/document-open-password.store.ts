import { Injectable } from '@angular/core';

/**
 * The password to open each password-encrypted template (Word "Encrypt with Password") this tab has opened, by name,
 * and its decrypted body as last edited. Memory only — never pill/session storage — so both survive pill switches
 * (the editor component may be torn down) and are gone on reload. The editor forgets an entry when its definition closes.
 */
@Injectable({ providedIn: 'root' })
export class DocumentOpenPasswordStore {
  private readonly passwords = new Map<string, string>();
  private readonly bodies = new Map<string, string>();

  get(name: string): string | null {
    return this.passwords.get(DocumentOpenPasswordStore.key(name)) ?? null;
  }

  set(name: string, password: string): void {
    this.passwords.set(DocumentOpenPasswordStore.key(name), password);
  }

  /** The decrypted DOCX the pill would otherwise keep in session storage (`lastBody`). */
  getBody(name: string): string {
    return this.bodies.get(DocumentOpenPasswordStore.key(name)) ?? '';
  }

  setBody(name: string, docxBase64: string): void {
    this.bodies.set(DocumentOpenPasswordStore.key(name), docxBase64);
  }

  forget(name: string): void {
    this.passwords.delete(DocumentOpenPasswordStore.key(name));
    this.bodies.delete(DocumentOpenPasswordStore.key(name));
  }

  /** A rename moves the body file (D9), so the password and body follow it. */
  move(oldName: string, newName: string): void {
    const password = this.get(oldName);
    const body = this.getBody(oldName);
    this.forget(oldName);
    if (password !== null) {
      this.set(newName, password);
    }
    if (body) {
      this.setBody(newName, body);
    }
  }

  /** Names are case-insensitive in MIDAS+ (`_WORDDOC.DOC` lookup). */
  private static key(name: string): string {
    return (name ?? '').trim().toUpperCase();
  }
}
