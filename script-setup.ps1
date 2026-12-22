git config core.hooksPath .githooks
Copy-Item ".env.example" ".env"
npm install
docker compose --profile dev up dev

