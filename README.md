# PlumiBot

**One message in. Every language out.** A LINE chat translation bot, designed, built and run by one person: [Arthur Danzin](https://thraur.github.io/plumibot/).

[![PlumiBot: one message in, every language out](assets/og.png)](https://thraur.github.io/plumibot/)

**See it work:** [thraur.github.io/plumibot](https://thraur.github.io/plumibot/) (an animated map of the whole system, with one message travelling through it)
**The product:** [plumibot.com](https://www.plumibot.com/)

> PlumiBot's own code is private. This repository holds only the public project page above (static HTML, CSS and a little JavaScript, no build step, no tracking).

## What it is

PlumiBot sits in LINE group chats and one-to-one chats. LINE is the main messaging app in Taiwan, Japan and Thailand. When someone writes, PlumiBot re-posts the message once in every language the group uses, one block per language, and writes people's names in a spelling each reader can read. Nobody fills in a form: your first message signs you up under your LINE name.

```
John Doe:  Wang Xiaoming, dinner at 7 tonight? I booked the hot pot place near Taipei 101.
PlumiBot:  繁體中文  王小明，今晚七點一起吃晚餐嗎？我訂了台北101附近的火鍋店。
           日本語    王小明、今夜7時に夕食はどう？台北101の近くの火鍋のお店を予約したよ。
```
*(Made-up names.)*

## What I built and run, alone

- **The bot**: LINE webhook, commands, language switches, photo and voice translation.
- **The translation pipeline**: cache, plan check, model router, AI gateway, a backup model for outages, and friendly errors in the reader's own language.
- **The website**: [plumibot.com](https://www.plumibot.com/) in 14 languages, with prices shown in the visitor's own currency.
- **A LINE Mini App** and an **account page** for usage, billing and group settings.
- **Ground Control**, my founder console: inbox, chats, money, usage, growth, broadcasts, health and settings.
- **Payments on Stripe**: monthly plans, a one-time Trip Pass, 3 to 12 months paid at once, credits and refunds.
- **Operations**: 8 scheduled jobs, daily and weekly digests and sale alerts on Telegram, and an AI judge that scores a sample of translations.

## How the parts fit

Every service talks to one small server. Each part, why I chose it, and one real number:

```mermaid
flowchart LR
  LINE["LINE group chat"] -- signed webhook --> K["Koyeb server<br/>Python · Flask · 1 GB"]
  K -- reply, one block per language --> LINE
  K <--> R["Upstash Redis<br/>cache + counters"]
  K <--> S["Supabase Postgres<br/>plans, quotas, usage"]
  K <--> O["OpenRouter<br/>AI models by plan"]
  W["Website, 14 languages"] --> K
  M["LINE Mini App + account"] --> K
  G["Ground Control console"] --> K
  K -- checkout --> ST["Stripe"]
  ST -- signed webhook --> K
  C["cron-job.org, 8 jobs"] --> K
  K -- digests + sale alerts --> T["Telegram"]
```

| Part | What it is | Why I chose it | One number |
|---|---|---|---|
| LINE | The chat app; PlumiBot sits in the group like any member | Users are already there. Replies are free and pushes are limited, so the bot only replies | 0 of 200 monthly push messages used |
| Koyeb | The one small server; redeploys on every push | Singapore, next to the database. Moved from Tokyo on 16 Oct 2026 after Tokyo's routing dropped about half of requests | About 200 MB of 1 GB memory in use |
| Supabase | Postgres: plans, allowances, usage, names | A real database with access rules on every table | 78 ms typical database time |
| Upstash Redis | Short-term memory: cache, counters, rate limits | Saves repeat work; the bot falls back to its own memory if Redis is gone | About 70% fewer commands since v2.59, to stay on the free tier |
| OpenRouter | One gateway to many AI models; the plan picks the model | After Google suspended my direct key in July 2026, no single vendor can switch the bot off | About US$0.04 of AI per 1,000 text messages |
| Stripe | Subscriptions, passes, credits, refunds | Checkout opens the phone's real browser, so Apple Pay and Google Pay work | 141 robot checkouts in 9 days, until only a real visit could open one |
| cron-job.org | An outside alarm clock | Free, and the server stays simple | 8 scheduled jobs |
| Telegram | My operations channel | Problems come to my phone | 3 digests: daily, weekly, LINE research |

## In use

Read from production on 15 Dec 2026 (totals only, no names or messages):

| | |
|---|---|
| Messages translated since March 2026 | **12,432** |
| People signed up | **232** |
| Group chats translated | **78** |
| Languages switched on | **40** of 126 it can translate |
| Median reply time (server) | **1.6 s**, 98% under 3 s (199 replies, 13–15 Dec) |
| Translations that went through, last 14 days | **1,997 of 2,003** (the 6 others: chats with no language chosen yet) |
| Busiest day | **790** messages in one group, 9 Dec |
| Automated tests | **8,707** |

Messages per month, 2026: Mar 151 · Apr 159 · May 1,393 · Jun 313 · Jul 779 · Aug 660 · Sep 1,519 · Oct 1,814 · **Nov 3,482** · Dec 2,162 (to 15 Dec).

## Six decisions behind it

1. **No sign-up form.** Your first message registers you under your LINE name (v2.56).
2. **The low-cost model won.** I tested 11 AI models on real chats; the low-cost one translated as well and answered several times faster, so every plan uses it. Paying buys more messages, not a better sentence.
3. **No single vendor can switch it off.** Every AI call goes through one gateway (v2.10), with a backup model from another company. Safety refusals are final and never re-sent to another model.
4. **The bot only replies.** No pushed messages; notices ride on replies. The prompt never contains the group's member list, so an injected instruction has no names to leak.
5. **Small on purpose.** One 0.5 vCPU, 1 GB server and free tiers where they are enough: about US$18 a month of fixed cost.
6. **Locked by default.** Every message from LINE and Stripe is signature-checked, every database table has access rules switched on, payment handlers are safe to run twice, and my console looks like a missing page until I sign in with a passkey.

## The bug that taught me to check

A customer paid and got nothing, and nothing told me. An update to Stripe's library had made the payment step crash on every event, from 27 Apr to 1 Nov 2026, and it crashed again before it could raise an alert. I found it, fixed it (v2.42.1), proved the fix with a real Stripe retry, refunded the customer and apologised. Now every sale and every failed payment pings my phone, an hourly job asks Stripe directly and flags any mismatch, and tests replay Stripe's real signed messages.

## Shipped, release by release

664 commits and 70 releases since v2.0. Now at v2.70.6.

| Date | Release |
|---|---|
| 29 Jan 2026 | First commit |
| 4 Mar 2026 | v2.0: database and usage tracking; public in March |
| 28 Jul 2026 | v2.10: every AI call through one gateway |
| 24 Aug 2026 | v2.28: LINE Mini App |
| 16 Oct 2026 | Moved to Singapore, next to the database |
| 1 Nov 2026 | v2.42.1: payments fixed, hourly Stripe check |
| 12 Nov 2026 | v2.56: no sign-up form, write and you're translated |
| 14 Dec 2026 | v2.68–2.70: prices in the visitor's currency, monthly recap, referral invite |

## Credit

**Designed and built by Arthur Danzin.** Claude Code was my pair programmer and wrote much of the code with me. I decided what PlumiBot does, how it looks and the rules it follows, and I run it and answer for it.

I'm looking for an entry-level role in AI or software engineering, product management, or business and operations, in Taiwan or remote.

## More by Arthur

- [Folio](https://thraur.github.io/folio-releases/)
- [Vigil](https://thraur.github.io/vigil/)
- [PlumiBot](https://thraur.github.io/plumibot/)
- [Jaws website](https://thraur.github.io/jaws-website/)

---

This page uses PlumiBot's own "Plume" design system. Fonts: Pixelify Sans, Silkscreen, Karla and JetBrains Mono, all under the SIL Open Font License ([details](assets/fonts/LICENSE.md)).
