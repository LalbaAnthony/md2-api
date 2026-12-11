Copy-Item ".env.example" ".env"
git config core.hooksPath .githooks
npm ci
docker compose --profile dev up dev

