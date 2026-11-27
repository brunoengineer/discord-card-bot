# Optional fonts

Drop `.ttf` or `.otf` files here (for example **Inter**, free under the SIL Open Font License from
<https://rsms.me/inter/>) to make the collection images use the same font on every machine.

The renderer asks for `Inter` first and falls back to `Segoe UI` (Windows), `Helvetica Neue` (macOS)
and `DejaVu Sans` (installed in the Docker image). The card suits are drawn as shapes, so they look
the same everywhere even with no extra fonts.
