import type { Settings, SiteProfile } from './types';

/**
 * جسر مزامنة مع الامتداد: الصفحة بتكلّم content script اللي شغّال عليها
 * (نفس الـ window) → الـ script بيحفظ في chrome.storage.local بعد موافقة المستخدم.
 */

export type ExtensionHistoryEntry = {
  ts: number;
  site?: string;
  url?: string;
  question?: string;
  answer?: string;
  mode?: string;
  status?: string;
  note?: string;
};

export type BridgeResult = { ok: boolean; count?: number; reason?: string; history?: ExtensionHistoryEntry[] };

type BridgeMessage = {
  source: 'mr1-dashboard';
  type: 'MR1_DASHBOARD_SYNC' | 'MR1_DASHBOARD_PING' | 'MR1_DASHBOARD_PULL';
  token: string;
  payload?: { profiles: SiteProfile[]; settings: Partial<Settings> };
};

function sendRaw(message: BridgeMessage, timeout = 3000): Promise<BridgeResult> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (result: BridgeResult) => {
      if (done) return;
      done = true;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window) return;
      const data = event.data as { type?: string; token?: string; ok?: boolean } & BridgeResult;
      if (!data || data.type !== 'MR1_DASHBOARD_RESULT' || data.token !== message.token) return;
      finish({ ok: !!data.ok, count: data.count, reason: data.reason, history: data.history });
    };

    const timer = setTimeout(() => finish({ ok: false, reason: 'no-extension' }), timeout);
    window.addEventListener('message', onMessage);
    window.postMessage(message, window.location.origin === 'null' ? '*' : window.location.origin);
  });
}

export async function pingExtension(): Promise<boolean> {
  const res = await sendRaw({ source: 'mr1-dashboard', type: 'MR1_DASHBOARD_PING', token: `ping_${Date.now()}` }, 1200);
  return res.ok;
}

export async function syncToExtension(profiles: SiteProfile[], settings: Settings): Promise<BridgeResult> {
  return sendRaw(
    {
      source: 'mr1-dashboard',
      type: 'MR1_DASHBOARD_SYNC',
      token: `sync_${Date.now()}`,
      payload: {
        profiles,
        settings: {
          stepDelay: settings.stepDelay,
          confirmSubmit: settings.confirmSubmit,
          autoCaptureNext: settings.autoCaptureNext,
          copyQuestion: settings.copyQuestion,
          dryRun: settings.dryRun,
          showBubble: settings.showBubble,
          dashboardUrl: settings.dashboardUrl,
        },
      },
    },
    8000
  );
}

export async function pullExtensionHistory(): Promise<BridgeResult> {
  const res = await sendRaw({ source: 'mr1-dashboard', type: 'MR1_DASHBOARD_PULL', token: `pull_${Date.now()}` }, 2500);
  return res;
}
