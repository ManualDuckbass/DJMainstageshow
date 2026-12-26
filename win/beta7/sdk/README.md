anthropic.js ist das offizielle Paket @anthropic-ai/sdk 1.25.0, mit esbuild zu einer Datei für die eingebettete Oberfläche gebündelt. Neu erzeugen:

    npm i @anthropic-ai/sdk@1.25.0 esbuild
    echo 'import A from "@anthropic-ai/sdk"; globalThis.Anthropic=A;' > in.mjs
    npx esbuild in.mjs --bundle --minify --format=iife --platform=browser --target=chrome110 --legal-comments=none --outfile=anthropic.js

Lizenz: siehe LICENSE und LICENSE-MIT.
