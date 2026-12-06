export type SiteProfile = {
  id: string;
  name: string;
  urlPattern: string;
  builtIn?: boolean;
  questionSelectors: string[];
  answerInputSelectors: string[];
  optionSelectors: string[];
  nextButtonSelectors: string[];
  submitButtonSelectors: string[];
  nextTexts: string[];
  submitTexts: string[];
  codeMode: 'auto' | 'text' | 'monaco' | 'codemirror' | 'ace';
  optionLetters: string;
  notes?: string;
  updatedAt?: number;
};

export type RunMode = 'option' | 'option-text' | 'text' | 'code' | 'none';

export type Run = {
  id: string;
  ts: number;
  site: string;
  url: string;
  question: string;
  answer: string;
  mode: RunMode;
  status: 'filled' | 'failed';
  note?: string;
};

export type CloudSettings = {
  url: string;
  anonKey: string;
  enabled: boolean;
};

export type Settings = {
  stepDelay: number;
  confirmSubmit: boolean;
  autoCaptureNext: boolean;
  copyQuestion: boolean;
  dryRun: boolean;
  showBubble: boolean;
  dashboardUrl: string;
  cloud: CloudSettings;
};

export type SyncState = 'idle' | 'syncing' | 'error' | 'ok';

export type Store = {
  profiles: SiteProfile[];
  runs: Run[];
  settings: Settings;
  updatedAt: number;
};
