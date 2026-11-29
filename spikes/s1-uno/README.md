# Spike S1: Arduino Uno en el navegador

    docker build -t lm-s1-compiler compiler && ./compiler/compile.sh
    npx esbuild src/main.ts src/worker.ts --bundle --minify --format=iife --outdir=public
    npx esbuild src/uno.test.ts --bundle --platform=node --format=esm --outfile=/tmp/lm-test.mjs && node --test /tmp/lm-test.mjs
    python3 -m http.server 8080 --bind 127.0.0.1 -d public   # abrir http://localhost:8080
    node measure.mjs   # requiere Google Chrome
