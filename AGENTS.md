<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All subscriber, scenario, ticket and diagnosis logic lives in `src/lib/fixmyline.ts` as pure functions; pages never compute causes themselves. Why: the assistant must stay deterministic and testable (`src/test/fixmyline.test.ts`).
- Shared app state (active scenario, chat, tickets, activity) lives in `AppStateProvider` (`src/lib/app-state.tsx`), mounted in `__root.tsx`. Why: every tab must reflect the same data instantly.
- Shared UI primitives (Button, Card, Badge, Stat, PageHeader) live in `src/components/fx.tsx` and use design tokens from `src/styles.css` only. Why: one consistent dark/orange theme.

## Smart Diagnosis
- Diagnosis rules, demo profiles and chat context live in src/lib/diagnosticsEngine.ts; replies are English-only and follow area -> quota -> line/router/telemetry -> local priority. Why: one deterministic source for chat context and ticket drafts.
- Smart Diagnosis uses the embedded Botpress `VdkEdgeWebchat` (src/components/vdk-edge-webchat.tsx) when `BOTPRESS_CLIENT_ID` is set, else the local `respond()` chat. Why: the agent must work without freezing even before Botpress is configured.
- Botpress mounts once in a useEffect; client card context is pushed via updateUser/sendEvent on change, and ticket_created/ticket_cancelled custom events (or ticket text) sync My Requests through src/lib/botpress-sync.ts. Why: user never types client ID; cancelled tickets leave the list.
