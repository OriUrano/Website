<script lang="ts">
  import type { Work } from '$lib/data/works';

  let { items, index = $bindable(null) }: { items: Work[]; index: number | null } = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  let loaded = $state(false);

  const current = $derived(index === null ? null : (items[index] ?? null));
  const many = $derived(items.length > 1);
  const pad = (n: number) => String(n).padStart(2, '0');

  function step(delta: number) {
    if (index === null || !many) return;
    index = (index + delta + items.length) % items.length;
  }
  function close() {
    index = null;
  }

  $effect(() => {
    if (!dialog) return;
    if (index !== null && !dialog.open) dialog.showModal();
    else if (index === null && dialog.open) dialog.close();
  });

  // The page behind must not scroll while the viewer is up.
  $effect(() => {
    if (index === null) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  });

  // A new piece starts with its small preview and sharpens once the full file arrives.
  $effect(() => {
    void current?.id;
    loaded = false;
  });

  // Have the neighbours ready so stepping through feels instant.
  $effect(() => {
    if (index === null || !many) return;
    for (const delta of [1, -1]) {
      const next = items[(index + delta + items.length) % items.length];
      if (next.kind === 'image') new Image().src = next.full;
    }
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Let a focused video keep its own arrow-key seeking.
    if (event.target instanceof HTMLVideoElement) return;
    if (event.key === 'ArrowRight') step(1);
    else if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = items.length - 1;
    else return;
    event.preventDefault();
  }

  // Clicking the dark area around the artwork closes, like any lightbox.
  function onclick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target === dialog || target.dataset.dismiss !== undefined) close();
  }

  let swipe: { x: number; y: number } | null = null;
  function onpointerdown(event: PointerEvent) {
    swipe = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null;
  }
  function onpointerup(event: PointerEvent) {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<dialog
  bind:this={dialog}
  class="viewer"
  aria-label="Artwork viewer"
  onclose={close}
  {onkeydown}
  {onclick}
  {onpointerdown}
  {onpointerup}
  onpointercancel={() => (swipe = null)}
>
  {#if current && index !== null}
    <div class="bar">
      <span class="count" aria-hidden="true">
        <span class="now">{pad(index + 1)}</span> / {pad(items.length)}
      </span>
      <button class="close" type="button" onclick={close}>
        <span>close</span>
        <span class="x" aria-hidden="true">✕</span>
      </button>
    </div>

    <div class="stage" data-dismiss>
      {#if many}
        <button class="nav prev" type="button" onclick={() => step(-1)} aria-label="Previous piece">
          <span aria-hidden="true">←</span>
        </button>
      {/if}

      <!-- The frame is the room actually left for the artwork; the piece is sized from it. -->
      <div class="frame" data-dismiss>
      {#key current.id}
        <figure
          class="piece"
          class:inset={current.inset}
          style="--w: {current.width}; --h: {current.height}"
        >
          <div
            class="media"
            class:loaded
            style={current.inset ? undefined : `background-image: url(${current.poster})`}
          >
            {#if current.kind === 'animation'}
              <!-- svelte-ignore a11y_media_has_caption -->
              <video
                src={current.full}
                poster={current.poster}
                width={current.width}
                height={current.height}
                autoplay
                loop
                muted
                playsinline
                controls={(current.duration ?? 0) >= 6}
                aria-label={current.alt}
                onloadeddata={() => (loaded = true)}
              ></video>
            {:else}
              <img
                src={current.full}
                alt={current.alt}
                width={current.width}
                height={current.height}
                decoding="async"
                onload={() => (loaded = true)}
              />
            {/if}
          </div>
        </figure>
      {/key}
      </div>

      {#if many}
        <button class="nav next" type="button" onclick={() => step(1)} aria-label="Next piece">
          <span aria-hidden="true">→</span>
        </button>
      {/if}
    </div>

    <div class="caption" aria-live="polite">
      <h2 class="title">{current.title}</h2>
      <p class="meta">
        <span>{current.tool}</span>
        <span class="dot" aria-hidden="true">·</span>
        <span>{current.year}</span>
        <span class="sr-only">. Piece {index + 1} of {items.length}.</span>
      </p>
    </div>
  {/if}
</dialog>

<style>
  .viewer {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    color: var(--color-bone);
    background: rgba(10, 6, 18, 0.95);
    overflow: hidden;
    /* Sideways drags are ours (swipe to the next piece), not the browser's back gesture. */
    touch-action: pan-y pinch-zoom;
    overscroll-behavior: contain;
  }
  .viewer[open] {
    display: grid;
    grid-template-rows: 3.5rem minmax(0, 1fr) auto;
    animation: viewer-in 260ms ease-out both;
  }
  .viewer::backdrop {
    background: rgba(10, 6, 18, 0.6);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }
  @keyframes viewer-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 clamp(1rem, 3vw, 2rem);
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: var(--color-bone-dim);
  }
  .now {
    color: var(--color-amber);
  }
  .close {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.6rem 0 0.6rem 0.8rem;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    cursor: pointer;
    transition: color 200ms ease;
  }
  .close:hover {
    color: var(--color-amber);
  }
  .x {
    font-size: 0.85rem;
    letter-spacing: 0;
  }

  .stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    /* Side gutters always clear the arrow buttons. */
    padding: 0 max(clamp(0.75rem, 6vw, 5.5rem), calc(clamp(0.5rem, 1.6vw, 1.5rem) + 3.25rem));
    cursor: zoom-out;
  }
  .frame {
    flex: 1 1 0;
    align-self: stretch;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    container-type: size;
    cursor: zoom-out;
  }
  .piece {
    margin: 0;
    /* The largest box of the artwork's shape that fits the frame, never blown up past its real size. */
    width: min(100cqw, calc(100cqh * var(--w) / var(--h)), calc(var(--w) * 1px));
    aspect-ratio: var(--w) / var(--h);
    cursor: default;
    animation: piece-in 420ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
  }
  @keyframes piece-in {
    from {
      opacity: 0;
      transform: translateY(10px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  .media {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 2px;
    overflow: hidden;
    background-color: var(--color-ink-2);
    background-size: cover;
    background-position: center;
    box-shadow:
      0 0 0 1px color-mix(in oklch, var(--color-bone) 12%, transparent),
      0 30px 80px -30px rgba(0, 0, 0, 0.9);
  }
  .media img,
  .media video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
    transition: opacity 240ms ease;
  }
  .media.loaded img,
  .media.loaded video {
    opacity: 1;
  }
  .piece.inset .media {
    background:
      radial-gradient(ellipse 90% 80% at 50% 40%, rgba(59, 61, 158, 0.28), transparent 70%),
      var(--color-midnight);
  }
  .piece.inset .media img {
    padding: 7%;
  }

  .nav {
    position: absolute;
    top: 50%;
    z-index: 2;
    width: 2.75rem;
    height: 2.75rem;
    display: grid;
    place-items: center;
    transform: translateY(-50%);
    border: 1px solid color-mix(in oklch, var(--color-bone) 18%, transparent);
    border-radius: 999px;
    background: rgba(10, 6, 18, 0.6);
    color: var(--color-bone-dim);
    font-family: var(--font-mono);
    font-size: 1rem;
    cursor: pointer;
    transition:
      color 200ms ease,
      border-color 200ms ease,
      transform 250ms ease;
  }
  .prev {
    left: clamp(0.5rem, 1.6vw, 1.5rem);
  }
  .next {
    right: clamp(0.5rem, 1.6vw, 1.5rem);
  }
  .nav:hover {
    color: var(--color-amber);
    border-color: var(--color-amber);
  }
  .prev:hover {
    transform: translateY(-50%) translateX(-2px);
  }
  .next:hover {
    transform: translateY(-50%) translateX(2px);
  }
  .close:focus-visible,
  .nav:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 3px;
  }

  /* Name on the left, tool and year on the right; the pair drops under the name when short of room. */
  .caption {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.45rem clamp(1.5rem, 4vw, 3.5rem);
    min-height: 5rem;
    max-width: 68rem;
    width: 100%;
    margin: 0 auto;
    padding: 1.4rem clamp(1rem, 3vw, 2rem) 1.6rem;
    box-sizing: border-box;
  }
  .title {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-style: italic;
    font-size: clamp(1.35rem, 2.2vw, 1.75rem);
    line-height: 1.15;
    letter-spacing: -0.01em;
  }
  .meta {
    margin: 0;
    display: flex;
    gap: 0.5rem;
    font-family: var(--font-mono);
    font-size: 0.64rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--color-amber);
    white-space: nowrap;
  }
  .dot {
    color: var(--color-bone-dimmer);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (max-width: 700px) {
    .stage {
      padding: 0 0.75rem;
    }
    .caption {
      min-height: 8rem;
      align-content: start;
      padding-bottom: 4.25rem;
    }
    /* Arrows move out of the artwork's way, down to the corners. */
    .nav {
      position: fixed;
      top: auto;
      bottom: 1rem;
      transform: none;
    }
    .prev:hover,
    .next:hover {
      transform: none;
    }
    .prev {
      left: 1rem;
    }
    .next {
      right: 1rem;
    }
  }

  /* A phone on its side has no height to spare: the caption moves beside the artwork. */
  @media (orientation: landscape) and (max-height: 520px) {
    .viewer[open] {
      grid-template-columns: minmax(0, 1fr) minmax(11rem, 30%);
      grid-template-rows: 2.75rem minmax(0, 1fr);
    }
    .bar {
      grid-column: 1 / -1;
    }
    .stage {
      padding: 0 3.5rem 0.75rem;
    }
    .caption {
      display: block;
      min-height: 0;
      max-width: none;
      margin: 0;
      padding: 0.25rem 1.25rem 1rem 0.25rem;
      overflow-y: auto;
    }
    .meta {
      margin-top: 0.5rem;
      flex-direction: column;
      gap: 0.3rem;
      white-space: normal;
    }
    .dot {
      display: none;
    }
    .nav {
      position: absolute;
      top: 50%;
      bottom: auto;
      transform: translateY(-50%);
    }
    .prev:hover,
    .next:hover {
      transform: translateY(-50%);
    }
    .prev {
      left: 0.4rem;
    }
    .next {
      right: 0.4rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .viewer[open],
    .piece {
      animation: none;
    }
    .media img,
    .media video {
      transition: none;
    }
  }
</style>
