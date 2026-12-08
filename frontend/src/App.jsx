import { ROUTES } from "./routes";
import { href, useRoute } from "./router";
import Icon from "./ui/Icon";

// The shell: header, the current screen, and the tabs (bottom bar on phones, inside the top bar from 768px).
export default function App() {
  const route = useRoute();
  const current = ROUTES.find((item) => item.path === route.path) || ROUTES[0];
  const Screen = current.Screen;
  const onPrefs = current.path === "/prefs";
  return (
    <div className="app">
      <header className="app-header">
        <a className="brand" href={href("/tonight")}>Nightlife Autopilot</a>
        <nav className="tabs" aria-label="Sections">
          {ROUTES.filter((item) => item.tab).map((item) => {
            const on = item.path === current.path;
            return (
              <a key={item.path} href={href(item.path)} className={`tab ${on ? "tab-on" : ""}`}
                aria-current={on ? "page" : undefined}>
                <Icon name={item.tab} />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
        <a className="header-link" href={href("/prefs")} aria-current={onPrefs ? "page" : undefined}>
          <Icon name="pencil" size={16} />
          Edit vibe
        </a>
      </header>
      <main className="app-main">
        <Screen params={route.params} />
      </main>
    </div>
  );
}
