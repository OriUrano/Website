<script lang="ts">
  import { page } from '$app/state';
  import PageHead from '$lib/components/PageHead.svelte';
  import { site } from '$lib/site';
</script>

<svelte:head>
  <title>{page.status} · {site.name}</title>
</svelte:head>

<PageHead
  numeral={String(page.status)}
  label="lost"
  intro={page.status === 404
    ? 'Nothing lives at this address. It may have moved when the site was rebuilt.'
    : (page.error?.message ?? 'Something went wrong.')}
>
  <em>nothing</em><br />here
</PageHead>

<a href="/" class="ink-link back">back to the work →</a>

<style>
  .back {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }
</style>
