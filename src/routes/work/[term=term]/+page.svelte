<script lang="ts">
  import Gallery from '$lib/components/Gallery.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import { site } from '$lib/site';

  let { data } = $props();

  const kinds = $derived(data.sections.map((section) => section.label).join(', '));
</script>

<svelte:head>
  <title>{data.term.label} · {site.name}</title>
  <meta name="description" content="Everything from {data.term.label} by {site.name}: {kinds}." />
</svelte:head>

{#key data.term.slug}
  <PageHead numeral={data.numeral} label={data.term.label} />

  <nav class="jump" aria-label="Categories">
    <ul>
      {#each data.sections as section (section.slug)}
        <li><a href="#{section.slug}">{section.label}</a></li>
      {/each}
    </ul>
  </nav>

  <Gallery sections={data.sections} />
{/key}

<style>
  .jump {
    margin: -0.5rem 0 2.25rem;
  }
  .jump ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 1.6rem;
  }
  .jump a {
    display: inline-block;
    padding: 0.4rem 0;
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.22em;
    line-height: 1.3;
    text-transform: uppercase;
    text-decoration: none;
    color: var(--color-bone-dim);
    border-bottom: 1px solid color-mix(in oklch, var(--color-bone) 16%, transparent);
    transition:
      color 220ms ease,
      border-color 220ms ease;
  }
  .jump a:hover,
  .jump a:focus-visible {
    color: var(--color-amber);
    border-bottom-color: var(--color-amber);
  }
  .jump a:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 4px;
  }
  @media (prefers-reduced-motion: reduce) {
    .jump a {
      transition: none;
    }
  }
</style>
