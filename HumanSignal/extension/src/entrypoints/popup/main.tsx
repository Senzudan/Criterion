import React from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_SETTINGS, type UserSettings } from "../../core/types";
import "./style.css";

function Popup() {
  const [settings, setSettings] = React.useState<UserSettings>(DEFAULT_SETTINGS);
  React.useEffect(() => { chrome.storage.local.get(DEFAULT_SETTINGS, (value) => setSettings({ ...DEFAULT_SETTINGS, ...value })); }, []);
  const update = (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    chrome.storage.local.set(next);
  };
  return <main>
    <header><div className="mark">H</div><div><h1>HumanSignal</h1><p>Less artificial noise. More human voices.</p></div></header>
    <section><div className="row"><strong>Comment filtering</strong><button className={settings.enabled ? "switch on" : "switch"} onClick={() => update({ enabled: !settings.enabled })}>{settings.enabled ? "ON" : "OFF"}</button></div>
      <label>Collapse threshold<select value={settings.collapseThreshold} onChange={(event) => update({ collapseThreshold: event.target.value as UserSettings["collapseThreshold"] })}><option value="strong">Strong signals only</option><option value="moderate">Moderate signals</option></select></label>
      <label className="check"><input type="checkbox" checked={settings.showLabels} onChange={(event) => update({ showLabels: event.target.checked })}/> Show explanations</label>
    </section>
    <footer>Analysis happens locally. Weak signals are never hidden automatically. Flags describe content patterns, not proof that an account is automated. You can restore any comment.</footer>
  </main>;
}

createRoot(document.getElementById("root")!).render(<Popup />);
