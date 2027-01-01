import { useEffect, useRef, useState } from "react";
import { SiteHeader } from "./SiteHeader";
import { BENCH_MATERIAL, initPortfolioSound } from "../lib/portfolioSound";
import {
  MASTER_VOLUME_MAX,
  PF_SOUND_CATALOG,
  ROOM_WET_MAX,
  getBloodStatus,
  getRoomWet,
  getVolume,
  isEnabled,
  listMaterials,
  play,
  preloadBloodSound,
  setMaterial,
  setRoomWet,
  start,
  type BloodStatus,
  type PfCoreSound,
} from "../lib/portfolio-sound";
import { applySoundGain } from "../lib/sound";
import { translate, useLang } from "../lib/i18n";
import "../styles/sound-lab.css";

export function SoundLabPage() {
  const lang = useLang();
  const [material, setMaterialState] = useState("atelier");
  const [volume, setVolumeState] = useState(getVolume);
  const [roomWet, setRoomWetState] = useState(getRoomWet);
  const [bloodStatus, setBloodStatus] = useState<BloodStatus>(getBloodStatus);
  const [lastPlayed, setLastPlayed] = useState<string | null>(null);
  const [loadingHeld, setLoadingHeld] = useState(false);
  const loadingRef = useRef<ReturnType<typeof start> | null>(null);

  useEffect(() => {
    initPortfolioSound();
    document.title = "Sound lab — Prathamesh";
    window.scrollTo(0, 0);
    let active = true;
    setBloodStatus("loading");
    void preloadBloodSound().then((ok) => {
      if (active) setBloodStatus(ok ? "ready" : "error");
    });
    return () => {
      active = false;
      loadingRef.current?.release();
    };
  }, []);

  const applyMaterial = (name: string) => {
    setMaterialState(name);
    setMaterial(name);
  };

  const applyVolume = (value: number) => {
    setVolumeState(value);
    applySoundGain(value);
  };

  const applyRoomWet = (value: number) => {
    setRoomWetState(value);
    setRoomWet(value);
  };

  const trigger = (sound: PfCoreSound, variant: string) => {
    play(sound, { variant, material });
    setLastPlayed(`${sound} · ${variant}`);
  };

  const onHoldDown = () => {
    loadingRef.current?.release();
    loadingRef.current = start("hold", { material });
    setLoadingHeld(true);
    setLastPlayed("hold");
  };

  const onHoldUp = () => {
    loadingRef.current?.release();
    loadingRef.current = null;
    setLoadingHeld(false);
  };

  const materials = listMaterials();
  const variationTotal = PF_SOUND_CATALOG.reduce((sum, s) => sum + s.variations.length, 0);

  return (
    <div className="site-shell sound-lab exp-page">
      <SiteHeader
        wordmarkHref="/"
        wordmarkLabel={translate(lang, "aria.portfolioBack")}
        wordmarkText="← prathamesh"
        navLabel={translate(lang, "nav.secondary")}
      />
      <main className="exp section-frame sound-lab">
        <h1>{translate(lang, "soundLab.title")}</h1>
        <p className="exp-intro">
          {PF_SOUND_CATALOG.length} core sounds and {variationTotal} curated variations synthesized in Blood WASM (15 KB, 0 imports).
          {bloodStatus === "error" ? " Failed to load folio_dsp.wasm." : ""}
        </p>

        {!isEnabled() && (
          <p className="sound-lab__status" role="status">
            {translate(lang, "soundLab.soundOff")}
          </p>
        )}

        <div className="sound-lab__toolbar">
          <div className="sound-lab__field">
            <span className="sound-lab__label" id="sound-lab-material-label">
              {translate(lang, "soundLab.material")}
            </span>
            <div className="sound-lab__seg" role="group" aria-labelledby="sound-lab-material-label">
              {materials.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={material === name}
                  className={material === name ? "is-active" : ""}
                  onClick={() => applyMaterial(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="sound-lab__field sound-lab__field--volume">
            <label className="sound-lab__label" htmlFor="sound-lab-volume">
              {translate(lang, "soundLab.volume")}
            </label>
            <div className="sound-lab__vol-row">
              <input
                id="sound-lab-volume"
                type="range"
                min={0}
                max={MASTER_VOLUME_MAX}
                step={0.05}
                value={volume}
                onChange={(e) => applyVolume(Number(e.target.value))}
              />
              <span className="sound-lab__vol-readout" aria-live="polite">
                {volume.toFixed(2)}×
              </span>
            </div>
          </div>

          <div className="sound-lab__field sound-lab__field--volume">
            <label className="sound-lab__label" htmlFor="sound-lab-room">
              Room
            </label>
            <div className="sound-lab__vol-row">
              <input
                id="sound-lab-room"
                type="range"
                min={0}
                max={ROOM_WET_MAX}
                step={0.01}
                value={roomWet}
                onChange={(e) => applyRoomWet(Number(e.target.value))}
              />
              <span className="sound-lab__vol-readout" aria-live="polite">
                {Math.round(roomWet * 100)}%
              </span>
            </div>
          </div>

          <div className="sound-lab__last" aria-live="polite">
            <span className="sound-lab__label">Last</span>
            <span className="sound-lab__last-value">{lastPlayed ?? "—"}</span>
          </div>
        </div>

        <section className="sound-lab__catalog" aria-label={translate(lang, "soundLab.sounds")}>
          {PF_SOUND_CATALOG.map((spec) => (
            <div key={spec.id} className="sound-lab__row">
              <div className="sound-lab__meta">
                <h2>{spec.label}</h2>
                <p>{spec.job}</p>
              </div>
              <div className="sound-lab__variants">
                {spec.variations.map((v) => {
                  const isActive = lastPlayed === `${spec.id} · ${v.id}`;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`sound-lab__btn${isActive ? " is-active" : ""}`}
                      onClick={() => trigger(spec.id, v.id)}
                    >
                      <span className="sound-lab__btn-name">{v.label}</span>
                      <span className="sound-lab__btn-note">{v.note}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="sound-lab__row">
            <div className="sound-lab__meta">
              <h2>hold</h2>
              <p>Sustained Web Audio tone</p>
            </div>
            <div className="sound-lab__variants">
              <button
                type="button"
                className={`sound-lab__btn sound-lab__btn--hold${loadingHeld ? " is-held" : ""}`}
                onPointerDown={onHoldDown}
                onPointerUp={onHoldUp}
                onPointerLeave={onHoldUp}
                onPointerCancel={onHoldUp}
              >
                <span className="sound-lab__btn-name">{translate(lang, "soundLab.hold")}</span>
                <span className="sound-lab__btn-note">Press and hold</span>
              </button>
            </div>
          </div>
        </section>

        <section
          className="sound-lab__bindings"
          data-pf-material={material === "bench" ? BENCH_MATERIAL : material}
        >
          <h2>{translate(lang, "soundLab.bindings")}</h2>
          <div className="sound-lab__binding-row">
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="press">
              press
            </button>
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="press" data-pf-release>
              press + release
            </button>
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="pick">
              pick
            </button>
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="pick" data-pf-variant="latch">
              latch
            </button>
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="reveal">
              reveal
            </button>
            <button type="button" className="sound-lab__demo-btn" data-pf-sound="dismiss">
              dismiss
            </button>
            <input
              className="sound-lab__demo-input"
              type="text"
              data-pf-sound="scribe"
              aria-label="scribe"
              placeholder={translate(lang, "soundLab.typePlaceholder")}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
