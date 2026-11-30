# Közgáz tanulóstúdió

Statikus, magyar nyelvű felkészítő a közgazdaságtan **második zárthelyijéhez (ZH2)**. A tananyag a 7–11. leckét foglalja össze saját megfogalmazásban; a leckénként rendezett összefoglalók mellett tanulókártyák, magyarázatos teszt, számolási gyakorló, kereshető fogalomtár és képletgyűjtemény található. Az oldal sötét móddal indul; a fejléc gombjával világos módra válthatsz.

## A ZH1 külön marad

A korábbi kérdésbank külön oldalon érhető el: [`zh1.html`](zh1.html). A főoldal kizárólag a ZH2 7–11. leckéjét dolgozza fel, a két zárthelyi anyaga és gyakorló kérdései nincsenek összekeverve.

## GitHub Pages

Az oldal közvetlenül kiszolgálható a repository gyökeréből, buildlépés vagy külső függőség nélkül. A jelenlegi GitHub Pages-beállítás a `main` ág gyökerét használja.

1. A repository **Settings → Pages** részében a build source legyen **Deploy from a branch**.
2. Válaszd ki a `main` ágat és a `/(root)` mappát, majd mentsd a beállítást.
3. A Pages build után az oldal a repository Pages-címén érhető el.

Helyi előnézethez a repository gyökeréből futtatható egy egyszerű statikus szerver, például `python -m http.server 8000`; ezután nyisd meg a `http://localhost:8000` címet.

## Haladás és forrásanyag

A tanult leckék, ismert kártyák, ismétlendő lapok, teszteredmények és a színmód választása a böngésző `localStorage` tárhelyén, ezen az eszközön maradnak. A **Haladás törlése** gomb eltávolítja a mentett ZH2-állapotot.

A PDF-eket a repository nem tartalmazza. A weboldal rövid, saját megfogalmazású tanulási kivonatot és önellenőrző feladatokat közöl a 7–11. lecke témáiból.
