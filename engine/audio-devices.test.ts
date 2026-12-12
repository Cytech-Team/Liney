import { describe, expect, test } from "bun:test";
import {
  audioHelperLaunch,
  parseAudioTarget,
  parseCpalAudioDevices,
  parsePactlInfo,
  parsePulseAudioDevices,
  safeAudioTarget,
} from "./audio-devices";

describe("audio targets", () => {
  test("accepts both microphone and speaker ids", () => {
    expect(safeAudioTarget("input:2", "input")).toBe("input:2");
    expect(safeAudioTarget("output:2", "output")).toBe("output:2");
    expect(safeAudioTarget("input:alsa_input.usb-mic", "input")).toBe("input:alsa_input.usb-mic");
    expect(safeAudioTarget("output:alsa_output.usb-speaker", "output")).toBe("output:alsa_output.usb-speaker");
  });

  test("rejects a device from the other direction", () => {
    expect(safeAudioTarget("output:2", "input")).toBeUndefined();
    expect(safeAudioTarget("input:2", "output")).toBeUndefined();
    expect(safeAudioTarget("alsa_output.usb", "output")).toBeUndefined();
    expect(safeAudioTarget("", "input")).toBeUndefined();
    expect(safeAudioTarget(undefined, "input")).toBeUndefined();
  });

  test("parses stable names without treating them as indexes", () => {
    expect(parseAudioTarget("output:alsa_output.pci-0000_00_1f.3.analog-stereo")).toEqual({
      kind: "output",
      device: "alsa_output.pci-0000_00_1f.3.analog-stereo",
    });
    expect(parseAudioTarget("output:2")).toEqual({ kind: "output", device: "2" });
  });

  test("passes legacy indexes to the helper and routes stable names through the sound server", () => {
    expect(audioHelperLaunch("input", "input:2")).toEqual({
      args: ["--liney-media-audio-input", "--device", "input:2"],
      env: {},
    });
    expect(audioHelperLaunch("output", "output:alsa_output.usb")).toEqual({
      args: ["--liney-media-audio-output"],
      env: { PIPEWIRE_NODE: "alsa_output.usb", PULSE_SINK: "alsa_output.usb" },
    });
    expect(audioHelperLaunch("input", "input:alsa_input.usb")).toEqual({
      args: ["--liney-media-audio-input"],
      env: { PIPEWIRE_NODE: "alsa_input.usb", PULSE_SOURCE: "alsa_input.usb" },
    });
    expect(audioHelperLaunch("input", undefined)).toEqual({
      args: ["--liney-media-audio-input"],
      env: {},
    });
  });
});

describe("pactl parsing", () => {
  test("reads the active default sink and source", () => {
    expect(parsePactlInfo([
      "Server Name: PulseAudio (on PipeWire 1.6.12)",
      "Default Sink: alsa_output.pci-0000_00_1f.3.HiFi__HDMI1__sink",
      "Default Source: alsa_input.usb-Brio_100.mono-fallback",
      "",
    ].join("\n"))).toEqual({
      defaultSink: "alsa_output.pci-0000_00_1f.3.HiFi__HDMI1__sink",
      defaultSource: "alsa_input.usb-Brio_100.mono-fallback",
    });
  });

  test("maps stable node names, descriptions and defaults", () => {
    const snapshot = parsePulseAudioDevices(JSON.stringify({
      sinks: [
        { name: "alsa_output.usb-T-2020A.analog-stereo", description: "T-2020A" },
        { name: "alsa_output.pci-0000_00_1f.3.HiFi__HDMI1__sink", description: "GA106 High Definition Audio Controller" },
      ],
      sources: [
        { name: "alsa_output.usb-T-2020A.analog-stereo.monitor", description: "Monitor of T-2020A" },
        { name: "alsa_input.usb-Brio_100.mono-fallback", description: "Brio 100" },
        { name: "alsa_input.pci-0000_00_1f.3.HiFi__Mic1__source", description: "Built-in Audio Analog Stereo", monitor_of_sink: "0" },
      ],
    }), {
      defaultSink: "alsa_output.usb-T-2020A.analog-stereo",
      defaultSource: "alsa_input.usb-Brio_100.mono-fallback",
    });

    expect(snapshot?.backend).toBe("pulse");
    expect(snapshot?.outputs.map((device) => ({ id: device.id, name: device.name, isDefault: device.isDefault }))).toEqual([
      { id: "output:alsa_output.usb-T-2020A.analog-stereo", name: "T-2020A", isDefault: true },
      { id: "output:alsa_output.pci-0000_00_1f.3.HiFi__HDMI1__sink", name: "GA106 High Definition Audio Controller", isDefault: false },
    ]);
    expect(snapshot?.inputs.map((device) => ({ id: device.id, name: device.name, isDefault: device.isDefault }))).toEqual([
      { id: "input:alsa_input.usb-Brio_100.mono-fallback", name: "Brio 100", isDefault: true },
    ]);
    expect(snapshot?.outputs[0].description).toBe("alsa_output.usb-T-2020A.analog-stereo");
  });

  test("returns undefined when pactl output is not usable", () => {
    expect(parsePulseAudioDevices("not json")).toBeUndefined();
    expect(parsePulseAudioDevices(JSON.stringify({ modules: [] }))).toBeUndefined();
  });

  test("keeps the ALSA helper fallback shape", () => {
    const snapshot = parseCpalAudioDevices(JSON.stringify({
      backend: "cpal-system-default",
      inputs: [{ id: "input:2", name: "HDA Intel PCH", description: "HDA Intel PCH" }],
      outputs: [
        { id: "output:0", name: "default", description: "default", isDefault: true },
        { id: "output:2", name: "HDA Intel PCH", description: "HDA Intel PCH" },
      ],
    }));
    expect(snapshot?.backend).toBe("cpal");
    expect(snapshot?.inputs).toHaveLength(1);
    expect(snapshot?.outputs.map((device) => device.id)).toEqual(["output:0", "output:2"]);
  });
});
