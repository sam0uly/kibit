import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  playAgentSound,
  renderAgentSvg,
  type AgentIconData,
  type AgentState,
  type ClickEffect,
  type HoverEffect,
  type PixelEvent,
  type PixelFlavor,
  type SoundEffect
} from 'kibit/core';
import { PixelAgent } from 'kibit/react';
import { getDudeNormalName } from '../data/dudeNames';
import {
  createDefaultSettings,
  generateFrameworkCode,
  type CodeMode,
  type FrameworkId,
  type InspectorSettings
} from '../generators/codegen';
import type { StudioTheme } from '../styles/themeTokens';
import { useCopyFeedback } from '../utils/clipboard';
import {
  usePixelInfection,
  type InfectionOrigin,
  type PixelSurfaceInfectionHandle
} from '../utils/pixelInfection';
import { BayerAura, DitherPedestal } from './BayerPatterns';
import { CodePanel } from './CodePanel';
import { PixelColorPicker, type ColorChannelKey } from './PixelColorPicker';
import { PixelDropdown, type PixelDropdownOption } from './PixelDropdown';
import { PixelHackEditor } from './PixelHackEditor';
import { PixelSurface } from './PixelSurface';
import { PixelTooltip } from './PixelTooltip';

const AGENT_STATES: Array<{ id: AgentState; label: string }> = [
  { id: 'idle', label: 'idle' },
  { id: 'thinking', label: 'think' },
  { id: 'speaking', label: 'speak' },
  { id: 'happy', label: 'happy' },
  { id: 'sleep', label: 'sleep' },
  { id: 'alert', label: 'alert' }
];

const FLAVORS: Array<{ id: PixelFlavor; label: string }> = [
  { id: '2d', label: '2d' },
  { id: '3d', label: '3d' },
  { id: 'dither', label: 'dither' }
];

const HOVER_OPTIONS: readonly PixelDropdownOption<HoverEffect>[] = [
  { value: 'none', label: 'none' },
  { value: 'hop', label: 'hop' },
  { value: 'float', label: 'float' },
  { value: 'wiggle', label: 'wiggle' },
  { value: 'pulse', label: 'pulse' },
  { value: 'wave', label: 'wave' },
  { value: 'peek', label: 'peek' },
  { value: 'shiver', label: 'shiver' }
];

const CLICK_OPTIONS: readonly PixelDropdownOption<ClickEffect>[] = [
  { value: 'none', label: 'none' },
  { value: 'jump', label: 'jump' },
  { value: 'wink', label: 'wink' },
  { value: 'confetti', label: 'confetti' },
  { value: 'spin', label: 'spin' },
  { value: 'squash', label: 'squash' },
  { value: 'nod', label: 'nod' },
  { value: 'spark', label: 'spark' },
  { value: 'blush', label: 'blush' }
];

const SPEED_OPTIONS: readonly PixelDropdownOption<string>[] = [
  { value: '0.5', label: '0.5x' },
  { value: '1', label: '1x' },
  { value: '1.5', label: '1.5x' },
  { value: '2', label: '2x' }
];

const SOUND_OPTIONS: readonly PixelDropdownOption<SoundEffect>[] = [
  { value: 'none', label: 'mute' },
  { value: 'blip', label: 'blip' },
  { value: 'pop', label: 'pop' },
  { value: 'chime', label: 'chime' },
  { value: 'coin', label: 'coin' },
  { value: 'synth', label: 'synth' }
];

const COLOR_CHANNELS: ReadonlyArray<{ key: ColorChannelKey; short: string; full: string }> = [
  { key: 'primary', short: 'pri', full: 'primary body' },
  { key: 'accent', short: 'acc', full: 'accent & brush' },
  { key: 'eye', short: 'eye', full: 'eye glow' },
  { key: 'screen', short: 'scr', full: 'screen / visor' }
];

