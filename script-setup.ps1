Copy-Item ".env.example" ".env"
git config core.hooksPath .githooks
npm install
docker compose --profile dev up dev

