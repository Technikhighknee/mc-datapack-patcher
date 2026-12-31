import type { ComponentChildren } from 'preact';
import { REPOSITORY_URL } from '../project-links.ts';

export function Layout(props: { page: 'patcher' | 'compatibility'; children: ComponentChildren }) {
  const current = (page: typeof props.page) => (page === props.page ? 'page' : undefined);
  return (
    <>
      <header class="site-header">
        <a class="site-name" href="./index.html">
          Minecraft Datapack Patcher
        </a>
        <nav aria-label="Main">
          <a href="./index.html" aria-current={current('patcher')}>
            Upgrade
          </a>
          <a href="./compatibility.html" aria-current={current('compatibility')}>
            Compatibility
          </a>
          <a href={REPOSITORY_URL}>GitHub</a>
        </nav>
      </header>
      <main>{props.children}</main>
      <footer class="site-footer">
        <p>
          A community project under the MIT License. Not an official Minecraft product and not
          approved by or associated with Mojang or Microsoft.
        </p>
      </footer>
    </>
  );
}
