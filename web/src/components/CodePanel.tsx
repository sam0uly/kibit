import React, { useMemo, useRef } from 'react';
import type { PixelFlavor } from 'kibit/core';
import type { CodeMode, FrameworkId, GeneratedCodeResult } from '../generators/codegen';
import type { StudioTheme } from '../styles/themeTokens';
import { useCopyFeedback } from '../utils/clipboard';
import {
  usePixelInfection,
  type PixelSurfaceInfectionHandle
} from '../utils/pixelInfection';
import { PixelSurface } from './PixelSurface';
import { PixelTooltip } from './PixelTooltip';

const FRAMEWORKS: Array<{ id: FrameworkId; label: string }> = [
  { id: 'react', label: 'React' },
  { id: 'vue', label: 'Vue' },
  { id: 'svelte', label: 'Svelte' },
  { id: 'elm', label: 'Elm' }
];

const TOKEN_RE =
  /(\/\/[^\n]*|--[^\n]*|\/\*[\s\S]*?\*\/|\{-[\s\S]*?-\}|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|export|from|const|let|var|return|function|interface|type|exposing|module|alias|case|of|if|then|else|in|true|false|True|False|null|undefined|withDefaults|defineProps|defineEmits|ref|computed|onMounted|onBeforeUnmount|onMount|onDestroy|useState|useEffect|useRef)\b|\b(?:React|FC|Html|Svg|Config|Model|Msg|AgentState|PixelFlavor|Flat2D|Shaded3D|Dither|HoverEffect|ClickEffect|Pixel|String|Int|Float|Bool|List|Maybe|PixelEvent|PixelHit|HTMLElement|HTMLSpanElement|PointerEvent)\b|\b\d+(?:\.\d+)?\b)/g;

const KEYWORDS = new Set([
  'import',
  'export',
  'from',
  'const',
  'let',
  'var',
  'return',
  'function',
  'interface',
  'type',
  'exposing',
  'module',
  'alias',
  'case',
  'of',
  'if',
  'then',
  'else',
  'in',
  'true',
  'false',
  'True',
  'False',
  'null',
  'undefined',
  'withDefaults',
  'defineProps',
  'defineEmits',
  'ref',
  'computed',
  'onMounted',
  'onBeforeUnmount',
  'onMount',
  'onDestroy',
  'useState',
  'useEffect',
  'useRef'
]);

function highlightCode(source: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(source)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(source.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = 'tok-type';
    if (
      token.startsWith('//') ||
      token.startsWith('--') ||
      token.startsWith('/*') ||
      token.startsWith('{-')
    ) {
      cls = 'tok-comment';
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      cls = 'tok-str';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    } else if (KEYWORDS.has(token)) {
      cls = 'tok-kw';
    }
    nodes.push(
      <span key={key++} className={cls}>
        {token}
      </span>
    );
    lastIndex = match.index + token.length;
  }
  if (lastIndex < source.length) {
    nodes.push(source.slice(lastIndex));
  }
  return nodes;
}

export interface CodePanelProps {
  framework: FrameworkId;
  mode: CodeMode;
  tailwind: boolean;
  flavor: PixelFlavor;
  theme: StudioTheme;
  generated: GeneratedCodeResult;
  onFrameworkChange: (fw: FrameworkId) => void;
  onModeChange: (mode: CodeMode) => void;
  onTailwindChange: (tw: boolean) => void;
  onMobileBack: () => void;
}

