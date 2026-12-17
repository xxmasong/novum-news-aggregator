
# Novum News Aggregator

Choose a country and follow a few categories to build your home feed. Novum saves those choices with your account. You can also browse a single category, search for a topic or open an article to see related stories.

The React client talks to a Laravel API. Laravel handles sign-in with Sanctum and fetches articles from [NewsData.io](https://newsdata.io).

## Run the API

You'll need PHP 8.1 or later, Composer, MySQL and a NewsData.io key. Create a local database, then prepare the server.

```sh
cd server
cp .env.example .env
composer install
```

Set the database name and credentials under `DB_*` in `server/.env`. Put your key in `NEWSDATA_API_KEY_1`. From the same directory, run the migrations and seed the database.

```sh
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8100
```

## Open the reader

In another terminal, start at the repository root with Node.js 18 or later.

```sh
cd client
cp .env.example .env
npm install
npm run dev
```

Open <http://localhost:3000> and register. The example client configuration points `VITE_URL_BACKEND` at `http://127.0.0.1:8100`.

If your preferences load but articles fail, check the NewsData.io keys. A reader can supply a personal key. Otherwise the server tries up to five configured keys. If all of them hit their quota, the feed can't fetch fresh stories.
