<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import type { Section, Work } from '$lib/data/works';
  import Lightbox from './Lightbox.svelte';

  /**
   * Either one wall of `items`, or several walls under headings (`sections`).
   * With sections the viewer still steps through every piece on the page.
   */
  let { items = [], sections }: { items?: Work[]; sections?: Section[] } = $props();

  const groups = $derived.by(() => {
    let start = 0;
    return (sections ?? [{ slug: '', label: '', items }]).map((group) => {
      const placed = { ...group, start };
      start += group.items.length;
      return placed;
    });
  });
  const all = $derived(groups.flatMap((group) => group.items));

  /**
   * The grid is a real masonry wall done in CSS: every column-width is split
   * into UNITS rows, each tile spans as many rows as its shape needs, and
   * `grid-auto-flow: dense` drops each tile into the first gap that fits —
   * the shortest column. Reading order stays left-to-right, top-to-bottom.
   */
  const UNITS = 40;
  const GAP_UNITS = 2;

  const rows = (work: Work) => Math.max(8, Math.round((UNITS * work.height) / work.width));

  let open = $state<number | null>(null);
  let mounted = $state(false);
  let wall: HTMLElement | undefined = $state();
  const tiles: HTMLButtonElement[] = $state([]);

  /** What the address points at. A mangled address counts as pointing at nothing. */
  function target(): string {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch {
      return '';
    }
  }

  // #piece-id in the address opens that piece, so a single work can be linked to.
  onMount(() => {
    const id = target();
    const found = id ? all.findIndex((work) => work.id === id) : -1;
    if (found >= 0) open = found;
    mounted = true;
  });

  $effect(() => {
    if (!mounted) return;
    const hash = open === null ? '' : `#${all[open].id}`;
    if (location.hash === hash) return;
    // An address that points at a section heading is not ours to clear.
    const current = target();
    if (open === null && !all.some((work) => work.id === current)) return;
    try {
      replaceState(hash || location.pathname + location.search, {});
    } catch {
      // The router is not ready on the very first tick; the address simply stays as it was.
    }
  });

  // Clips in the grid only run while they are on screen and the viewer is closed.
  $effect(() => {
    if (!wall) return;
    const videos = Array.from(wall.querySelectorAll('video'));
    if (videos.length === 0) return;

    if (open !== null) {
      videos.forEach((video) => video.pause());
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) video.play().catch(() => {});
          else video.pause();
        }
      },
      { rootMargin: '120px 0px', threshold: 0.15 }
    );
    videos.forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  });

  // Closing the viewer hands focus to the tile it was last showing (which may
  // not be the one that opened it), scrolling that tile into view if needed.
  let lastOpen: number | null = null;
  $effect(() => {
    if (open !== null) {
      lastOpen = open;
      return;
    }
    if (lastOpen === null) return;
    const tile = tiles[lastOpen];
    lastOpen = null;
    requestAnimationFrame(() => tile?.focus());
  });

  // With motion reduced the clips stay still until pointed at or focused.
  function preview(event: Event, play: boolean) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const video = (event.currentTarget as HTMLElement).querySelector('video');
    if (!video) return;
    if (play) video.play().catch(() => {});
    else video.pause();
  }
</script>

