<script>
  import { onMount, onDestroy, createEventDispatcher } from 'svelte';
  import { computeAgentFrame, computeEyeOffset, getAgentIcon, playAgentSound } from '../core/index.js';

  export let name = 'bit-bot';
  export let size = 64;
  export let state = 'idle';
  export let colors = undefined;
  export let flavor = undefined;
  export let flat = false;
  export let pixelRadius = 0;
  export let pixelGap = 0;
  export let eyeTrack = true;
  export let hoverEffect = 'none';
  export let clickEffect = 'none';
  export let sound = 'none';
  export let speed = 1;
  export let interactive = true;
  export let pixelOverrides = undefined;
  export let title = undefined;
  export let animated = true;
  export let onPixelClick = undefined;
  export let onPixelEnter = undefined;
  export let onPixelLeave = undefined;
  export let onAgentClick = undefined;

  let className = '';
  export { className as class };

  const dispatch = createEventDispatcher();

  let rootEl;
  let hovered = false;
  let eyeOffset = { x: 0, y: 0 };
  let time = 0;
  let clickProgress = 0;
  let clickStart = null;
  let rafId = 0;

  $: icon = getAgentIcon(name);
  $: pixels = computeAgentFrame(icon, {
    size,
    state,
    colors,
    flavor,
    flat,
    pixelRadius,
    pixelGap,
    eyeTrack,
    hoverEffect,
    clickEffect,
    speed,
    pixelOverrides,
    eyeOffset: eyeTrack ? eyeOffset : { x: 0, y: 0 },
    hovered,
    clickProgress,
    time
  });

  function handlePointerMove(e) {
    if (!eyeTrack || !rootEl) return;
    const rect = rootEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const next = computeEyeOffset(e.clientX, e.clientY, rect);
    if (next.x !== eyeOffset.x || next.y !== eyeOffset.y) {
      eyeOffset = next;
    }
  }

  function handleAgentEnter() {
    if (!interactive) return;
    hovered = true;
    playAgentSound(sound, 'hover');
  }

  function handleAgentClick() {
    if (interactive) {
      if (clickEffect !== 'none') {
        clickStart = performance.now();
        clickProgress = 0.01;
      }
      playAgentSound(sound, 'click');
    }
    onAgentClick?.();
    dispatch('agentClick');
  }

  function emitPixel(type, callback, px) {
    const detail = {
      x: px.x,
      y: px.y,
      layer: px.layer,
      color: px.fill,
      agentId: icon.id
    };
    callback?.(detail);
    dispatch(type, detail);
  }

  onMount(() => {
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    if (!animated) return;
    const start = performance.now();
    const tick = (now) => {
      time = (now - start) / 1000;
      if (clickStart !== null) {
        const duration = 480 / Math.max(0.35, speed);
        const p = (now - clickStart) / duration;
        if (p >= 1) {
          clickStart = null;
          clickProgress = 0;
        } else {
          clickProgress = p;
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  });

  onDestroy(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', handlePointerMove);
    }
    if (rafId) cancelAnimationFrame(rafId);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
  bind:this={rootEl}
  class={`kibit pixagent ${className}`.trim()}
  data-agent={icon.id}
  data-state={state}
  data-interactive={interactive ? 'true' : 'false'}
  style={`display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;line-height:0;user-select:none;${interactive ? 'cursor:pointer;' : ''}`}
  on:mouseenter={handleAgentEnter}
  on:mouseleave={() => (hovered = false)}
  on:click={handleAgentClick}
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 16 16"
    width={size}
    height={size}
    shape-rendering={pixelRadius > 0 ? 'geometricPrecision' : 'crispEdges'}
    role="img"
    aria-label={title ?? icon.name}
    style="display:block;overflow:visible;"
  >
    {#each pixels as px (px.key)}
      {@const bleed = pixelGap === 0 && pixelRadius === 0 && px.layer !== 'spark' && !px.key.includes(':d') ? 0.03 : 0}
      <rect
        x={px.drawX}
        y={px.drawY}
        width={(px.width ?? px.size) + bleed}
        height={(px.height ?? px.size) + bleed}
        rx={px.radius > 0 ? px.radius : undefined}
        fill={px.fill}
        opacity={px.opacity < 1 ? px.opacity : undefined}
        data-x={px.x}
        data-y={px.y}
        data-layer={px.layer}
        on:click={() => emitPixel('pixelClick', onPixelClick, px)}
        on:mouseenter={() => emitPixel('pixelEnter', onPixelEnter, px)}
        on:mouseleave={() => emitPixel('pixelLeave', onPixelLeave, px)}
      />
    {/each}
  </svg>
</span>
