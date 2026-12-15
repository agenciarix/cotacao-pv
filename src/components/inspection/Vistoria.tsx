"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { whatsappLink } from "@/lib/format";
import type { InspectionDocumentSpec, InspectionPhotoSpec } from "@/lib/inspection/types";
import { cameraSupported, captureFrame, isMobileDevice, openCamera, shrinkImage, stampLines, stopStream, type Facing, type GeoFix } from "./camera";

/** O que a API devolve (ver publicInspection). */
interface Info {
  code: string;
  status: "pendente" | "enviada";
  expiresAt: string;
  attempts: number;
  maxAttempts: number;
  maxExtraPhotos: number;
  requireLocation: boolean;
  photos: InspectionPhotoSpec[];
  documents: InspectionDocumentSpec[];
  received: string[];
  blocked?: string;
  vehicle?: string;
  plate?: string;
  name: string;
}

interface Shot {
  blob: Blob;
  url: string;
  at: Date;
  geo: GeoFix | null;
}

interface Target {
  item: string;
  label: string;
  description: string;
  exampleUrl?: string;
  facing: Facing;
  showCode: boolean;
  optional: boolean;
}

type Phase = "carregando" | "pc" | "intro" | "camera" | "revisao" | "enviando" | "documentos" | "fim" | "erro";
type GeoState = "aguardando" | "ok" | "negado" | "indisponivel";

interface Props {
  apiBase: string;
  vkey: string;
  brand: string;
  whatsapp: string;
  /** Deixa testar no computador (fora de produção). */
  allowDesktop?: boolean;
}

