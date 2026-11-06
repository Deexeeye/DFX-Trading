<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- DFX visual system lives as plain CSS classes in src/styles.css ported from the reference HTML; reuse those classes instead of shadcn styling — keeps the original design pixel-faithful.
- Signed-in pages live under src/routes/_authenticated/ and wrap content in DashShell; data access goes through src/lib/data.ts hooks with per-user RLS — one consistent, secure data path.