<div class="wall" bind:this={wall}>
  {#each groups as group (group.slug)}
    <svelte:element
      this={group.label ? 'section' : 'div'}
      class="group"
      aria-labelledby={group.label ? group.slug : undefined}
    >
      {#if group.label}
        <h2 class="heading" id={group.slug}>
          <span>{group.label}</span>
          <span class="count">{group.items.length} {group.items.length === 1 ? 'piece' : 'pieces'}</span>
        </h2>
      {/if}
      <ul class="grid" style="--units: {UNITS}; --gap-units: {GAP_UNITS}">
        {#each group.items as work, n (work.id)}
          {@const i = group.start + n}
          <li
            class="cell"
            style="grid-row: span {rows(work) + GAP_UNITS}; --ratio: {work.width} / {work.height}"
          >
            <button
              class="tile"
              class:inset={work.inset}
              type="button"
              bind:this={tiles[i]}
              onclick={() => (open = i)}
              onpointerenter={(e) => preview(e, true)}
              onpointerleave={(e) => preview(e, false)}
              onfocus={(e) => preview(e, true)}
              onblur={(e) => preview(e, false)}
              aria-label="{work.title} — {work.tool}. Open larger view."
            >
              {#if work.kind === 'animation'}
                <video
                  src={work.thumb}
                  poster={work.poster}
                  width={work.width}
                  height={work.height}
                  muted
                  loop
                  playsinline
                  preload="none"
                  disablepictureinpicture
                  tabindex="-1"
                  aria-hidden="true"
                ></video>
                <span class="motion" aria-hidden="true">▶ motion</span>
              {:else}
                <img
                  src={work.thumb}
                  alt=""
                  width={work.width}
                  height={work.height}
                  loading={i < 6 ? 'eager' : 'lazy'}
                  decoding="async"
                />
              {/if}
              <span class="veil" aria-hidden="true">
                <span class="veil-title">{work.title}</span>
                <span class="veil-tool">{work.tool}</span>
              </span>
            </button>
          </li>
        {/each}
      </ul>
    </svelte:element>
  {/each}
</div>

<Lightbox items={all} bind:index={open} />

<style>
  .wall {
    container-type: inline-size;
  }
  /* The last row of a wall already ends in one gap, so this is the space on top of that. */
  .group + .group {
    margin-top: clamp(1.75rem, 4.5vh, 3rem);
  }
  .heading {
    display: flex;
    align-items: baseline;
    gap: 1rem;
    margin: 0 0 1.15rem;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(1.55rem, 1.2rem + 1.1vw, 2.1rem);
    line-height: 1.1;
    letter-spacing: -0.015em;
    color: var(--color-bone);
    scroll-margin-top: 1.75rem;
  }
  .heading::after {
    content: '';
    order: 1;
    flex: 1;
    align-self: center;
    height: 1px;
    background: color-mix(in oklch, var(--color-bone) 12%, transparent);
  }
  .count {
    order: 2;
    font-family: var(--font-mono);
    font-size: 0.62rem;
    font-weight: 400;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    white-space: nowrap;
    color: var(--color-amber);
  }
  .grid {
    --cols: 3;
    /* One column, given that a gap is GAP_UNITS/UNITS of a column wide. */
    --col: calc(100cqw / (var(--cols) + (var(--cols) - 1) * var(--gap-units) / var(--units)));
    --unit: calc(var(--col) / var(--units));
    --gap: calc(var(--unit) * var(--gap-units));
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    grid-auto-rows: var(--unit);
    grid-auto-flow: row dense;
    column-gap: var(--gap);
  }
  .cell {
    position: relative;
    min-width: 0;
  }
  .tile {
    position: absolute;
    inset: 0 0 var(--gap) 0;
    display: block;
    padding: 0;
    border: 0;
    border-radius: 2px;
    overflow: hidden;
    cursor: zoom-in;
    color: inherit;
    font: inherit;
    background: var(--color-ink-2);
    box-shadow: 0 0 0 1px color-mix(in oklch, var(--color-bone) 9%, transparent);
    transition:
      box-shadow 300ms ease,
      transform 500ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .tile img,
  .tile video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  /* Light artwork with no background of its own floats on the dark tile instead of filling it. */
  .tile.inset {
    background:
      radial-gradient(ellipse 90% 80% at 50% 40%, rgba(59, 61, 158, 0.28), transparent 70%),
      var(--color-midnight);
  }
  .tile.inset img {
    inset: 9%;
    width: 82%;
    height: 82%;
    object-fit: contain;
  }

  .veil {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.2rem;
    padding: 1rem 1rem 0.9rem;
    text-align: left;
    background: linear-gradient(
      to top,
      rgba(10, 6, 18, 0.92) 0,
      rgba(10, 6, 18, 0.82) 3.4rem,
      rgba(10, 6, 18, 0.55) max(34%, 5rem),
      rgba(10, 6, 18, 0) max(62%, 8rem)
    );
    opacity: 0;
    transition: opacity 300ms ease-out;
  }
  .veil-title {
    font-family: var(--font-display);
    font-style: italic;
    font-size: 1.1rem;
    line-height: 1.15;
    color: var(--color-bone);
    transform: translateY(6px);
    transition: transform 400ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .veil-tool {
    font-family: var(--font-mono);
    font-size: 0.6rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--color-amber);
  }
  .tile:hover,
  .tile:focus-visible {
    box-shadow:
      0 0 0 1px color-mix(in oklch, var(--color-amber) 70%, transparent),
      0 0 34px -10px rgba(245, 165, 91, 0.55);
  }
  .tile:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 3px;
  }
  .tile:hover .veil,
  .tile:focus-visible .veil {
    opacity: 1;
  }
  .tile:hover .veil-title,
  .tile:focus-visible .veil-title {
    transform: translateY(0);
  }

  /* Only needed when clips are not already moving on their own. */
  .motion {
    display: none;
    position: absolute;
    top: 0.6rem;
    left: 0.6rem;
    padding: 0.25rem 0.5rem;
    font-family: var(--font-mono);
    font-size: 0.56rem;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--color-ink);
    background: var(--color-amber);
    border-radius: 2px;
  }

  /* Two columns from roughly a 1200px window down, phones included. */
  @container (max-width: 820px) {
    .grid {
      --cols: 2;
    }
  }
  /* One column on the very narrowest screens: tiles simply stack at their own shape. */
  @container (max-width: 300px) {
    .grid {
      display: block;
    }
    .cell {
      aspect-ratio: var(--ratio);
      margin-bottom: 0.9rem;
    }
    .tile {
      inset: 0;
    }
  }

  /* Below the top bar that replaces the sidebar on narrow screens. */
  @media (max-width: 860px) {
    .heading {
      scroll-margin-top: 6.75rem;
    }
  }

  @media (hover: none) {
    .veil {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .motion {
      display: block;
    }
    .tile,
    .veil,
    .veil-title {
      transition: none;
    }
  }
</style>
