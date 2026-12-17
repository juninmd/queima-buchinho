import { NAV_TABS, type Tab } from '../../app/tabs';
import { Icon } from './Icon';

export function NavBar({ tab, go }: { tab: Tab; go: (t: Tab) => void }) {
  return (
    <nav className="nav" aria-label="Navegação principal">
      {NAV_TABS.map(t => (
        <button key={t.key} type="button" aria-current={t.key === tab ? 'page' : undefined} onClick={() => go(t.key)}>
          <span><Icon name={t.key} /></span>{t.label}
        </button>
      ))}
    </nav>
  );
}
