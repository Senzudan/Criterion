import React from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_SETTINGS, type UserSettings, type ViewMode } from "../../core/types";
import "./style.css";

function Popup() {
  const [settings, setSettings] = React.useState<UserSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => {
    chrome.storage.local.get(DEFAULT_SETTINGS, (value: Partial<UserSettings>) => {
      setSettings({ ...DEFAULT_SETTINGS, ...value });
      setLoaded(true);
    });
  }, []);

  const update = (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    chrome.storage.local.set(next);
  };

  if (!loaded) return <main><p>Loading Criterion settings…</p></main>;

  return <main>
    <header>
      <img src="/assets/criterion-mark.svg" alt="" />
      <div><h1>Criterion</h1><p>Less repetitive noise. Every hidden comment explained.</p></div>
    </header>
    {!settings.disclosureAccepted ? (
      <section className="disclosure">
        <h2>Before you enable Criterion</h2>
        <p>Criterion reads text and link destinations from the top-level comments already rendered on this YouTube page. Analysis stays in this browser. It does not send comment text to a server or identify people as bots.</p>
        <p>Pattern signals can be wrong. You can inspect, show, or restore any comment. Emoji presence alone is never a reason to hide a comment.</p>
        <button className="primary" onClick={() => update({ disclosureAccepted: true, viewMode: "clean" })}>Enable local review</button>
        <a href="https://github.com/Senzudan/Criterion" target="_blank" rel="noreferrer">Read the privacy and platform notes ↗</a>
      </section>
    ) : (
      <>
        <section>
          <label htmlFor="mode">Reading mode</label>
          <select id="mode" value={settings.viewMode} onChange={(event) => update({ viewMode: event.target.value as ViewMode })}>
            <option value="clean">Clean — collapse strong repeats only</option>
            <option value="focus">Focus — collapse moderate and strong patterns</option>
            <option value="label-only">Label only — never collapse automatically</option>
            <option value="inspect">Inspect — show evidence details</option>
            <option value="off">Off — leave the page untouched</option>
          </select>
          <label className="check"><input type="checkbox" checked={settings.showLabels} onChange={(event) => update({ showLabels: event.target.checked })}/> Show explanations</label>
        </section>
        <footer>Emoji-heavy comments may receive a weak review cue. Repeated emoji templates and promotional-link patterns are separate signals. Weak evidence is never hidden automatically.</footer>
      </>
    )}
  </main>;
}

createRoot(document.getElementById("root")!).render(<Popup />);
