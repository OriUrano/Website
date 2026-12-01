<script lang="ts">
  import Gallery from '$lib/components/Gallery.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import { site } from '$lib/site';

  let { data } = $props();
</script>

<svelte:head>
  <title>{data.gallery.label} · {site.name}</title>
  <meta name="description" content="{data.gallery.label} by {site.name}. {data.gallery.intro}" />
</svelte:head>

<!-- Moving between galleries reuses this page, so start each one fresh. -->
{#key data.gallery.slug}
  <PageHead numeral={data.numeral} label={data.gallery.label} />

  <Gallery items={data.items} />
{/key}
