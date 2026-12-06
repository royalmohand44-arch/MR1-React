import type { Settings, SiteProfile, Store } from './types';

/**
 * الملفات المدمجة — لازم تفضل متطابقة مع extension/lib/core.js
 * (الامتداد بيدمج الملفات المخصّصة فوق دي، فلو الـ id اتغيّر هيتكرر)
 */
export const BUILTIN_PROFILES: SiteProfile[] = [
  {
    id: 'generic',
    name: 'عام — أي موقع',
    urlPattern: '*',
    builtIn: true,
    questionSelectors: [
      '[data-question]',
      '[class*="question"]',
      '[class*="Question"]',
      '[class*="prompt"]',
      '[class*="quiz"] h1, [class*="quiz"] h2, [class*="quiz"] h3, [class*="quiz"] p',
      'main h1, main h2, main h3',
      'article p, main p',
    ],
    answerInputSelectors: [
      'textarea',
      '[contenteditable="true"]',
      'input[type="text"]',
      '[class*="editor"] textarea',
      '.monaco-editor',
      '.CodeMirror',
    ],
    optionSelectors: ['input[type="radio"]', 'input[type="checkbox"]', '[role="radio"]', '[role="checkbox"]'],
    nextButtonSelectors: [],
    submitButtonSelectors: [],
    nextTexts: ['التالي', 'التالى', 'متابعة', 'استمرار', 'next', 'continue', 'skip', 'تخطي', 'تخطى'],
    submitTexts: [
      'إرسال',
      'ارسال',
      'تسليم',
      'إنهاء',
      'انهاء',
      'تأكيد',
      'submit',
      'finish',
      'done',
      'check',
      'تحقق',
      'تسليم الإجابات',
    ],
    codeMode: 'auto',
    optionLetters: 'ABCDEFGH',
  },
  {
    id: 'google-forms',
    name: 'Google Forms',
    urlPattern: 'docs.google.com/forms/*',
    questionSelectors: ['[role="heading"]', '.M7eMe', '.exportItemTitle', 'div[jsname="r4nke"]'],
    answerInputSelectors: ['input[type="text"]', 'textarea'],
    optionSelectors: ['div[role="radio"]', 'div[role="checkbox"]', 'label'],
    nextButtonSelectors: ['div[role="button"][jsname="OC0Iqe"]', 'div[role="button"][jsname="M2UYVd"]'],
    submitButtonSelectors: ['div[role="button"][jsname="M2UYVd"]'],
    nextTexts: ['التالي', 'next', 'متابعة'],
    submitTexts: ['إرسال', 'submit'],
    codeMode: 'text',
    optionLetters: 'ABCDEFGH',
    builtIn: true,
  },
  {
    id: 'microsoft-forms',
    name: 'Microsoft Forms',
    urlPattern: 'forms.office.com/*',
    questionSelectors: ['[data-automation-id="questionTitle"]', '.question-title-box', '[class*="questionTitle"]'],
    answerInputSelectors: ['input[type="text"]', 'textarea'],
    optionSelectors: ['[role="radio"]', '[role="checkbox"]', 'label'],
    nextButtonSelectors: ['button[data-automation-id="nextButton"]'],
    submitButtonSelectors: ['button[data-automation-id="submitButton"]'],
    nextTexts: ['التالي', 'next'],
    submitTexts: ['إرسال', 'submit'],
    codeMode: 'text',
    optionLetters: 'ABCDEFGH',
    builtIn: true,
  },
  {
    id: 'sololearn',
    name: 'Sololearn',
    urlPattern: 'sololearn.com/*',
    questionSelectors: ['[class*="quizQuestion"]', '[class*="question"]', '.challenge-question', 'h1'],
    answerInputSelectors: ['textarea', '[contenteditable="true"]', 'input[type="text"]', '.CodeMirror'],
    optionSelectors: ['[class*="answer"]', '[class*="option"]', 'label'],
    nextButtonSelectors: ['button[class*="next"]', 'button[class*="continue"]'],
    submitButtonSelectors: ['button[class*="submit"]', 'button[class*="check"]'],
    nextTexts: ['التالي', 'next', 'continue'],
    submitTexts: ['submit', 'check', 'تسليم'],
    codeMode: 'auto',
    optionLetters: 'ABCDEFGH',
    builtIn: true,
  },
];

export const EMPTY_PROFILE: Omit<SiteProfile, 'id'> = {
  name: '',
  urlPattern: '',
  questionSelectors: [],
  answerInputSelectors: [],
  optionSelectors: [],
  nextButtonSelectors: [],
  submitButtonSelectors: [],
  nextTexts: [],
  submitTexts: [],
  codeMode: 'auto',
  optionLetters: 'ABCDEFGH',
  notes: '',
};

export const DEFAULT_SETTINGS: Settings = {
  stepDelay: 420,
  confirmSubmit: true,
  autoCaptureNext: true,
  copyQuestion: true,
  dryRun: false,
  showBubble: true,
  dashboardUrl: '',
  cloud: { url: '', anonKey: '', enabled: false },
};

export const EMPTY_STORE: Store = {
  profiles: [],
  runs: [],
  settings: DEFAULT_SETTINGS,
  updatedAt: 0,
};

export const MODE_LABELS: Record<string, string> = {
  option: 'اختيار',
  'option-text': 'مطابقة نص',
  text: 'نص',
  code: 'كود',
  none: '—',
};

export const EXTENSION_FILES_NOTE = [
  'manifest.json',
  'background.js',
  'content.js',
  'popup.html',
  'popup.css',
  'popup.js',
  'lib/core.js',
  'lib/profiles.js',
  'lib/extract.js',
  'lib/fill.js',
  'lib/click.js',
  'lib/runner.js',
  'lib/panel.js',
];
