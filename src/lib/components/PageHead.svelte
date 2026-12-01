<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    numeral,
    label,
    intro,
    children
  }: {
    numeral: string;
    label: string;
    /** A line under the display heading. Text pages only. */
    intro?: string;
    /**
     * A display heading, for text pages. Galleries leave it out: there the
     * chapter line itself is the heading, so the work starts at the top.
     */
    children?: Snippet;
  } = $props();
</script>

{#if children}
  <header class="head large">
    <p class="chapter-mark">
      <span class="num">{numeral}.</span>
      <span>{label}</span>
    </p>
    <h1 class="title">{@render children()}</h1>
    {#if intro}
      <p class="intro">{intro}</p>
    {/if}
  </header>
{:else}
  <header class="head">
    <h1 class="chapter-mark">
      <span class="num">{numeral}.</span>
      <span>{label}</span>
    </h1>
  </header>
{/if}

<style>
  .head {
    margin-bottom: 1.6rem;
  }
  .chapter-mark {
    display: flex;
    gap: 0.55rem;
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.68rem;
    font-weight: 400;
    letter-spacing: 0.28em;
    line-height: 1.3;
    text-transform: uppercase;
    color: var(--color-bone-dim);
  }
  .num {
    color: var(--color-amber);
  }

  .large {
    margin-bottom: clamp(2rem, 5vh, 3rem);
  }
  .large .chapter-mark {
    margin-bottom: 1.25rem;
  }
  .title {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(2.6rem, 6vw, 4.5rem);
    line-height: 0.95;
    letter-spacing: -0.02em;
  }
  .title :global(em) {
    color: var(--color-amber);
    font-style: italic;
    font-weight: 400;
  }
  .intro {
    margin: 1.1rem 0 0;
    max-width: 48ch;
    font-family: var(--font-display);
    font-style: italic;
    font-size: 1.15rem;
    line-height: 1.55;
    color: var(--color-bone-dim);
  }
</style>
