import { useEffect, useState } from 'react';
import { Boxes, FlaskConical, History, LayoutDashboard, Settings as SettingsIcon, Puzzle, RefreshCw } from 'lucide-react';
import { ToastProvider, useToast } from './components/ui';
import { useStore } from './lib/store';
import { pingExtension } from './lib/bridge';
import Overview from './pages/Overview';
import Profiles from './pages/Profiles';
import Sandbox from './pages/Sandbox';
import HistoryPage from './pages/History';
import SettingsPage from './pages/Settings';

type RouteId = 'overview' | 'profiles' | 'sandbox' | 'history' | 'settings';

const ROUTES: Array<{ id: RouteId; label: string; icon: typeof LayoutDashboard; title: string; sub: string }> = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, title: 'نظرة عامة', sub: 'ثبّت الإضافة، افتح اللوحة، وابدأ' },
  { id: 'profiles', label: 'ملفات المواقع', icon: Boxes, title: 'ملفات المواقع', sub: 'Selectors دقيقة لكل منصة' },
  { id: 'sandbox', label: 'مختبر Selectors', icon: FlaskConical, title: 'مختبر Selectors', sub: 'الصق HTML الصفحة واضغط على العنصر — هنطلّع الـ selector' },
  { id: 'history', label: 'السجل', icon: History, title: 'سجل العمليات', sub: 'كل تعبئة وضغطة زرار' },
  { id: 'settings', label: 'الإعدادات', icon: SettingsIcon, title: 'الإعدادات', sub: 'السلوك الافتراضي، المزامنة، والنسخ الاحتياطي' },
];

const readRoute = (): RouteId => {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES.find((r) => r.id === hash)?.id || 'overview') as RouteId;
};

function Shell() {
  const [route, setRoute] = useState<RouteId>(readRoute);
  const [extensionOnline, setExtensionOnline] = useState<boolean | null>(null);
  const { store, cloud } = useStore();
  const { push } = useToast();

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const online = await pingExtension();
      if (!cancelled) setExtensionOnline(online);
    };
    check();
    const timer = setInterval(check, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const navigate = (next: RouteId) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const active = ROUTES.find((r) => r.id === route) || ROUTES[0];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">MR1</div>
          <div className="brand-text">
            <strong>MR1</strong>
            <span>مساعد الحل التلقائي</span>
          </div>
        </div>

        <nav className="nav">
          {ROUTES.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className={item.id === route ? 'active' : ''}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.id);
                }}
              >
                <Icon size={16} />
                {item.label}
                {item.id === 'profiles' && <span className="count">{store.profiles.length}</span>}
                {item.id === 'history' && <span className="count">{store.runs.length}</span>}
              </a>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="status-line">
            <span className={`dot ${extensionOnline ? 'ok' : extensionOnline === false ? 'err' : 'busy'}`} />
            {extensionOnline ? 'الإضافة متصلة بالصفحة' : extensionOnline === false ? 'الإضافة مش متصلة' : 'بيدور على الإضافة…'}
          </div>
          <div className="status-line">
            <span className={`dot ${cloud.state === 'ok' ? 'ok' : cloud.state === 'error' ? 'err' : cloud.state === 'off' ? '' : 'busy'}`} />
            Supabase: {cloud.state === 'off' ? 'غير مفعّل' : cloud.message}
          </div>
          <button
            type="button"
            className="btn ghost sm"
            onClick={async () => {
              const online = await pingExtension();
              setExtensionOnline(online);
              push(online ? 'الإضافة اتصلت ✔' : 'مفيش اتصال — اتأكد إن الإضافة مثبتة ومفعّلة على الصفحة دي', online ? 'ok' : 'err');
            }}
          >
            <RefreshCw size={12} /> إعادة الفحص
          </button>
          <div className="dim" style={{ marginTop: 2 }}>v1.2.0 · لوحة + إضافة MV3</div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{active.title}</h1>
            <div className="sub">{active.sub}</div>
          </div>
          <div className="spacer" />
          <span className={`chip ${extensionOnline ? 'green' : 'gray'}`}>
            <Puzzle size={12} /> {extensionOnline ? 'الإضافة جاهزة' : 'الإضافة للقراءة فقط'}
          </span>
        </header>

        <div className="content">
          {route === 'overview' && <Overview extensionOnline={extensionOnline} onNavigate={navigate} />}
          {route === 'profiles' && <Profiles />}
          {route === 'sandbox' && <Sandbox />}
          {route === 'history' && <HistoryPage />}
          {route === 'settings' && <SettingsPage />}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
