import { spawnSync } from "node:child_process";
import { resolveLineyAudioBinary } from "./native-sidecar";

export type AudioDeviceKind = "input" | "output";

export type AudioDevice = {
  id: string;
  name: string;
  description: string;
  kind: AudioDeviceKind;
  isDefault: boolean;
};

export type AudioDeviceSnapshot = {
  inputs: AudioDevice[];
  outputs: AudioDevice[];
  backend: "pulse" | "cpal" | "none";
};

export type ParsedAudioTarget = {
  kind: AudioDeviceKind;
  device: string;
};

export type AudioHelperLaunch = {
  args: string[];
  env: Record<string, string>;
};

export type PactlDefaults = {
  defaultSink?: string;
  defaultSource?: string;
};

const PACTL_TIMEOUT_MS = 3_000;
const PACTL_MAX_BUFFER = 4 * 1024 * 1024;
const LEGACY_INDEX_PATTERN = /^\d+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasControlCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * Parse `input:<name>` / `output:<name>`.
 *
 * The name is either a stable PulseAudio/PipeWire node name or, on ALSA-only
 * systems, the legacy numeric index emitted by the native helper.
 */
export function parseAudioTarget(value: unknown): ParsedAudioTarget | undefined {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return undefined;
  const separator = raw.indexOf(":");
  if (separator < 0) return undefined;
  const kind = raw.slice(0, separator);
  if (kind !== "input" && kind !== "output") return undefined;
  const device = raw.slice(separator + 1).trim();
  if (!device || hasControlCharacter(device)) return undefined;
  return { kind, device };
}

export function safeAudioTarget(value: unknown, kind: AudioDeviceKind): string | undefined {
  const parsed = parseAudioTarget(value);
  return parsed?.kind === kind ? `${parsed.kind}:${parsed.device}` : undefined;
}

/**
 * Build the helper launch for one target.
 *
 * Legacy numeric ids keep using `--device`. Named ids are routed through the
 * host audio server: PipeWire's ALSA plugin reads `PIPEWIRE_NODE`, and the
 * PulseAudio ALSA plugin reads `PULSE_SOURCE` / `PULSE_SINK`.
 */
export function audioHelperLaunch(mode: AudioDeviceKind, target?: string): AudioHelperLaunch {
  const args = [mode === "input" ? "--liney-media-audio-input" : "--liney-media-audio-output"];
  const parsed = parseAudioTarget(target);
  if (!parsed || parsed.kind !== mode) return { args, env: {} };
  if (LEGACY_INDEX_PATTERN.test(parsed.device)) {
    args.push("--device", `${parsed.kind}:${parsed.device}`);
    return { args, env: {} };
  }
  const env = mode === "input"
    ? { PIPEWIRE_NODE: parsed.device, PULSE_SOURCE: parsed.device }
    : { PIPEWIRE_NODE: parsed.device, PULSE_SINK: parsed.device };
  return { args, env };
}

export function parsePactlInfo(text: string): PactlDefaults {
  const sink = /^Default Sink:\s*(.+?)\s*$/m.exec(text)?.[1];
  const source = /^Default Source:\s*(.+?)\s*$/m.exec(text)?.[1];
  return {
    ...(sink ? { defaultSink: sink } : {}),
    ...(source ? { defaultSource: source } : {}),
  };
}

function isMonitorSource(item: unknown): boolean {
  if (!isRecord(item)) return false;
  if (typeof item.name === "string" && item.name.endsWith(".monitor")) return true;
  if (typeof item.monitor_of_sink === "string" && item.monitor_of_sink) return true;
  return isRecord(item.properties) && item.properties["device.class"] === "monitor";
}

function pactlDevice(item: unknown, kind: AudioDeviceKind, defaultName?: string): AudioDevice[] {
  if (!isRecord(item)) return [];
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!name || hasControlCharacter(name)) return [];
  const description = typeof item.description === "string" ? item.description.trim() : "";
  return [{
    id: `${kind}:${name}`,
    name: description || name,
    description: name,
    kind,
    isDefault: Boolean(defaultName && name === defaultName),
  }];
}