export interface InspectorModalProps {
  icon: AgentIconData;
  initialState: AgentState;
  initialFlavor: PixelFlavor;
  studioTheme: StudioTheme;
  infectOrigin?: InfectionOrigin;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export const InspectorModal: React.FC<InspectorModalProps> = ({
  icon,
  initialState,
  initialFlavor,
  studioTheme,
  infectOrigin = 'center',
  onClose,
  onPrev,
  onNext
}) => {
  const [settings, setSettings] = useState<InspectorSettings>(() =>
    createDefaultSettings(icon, initialState, initialFlavor)
  );
  const [codeOpen, setCodeOpen] = useState<boolean>(false);
  const [framework, setFramework] = useState<FrameworkId>('react');
  const [mode, setMode] = useState<CodeMode>('bun');
  const [tailwind, setTailwind] = useState<boolean>(true);
  const [previewSurface, setPreviewSurface] = useState<StudioTheme>(studioTheme);
  const [previewMode, setPreviewMode] = useState<'events' | 'hack'>('events');
  const [lastEvent, setLastEvent] = useState<string>('');
  const [copiedSvg, triggerCopySvg] = useCopyFeedback(1400);
  const [pickerChannel, setPickerChannel] = useState<ColorChannelKey | null>(null);
  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null);

  const cardSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const cardBodyRef = useRef<HTMLDivElement | null>(null);
  const stageSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const stageBodyRef = useRef<HTMLDivElement | null>(null);

  usePixelInfection({
    surfaceRef: cardSurfRef,
    contentRef: cardBodyRef,
    origin: infectOrigin,
    seed: 71,
    duration: 460,
    maskCell: 9,
    textLag: 0.14
  });

  const prevIconIdRef = useRef(icon.id);
  const dudeStepRef = useRef(0);
  if (prevIconIdRef.current !== icon.id) {
    prevIconIdRef.current = icon.id;
    dudeStepRef.current += 1;
  }

  usePixelInfection({
    surfaceRef: stageSurfRef,
    contentRef: stageBodyRef,
    origin: 'scatter',
    seed: 72 + dudeStepRef.current * 11,
    duration: 280,
    maskCell: 8,
    textLag: 0.12,
    enabled: dudeStepRef.current > 0,
    triggerKey: dudeStepRef.current
  });

