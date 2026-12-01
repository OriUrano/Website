<script lang="ts">
  import PageHead from '$lib/components/PageHead.svelte';
  import { chapter } from '$lib/chapters';
  import { mark } from '$lib/data/works';
  import { site } from '$lib/site';

  const tools = [
    { name: 'Toon Boom Harmony', use: 'frame-by-frame and rigged animation' },
    { name: 'After Effects', use: 'motion graphics' },
    { name: 'Photoshop', use: 'drawing, painting and frame animation' },
    { name: 'Illustrator', use: 'logos and vector work' },
    { name: 'Blender', use: '3D modeling' }
  ];
</script>

<svelte:head>
  <title>About · {site.name}</title>
  <meta name="description" content="About {site.name}, a student animator and designer." />
</svelte:head>

<article class="about">
  <PageHead numeral={chapter.about} label="about" />

  <header class="row hero">
    <div class="mark">
      <img
        src={mark.src}
        alt="{site.name}'s personal logo: a black axolotl and a white axolotl circling each other"
        width={mark.width}
        height={mark.height}
      />
    </div>
    <p class="hello">Hi, I'm {site.name}, {site.nickname} for short.</p>
  </header>

  <section class="row" aria-labelledby="about-me">
    <h2 id="about-me">About me</h2>
    <div class="prose">
      <p>
        I'm studying Computer &amp; Digital Animation, and everything on this site comes from the
        <span class="nobr">2026–27</span> school year. In the first trimester I worked in five
        programs: Photoshop, Illustrator, Blender, After Effects and Toon Boom Harmony.
      </p>
      <p>
        This class is what made me want to study Creative Technologies at Virginia Tech and get
        into game development. I've finished applying and I'm waiting on decisions.
      </p>
      <p>
        I was born in Russia and I'm based in Virginia now. When I'm not making something, I
        like watching anime.
      </p>
    </div>
  </section>

  <section class="row" aria-labelledby="philosophy">
    <h2 id="philosophy">My philosophy about creating art</h2>
    <div class="prose">
      <p>
        My philosophy on creating art is that nothing is ever really finished. You can't always
        make something exactly how you pictured it, and that's fine. Closing that gap a little
        more each time is the whole point of learning.
      </p>
      <p>
        The other half is that comparison is the thief of joy. Someone's work will always look
        better than mine, so I try to measure a piece against the last thing I made instead of
        against everyone else's.
      </p>
    </div>
  </section>

  <section class="row" aria-labelledby="why">
    <h2 id="why">Why I create art</h2>
    <div class="prose">
      <p>
        My main reason for creating art is that I like creating for an audience, whether that's
        myself or other people.
      </p>
      <p>
        When the audience is me, I get to make exactly the thing I want to see. When it's someone
        else, I get to find out whether it lands the way I meant it to. I like both.
      </p>
    </div>
  </section>

  <section class="row" aria-labelledby="tools">
    <h2 id="tools">Tools</h2>
    <dl class="tools">
      {#each tools as tool (tool.name)}
        <div>
          <dt>{tool.name}</dt>
          <dd>{tool.use}</dd>
        </div>
      {/each}
    </dl>
  </section>

  <section class="row" aria-labelledby="email">
    <h2 id="email">Email</h2>
    <p class="reach">
      <a href="mailto:{site.email}">{site.email}</a>
    </p>
  </section>
</article>

<style>
  /*
   * One grid for the whole page: a narrow column for the logo and the section
   * names, a wide one for the words. Every row lines up on the same two edges.
   */
  .about {
    --names: 15rem;
    max-width: 62rem;
  }
  .row {
    display: grid;
    grid-template-columns: var(--names) minmax(0, 1fr);
    column-gap: clamp(2rem, 5vw, 4rem);
    padding: clamp(2rem, 4.5vh, 2.9rem) 0;
    border-top: 1px solid color-mix(in oklch, var(--color-bone) 11%, transparent);
  }
  .hero {
    align-items: center;
    padding-top: 0.75rem;
    border-top: 0;
  }

  .mark {
    position: relative;
    max-width: 12.5rem;
  }
  .mark::before {
    content: '';
    position: absolute;
    inset: -8%;
    border-radius: 50%;
    background: radial-gradient(
      circle,
      rgba(245, 165, 91, 0.16),
      rgba(209, 78, 141, 0.08) 45%,
      transparent 70%
    );
    filter: blur(20px);
  }
  .mark img {
    position: relative;
    display: block;
    width: 100%;
    height: auto;
  }

  .hello {
    margin: 0;
    max-width: 16em;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(1.9rem, 1.15rem + 2.1vw, 3rem);
    line-height: 1.12;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-style: italic;
    font-size: 1.4rem;
    line-height: 1.25;
    letter-spacing: -0.01em;
    color: var(--color-amber);
    text-wrap: balance;
  }

  .prose {
    max-width: 38rem;
  }
  .prose p {
    margin: 0 0 1.15rem;
    font-size: 1.0625rem;
    line-height: 1.7;
  }
  .prose p:last-child {
    margin-bottom: 0;
  }
  .nobr {
    white-space: nowrap;
  }
  .reach a {
    color: var(--color-bone);
    text-decoration: underline;
    text-decoration-color: color-mix(in oklch, var(--color-amber) 70%, transparent);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    transition: color 200ms ease;
  }
  .reach a:hover,
  .reach a:focus-visible {
    color: var(--color-amber);
  }
  .reach a:focus-visible {
    outline: 2px solid var(--color-amber);
    outline-offset: 3px;
    border-radius: 2px;
  }

  .tools {
    margin: 0;
    max-width: 38rem;
  }
  .tools > div {
    display: grid;
    grid-template-columns: 11.5rem minmax(0, 1fr);
    column-gap: 1.5rem;
    align-items: baseline;
    padding: 0.55rem 0;
  }
  .tools > div:first-child {
    padding-top: 0.1rem;
  }
  .tools > div:last-child {
    padding-bottom: 0;
  }
  .tools dt {
    font-size: 1.0625rem;
    line-height: 1.4;
  }
  .tools dd {
    margin: 0;
    font-size: 1.0625rem;
    line-height: 1.4;
    color: var(--color-bone-dim);
  }

  .reach {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(1.3rem, 1rem + 1.1vw, 1.8rem);
    line-height: 1.2;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }

  /* Not enough width for two columns: section names sit above their text. */
  @media (max-width: 1040px) {
    .row {
      grid-template-columns: minmax(0, 1fr);
      row-gap: 1rem;
      padding: 2rem 0;
    }
    .hero {
      row-gap: 1.75rem;
      padding-top: 0.5rem;
    }
    .mark {
      max-width: 9.5rem;
    }
  }
  @media (max-width: 420px) {
    .tools > div {
      grid-template-columns: minmax(0, 1fr);
      row-gap: 0.1rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .reach a {
      transition: none;
    }
  }
</style>