function compareDevices(left: AudioDevice, right: AudioDevice): number {
  if (left.isDefault !== right.isDefault) return left.isDefault ? -1 : 1;
  return left.name.localeCompare(right.name);
}

/**
 * Map `pactl -f json list` output to UI devices.
 *
 * PipeWire and PulseAudio both expose a Description for each node; that is the
 * name desktop sound settings show. Monitor sources are output loopbacks, not
 * microphones, so they are hidden.
 */
export function parsePulseAudioDevices(
  listJson: string,
  defaults: PactlDefaults = {},
): AudioDeviceSnapshot | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(listJson);
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) return undefined;
  const sinks = Array.isArray(parsed.sinks) ? parsed.sinks : undefined;
  const sources = Array.isArray(parsed.sources) ? parsed.sources : undefined;
  if (!sinks && !sources) return undefined;

  return {
    inputs: (sources ?? [])
      .filter((item) => !isMonitorSource(item))
      .flatMap((item) => pactlDevice(item, "input", defaults.defaultSource))
      .sort(compareDevices),
    outputs: (sinks ?? [])
      .flatMap((item) => pactlDevice(item, "output", defaults.defaultSink))
      .sort(compareDevices),
    backend: "pulse",
  };
}

function runPactl(args: string[]): string | undefined {
  const binary = process.env.LINEY_PACTL_BINARY?.trim() || "pactl";
  try {
    const result = spawnSync(binary, args, {
      encoding: "utf8",
      timeout: PACTL_TIMEOUT_MS,
      maxBuffer: PACTL_MAX_BUFFER,
      stdio: ["ignore", "pipe", "ignore"],
      // pactl localises its text output; the JSON keys stay stable, but the
      // "Default Sink"/"Default Source" labels in `pactl info` do not.
      env: { ...process.env, LC_ALL: "C" },
    });
    if (result.error || result.status !== 0 || typeof result.stdout !== "string") return undefined;
    return result.stdout;
  } catch {
    return undefined;
  }
}

export function listPulseAudioDevices(): AudioDeviceSnapshot | undefined {
  const list = runPactl(["-f", "json", "list"]);
  if (list === undefined) return undefined;
  const info = runPactl(["info"]);
  return parsePulseAudioDevices(list, info ? parsePactlInfo(info) : {});
}

export function parseCpalAudioDevices(stdout: string): AudioDeviceSnapshot | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) return undefined;

  const normalize = (items: unknown, kind: AudioDeviceKind): AudioDevice[] => {
    if (!Array.isArray(items)) return [];
    return items.flatMap((item) => {
      if (!isRecord(item)) return [];
      const id = typeof item.id === "string" ? item.id : "";
      const name = typeof item.name === "string" ? item.name : "";
      const description = typeof item.description === "string" ? item.description : name;
      if (!id || !name || !new RegExp("^" + kind + ":\\d+$").test(id)) return [];
      return [{ id, name, description, kind, isDefault: item.isDefault === true }];
    });
  };

  return {
    inputs: normalize(parsed.inputs, "input"),
    outputs: normalize(parsed.outputs, "output"),
    backend: "cpal",
  };
}

export function listCpalAudioDevices(binary: string | undefined): AudioDeviceSnapshot | undefined {
  if (!binary) return undefined;
  try {
    const result = spawnSync(binary, ["--liney-media-audio-devices"], {
      encoding: "utf8",
      timeout: PACTL_TIMEOUT_MS,
      maxBuffer: 512 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    if (result.error || result.status !== 0 || typeof result.stdout !== "string") return undefined;
    return parseCpalAudioDevices(result.stdout);
  } catch {
    return undefined;
  }
}

/** Prefer the host sound server; keep the ALSA/CPAL helper as a fallback. */
export function listAudioDevices(): AudioDeviceSnapshot {
  return listPulseAudioDevices()
    ?? listCpalAudioDevices(resolveLineyAudioBinary())
    ?? { inputs: [], outputs: [], backend: "none" };
}
