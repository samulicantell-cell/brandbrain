# BrandBrain – miten saan tämän näkyviin

Koodi on valmis ja testattu. Se pitää vain käynnistää jossain. Helpoin paikka on Railway: ei asennuksia omalle koneelle, osoite toimii selaimessa, ja sama osoite kelpaa Claude-connectorin ja sähköpostilinkkien testiin.

## 1. Tilit (kerran, 15 min)
- GitHub: tämä repo on jo siellä (`samulicantell-cell/brandbrain`). Kirjaudu cream.work-osoitteella, jos tili on tarkoitus pitää tiimin yhteisenä.
- Railway (railway.com): Sign up with GitHub. Hobby-taso riittää pilottiin.
- Anthropic Console (console.anthropic.com): luo API-avain ja aseta **Spend limit** (Settings → Limits), esim. 50 €/kk.

## 2. Haara mainiin (2 min)
Valmis koodi on haarassa `claude/wonderful-darwin-2cthi5`. GitHubissa: **Pull requests → New pull request → base: main, compare: claude/wonderful-darwin-2cthi5 → Create → Merge**.

## 3. Käynnistys Railwayssä (10 min)
1. Railway: **New Project → Deploy from GitHub repo → brandbrain**. Railway löytää `Dockerfile`-tiedoston itse.
2. Palvelun **Settings → Volumes → Add volume**, mount path `/data`. (Tänne tallentuvat brainit; ilman tätä ne katoavat uudelleenkäynnistyksessä.)
3. **Variables**: lisää
   - `ANTHROPIC_API_KEY` = avain Consolesta
   - `LLM_PROVIDER` = `anthropic`
   - `LLM_DAILY_BUDGET_EUR` = `20`
   - `BB_PUBLIC_URL` = osoite, jonka Railway antaa (Settings → Networking → Generate Domain), esim. `https://brandbrain-production.up.railway.app`
4. **Deploy**. Ensimmäinen build kestää noin 5–8 minuuttia.
5. Avaa osoite selaimessa. Liitä jokin julkinen sivusto, ei Kulpsia.

Ilman avainta sovellus toimii silti: värit, fontit ja logo tulevat koodilla, tekstit ovat tynkiä ja käyttöliittymä sanoo sen.

## 4. Mitä tämän jälkeen
- **Sähköposti (tallennus ja lataukset)**: Resend-tili, lähettäjäosoite omasta domainista, muuttujat `RESEND_API_KEY` ja `RESEND_FROM`. Ilman niitä magic link ei lähde tuotannossa.
- **Claude-connector**: Claude → Customize → Connectors → Add custom connector → brändikirjan "Add to Claude" -osoite. Tulos ja kuvakaappaukset kansioon `docs/screenshots/` (BLOCKERS.md, phase 6).
- **EU**: Railwayn region valitaan projektin asetuksista (EU West). Mallikutsut menevät nyt Anthropicin APIin suoraan; Bedrock EU on asetus `LLM_PROVIDER=bedrock-eu`, jota ei ole testattu.

## Jos jokin menee pieleen
Railwayn **Deploy logs** kertoo syyn. Kopioi viimeiset rivit Claudelle.
