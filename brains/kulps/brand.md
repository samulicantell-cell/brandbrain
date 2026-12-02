# Kulps brand brain

Kulosaaren jalkapalloseura Kulps 2009 ry. Lähestyttävä, lämmin, laadukas. Ei mustavalkoinen eikä "kilpaurheilukylmä": elokuvamainen kuva, kaksi ääntä typografiassa, yksi kultainen sana.

## Kaksi ääntä
- **Antonio 700** huutaa: otsikot, nimet, numerot, tulokset. Aina versaali, tracking −0.025em (aikariveillä −0.01em). Kotijoukkue täytettynä, vierasjoukkue tai toinen rivi ääriviivana (stroke 0.011 × koko).
- **Instrument Serif italic** kuiskaa: yksi avainsana ennen otsikkoa, aina tekstiblokin ensimmäinen rivi, aina pienellä. Tämä on ainoa paikka, jossa kulta näkyy.
- **DM Sans** puhuu: meta, osoite, leipä, CTA.

## Värit
- Päävärit musta #0D0B10 ja valkoinen #FFFFFF. Teksti on aina puhdas valkoinen (rae jää tekstin alle).
- Kulta vain avainsanassa (kotiottelu, vierasottelu, lopputulos, try-out, hyvää…). Ei koskaan otsikoissa, kellonajoissa, napeissa tai UI:ssa. Valkoisella pohjalla kulta = tumma kulta #9C7A12.
- Pinkki #CF1F7E vain Timantit (tytöt ja naiset); valkoisella #B8186F.
- Luumu ja beige eivät ole käyttövärejä: ne elävät vain kuvafiltterin sävyinä (beige lisäksi sivuston rungon taustana).
- Ei vihreää.

## Kuva
- Jokainen kuva kulkee saman filtterin läpi: saturation 0.92, contrast 1.08, varjot → luumu 42 %, valot → beige 32 %, mustien nosto +10, rae σ≈5.
- Häive on aina osittainen: vasen 70–78 % → 0 n. 58 %:n kohdalla, ala 60–82 %. Ei koskaan 100 % mustaa.
- Sommittelu: kasvot otsikon yläpuolelle tai oikealle, tumma puoli vasemmalle. Valkoinen kuva-aihe ei saa jäädä täytetyn valkoisen tekstin taakse (ääriviiva saa kulkea sen yli).
- Kuvat ovat seuran omia. Videot voidaan generoida, mutta aina seuran oikeista pelaajakuvista (image-to-video) — ei keksittyjä henkilöitä, ei toisten seurojen pelaajia. Generoitu video merkitään tuotantolokiin.

## Elementit
- **Aalto**: vaakunan yläreunan kaari toistettuna, terävät huiput ylös, 164 × 12, viiva 2.4 valkoinen. Erotin päivämäärän yläpuolella ja listoissa.
- **Kilpikuosi**: vaakunan ääriviiva toistuu keskeltä ulos, väli 0.55 × kilpi, viiva 2.5 #2A2433. Vain flätti-mustalla, ei kuvien päällä.
- **Logot** aina syvättyinä, ei laatikoissa. Kilpipari: koti ensin, väli 16 px, korkeus 72 px.
- **Pillerit**: täytetty kulta = toiminto; ääriviiva = osoite tai tunniste (kulps.fi, #kulps, Tule kannustamaan).
- Hylätty: rasteri, saumakaaret, jättinumerot, kultahäiveet kuvan päällä, brush-skriptit.

## Grid 1080 px
- 12 pylvästä, marginaali 72. Alareuna kahdessa rivissä: rivi 2 (osoite + CTA, korkeus 60) 72 px pohjasta, rivi 1 (päivämäärä + logot) 72 px sen yläpuolella (bottom 154).
- Instagram-minimit: CTA 22–24, osoite 24–26, meta 28, leipä 30.
- Jos Antonio-rivi alkaa Ä/Ö:llä, väli edeltävään riviin ≥ 44 px; riviväli 1.1 kahden rivin otsikoissa.

## Ääni
- Lyhyt, lämmin, me-muoto. "Tule kannustamaan", ei "Tervetuloa seuraamaan ottelua".
- Avainsana kertoo tyypin, otsikko kertoo asian, meta kertoo faktat. Ei huutomerkkejä, ei emojeita.
- Ruotsi toisena kielenä seuratason viesteissä.

## Hyväksyntä
- Kone tuottaa, seuran some-vastaava hyväksyy ja julkaisee. Hylkäys kirjataan sääntönä tähän tiedostoon samana päivänä.
- Automaatio: ottelupäivä (T-24 h), tulos (≤ 30 min tuloksen kirjautumisesta), kokoonpano (kun saatavilla). Lähde: Palloliiton tulospalvelu, club_id 394.

## Liike (motion.json)
- Kilpi on siirtymä: kulta avaa ensin, sisältö 110 ms perässä; lopussa sisältö sulkeutuu, kulta perässä, musta, vaakuna lyödään. Kilpiviivat pyyhkäisevät koko ruudun maskin jälkeen ja vetäytyvät ennen sulkua.
- Iskut: sana ja numerot slam (scale 1.35→1; Kulpsin luku 1.6→1, 300 px, kaksi välähdystä), vastustajan luku 170 px 60 %.
- Kaikki easingit S-käyriä; maskeilla tiukempi (.7,0,.2,1). Kuva/video ajaa 9 % sisään koko keston. Videon tekstiblokki keskitetty (stillit vasemmalla).
