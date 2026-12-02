// Global type augmentations for browser APIs used in the portal

interface Window {
  JitsiMeetExternalAPI: new (
    domain: string,
    options: {
      roomName: string;
      parentNode: HTMLElement;
      jwt?: string;
      userInfo?: Record<string, unknown>;
      configOverwrite?: Record<string, unknown>;
      interfaceConfigOverwrite?: Record<string, unknown>;
    }
  ) => {
    dispose: () => void;
    on: (event: string, cb: () => void) => void;
  };
}
