let applicationReady = false;

export function isApplicationReady(): boolean {
  return applicationReady;
}

export function setApplicationReady(ready: boolean): void {
  applicationReady = ready;
}
