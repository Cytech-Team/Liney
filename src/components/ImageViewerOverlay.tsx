import { motion } from "motion/react";
import { useAppTranslation } from "../lib/i18n";
import { Download, Droplets, Hand, Image as ImageIcon, Minus, Pencil, Plus, Trash, Type, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type ImageEditorTool = "view" | "draw" | "blur" | "text";

export function ImageViewerOverlay({ src, onClose }: { src: string; onClose: () => void }) {
  const { t } = useAppTranslation();
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const [tool, setTool] = useState<ImageEditorTool>("view");
  const [ready, setReady] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [saveNotice, setSaveNotice] = useState("");
  const [textDraft, setTextDraft] = useState<{ x: number; y: number; left: number; top: number; value: string } | null>(null);
  const sourceRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const panRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const undoRef = useRef<ImageData[]>([]);

  function context() {
    const canvas = canvasRef.current;
    return canvas ? canvas.getContext("2d") : null;
  }

  function snapshot() {
    const canvas = canvasRef.current;
    const ctx = context();
    if (!canvas || !ctx) return;
    undoRef.current = [...undoRef.current, ctx.getImageData(0, 0, canvas.width, canvas.height)].slice(-20);
    setUndoCount(undoRef.current.length);
  }

  function pointFor(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  }

  function initialiseCanvas() {
    const image = sourceRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas || !image.naturalWidth || !image.naturalHeight) return;
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0);
    undoRef.current = [];
    setUndoCount(0);
    setReady(true);
  }

  function draw(from: { x: number; y: number }, to: { x: number; y: number }) {
    const canvas = canvasRef.current;
    const ctx = context();
    if (!canvas || !ctx) return;
    const size = Math.max(5, Math.round(canvas.width / 180));
    if (tool === "draw") {
      ctx.save();
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (tool === "blur") {
      const radius = size * 3;
      ctx.save();
      ctx.beginPath();
      ctx.arc(to.x, to.y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.filter = "blur(12px)";
      ctx.drawImage(canvas, to.x - radius, to.y - radius, radius * 2, radius * 2, to.x - radius, to.y - radius, radius * 2, radius * 2);
      ctx.restore();
    }
  }

  function drawText(point: { x: number; y: number }, text: string) {
    const canvas = canvasRef.current;
    const ctx = context();
    if (!canvas || !ctx) return;
    snapshot();
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,.75)";
    ctx.lineWidth = Math.max(3, canvas.width / 380);
    ctx.font = `700 ${Math.max(22, Math.round(canvas.width / 24))}px sans-serif`;
    ctx.textBaseline = "top";
    ctx.strokeText(text, point.x, point.y);
    ctx.fillText(text, point.x, point.y);
    ctx.restore();
  }

  function commitTextDraft() {
    if (!textDraft) return;
    const value = textDraft.value.trim();
    if (value) drawText({ x: textDraft.x, y: textDraft.y }, value);
    setTextDraft(null);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!ready) return;
    if (tool === "view") {
      // Drag anywhere in view mode to pan the zoomed image.
      panRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: offset.x,
        originY: offset.y,
      };
      setPanning(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const point = pointFor(event);
    if (tool === "text") {
      const stage = event.currentTarget.closest(".image-viewer-canvas");
      const bounds = stage?.getBoundingClientRect();
      setTextDraft({
        x: point.x,
        y: point.y,
        left: bounds ? event.clientX - bounds.left : 0,
        top: bounds ? event.clientY - bounds.top : 0,
        value: "",
      });
      return;
    }
    snapshot();
    drawingRef.current = true;
    lastPointRef.current = point;
    event.currentTarget.setPointerCapture(event.pointerId);
    draw(point, point);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLCanvasElement>) {
    const pan = panRef.current;
    if (pan && pan.pointerId === event.pointerId) {
      const canvas = canvasRef.current;
      const maxX = canvas ? (canvas.clientWidth * zoom) / 2 : 0;
      const maxY = canvas ? (canvas.clientHeight * zoom) / 2 : 0;
      setOffset({
        x: Math.max(-maxX, Math.min(maxX, pan.originX + (event.clientX - pan.startX))),
        y: Math.max(-maxY, Math.min(maxY, pan.originY + (event.clientY - pan.startY))),
      });
      return;
    }
    if (!drawingRef.current || !lastPointRef.current) return;
    const point = pointFor(event);
    draw(lastPointRef.current, point);
    lastPointRef.current = point;
  }

  function stopDrawing(event?: ReactPointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    lastPointRef.current = null;
    if (!panRef.current) return;
    panRef.current = null;
    setPanning(false);
    if (event && event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function resetView() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function undo() {
    const canvas = canvasRef.current;
    const ctx = context();
    const previous = undoRef.current.pop();
    if (!canvas || !ctx || !previous) return;
    ctx.putImageData(previous, 0, 0);
    setUndoCount(undoRef.current.length);
  }

  function clearEdits() {
    initialiseCanvas();
  }

  function saveImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        // Save As in the main process so the confirmation names the path the
        // file was actually written to (#73).
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const result = await window.lineyDesktop?.invoke<{ saved?: boolean; canceled?: boolean; path?: string }>(
          "save_file",
          { data: bytes, suggestedName: `liney-edited-${Date.now()}.png` },
        );
        if (result?.saved && result.path) {
          setSaveNotice(t("บันทึกแล้วที่ {{path}}", { path: result.path }));
          window.setTimeout(() => setSaveNotice(""), 4_000);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setSaveNotice(t("บันทึกไม่สำเร็จ: {{error}}", { error: message }));
        window.setTimeout(() => setSaveNotice(""), 5_000);
      }
    }, "image/png");
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (textDraft) setTextDraft(null);
        else onClose();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.key === "+" || event.key === "=") setZoom((value) => Math.min(3, Number((value + 0.2).toFixed(1))));
      if (event.key === "-") setZoom((value) => Math.max(0.4, Number((value - 0.2).toFixed(1))));
      if (event.key === "0") {
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      }
      const key = event.key.toLowerCase();
      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        if (key === "v") setTool("view");
        else if (key === "d") setTool("draw");
        else if (key === "b") setTool("blur");
        else if (key === "t") setTool("text");
      }
      if ((event.metaKey || event.ctrlKey) && key === "z") {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, textDraft]);

  // A new image always starts centered at actual size.
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [src]);

  // Cached and data URLs can finish loading before React attaches onLoad.
  useEffect(() => {
    const image = sourceRef.current;
    if (image?.complete && image.naturalWidth > 0) initialiseCanvas();
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaY < 0 ? 0.2 : -0.2;
      setZoom((value) => Math.min(3, Math.max(0.4, Number((value + step).toFixed(1)))));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  // Keep the zoomed image reachable after zooming out.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setOffset((current) => {
      const maxX = (canvas.clientWidth * zoom) / 2;
      const maxY = (canvas.clientHeight * zoom) / 2;
      const x = Math.max(-maxX, Math.min(maxX, current.x));
      const y = Math.max(-maxY, Math.min(maxY, current.y));
      return x === current.x && y === current.y ? current : { x, y };
    });
  }, [zoom]);

  return (
    <motion.div className="image-viewer-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button className="image-viewer-backdrop" type="button" aria-label={t("Close image viewer")} onClick={onClose} />
      <main className="image-viewer-window" role="dialog" aria-modal="true" aria-label={t("ตัวแก้ไขรูปภาพ")}>
      <header className="image-viewer-toolbar">
        <div className="image-viewer-heading">
          <span className="image-viewer-heading-icon"><ImageIcon size={16} /></span>
          <div>
            <strong>{tool === "view" ? t("ดูรูปภาพ") : t("แก้ไขรูป")}</strong>
            <span>{t("ลากเพื่อเลื่อน · ล้อเมาส์เพื่อซูม")}</span>
          </div>
        </div>
        <div className="image-viewer-tools" role="group" aria-label={t("เครื่องมือแก้ไข")}>
          <button className={tool === "view" ? "active" : ""} type="button" title={t("เลื่อนและซูม")} aria-pressed={tool === "view"} onClick={() => setTool("view")}><Hand size={16} /><span>{t("เลื่อน")}</span></button>
          <button className={tool === "draw" ? "active" : ""} type="button" title={t("วาด")} aria-pressed={tool === "draw"} onClick={() => setTool("draw")}><Pencil size={16} /><span>{t("วาด")}</span></button>
          <button className={tool === "blur" ? "active" : ""} type="button" title={t("เบลอ")} aria-pressed={tool === "blur"} onClick={() => setTool("blur")}><Droplets size={16} /><span>{t("เบลอ")}</span></button>
          <button className={tool === "text" ? "active" : ""} type="button" title={t("ข้อความบนรูป")} aria-pressed={tool === "text"} onClick={() => setTool("text")}><Type size={16} /><span>{t("ข้อความบนรูป")}</span></button>
        </div>
        <div className="image-viewer-actions">
          <button className="image-viewer-icon" type="button" title={t("ย้อนกลับ")} aria-label={t("ย้อนกลับ")} disabled={!undoCount} onClick={undo}><Undo2 size={17} /></button>
          <button className="image-viewer-icon" type="button" title={t("ล้างการแก้ไข")} aria-label={t("ล้างการแก้ไข")} disabled={!ready} onClick={clearEdits}><Trash size={17} /></button>
          <span className="image-viewer-divider" aria-hidden="true" />
          <button className="image-viewer-save" type="button" title={t("บันทึกเป็น PNG")} disabled={!ready} onClick={saveImage}><Download size={16} /><span>{t("บันทึก")}</span></button>
          <button className="image-viewer-icon" type="button" title={t("ปิด")} aria-label={t("ปิด")} onClick={onClose}><X size={17} /></button>
        </div>
      </header>
      <section className="image-viewer-canvas">
        <img ref={sourceRef} className="image-viewer-source" src={src} alt="" onLoad={initialiseCanvas} onError={() => setError(t("เปิดรูปนี้ไม่สำเร็จ"))} />
        <canvas ref={canvasRef} className={`image-editor-canvas ${tool === "draw" || tool === "blur" ? "editing" : ""} ${panning ? "panning" : ""}`} style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={stopDrawing} onPointerCancel={stopDrawing} onDoubleClick={() => { if (tool === "view") resetView(); }} />
        {!ready && !error ? <span className="image-viewer-status">{t("กำลังเปิดรูป…")}</span> : null}
        {error ? <span className="image-viewer-error">{error}</span> : null}
        {saveNotice ? <span className="image-viewer-save-notice" role="status">{saveNotice}</span> : null}
        {textDraft ? (
          <form
            className="image-text-editor"
            style={{ left: textDraft.left, top: textDraft.top }}
            onSubmit={(event) => { event.preventDefault(); commitTextDraft(); }}
          >
            <input
              autoFocus
              value={textDraft.value}
              placeholder={t("พิมพ์ข้อความ")}
              onChange={(event) => setTextDraft((current) => current ? { ...current, value: event.currentTarget.value } : current)}
              onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setTextDraft(null); } }}
            />
            <button type="submit" disabled={!textDraft.value.trim()}>{t("ใส่")}</button>
          </form>
        ) : null}
      </section>
      <div className="image-viewer-zoom" role="group" aria-label={t("ซูม")}>
        <button type="button" title={t("ซูมออก")} aria-label={t("ซูมออก")} disabled={zoom <= 0.4} onClick={() => setZoom((value) => Math.max(0.4, Number((value - 0.2).toFixed(1))))}><Minus size={16} /></button>
        <button className="image-viewer-zoom-value" type="button" title={t("ขนาดจริง")} onClick={resetView}>{Math.round(zoom * 100)}%</button>
        <button type="button" title={t("ซูมเข้า")} aria-label={t("ซูมเข้า")} disabled={zoom >= 3} onClick={() => setZoom((value) => Math.min(3, Number((value + 0.2).toFixed(1))))}><Plus size={16} /></button>
      </div>
      </main>
    </motion.div>
  );
}
