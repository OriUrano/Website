<script lang="ts">
  import Gallery from '$lib/components/Gallery.svelte';
  import PageHead from '$lib/components/PageHead.svelte';
  import { chapter } from '$lib/chapters';
  import { selected } from '$lib/data/works';
  import { site } from '$lib/site';
</script>

<svelte:head>
  <title>{site.name} · animation &amp; design</title>
  <meta name="description" content={site.description} />
</svelte:head>

<PageHead numeral={chapter.selected} label="selected work" />

<Gallery items={selected} />
