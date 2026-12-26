---
pageId: meitouclient-translation
title: "MeitouClient: Translation"
description: How to translate multiplayer chat and the game's text in MeitouClient with LibreTranslate, Google or Azure, and what it costs.
---

MeitouClient can machine-translate multiplayer chat between players' languages. A server can translate chat for everyone, or each player can use a translation service of their own. A player's own service can also translate the game's text: menus that have no translation, item names and descriptions, and dialogue.

There are three services to choose from: **LibreTranslate**, which is free and runs on your own computer, and **Google** and **Azure**, which need an account and a key.

## Where the settings are

Open **Settings**, then the **Interface** page:

- **Translate my chat messages:** when off, your messages are never sent to any translation service, the server's or another player's.
- **Show chat translations:** when off, you always read messages as they were written.
- **My translation service:** Off, LibreTranslate, Google or Azure. It translates other players' chat for you. If the server also translates, yours replaces the server's for what you read. **How to set it up** on the right of the row opens this page.
- **Also translate game text:** translates the game's own text as well. This sends far more text than chat does.
- **Translate into:** the language to translate into. By default it is the game's language.
- **Translation service address** and **Translation service key:** what the service needs. They are kept only in your own settings file.
- **Daily character limit:** for Google and Azure, which charge by the character. 50,000 a day by default.
- **Azure region:** for Azure only.

The row's description shows how many characters have been sent, today's count against the limit, and the last error.

## Which service to choose

| Service | Cost | What you need |
| --- | --- | --- |
| LibreTranslate | Free | Docker Desktop and a few gigabytes of disk space. Runs on your computer. |
| Google Cloud Translation | 500,000 characters a month free, then 20 US dollars per million | A Google Cloud account with billing turned on, and an API key |
| Azure AI Translator | 2,000,000 characters a month free on the F0 tier | A Microsoft Azure account, a key and a region |

Prices are the services' own and can change. Check them on the services' pages before you start.

## Setting up LibreTranslate

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and start it.
2. Open a terminal (PowerShell on Windows) and run: `docker run -d --name libretranslate -p 5000:5000 libretranslate/libretranslate`
3. Wait. The first start downloads the language models, which can take ten minutes or more. To download fewer, add `-e LT_LOAD_ONLY=en,de,ru` (the languages you need) before `libretranslate/libretranslate`.
4. Open `http://127.0.0.1:5000` in your browser. When it shows a box to translate text in, it is ready.
5. In the game, set **My translation service** to **LibreTranslate**. Leave the address empty for `http://localhost:5000`, and the key empty.

If nothing is translated on Windows, enter `http://127.0.0.1:5000` as the address. Another program, such as Ubuntu under WSL, can hold port 5000 at `localhost`.

## Setting up Google Cloud Translation

1. Sign in to the [Google Cloud console](https://console.cloud.google.com/) and create a project.
2. Link a billing account to the project. Google asks for one even for the free 500,000 characters.
3. Open **APIs & Services**, then **Library**, find **Cloud Translation API** and choose **Enable**.
4. Open **APIs & Services**, then **Credentials**, and choose **Create credentials**, then **API key**. Edit the key and, under **API restrictions**, allow only the Cloud Translation API.
5. In the game, set **My translation service** to **Google**, paste the key into **Translation service key**, and leave the address empty.
6. Set a limit. The game's **Daily character limit** stops it sending, and in the console you can also lower the daily character quota under **IAM & Admin**, then **Quotas**, and add a budget alert under **Billing**, then **Budgets & alerts**.

Google asks that its translations say they are Google's. The game says so where Google's translations appear.

## Setting up Azure AI Translator

1. Sign in to the [Azure portal](https://portal.azure.com/) and choose **Create a resource**, then **Translator**.
2. Pick a region near you, such as West Europe, and the **Free F0** pricing tier.
3. When the resource is ready, open **Keys and Endpoint** and copy **Key 1** and the **Location/Region**.
4. In the game, set **My translation service** to **Azure**, paste the key into **Translation service key**, enter the region in **Azure region** (for example `westeurope`), and leave the address empty.

A resource made as **Global** has no region: leave **Azure region** empty.

## What is sent and what it costs

- **Chat:** your service sends only other players' messages whose senders allow translation. It never sends your own messages. A message said again is not sent again.
- **Game text:** each text is sent once, and the translations are kept in the `translations` folder of Meitou's data folder (`%LOCALAPPDATA%\Meitou` on Windows). Even so, the first hours of play can send hundreds of thousands of characters.
- Services count every character, spaces included. Placeholders such as names and numbers count too.
- The **Daily character limit** counts chat and game text together, in every language. Once it is reached, texts stay as they are until the next day (UTC). If the server translates chat, its translations are shown again until then.

## When nothing is translated

- Each failed request shows a message on screen with its count and what the service answered, such as **Chat translation failed (2 of 6)**. The row's description shows it as **Last error** too. A wrong key or address is the usual cause.
- **This service needs a key**, in red under the service, means Google or Azure has no key yet.
- After six failed requests in a row it stops trying until you change one of its settings or restart the game. A message says so, and a red **Translation stopped** row under the service shows it with the last error. If the server translates chat, its translations are shown meanwhile, and also when your service has no key.
- A text already in your language stays as it is.

## For server admins

A server translates chat with `--chat-translation libretranslate|google|azure`, with `--chat-translation-url`, `--chat-translation-region`, `--chat-translation-daily-chars` (16,000 a day by default) and `--chat-translation-channels` (Global and Local by default). The same options are keys in `meitou.server.json`. The key goes only in that file, as `chatTranslationKey`, or in the `MEITOU_CHAT_TRANSLATION_KEY` environment variable, and is never sent to players. Players read each translation in their own game language, and the server tells them once that it translates and how to keep their messages from its service.
