<script lang="ts">
  import '../app.css';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import Starfield from '$lib/components/Starfield.svelte';

  let { children } = $props();
</script>

<svg width="0" height="0" style="position: absolute" aria-hidden="true">
  <defs>
    <filter id="roughen">
      <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" />
      <feDisplacementMap in="SourceGraphic" scale="2.5" />
    </filter>
  </defs>
</svg>

<a class="skip" href="#main">skip to content</a>

<Starfield fixed density={110} />

<div class="shell">
  <Sidebar />
  <main id="main" class="main" tabindex="-1">
    {@render children()}
  </main>
</div>

<style>
  .shell {
    --sidebar: 17.5rem;
  }
  .main {
    position: relative;
    z-index: 1;
    min-height: 100vh;
    box-sizing: border-box;
    margin-left: var(--sidebar);
    padding: clamp(2rem, 6.5vh, 3.75rem) clamp(1.5rem, 4vw, 4rem) 5rem clamp(1.5rem, 3.2vw, 3.25rem);
    outline: none;
  }
  .skip {
    position: fixed;
    top: 0.75rem;
    left: 0.75rem;
    z-index: 60;
    padding: 0.7rem 1rem;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    text-decoration: none;
    color: var(--color-ink);
    background: var(--color-amber);
    border-radius: 2px;
    transform: translateY(-200%);
  }
  .skip:focus {
    transform: none;
  }

  @media (max-width: 860px) {
    .main {
      margin-left: 0;
      min-height: 0;
      padding: 1.75rem clamp(1rem, 4vw, 1.5rem) 4rem;
    }
  }
</style>