export const CodePanel: React.FC<CodePanelProps> = ({
  framework,
  mode,
  tailwind,
  flavor,
  theme,
  generated,
  onFrameworkChange,
  onModeChange,
  onTailwindChange,
  onMobileBack
}) => {
  const [copiedCode, triggerCopyCode] = useCopyFeedback(1500);
  const [copiedInstall, triggerCopyInstall] = useCopyFeedback(1500);

  const cardSurfRef = useRef<PixelSurfaceInfectionHandle | null>(null);
  const cardInnerRef = useRef<HTMLDivElement | null>(null);
  const codeScrollRef = useRef<HTMLDivElement | null>(null);

  usePixelInfection({
    surfaceRef: cardSurfRef,
    contentRef: cardInnerRef,
    origin: 'left',
    seed: 97,
    duration: 450,
    maskCell: 9,
    textLag: 0.14
  });

  const tabKey = `${framework}:${mode}:${tailwind}`;
  const prevTabKeyRef = useRef(tabKey);
  const tabSwitchRef = useRef(0);
  if (prevTabKeyRef.current !== tabKey) {
    prevTabKeyRef.current = tabKey;
    tabSwitchRef.current += 1;
  }

  usePixelInfection({
    contentRef: codeScrollRef,
    origin: 'scatter',
    seed: 103 + tabSwitchRef.current * 7,
    duration: 240,
    maskCell: 9,
    textLag: 0,
    enabled: tabSwitchRef.current > 0,
    triggerKey: tabSwitchRef.current
  });

  const highlighted = useMemo(() => highlightCode(generated.code), [generated.code]);

  const downloadFile = () => {
    const blob = new Blob([generated.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generated.filename.split('/').pop() ?? generated.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="code-card" id="code-drawer-card" aria-label="Generated framework code">
      <PixelSurface
        ref={cardSurfRef}
        flavor={flavor}
        theme={theme}
        tone="code"
        seed={97}
        bleed={16}
        initialProgress={0}
        infectOrigin="left"
        morphMode="style"
        morphOrigin="left"
      />
      <div ref={cardInnerRef} className="code-card-inner">
        <div className="code-toolbar">
          <div className="framework-tabs" role="tablist" aria-label="Target framework">
            {FRAMEWORKS.map((fw, idx) => {
              const active = framework === fw.id;
              return (
                <button
                  key={fw.id}
                  id={`fw-tab-${fw.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="fw-tab"
                  data-active={active ? 'true' : 'false'}
                  onClick={() => onFrameworkChange(fw.id)}
                >
                  <PixelSurface
                    flavor={flavor}
                    theme={theme}
                    tone={active ? 'dock-active' : 'control-dock'}
                    seed={503 + idx * 17}
                    bleed={2}
                    compact
                  />
                  {fw.label}
                </button>
              );
            })}
          </div>

          <div className="code-options">
            {framework !== 'elm' ? (
              <div className="mode-switch" role="group" aria-label="Code format">
                <PixelTooltip
                  content="tiny import from kibit"
                  placement="top"
                  flavor={flavor}
                  theme={theme}
                >
                  <button
                    id="code-mode-bun"
                    type="button"
                    className="mode-btn"
                    data-active={mode === 'bun' ? 'true' : 'false'}
                    onClick={() => onModeChange('bun')}
                  >
                    <PixelSurface
                      flavor={flavor}
                      theme={theme}
                      tone={mode === 'bun' ? 'dock-active' : 'control-dock'}
                      seed={563}
                      bleed={2}
                      compact
                    />
                    bun
                  </button>
                </PixelTooltip>
                <PixelTooltip
                  content="self-contained copy-paste file"
                  placement="top"
                  flavor={flavor}
                  theme={theme}
                >
                  <button
                    id="code-mode-source"
                    type="button"
                    className="mode-btn"
                    data-active={mode === 'source' ? 'true' : 'false'}
                    onClick={() => onModeChange('source')}
                  >
                    <PixelSurface
                      flavor={flavor}
                      theme={theme}
                      tone={mode === 'source' ? 'dock-active' : 'control-dock'}
                      seed={577}
                      bleed={2}
                      compact
                    />
                    src
                  </button>
                </PixelTooltip>
              </div>
            ) : (
              <PixelTooltip
                content="elm ships as a self-contained module"
                placement="top"
                flavor={flavor}
                theme={theme}
              >
                <div className="mode-switch">
                  <span className="mode-btn" data-active="true">
                    <PixelSurface
                      flavor={flavor}
                      theme={theme}
                      tone="dock-active"
                      seed={587}
                      bleed={2}
                      compact
                    />
                    elm src
                  </span>
                </div>
              </PixelTooltip>
            )}

            <PixelTooltip
              content="toggle tailwind utility classes"
              placement="top"
              flavor={flavor}
              theme={theme}
            >
              <button
                id="toggle-tailwind"
                type="button"
                className="tailwind-toggle"
                data-active={tailwind ? 'true' : 'false'}
                aria-pressed={tailwind}
                onClick={() => onTailwindChange(!tailwind)}
              >
                <PixelSurface
                  flavor={flavor}
                  theme={theme}
                  tone={tailwind ? 'accent' : 'control-dock'}
                  seed={599}
                  bleed={2}
                  compact
                />
                {tailwind ? '✓ tw' : 'no tw'}
              </button>
            </PixelTooltip>
          </div>
        </div>

        <div className="code-subbar">
          <span className="code-filename">{generated.filename}</span>
          {generated.installCmd ? (
            <button
              id="copy-install-inline"
              type="button"
              className="install-inline"
              data-copied={copiedInstall ? 'true' : 'false'}
              onClick={() => triggerCopyInstall(generated.installCmd!)}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone={copiedInstall ? 'accent' : 'control-dock'}
                seed={613}
                bleed={2}
                compact
              />
              <span>$ {generated.installCmd}</span>
              <span>{copiedInstall ? 'ok' : 'copy'}</span>
            </button>
          ) : framework === 'elm' ? (
            <span className="elm-note">live elm source</span>
          ) : (
            <span>standalone source</span>
          )}
        </div>

        <div ref={codeScrollRef} className="code-scroll" aria-label="Live generated source code">
          <pre>
            <code>{highlighted}</code>
          </pre>
        </div>

        <div className="code-footer">
          <div className="code-footer-actions">
            <button
              type="button"
              className="mobile-back-btn"
              onClick={onMobileBack}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone="control-dock"
                seed={631}
                bleed={2}
                compact
              />
              ◂ back
            </button>
            <span className="code-footer-meta">
              {generated.lineCount} lines · {tailwind ? 'tailwind' : 'css'}
            </span>
          </div>

          <div className="code-footer-actions">
            <button
              id="btn-download-code"
              type="button"
              className="btn-secondary-dark"
              onClick={downloadFile}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone="control-dock"
                seed={641}
                bleed={2}
                compact
              />
              save
            </button>
            <button
              id="btn-copy-code"
              type="button"
              className="btn-primary-accent"
              onClick={() => triggerCopyCode(generated.code)}
            >
              <PixelSurface
                flavor={flavor}
                theme={theme}
                tone="accent"
                seed={653}
                bleed={3}
                compact
              />
              {copiedCode ? 'copied!' : 'copy'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
