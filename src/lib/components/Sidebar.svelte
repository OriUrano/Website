<script lang="ts">
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { galleries, logo, terms } from '$lib/data/works';
  import { site } from '$lib/site';

  const work = [
    { href: '/', label: 'selected work' },
    ...galleries.map((gallery) => ({ href: `/work/${gallery.slug}/`, label: gallery.label }))
  ];
  // Everything again, sorted by school term instead of by medium.
  const byTerm = terms.map((term) => ({ href: `/work/${term.slug}/`, label: term.label }));
  const info = [{ href: '/about/', label: 'about' }];

  const year = new Date().getFullYear();

  let open = $state(false);
  let toggle: HTMLButtonElement | undefined = $state();

  function isActive(href: string): boolean {
    const path = page.url.pathname;
    return href === '/' ? path === '/' : path.startsWith(href);
  }

  afterNavigate(() => {
    open = false;
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    // The menu is about to be hidden; do not leave focus stranded inside it.
    if (document.activeElement?.closest('#site-menu')) toggle?.focus();
    open = false;
  }
</script>

<svelte:window {onkeydown} />

<header class="side" class:open>
  <div class="bar">
    <a class="logo" href="/" aria-label="{site.name} — home">
      <img src={logo.src} alt="" width={logo.width} height={logo.height} />
    </a>
    <button
      class="toggle"
      type="button"
      bind:this={toggle}
      aria-expanded={open}
      aria-controls="site-menu"
      onclick={() => (open = !open)}
    >
      <span class="toggle-label">{open ? 'close' : 'menu'}</span>
      <span class="bars" aria-hidden="true"><i></i><i></i></span>
    </button>
  </div>

  <div class="panel" id="site-menu">
    <p class="intro">{site.intro}</p>

    <nav aria-label="Site">
      <ul class="links">
        {#each work as link (link.href)}
          <li>
            <a
              href={link.href}
              class="link"
              class:active={isActive(link.href)}
              aria-current={isActive(link.href) ? 'page' : undefined}
            >
              {link.label}
            </a>
          </li>
        {/each}
      </ul>
      <ul class="links set">
        {#each byTerm as link (link.href)}
          <li>
            <a
              href={link.href}
              class="link"
              class:active={isActive(link.href)}
              aria-current={isActive(link.href) ? 'page' : undefined}
            >
              {link.label}
            </a>
          </li>
        {/each}
      </ul>
      <ul class="links set">
        {#each info as link (link.href)}
          <li>
            <a
              href={link.href}
              class="link"
              class:active={isActive(link.href)}
              aria-current={isActive(link.href) ? 'page' : undefined}
            >
              {link.label}
            </a>
          </li>
        {/each}
      </ul>
    </nav>

    <p class="foot">
      <span class="hand">made by hand</span>
      <span class="copy">© {year} {site.name}</span>
    </p>
  </div>
</header>

<style>
  .side {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 30;
    width: var(--sidebar);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: clamp(2rem, 6.5vh, 3.75rem) 1.75rem 2rem 2.25rem;
    overflow-y: auto;
    scrollbar-width: none;
    border-right: 1px solid color-mix(in oklch, var(--color-bone) 7%, transparent);
    background: linear-gradient(to right, rgba(10, 6, 18, 0.72), rgba(10, 6, 18, 0.38));
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }
  .side::-webkit-scrollbar {
    display: none;
  }

  .logo {
    display: block;
    width: 100%;
    max-width: 13.5rem;
    margin-left: -0.35rem;
    transition: filter 300ms ease;
  }
  .logo img {
    display: block;
    width: 100%;
    height: auto;
  }
  .logo:hover {
    filter: drop-shadow(0 0 14px rgba(245, 165, 91, 0.55));
  }
  .logo:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 6px;
  }
  .toggle {
    display: none;
  }

  .panel {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .intro {
    margin: 1.6rem 0 0;
    max-width: 24ch;
    font-size: 0.84rem;
    line-height: 1.5;
    color: var(--color-bone-dim);
  }

  nav {
    margin-top: 2.25rem;
  }
  .links {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .links.set {
    margin-top: 1.1rem;
    padding-top: 1.1rem;
    border-top: 1px solid color-mix(in oklch, var(--color-bone) 8%, transparent);
    max-width: 11rem;
  }
  .link {
    position: relative;
    display: inline-block;
    padding: 0.48rem 0;
    font-family: var(--font-mono);
    font-size: 0.7rem;
    letter-spacing: 0.22em;
    line-height: 1.3;
    text-transform: uppercase;
    text-decoration: none;
    color: var(--color-bone-dim);
    transition:
      color 220ms ease,
      transform 300ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .link::before {
    content: '✦';
    position: absolute;
    left: -1.25rem;
    top: 50%;
    font-size: 0.6rem;
    letter-spacing: 0;
    color: var(--color-amber);
    opacity: 0;
    transform: translate(-4px, -50%);
    transition:
      opacity 250ms ease,
      transform 250ms ease;
  }
  .link:hover,
  .link:focus-visible {
    color: var(--color-bone);
    transform: translateX(3px);
  }
  .link:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 4px;
  }
  .link.active {
    color: var(--color-amber);
  }
  .link.active::before {
    opacity: 1;
    transform: translate(0, -50%);
  }

  .foot {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin: auto 0 0;
    padding-top: 3rem;
  }
  .hand {
    font-family: var(--font-hand);
    font-size: 1.25rem;
    line-height: 1;
    color: var(--color-amber);
  }
  .copy {
    font-family: var(--font-mono);
    font-size: 0.6rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--color-bone-dim);
  }

  /* Short desktop windows: tighten the column so the footer still fits. */
  @media (min-width: 861px) and (max-height: 740px) {
    .side {
      padding-top: 1.5rem;
      padding-bottom: 1.25rem;
    }
    .intro {
      margin-top: 1.1rem;
    }
    nav {
      margin-top: 1.5rem;
    }
    .link {
      padding: 0.36rem 0;
    }
    .links.set {
      margin-top: 0.7rem;
      padding-top: 0.7rem;
    }
    .foot {
      padding-top: 1.25rem;
    }
  }

  /* Narrow screens: the column folds into a top bar with a menu that drops down. */
  @media (max-width: 860px) {
    .side {
      position: sticky;
      inset: 0 0 auto 0;
      width: auto;
      padding: 0;
      overflow: visible;
      border-right: 0;
      border-bottom: 1px solid color-mix(in oklch, var(--color-bone) 7%, transparent);
      background: rgba(10, 6, 18, 0.86);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.7rem clamp(1rem, 4vw, 1.5rem);
    }
    .logo {
      width: 9.25rem;
      margin-left: -0.2rem;
    }
    .toggle {
      display: inline-flex;
      align-items: center;
      gap: 0.7rem;
      padding: 0.7rem 0 0.7rem 0.8rem;
      border: 0;
      background: none;
      color: var(--color-bone-dim);
      font-family: var(--font-mono);
      font-size: 0.68rem;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      cursor: pointer;
    }
    .toggle:focus-visible {
      outline: 2px solid var(--color-amber);
      outline-offset: 2px;
    }
    .bars {
      position: relative;
      width: 1.2rem;
      height: 0.6rem;
    }
    .bars i {
      position: absolute;
      left: 0;
      right: 0;
      height: 1px;
      background: var(--color-amber);
      transition:
        transform 300ms cubic-bezier(0.2, 0.7, 0.2, 1),
        top 300ms cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .bars i:first-child {
      top: 0;
    }
    .bars i:last-child {
      top: 100%;
    }
    .open .bars i:first-child {
      top: 50%;
      transform: rotate(45deg);
    }
    .open .bars i:last-child {
      top: 50%;
      transform: rotate(-45deg);
    }

    .panel {
      display: none;
      position: absolute;
      inset: 100% 0 auto 0;
      max-height: calc(100dvh - 100%);
      box-sizing: border-box;
      padding: 0.5rem clamp(1rem, 4vw, 1.5rem) 1.75rem 2.6rem;
      overflow-y: auto;
      border-bottom: 1px solid color-mix(in oklch, var(--color-bone) 10%, transparent);
      background: rgba(10, 6, 18, 0.97);
    }
    .open .panel {
      display: flex;
      animation: drop 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
    }
    .intro {
      margin-top: 0.75rem;
      max-width: 40ch;
    }
    nav {
      margin-top: 1.5rem;
    }
    .link {
      padding: 0.7rem 0;
      font-size: 0.76rem;
    }
    .foot {
      padding-top: 2rem;
    }
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .open .panel {
      animation: none;
    }
    .link,
    .link::before,
    .bars i {
      transition: none;
    }
  }
</style>