  useEffect(() => {
    setSettings(createDefaultSettings(icon, initialState, initialFlavor));
    setLastEvent('');
    setPickerChannel(null);
  }, [icon, initialState, initialFlavor]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        if (e.key === 'ArrowLeft') onPrev();
        else if (e.key === 'ArrowRight') onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPrev, onNext]);

  const generated = useMemo(
    () => generateFrameworkCode(icon, settings, framework, mode, tailwind),
    [icon, settings, framework, mode, tailwind]
  );

  const svgString = useMemo(
    () =>
      renderAgentSvg(icon, {
        size: settings.size,
        state: settings.state,
        colors: settings.colors,
        flavor: settings.flavor,
        pixelRadius: 0,
        pixelGap: settings.pixelGap,
        eyeTrack: false,
        pixelOverrides: settings.pixelOverrides,
        time: 0
      }),
    [icon, settings]
  );

  const copySvg = () => {
    void triggerCopySvg(svgString);
  };

  const handlePixelEnter = (px: PixelEvent) => {
    setLastEvent(`px(${px.x},${px.y}) ${px.layer}`);
  };

  const handlePixelClick = (px: PixelEvent) => {
    if (previewMode === 'hack') {
      const coord = `${px.x},${px.y}`;
      setSettings((prev) => {
        const nextOverrides = { ...prev.pixelOverrides };
        if (nextOverrides[coord] !== undefined) {
          delete nextOverrides[coord];
          setLastEvent(`reset (${px.x},${px.y})`);
        } else {
          nextOverrides[coord] = prev.colors.accent;
          setLastEvent(`paint (${px.x},${px.y})`);
        }
        return { ...prev, pixelOverrides: nextOverrides };
      });
    } else {
      setLastEvent(`click (${px.x},${px.y})`);
    }
  };

  const resetSettings = () => {
    setSettings(createDefaultSettings(icon, initialState, initialFlavor));
    setLastEvent('reset');
  };

  const updateColor = (key: 'primary' | 'accent' | 'eye' | 'screen', value: string) => {
    setSettings((prev) => ({
      ...prev,
      colors: { ...prev.colors, [key]: value }
    }));
  };

  const previewRenderSize = Math.min(96, Math.max(48, Math.round(settings.size / 16) * 16));
  const hackedCount = Object.keys(settings.pixelOverrides).length;
  const normalName = getDudeNormalName(icon);

  return (
    <div
      className="modal-cluster"
      data-code-open={codeOpen ? 'true' : 'false'}
      data-flavor={settings.flavor}
    >
      {/* Compact Single Pocket Card (flavor-reactive progressive pixel/dither backing) */}
      <div className="inspector-card" id="inspector-card">
        <PixelSurface
          ref={cardSurfRef}
          flavor={settings.flavor}
          theme={studioTheme}
          tone="card"
          seed={71}
          bleed={16}
          initialProgress={0}
          infectOrigin={infectOrigin}
          morphMode="style"
          morphOrigin="scatter"
        />
        <div ref={cardBodyRef} className="inspector-card-body">
          <div className="preview-stage" data-surface={previewSurface}>
            <PixelSurface
              ref={stageSurfRef}
              flavor={settings.flavor}
              theme={studioTheme}
              tone={previewSurface === 'dark' ? 'stage-dark' : 'stage-light'}
              seed={72}
              bleed={0}
              morphMode="all"
              morphOrigin="radial"
              morphDuration={440}
            />
            <div ref={stageBodyRef} className="preview-stage-inner">
              <div className="preview-toolbar">
                <div className="preview-mode-pills" role="group" aria-label="Preview mode">
                  <PixelTooltip
                    content="hover & click to test live fx"
                    placement="bottom"
                    flavor={settings.flavor}
                    theme={studioTheme}
                  >
                    <button
                      id="preview-mode-events"
                      type="button"
                      className="preview-mode-btn"
                      data-active={previewMode === 'events' ? 'true' : 'false'}
                      onClick={() => {
                        setPreviewMode('events');
                        setLastEvent('');
                      }}
                    >
                      <PixelSurface
                        flavor={settings.flavor}
                        theme={studioTheme}
                        tone={previewMode === 'events' ? 'inverted' : 'control-card'}
                        seed={221}
                        bleed={2}
                        compact
                      />
                      test
                    </button>
                  </PixelTooltip>
                  <PixelTooltip
                    content="open 16x16 pixel editor"
                    placement="bottom"
                    flavor={settings.flavor}
                    theme={studioTheme}
                  >
                    <button
                      id="preview-mode-hack"
                      type="button"
                      className="preview-mode-btn"
                      data-active={previewMode === 'hack' ? 'true' : 'false'}
                      onClick={() => {
                        setPreviewMode('hack');
                        setLastEvent('hack mode');
                      }}
                    >
                      <PixelSurface
                        flavor={settings.flavor}
                        theme={studioTheme}
                        tone={previewMode === 'hack' ? 'inverted' : 'control-card'}
                        seed={229}
                        bleed={2}
                        compact
                      />
                      hack{hackedCount > 0 ? `(${hackedCount})` : ''}
                    </button>
                  </PixelTooltip>
                </div>

                <PixelTooltip
                  content="toggle preview backdrop"
                  placement="bottom"
                  flavor={settings.flavor}
                  theme={studioTheme}
                >
                  <button
                    id="preview-surface-toggle"
                    type="button"
                    className="preview-surface-btn"
                    onClick={() => setPreviewSurface((s) => (s === 'light' ? 'dark' : 'light'))}
                  >
                    <PixelSurface
                      flavor={settings.flavor}
                      theme={studioTheme}
                      tone="control-card"
                      seed={239}
                      bleed={2}
                      compact
                    />
                    {previewSurface === 'light' ? 'dark' : 'light'}
                  </button>
                </PixelTooltip>
              </div>

              <BayerAura color={settings.colors.primary} size={130} className="preview-aura" />

              <div className="preview-sprite-wrap">
                <PixelAgent
                  name={icon.id}
                  size={previewRenderSize}
                  state={settings.state}
                  flavor={settings.flavor}
                  colors={settings.colors}
                  pixelRadius={0}
                  pixelGap={settings.pixelGap}
                  eyeTrack={settings.eyeTrack}
                  hoverEffect={previewMode === 'hack' ? 'none' : settings.hoverEffect}
                  clickEffect={previewMode === 'hack' ? 'none' : settings.clickEffect}
                  sound={previewMode === 'hack' ? 'none' : settings.sound}
                  speed={settings.speed}
                  pixelOverrides={settings.pixelOverrides}
                  onPixelEnter={handlePixelEnter}
                  onPixelClick={handlePixelClick}
                />
                <DitherPedestal width={Math.min(78, previewRenderSize)} className="preview-pedestal" />
              </div>

              <div className="preview-bottom-bar">
                <span className="preview-name-tag" id="inspector-dude-name">
                  <PixelSurface
                    flavor={settings.flavor}
                    theme={studioTheme}
                    tone="control-card"
                    seed={241}
                    bleed={2}
                    compact
                  />
                  <span>{icon.name}</span>
                  <span className="preview-role-sub">{normalName}</span>
                </span>
                {lastEvent ? (
                  <span className="preview-event-pill" id="preview-event-log">
                    <PixelSurface
                      flavor={settings.flavor}
                      theme={studioTheme}
                      tone="dock"
                      seed={251}
                      bleed={2}
                      compact
                    />
                    {lastEvent}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Compact Settings or Full 16x16 Pixel Hack Editor Directly Under Preview */}
          {previewMode === 'hack' ? (
            <PixelHackEditor
              icon={icon}
              colors={settings.colors}
              flavor={settings.flavor}
              theme={studioTheme}
              surface={previewSurface}
              overrides={settings.pixelOverrides}
              onChangeOverrides={(next) =>
                setSettings((prev) => ({ ...prev, pixelOverrides: next }))
              }
              onStatus={setLastEvent}
            />
          ) : (
            <div className="settings-panel">
            <div className="settings-row">
              <span className="settings-label">style</span>
              <div className="pixel-seg" role="group" aria-label="Pixel flavor">
                {FLAVORS.map((fl, idx) => {
                  const active = settings.flavor === fl.id;
                  return (
                    <button
                      key={fl.id}
                      id={`setting-flavor-${fl.id}`}
                      type="button"
                      className="pixel-seg-btn"
                      data-accent={fl.id === 'dither' ? 'true' : undefined}
                      data-active={active ? 'true' : 'false'}
                      onClick={() => setSettings((prev) => ({ ...prev, flavor: fl.id }))}
                    >
                      <PixelSurface
                        flavor={settings.flavor}
                        theme={studioTheme}
                        tone={
                          active
                            ? fl.id === 'dither'
                              ? 'accent'
                              : 'inverted'
                            : 'control-card'
                        }
                        seed={263 + idx * 13}
                        bleed={2}
                        compact
                      />
                      {fl.label}
                    </button>
                  );
                })}
              </div>
              <PixelTooltip
                content="restore default palette & fx"
                placement="top"
                flavor={settings.flavor}
                theme={studioTheme}
              >
                <button
                  id="settings-reset-btn"
                  type="button"
                  className="settings-reset"
                  onClick={resetSettings}
                >
                  <PixelSurface
                    flavor={settings.flavor}
                    theme={studioTheme}
                    tone="control-card"
                    seed={307}
                    bleed={2}
                    compact
                  />
                  reset
                </button>
              </PixelTooltip>
            </div>

            <div className="settings-row">
              <label htmlFor="setting-size" className="settings-label">
                size
              </label>
              <input
                id="setting-size"
                type="range"
                min={24}
                max={160}
                step={8}
                value={settings.size}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, size: Number(e.target.value) }))
                }
                className="range-input"
              />
              <span className="control-value">{settings.size}px</span>
            </div>

            <div className="settings-row">
              <label htmlFor="setting-gap" className="settings-label">
                gap
              </label>
              <input
                id="setting-gap"
                type="range"
                min={0}
                max={0.22}
                step={0.02}
                value={settings.pixelGap}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, pixelGap: Number(e.target.value) }))
                }
                className="range-input"
              />
              <span className="control-value">{settings.pixelGap.toFixed(2)}</span>
            </div>

            <div className="settings-section">
              <span className="settings-section-label">colors</span>
              <div className="color-grid">
                {COLOR_CHANNELS.map(({ key, short, full }, idx) => {
                  const active = pickerChannel === key;
                  return (
                    <PixelTooltip
                      key={key}
                      content={`pick or mix ${full}`}
                      placement="top"
                      flavor={settings.flavor}
                      theme={studioTheme}
                      disabled={pickerChannel !== null}
                    >
                      <button
                        id={`setting-color-${key}`}
                        type="button"
                        className="color-chip"
                        data-color-chip={key}
                        data-active={active ? 'true' : 'false'}
                        aria-label={`${full} color (${settings.colors[key]})`}
                        aria-expanded={active}
                        onClick={(e) => {
                          if (pickerChannel === key) {
                            setPickerChannel(null);
                          } else {
                            setPickerAnchor(e.currentTarget);
                            setPickerChannel(key);
                          }
                        }}
                      >
                        <PixelSurface
                          flavor={settings.flavor}
                          theme={studioTheme}
                          tone={active ? 'inverted' : 'control-card'}
                          seed={317 + idx * 11}
                          bleed={2}
                          compact
                        />
                        <span
                          className="color-chip-swatch"
                          style={{ backgroundColor: settings.colors[key] }}
                          aria-hidden="true"
                        />
                        <span className="color-chip-name">{short}</span>
                      </button>
                    </PixelTooltip>
                  );
                })}
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-section-label">mode</span>
              <div className="state-grid" role="group" aria-label="Agent state">
                {AGENT_STATES.map((st, idx) => {
                  const active = settings.state === st.id;
                  return (
                    <button
                      key={st.id}
                      id={`setting-state-${st.id}`}
                      type="button"
                      className="seg-btn"
                      data-active={active ? 'true' : 'false'}
                      onClick={() => setSettings((prev) => ({ ...prev, state: st.id }))}
                    >
                      <PixelSurface
                        flavor={settings.flavor}
                        theme={studioTheme}
                        tone={active ? 'inverted' : 'control-card'}
                        seed={367 + idx * 13}
                        bleed={2}
                        compact
                      />
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Inline 4-Control Strip: hover | click | speed | sound */}
            <div className="settings-section">
              <div className="fx-grid">
                <div className="pixel-field">
                  <span className="pixel-field-label">hover</span>
                  <PixelDropdown
                    id="setting-hover-select"
                    value={settings.hoverEffect}
                    options={HOVER_OPTIONS}
                    onChange={(val) => setSettings((prev) => ({ ...prev, hoverEffect: val }))}
                    ariaLabel="Hover effect"
                    variant="card"
                    placement="up"
                    align="left"
                    flavor={settings.flavor}
                    theme={studioTheme}
                    surfaceSeed={73}
                  />
                </div>

                <div className="pixel-field">
                  <span className="pixel-field-label">click</span>
                  <PixelDropdown
                    id="setting-click-select"
                    value={settings.clickEffect}
                    options={CLICK_OPTIONS}
                    onChange={(val) => setSettings((prev) => ({ ...prev, clickEffect: val }))}
                    ariaLabel="Click effect"
                    variant="card"
                    placement="up"
                    align="left"
                    flavor={settings.flavor}
                    theme={studioTheme}
                    surfaceSeed={79}
                  />
                </div>

                <div className="pixel-field">
                  <span className="pixel-field-label">speed</span>
                  <PixelDropdown
                    id="setting-speed-select"
                    value={String(settings.speed)}
                    options={SPEED_OPTIONS}
                    onChange={(val) => setSettings((prev) => ({ ...prev, speed: Number(val) }))}
                    ariaLabel="Animation speed"
                    variant="card"
                    placement="up"
                    align="right"
                    flavor={settings.flavor}
                    theme={studioTheme}
                    surfaceSeed={83}
                  />
                </div>

                <div className="pixel-field">
                  <span className="pixel-field-label">sound</span>
                  <PixelDropdown
                    id="setting-sound-select"
                    value={settings.sound}
                    options={SOUND_OPTIONS}
                    onChange={(val) => {
                      setSettings((prev) => ({ ...prev, sound: val }));
                      if (val !== 'none') {
                        playAgentSound(val, 'click');
                        setLastEvent(`sfx ${val}`);
                      }
                    }}
                    ariaLabel="Sound feedback"
                    variant="card"
                    placement="up"
                    align="right"
                    flavor={settings.flavor}
                    theme={studioTheme}
                    surfaceSeed={89}
                  />
                </div>
              </div>
            </div>

            <div className="settings-section settings-section--toggles">
              <div className="check-grid">
                <PixelTooltip
                  content="eyes follow cursor movement"
                  placement="top"
                  flavor={settings.flavor}
                  theme={studioTheme}
                >
                  <button
                    id="setting-toggle-eyetrack"
                    type="button"
                    className="pixel-check"
                    role="checkbox"
                    aria-checked={settings.eyeTrack}
                    data-on={settings.eyeTrack ? 'true' : 'false'}
                    onClick={() => setSettings((prev) => ({ ...prev, eyeTrack: !prev.eyeTrack }))}
                  >
                    <PixelSurface
                      flavor={settings.flavor}
                      theme={studioTheme}
                      tone="control-card"
                      seed={449}
                      bleed={2}
                      compact
                    />
                    <span className="pixel-check-box" aria-hidden="true" />
                    <span>eye track</span>
                  </button>
                </PixelTooltip>

                <PixelTooltip
                  content="emit per-pixel hover & click hooks"
                  placement="top"
                  flavor={settings.flavor}
                  theme={studioTheme}
                >
                  <button
                    id="setting-toggle-pixel-hooks"
                    type="button"
                    className="pixel-check"
                    role="checkbox"
                    aria-checked={settings.interactivePixels}
                    data-on={settings.interactivePixels ? 'true' : 'false'}
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        interactivePixels: !prev.interactivePixels
                      }))
                    }
                  >
                    <PixelSurface
                      flavor={settings.flavor}
                      theme={studioTheme}
                      tone="control-card"
                      seed={461}
                      bleed={2}
                      compact
                    />
                    <span className="pixel-check-box" aria-hidden="true" />
                    <span>px events</span>
                  </button>
                </PixelTooltip>
              </div>
            </div>
          </div>
          )}

          {/* Card Footer -> Copy SVG or Pop Out Compact Side Code Card */}
          <div className="inspector-footer">
            <button
              id="btn-copy-svg"
              type="button"
              className="card-btn-secondary"
              data-copied={copiedSvg ? 'true' : 'false'}
              onClick={copySvg}
            >
              <PixelSurface
                flavor={settings.flavor}
                theme={studioTheme}
                tone={copiedSvg ? 'accent' : 'control-card'}
                seed={479}
                bleed={3}
                compact
              />
              {copiedSvg ? 'copied' : 'copy svg'}
            </button>
            <button
              id="btn-toggle-code"
              type="button"
              className="card-btn-primary"
              data-open={codeOpen ? 'true' : 'false'}
              aria-expanded={codeOpen}
              onClick={() => setCodeOpen((open) => !open)}
            >
              <PixelSurface
                flavor={settings.flavor}
                theme={studioTheme}
                tone={codeOpen ? 'inverted' : 'accent'}
                seed={491}
                bleed={3}
                compact
              />
              {codeOpen ? '◂ hide code' : 'get code ▸'}
            </button>
          </div>
        </div>
      </div>

      {/* Pop-Out Compact Code Cartridge */}
      {codeOpen ? (
        <CodePanel
          framework={framework}
          mode={mode}
          tailwind={tailwind}
          flavor={settings.flavor}
          theme={studioTheme}
          generated={generated}
          onFrameworkChange={setFramework}
          onModeChange={setMode}
          onTailwindChange={setTailwind}
          onMobileBack={() => setCodeOpen(false)}
        />
      ) : null}

      {/* Custom Studio Pixel Color Picker & Mixer Popover */}
      <PixelColorPicker
        open={pickerChannel !== null}
        anchorEl={pickerAnchor}
        activeChannel={pickerChannel ?? 'primary'}
        colors={settings.colors}
        defaultColors={icon.defaultColors}
        flavor={settings.flavor}
        theme={studioTheme}
        onSelectChannel={setPickerChannel}
        onChangeColor={updateColor}
        onClose={() => setPickerChannel(null)}
      />
    </div>
  );
};