function remaining(expiresAt: string, now: number) {
  const ms = Date.parse(expiresAt) - now;
  if (ms <= 0) return "prazo encerrado";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${String(m).padStart(2, "0")}min`;
}

function targetOf(p: InspectionPhotoSpec): Target {
  return {
    item: p.id,
    label: p.name,
    description: p.description,
    exampleUrl: p.exampleUrl,
    facing: p.camera ?? "traseira",
    showCode: !!p.showCode,
    optional: !p.required,
  };
}

export function Vistoria({ apiBase, vkey, brand, whatsapp, allowDesktop }: Props) {
  const base = `${apiBase}/vistoria/${encodeURIComponent(vkey)}`;
  const [info, setInfo] = useState<Info | null>(null);
  const [phase, setPhase] = useState<Phase>("carregando");
  const [error, setError] = useState<string | null>(null);
  const [shots, setShots] = useState<Record<string, Shot>>({});
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [uploaded, setUploaded] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<Target | null>(null);
  const [returnTo, setReturnTo] = useState<"sequencia" | "revisao">("sequencia");
  const [observation, setObservation] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [docFiles, setDocFiles] = useState<Record<string, number>>({});
  const [docBusy, setDocBusy] = useState<string | null>(null);
  const [geoState, setGeoState] = useState<GeoState>("aguardando");
  const [now, setNow] = useState(() => Date.now());
  const geo = useRef<GeoFix | null>(null);
  const watchId = useRef<number | null>(null);

  // ---------- carga inicial ----------
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(base);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Vistoria não encontrada.");
        setInfo(data);
        setUploaded(new Set(data.received));
        const forced = allowDesktop && new URLSearchParams(window.location.search).has("pc");
        if (data.status === "enviada") setPhase("fim");
        else if (!isMobileDevice() && !forced) setPhase("pc");
        else setPhase("intro");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Vistoria não encontrada.");
        setPhase("erro");
      }
    })();
  }, [base, allowDesktop]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(
    () => () => {
      if (watchId.current != null) navigator.geolocation?.clearWatch(watchId.current);
    },
    [],
  );

  // Avisa antes de sair com fotos que ainda não foram enviadas.
  const pending = Object.keys(shots).some((k) => !uploaded.has(k));
  useEffect(() => {
    if (!pending) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [pending]);

  const extras = useMemo(
    () => Object.keys(shots).filter((k) => k.startsWith("extra-")).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6))),
    [shots],
  );

  // ---------- localização ----------
  const startGeo = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoState("indisponivel");
      return;
    }
    if (watchId.current != null) return;
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        geo.current = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp };
        setGeoState("ok");
      },
      (e) => setGeoState(e.code === e.PERMISSION_DENIED ? "negado" : geo.current ? "ok" : "aguardando"),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 },
    );
  }, []);

  // ---------- sequência de fotos ----------
  function nextTarget(after: Record<string, Shot>, skip: Set<string>): Target | null {
    const p = info!.photos.find((x) => !after[x.id] && !uploaded.has(x.id) && !skip.has(x.id));
    return p ? targetOf(p) : null;
  }

  async function begin() {
    setError(null);
    if (!cameraSupported()) {
      setError("Este navegador não libera a câmera. Abra o link no Chrome (Android) ou no Safari (iPhone).");
      return;
    }
    startGeo();
    try {
      // Pede a permissão da câmera já aqui, para o aviso aparecer uma vez só.
      stopStream(await openCamera("traseira"));
    } catch {
      setError("Precisamos da câmera para a vistoria. Libere o acesso à câmera nas configurações do navegador e tente de novo.");
      return;
    }
    const res = await fetch(`${base}/iniciar`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Não foi possível começar a vistoria.");
      return;
    }
    setInfo(data);
    const t = nextTarget(shots, skipped);
    setReturnTo("sequencia");
    if (t) {
      setTarget(t);
      setPhase("camera");
    } else setPhase("revisao");
  }

  function accept(blob: Blob, at: Date) {
    const t = target!;
    const old = shots[t.item];
    if (old) URL.revokeObjectURL(old.url);
    const next = { ...shots, [t.item]: { blob, url: URL.createObjectURL(blob), at, geo: geo.current } };
    setShots(next);
    setUploaded((u) => {
      const n = new Set(u);
      n.delete(t.item);
      return n;
    });
    if (returnTo === "revisao") {
      setTarget(null);
      setPhase("revisao");
      return;
    }
    const nt = nextTarget(next, skipped);
    if (nt) setTarget(nt);
    else {
      setTarget(null);
      setPhase("revisao");
    }
  }

  function skip() {
    const t = target!;
    const s = new Set(skipped).add(t.item);
    setSkipped(s);
    if (returnTo === "revisao") {
      setTarget(null);
      setPhase("revisao");
      return;
    }
    const nt = nextTarget(shots, s);
    if (nt) setTarget(nt);
    else {
      setTarget(null);
      setPhase("revisao");
    }
  }

  function retake(t: Target) {
    setReturnTo("revisao");
    setTarget(t);
    setPhase("camera");
  }

  function addExtra() {
    const n = extras.length ? Number(extras[extras.length - 1].slice(6)) + 1 : 1;
    retake({
      item: `extra-${n}`,
      label: `Foto extra ${n}`,
      description: "Avarias, acessórios ou qualquer detalhe que queira registrar.",
      facing: "traseira",
      showCode: false,
      optional: true,
    });
  }

  function removeExtra(item: string) {
    const s = { ...shots };
    if (s[item]) URL.revokeObjectURL(s[item].url);
    delete s[item];
    setShots(s);
  }

  // ---------- envio ----------
  async function upload(item: string, blob: Blob, type: string, at: Date, g: GeoFix | null) {
    const q = new URLSearchParams({ item, at: at.toISOString() });
    if (g) {
      q.set("lat", String(g.lat));
      q.set("lng", String(g.lng));
      q.set("acc", String(Math.round(g.accuracy)));
    }
    const res = await fetch(`${base}/arquivo?${q}`, { method: "POST", body: blob, headers: { "Content-Type": type } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Falha no envio.");
  }

  async function sendPhotos() {
    setError(null);
    const todo = Object.entries(shots).filter(([k]) => !uploaded.has(k));
    setPhase("enviando");
    setProgress({ done: 0, total: todo.length });
    const done = new Set(uploaded);
    for (let i = 0; i < todo.length; i++) {
      const [item, s] = todo[i];
      try {
        await upload(item, s.blob, "image/jpeg", s.at, s.geo);
        done.add(item);
        setUploaded(new Set(done));
        setProgress({ done: i + 1, total: todo.length });
      } catch (err) {
        setError(`${err instanceof Error ? err.message : "Falha no envio."} Confira a internet e toque em enviar de novo.`);
        setProgress(null);
        setPhase("revisao");
        return;
      }
    }
    setProgress(null);
    if (info!.documents.length) setPhase("documentos");
    else await finish();
  }

  async function sendDocument(doc: InspectionDocumentSpec, file: Blob, at: Date) {
    setError(null);
    setDocBusy(doc.id);
    try {
      const isPdf = file.type === "application/pdf";
      const blob = isPdf ? file : await shrinkImage(file);
      const n = (docFiles[doc.id] ?? 0) + 1;
      const item = n === 1 ? `doc-${doc.id}` : `doc-${doc.id}-${n}`;
      await upload(item, blob, isPdf ? "application/pdf" : "image/jpeg", at, geo.current);
      setDocFiles((d) => ({ ...d, [doc.id]: n }));
      setUploaded((u) => new Set(u).add(item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no envio.");
    } finally {
      setDocBusy(null);
    }
  }

  async function finish() {
    setError(null);
    setPhase("enviando");
    const res = await fetch(`${base}/concluir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Não foi possível concluir.");
      setPhase(info!.documents.length ? "documentos" : "revisao");
      return;
    }
    setInfo(data);
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    setPhase("fim");
  }

  // ---------- telas ----------
  if (phase === "carregando") return <div className="card"><p className="sub">Carregando a vistoria...</p></div>;
  if (phase === "erro" || !info) return <div className="card"><h1>Vistoria</h1><p className="error">{error}</p></div>;

  const header = (
    <div className="vt-head">
      <div>
        <small>Código da vistoria</small>
        <strong className="vt-code">{info.code}</strong>
      </div>
      {info.status !== "enviada" && (
        <div className="vt-timer">
          <small>Prazo</small>
          <strong>{remaining(info.expiresAt, now)}</strong>
        </div>
      )}
    </div>
  );

  if (phase === "pc") return <DesktopScreen header={header} />;

  if (phase === "fim") {
    return (
      <div className="card">
        {header}
        <h1>Vistoria enviada!</h1>
        <p className="sub">
          {info.name}, recebemos as fotos{info.documents.length ? " e os documentos" : ""}. A equipe da {brand} vai analisar e falar com você.
        </p>
        <a className="btn" href={whatsappLink(whatsapp, `Olá! Acabei de enviar a vistoria online (código ${info.code}).`)} target="_blank" rel="noreferrer">
          Falar no WhatsApp
        </a>
      </div>
    );
  }

  if (phase === "camera" && target) {
    return (
      <CameraView
        key={target.item}
        target={target}
        code={info.code}
        brand={brand}
        geoState={geoState}
        requireLocation={info.requireLocation}
        getGeo={() => geo.current}
        step={returnTo === "sequencia" ? { n: info.photos.findIndex((p) => p.id === target.item) + 1, total: info.photos.length } : undefined}
        onAccept={accept}
        onSkip={target.optional ? skip : undefined}
        onCancel={() => {
          setTarget(null);
          setPhase(Object.keys(shots).length ? "revisao" : "intro");
        }}
      />
    );
  }

  if (phase === "intro") {
    const attemptsLeft = info.maxAttempts - info.attempts;
    return (
      <div className="card">
        {header}
        <h1>Vistoria online</h1>
        <p className="sub">
          {info.name}, faça a vistoria do seu {info.vehicle ?? "veículo"}{info.plate ? ` (${info.plate})` : ""} pelo celular, em uns 10 minutos.
        </p>
        <div className="vt-paper">
          <span>1</span>
          <p>
            Escreva o código <strong>{info.code}</strong> em uma folha de papel, com letras grandes. Ele vai aparecer em algumas fotos.
          </p>
        </div>
        <div className="vt-paper">
          <span>2</span>
          <p>Vá para um lugar claro, de dia, com o veículo limpo e espaço para fotografar em volta dele.</p>
        </div>
        <div className="vt-paper">
          <span>3</span>
          <p>
            Libere a <strong>câmera</strong> e a <strong>localização</strong> quando o celular pedir. As fotos são tiradas na hora, com data, hora e local.
          </p>
        </div>
        <p className="note">
          {info.photos.filter((p) => p.required).length} fotos obrigatórias{info.documents.length ? ` e ${info.documents.filter((d) => d.required).length} documentos` : ""}.{" "}
          {info.blocked ? "" : `Você tem ${attemptsLeft} ${attemptsLeft === 1 ? "tentativa" : "tentativas"} para concluir.`}
        </p>
        {info.blocked ? (
          <p className="error">{info.blocked}</p>
        ) : (
          <button className="btn" onClick={begin}>Começar vistoria</button>
        )}
        {geoState === "negado" && info.requireLocation && <p className="error">A localização está bloqueada. Libere nas configurações do navegador e recarregue a página.</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );
  }

  if (phase === "enviando") {
    return (
      <div className="card">
        {header}
        <h1>Enviando...</h1>
        {progress && (
          <>
            <p className="sub">{progress.done} de {progress.total} fotos enviadas. Não feche esta página.</p>
            <div className="vt-bar"><span style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} /></div>
          </>
        )}
      </div>
    );
  }

  if (phase === "documentos") {
    const missing = info.documents.filter((d) => d.required && !docFiles[d.id] && !uploaded.has(`doc-${d.id}`));
    return (
      <div className="card">
        {header}
        <h1>Documentos</h1>
        <p className="sub">Fotos enviadas. Agora envie os documentos, por foto ou PDF.</p>
        {info.documents.map((d) => {
          const count = docFiles[d.id] ?? (uploaded.has(`doc-${d.id}`) ? 1 : 0);
          return (
            <div key={d.id} className={`vt-doc${count ? " on" : ""}`}>
              <div>
                <strong>{d.name}{d.required ? "" : " (opcional)"}</strong>
                <p className="note">{d.description}</p>
                {count > 0 && <p className="note vt-ok">{count} {count === 1 ? "arquivo enviado" : "arquivos enviados"}</p>}
              </div>
              <label className={`btn ghost vt-file${docBusy ? " disabled" : ""}`}>
                {docBusy === d.id ? "Enviando..." : count ? "Enviar outro" : "Enviar foto ou PDF"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  disabled={!!docBusy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) sendDocument(d, f, new Date());
                  }}
                />
              </label>
            </div>
          );
        })}
        <button className="btn" disabled={missing.length > 0 || !!docBusy} onClick={finish}>
          {missing.length ? `Falta: ${missing.map((d) => d.name).join(", ")}` : "Concluir vistoria"}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );
  }

  // revisão
  const missingRequired = info.photos.filter((p) => p.required && !shots[p.id] && !uploaded.has(p.id));
  return (
    <div className="card">
      {header}
      <h1>Revise as fotos</h1>
      <p className="sub">Toque numa foto para tirar de novo. Confira se a placa e o código aparecem bem.</p>
      <div className="vt-grid">
        {info.photos.map((p) => {
          const s = shots[p.id];
          const sent = uploaded.has(p.id);
          return (
            <button key={p.id} className={`vt-thumb${s || sent ? " on" : ""}`} onClick={() => retake(targetOf(p))}>
              {s ? <img src={s.url} alt={p.name} /> : <span className="vt-empty">{sent ? "Enviada" : p.required ? "Faltando" : "Opcional"}</span>}
              <small>{p.name}</small>
            </button>
          );
        })}
        {extras.map((item) => (
          <div key={item} className="vt-thumb on">
            <img src={shots[item].url} alt={item} />
            <small>
              Extra {item.slice(6)}{" "}
              {!uploaded.has(item) && <button className="link" onClick={() => removeExtra(item)}>remover</button>}
            </small>
          </div>
        ))}
      </div>
      {info.maxExtraPhotos > 0 && extras.length < info.maxExtraPhotos && (
        <button className="btn ghost" onClick={addExtra}>Adicionar foto extra (avarias, acessórios)</button>
      )}
      <label htmlFor="obs">Observações (opcional)</label>
      <textarea id="obs" className="vt-obs" rows={3} maxLength={1000} value={observation} onChange={(e) => setObservation(e.target.value)} placeholder="Ex.: risco na porta traseira, rodas de liga leve..." />
      <button className="btn" disabled={missingRequired.length > 0} onClick={sendPhotos}>
        {missingRequired.length ? `Faltam ${missingRequired.length} fotos obrigatórias` : info.documents.length ? "Enviar fotos e seguir" : "Enviar vistoria"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

/** No computador: QR code para abrir no celular. */
function DesktopScreen({ header }: { header: React.ReactNode }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href.split("#")[0] : "";
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 240 }).then(setQr).catch(() => setQr(null));
  }, [url]);
  return (
    <div className="card">
      {header}
      <h1>Continue pelo celular</h1>
      <p className="sub">A vistoria usa a câmera do celular, com as fotos tiradas na hora. Aponte a câmera do celular para o código abaixo.</p>
      <div className="vt-qr">{qr ? <img src={qr} alt="QR code da vistoria" width={240} height={240} /> : null}</div>
      <p className="note">Ou envie este link para o seu celular:</p>
      <div className="vt-link">
        <input readOnly value={url} onFocus={(e) => e.target.select()} />
        <button
          className="link"
          onClick={() => {
            navigator.clipboard?.writeText(url).then(() => setCopied(true));
          }}
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

/** Câmera ao vivo em tela cheia, com prévia para usar ou tirar de novo. */
function CameraView(props: {
  target: Target;
  code: string;
  brand: string;
  geoState: GeoState;
  requireLocation: boolean;
  getGeo: () => GeoFix | null;
  step?: { n: number; total: number };
  onAccept: (blob: Blob, at: Date) => void;
  onSkip?: () => void;
  onCancel: () => void;
}) {
  const { target, code, brand, geoState, requireLocation, getGeo, step, onAccept, onSkip, onCancel } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ blob: Blob; url: string; at: Date } | null>(null);
  const [showExample, setShowExample] = useState(!!target.exampleUrl);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    openCamera(target.facing)
      .then((s) => {
        if (cancelled) return stopStream(s);
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().catch(() => {});
        }
      })
      .catch(() => setCamError("Não conseguimos abrir a câmera. Libere o acesso nas configurações do navegador."));
    return () => {
      cancelled = true;
      stopStream(stream);
    };
  }, [target.facing]);

  const needGeo = requireLocation && geoState !== "ok";

  async function shoot() {
    if (!video.current) return;
    const at = new Date();
    try {
      const blob = await captureFrame(video.current, stampLines({ brand, code, label: target.label, at, geo: getGeo() }));
      setPreview({ blob, url: URL.createObjectURL(blob), at });
    } catch (err) {
      setCamError(err instanceof Error ? err.message : "Falha ao tirar a foto.");
    }
  }

  return (
    <div className="vt-cam">
      <div className="vt-cam-top">
        <button className="vt-x" onClick={onCancel} aria-label="Fechar câmera">✕</button>
        <div>
          {step && <small>Foto {step.n} de {step.total}</small>}
          <strong>{target.label}</strong>
          <p>{target.description}</p>
          {target.showCode && <p className="vt-codehint">Mostre o papel com o código <b>{code}</b> na foto.</p>}
        </div>
      </div>

      <video ref={video} playsInline muted autoPlay onLoadedMetadata={() => setReady(true)} className={preview ? "hidden" : ""} />
      {preview && <img className="vt-preview" src={preview.url} alt="Prévia da foto" />}

      {showExample && target.exampleUrl && (
        <div className="vt-example" onClick={() => setShowExample(false)}>
          <p>Exemplo</p>
          <img src={target.exampleUrl} alt={`Exemplo: ${target.label}`} />
          <button className="btn">Entendi, abrir câmera</button>
        </div>
      )}

      <div className="vt-cam-bottom">
        {camError && <p className="error">{camError}</p>}
        {preview ? (
          <div className="vt-actions">
            <button
              className="btn ghost"
              onClick={() => {
                URL.revokeObjectURL(preview.url);
                setPreview(null);
              }}
            >
              Tirar de novo
            </button>
            <button className="btn" onClick={() => onAccept(preview.blob, preview.at)}>Usar foto</button>
          </div>
        ) : (
          <>
            {needGeo && (
              <p className="vt-wait">{geoState === "negado" ? "Localização bloqueada: libere nas configurações do navegador." : "Aguardando a localização do celular..."}</p>
            )}
            <div className="vt-actions">
              {onSkip ? <button className="link vt-skip" onClick={onSkip}>Pular</button> : <span />}
              <button className="vt-shutter" disabled={!ready || needGeo} onClick={shoot} aria-label="Tirar foto" />
              {target.exampleUrl ? <button className="link vt-skip" onClick={() => setShowExample(true)}>Exemplo</button> : <span />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
