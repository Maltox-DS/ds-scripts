/*
 * Raider by Maltox – Massen-Raubzug, komplett eigenständig.
 *
 * Einstellungen (Profile, Rückkehrzeiten, Einheiten, Dorfregeln) liegen in Sentinel und gelten für alle Mitspieler
 * gleichzeitig: Wer etwas ändert, ändert es für alle, offene Fenster übernehmen es sofort.
 *
 * Ablauf: Schnellleiste → Raider lädt die Massen-Raubzug-Seiten aller benötigten Dorfgruppen, rechnet für alle Profile
 * auf einmal und zeigt eine Vorschau. Abgeschickt wird nur per Klick (oder Enter): ein Klick = ein Paket mit höchstens
 * 50 Dörfern, höchstens 5 Anfragen pro Sekunde. Nichts läuft automatisch.
 *
 * Gespräche mit Sentinel gehen nur an den eigenen Server, nie an Die Stämme.
 */
(function () {
    'use strict';
    var VERSION = '1.5.1';
    if (window.__raider && window.__raider.open) { window.__raider.open(); return; }
    if (typeof game_data === 'undefined' || typeof $ === 'undefined') { alert('Raider bitte im Spiel starten.'); return; }

    /* ================= Grundwerte ================= */
    var UNITS = ['spear', 'sword', 'axe', 'archer', 'light', 'marcher', 'heavy', 'knight'];
    var CARRY = { spear: 25, sword: 15, axe: 10, archer: 10, light: 80, marcher: 50, heavy: 50, knight: 100 };
    var UNIT_DE = { spear: 'Speer', sword: 'Schwert', axe: 'Axt', archer: 'Bogen', light: 'LKav', marcher: 'Ber. Bogen', heavy: 'SKav', knight: 'Paladin' };
    var UNIT_SHORT = { spear: 'Sp', sword: 'Sw', axe: 'Ax', archer: 'Bo', light: 'LK', marcher: 'BB', heavy: 'SK', knight: 'Pa' };
    var LOOT_FACTOR = [0, 0.10, 0.25, 0.50, 0.75];
    var STAGE_DE = ['', 'Faule', 'Bescheidene', 'Kluge', 'Große'];
    var MIN_UNITS = 10;          /* kleinere Trupps lohnen nicht (feste Grundzeit je Zug) */
    var PACK = 50;               /* Dörfer je Klick – so viele schickt auch das Spiel auf einmal */
    var GAP = 210;               /* ms zwischen zwei Anfragen (höchstens 5 pro Sekunde) */
    var POLL = 4000;             /* so oft fragt ein offenes Fenster Sentinel nach Änderungen */
    var DAY_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

    /* Logo (132 px, für scharfe Darstellung am Handy) – eingebettet, damit nichts nachgeladen werden muss */
    var LOGO = 'data:image/webp;base64,UklGRggYAABXRUJQVlA4WAoAAAAQAAAAgwAAgwAAQUxQSMsCAAABoIRtkyHZ+iOizrm2bdu2be3snW3btm3bvivbttUZGf9i1D1PxTUiYgLQZdGmMW1ZaxoVDF8xQ2ubyfBQAzBi9o32O//2R55u0Udvv/CATeYcCcC0d2rA2Guf+eLPbOVfXj5n/XEA096IATMd8TpJenH32qLuXpwk3zp2DsCkBwbMevb3ZC012MpRSyV/umhOwLrWYIxDvic92Orh5M/HjgvrjiiWfI4swdYPJ19eESpdEMHOv7AEU4xC3wfQISmaM0hnmjV40WjQIYiMdh1LMNEovHNc6KBER9zEwmQL7xtVZBBiOI+F6RZeLSYDGfZiYcKFh8EGMCxfPTJi4TqwfkTHe4uVKdf4YDLRPopT6EzaeRH6KObvONP2uhSsz83MjPerwrCI18iLlSvADBezMHHnDVBM/nVEZhE/zghsS2fqzl2AmyK5yvt04o8YuQW/nmZVph/caH96ds5jr86v8o6nWbMLvvweIzvyy2/4G/DXX34L8H///e+/vyP89FugfvFb4MfXGNkFP3qANbvKZ8+hZ+e8ckfW/PZcoMP0Y5nRX2TNLfjWuDiDnpvzEmAV1uw2AEZ7NWpmNd4bB4a96Jk5j0CjMukXEXlFfD+dKAwH0fNyngADRMd7L2pWNT6dVASAYTN6VoXbwtDXcBVLTs5b1dCvyERvsmZU+eFUIv1BseiPEflE7SwPxcCGjVgjm3BuiQaDbbAdo+ZSK3eBYfANNu/QM3HGTmgwVMOqn7JEFlH41fowDL3BLA+RnoMHn5obDbppGHHgTwxvP6/89cjRYOiuAvPfSNJrm1UnefsigKLbYsAKN3XIKB7RPhFegvQ7VgdM0ENVYL6jX2bf8NJp0eLBvq+duBCgih6bAmMsc8Dt7/3M1v35gzsPXn4sQAzDUA0Axph1pU0237pFN9905dnHAgBTDFPRRtDK0phgWIta07Kmgq4DAFZQOCAWFQAAME0AnQEqhACEAD5JHItEoqGLLeMEFAJCWgAtSHmVz9ifDxFbVR8X5Oe+6Nz3cZ7PRL5gH63dMHzLft36uf45e7P+weoL/ZP+d61X/U9jb0DPLn9lH+0/7z9wPaS9QD//5llxwxidIvuv27/tvO06u/WX1W+vj6T8xOY3gL/lH9F/yH5gcc2Aj89/r3+7/NHmy+y/sAfqt/yPzM9bL/R+St5r7An8x/tH/Z/v35VfIx/wf5X80vcZ+h/5P/r/5X4CP5R/Uv9p/fP3m/yn/////3Rf//3Vfsr7Iv65EaxTNWnvI7K/ZRkaiLyJEO0CBYT9lt/AhzxivGzle/NhFMFIIKfipAoQkTFssBLKLh/HWSwGd4hNizZWKRvRVyyhh/h3frFhKLPhYI3ekkHRUswjA9EpahlTNC8o1lSY92wLANIzptvzoLf9yw89NuAqY/+B2P6PxOXaIj785yyGjfVxPQchnKocmc1g3/rBcK5fa94hqyFHcfla1tsscxOjc4qqh9IvkT7eTSDRJC9DeD+Ih8m+FkB2EN9fjUacjtSCIKvd1Y0B7vBzoZ+7cnpUYSv/p2Fw+kPMVu4YG5lMHGoJnpyvmj4goLpg9EIOhPDRKNvl2QKf3BUeEsMD8L9aHR2W16zqnEsw/CFf3LqQFgTKJq10LosS6JQp/FLHOa1gpQW2Q84G49Tmk6GMs3DaThp9Nxdyn1Gld6Ii48X1cwxRccXtUG7eP7K61lguZJRp/4O5YE8NZodfGUncSHENaB0jyyByMpHGyFx53kcbXykO17wALs5gFK0ZyVUyUR1e4+VgZFiz5eaVRMgPsOWelyK7vBgA/v+dNXcAc+k9YDiR5bsJsEFPJ+27LIEtBZf0n9b2SSLE7iaKVdlGgvb0w5idRf8NOC9tPbEX4Qu0vFl2Xion0cFwHBibeaTSF3AuolOXfrtZji/WnTx6WWyiLjRPZ/6UmL98+kmCJi6XfteoRqJ56ruW4SH8yYPPKa+tkAGdRbJ2S7EcJpuIzvN94jkkj4cuaHGzmh24oPV5kCU1gU0fWGEYX+zSQLH91G3iUgFPsgpoDoqaSb1WFiQs0qZ40RDUaaZfvTCnMPXCHzUHv0sc8YFJ/6sEOokdiQTRttdx40npGVO116zv/cM82cTcgt9vCv0waVETdVWT/3dg3lcG21ivGanvv1Dn6R3tFAt20qtpm2VXMuVz9h0KowpUI43pprVoC85/sRjhHOJdQ2b4Vv9Rj2WgCDQ2Gcm+iKC2AJnVGyxwyzic/hy+emmWi3ujbKQ+DL0jY9m+lV6RDRKl8RJjQ/Tp/cpd2UQOf2MgGXnsX/z/zanQ7caShXgmvBQi8D7O2C4Bze/cigwQv6HubMZV4IY76hDkGZD9CObzGwngVAjKFyxKO25rD2drn8PRcfd/Gs7tdY9xjD5R8VjtEXPyXGJWzsleKITCtkoWaeb3/s6oTdF+CsrW0oAlwfZ2nnrLrFKSsey4kCcKlgzHplrGqC4fz4yef/p9ygb8QFISvErD0ovhdKUWTM0TEhYTt6pt3GWSTHPaBf+heANkSHDr4B/ZJSBmuQj/IaP214ITLz/4rE4WSLV3lRpEysN/Zv06UNRwOHuWWTgDSJLj5rjiQqdmnBen6J1GaRY+MbGKszU5K7ygb33ARUFYMG6ZEgQpnZSSEZK4W0/UqoH/Rnokf76v2ClHrPAploCC/XcJnaxnptqhYkbV5OoVhf881qVDSHuAoiop/hk7kyXhf/mgj0fKNOh83TRW6/jH0k86+PMI9NWP54/P24jsI3R0xFbin5T9rxZ3HwjVWzhgAw1g6/NF5wpggUb2YSypGvmFzHkXmLDj5d/16UK0z8wV0GEN7KnoVPx5GDU4mIfXXB3JY6iT5dl3TA/9hbbJeNbqalPo+YG3R+I7MIECZP30xY1gfASEgm4aDz8VyrGx+oET+SfEkewKngYu1Gta2bzBjpg0xZHoFKIxW5X2ws7YMBAQMKIFTbte2mhxtObNI+T+29d1fH7Pv8iYJIkTZhmIZNyClZSc6S6JLMQ+p6naTpJHBNZ1kiKTIC+or9eqXqmmGoeBcDHmsrlGtImu+fCSQiyPlCtGmTpMDnlX7tsiNRMVhiY0nMOk+K4zQMBvCiS803m8yR863kJrM/GDfrf8Nu/EuDWueoTiZqqtitGc1sUeKOCDCAOMlwGJ9N2MZ5QkVqDHLt6l2wP8fF1ouaWCAx0oy5AVMWfrGs8jMZ5tf1+AcbOBI58efNMT9nYLvyatByD1M7JhmRkqdJGbkwDVrJmkD/UEGgnOOpE9fVk/yumhmjlEBlxU2VcGlpDz/L0Vax3oNiw59ue2UdHY3290aWE3efqy8KHi+4A91sWVbv1mz5+j45poiLpLrbF8RHJWFda3myE2FoJGTSTYD1QWWUvfh2TRpeGG8qH4UomW2jAcA8sKcQZfOQ0fvm6I9j89PSEaecy72S1X+G1UfGgFjnwY6De37AIZEkLnkGLmgBUj/6vgZ9v6n0lmQRXOChwZ02kaGzpHKO7wy/AcfV29AdeJWkmDarZfRbj/J2vN2V6t0LtN2bbyAC3lio2whcVI+9XnAtxoPKHw/QsEE8boPP2Z7bnsUtWNmnZKk2wp4oWa7BdGOLlipLVdPcw2mb1UYWfhur7eWoZ2J23ko8UOhjAPtPvhQi2D4NWZOtBbtVCt0Ri5acp2qbRyGekI6egPK3jSToeJBoEREBJPPHEfgJ1lw3yg+W3i0b6NhMeU7gHUig97MPlUQe67+j0RZ97CRm02uUONmjanhwBckkNMTYFBEoObovs7k2dLv9RzNL5RxyL7dipEUYQq8cpp3NP4TCz+JeiUAh32ijbvN/ibooZ5PzWM+gct+55oTrvtZsFglLPjEbutYlgWr90sPSPopA7pT9aVXQccJf5xJnXnhQg335MpGeGIv81zonYHxIowfsQDM//3zXu3JgP4JIaV+lYXFO4L/duqICxoYLWkvpl8QgKUuPFeygYuuMAWYwi+VE+RQkz/N+0estuMuEw+Ur+t6lJWML3hrV1z1QKhE8zHkbx+uX/ajXHPqDJGAN+aO79y1oDLJpI89CcIqh5gbL3DT5xx2OdH8G/crDGWmHjumgTRExNVimWjHs2CATgGfuW8F9xPwCBqXhXnltMgoFWcubLy+Htk1lFHORIS2lE5hnRmq2cHOT5h00H+5TOTfjBa9RF2XUXUgZqEQH4wotGBRJM3/bUEQjyotMvdKRJWGEER2EYqKViTNGMDsSaIbIFLBEbC4/jH0Xet+tRyKyf897cxUpfivOXBrI3aaDLUhijX2sq1gkURDxiUmBqO3J8cM41jUA4cUC22ha5xikgCIGRqpe8wqFgSpbHy5E42txqgy3xcq7rNH4WHKLZPV5FRb1ZkDEokBPvzAzv5/TkyxlMyFC3rO+2po0t56PQpXQHmTZ5fxTPnnFjRa23PAjy/NKr3Exa7hAbWxAqcQE7jnD7zhoGh7TS1PrV9OGNPwTdIGsgAeXTYIX74rVaYn453wpt7dDAXZ7C1vvEdue+DsLBuyQzNdSOwosSoUm/xV+lD2ivt+CqjZIQZNEFFmKN1xdCQh97UvnboNlulsE5HQcjDUWiCfG3AD8jSX4ePy58M30GzE+safoglQR0RNR70uyU2x/7rj1XHhuXR3kFBLNJsTXi2btTcmUpyOLmWVtHBFPicoRuFY6P+XP3ZQwmBAAyjeIkkcYdr/0etrFprCHjSyY2Q9YV2yRcmZSWWWlit8mMCdbBjdR967l3SfK3fuWq8V2+fWsHB5CAgJmvt5scAaYyljQuVCvTkkj0zo0dLNKig8XHb5m5WMRyVejsC/yDBFt0Md+AI6C9zSFXVz8XyGlZ8tXP5SvhYpAaLG4UheviFXYDqRk/o+3/S53L5GNk5RdJFZQ4UHGGYKCfHCZqWVetRgmxCD2GJeWPc7EnyKIlVzfiu3kl41qZEI0bnxhaYmIw33B20J7+pYj0eHJ4taqbbR7hZaSHgYSI/uutajG4JO8he0opUwXqgR302qb9fKFFtr/hEux7xhRl0ZM/ji+pOusfaea1xzl6Yn8HFkWqFROL4/S8OQ77CCHZG+c026kwYg9OjBNqZOqPC+nDGsLr6MyU7H2NH0HGNgHcLi/mD7fPwqkiKSlYwd3ggXzcx5NEsfYBviYSNQPxxn+ojEXMPSaalunLQ8iLpqjIpuCc+p9cXm1W77ZW/+cyd6AJBG6yDvPdGAMTf4vtPLl9TZfNqyHepZ2Dj1GE1Cnga+8Y8xE4eTRQ705yBBcdmjSdgzzvabTpLZjIvNw1ym1XlFnIZBsliR7MdVx+6PpGlRChEw+/7jEKOJsEnG1U/d2hQ5Vs9BLEZ1HtuQqfjz2OIZbWH78ZBrOTQrDKyZ82Kw/ghpuMhUSE4Lbu9GlDuKCZxyrNDMORREqy24WkRuLcuFt1623C6auiocJA4OZiT4pNT0bk3Pb29gwLvvLcdnFNatJbjaps3cwPsHU8XHl+gNmosCvFDxbWrrnwwsZOrSlWocZkTNXPZ3e4V488Q8HhirwBXZxBy/cIqheqDEv5676oN/0kPq8k0TFJ6q+o2cfsea8An7iU5qsLZo6GVvluSS1CmVMp+7+KFyeMNYUhK4mAa84fHuknW5Hh4tEmw5BAybkuDg/Q85SSPj2PNMAnzbKkGWVv2Jegf72XX4h2YCN35YOp2TPHyj2zGv/T5+pSVD3fTBe5pKFe/gQ/UxPEeoOkJ2+0MnO2EeGM9bDVikVyV8y4CLBWELFIc0QFRXPW6NG+ojWLAuqRgtqgFwpw1eGBV8OU6j3l2zipqu7EALnDRPBLojgUhwO6RLLX5JZPNeRzYmmTbaMQkbOA7RSj6hES5k23PmOthaJuZT8qv87LpKO5+2imSO8sxXlVjJHCePShgEohU0T0AHsJ4ScwH7C+OcLitDHuNQLGuJT85qMdUfJvo+rkLb2UbO7ok14Lg64fW5tfYxZw3zsqCBuzHqj2bN58gq7BW7s/tXSgdI+d/jjNmB/egfPjhZbnOZHZ6+HOMIQrCzBOV2g0FQPW5LkfAsYBnlBoDMc/RQfgWkYQer7PhTHRFJxjmZ2/KzvBaRhXkew6KcjzeWQMVC88MeDqMZJmYamSs87i+K6hVAqbEHoLR0VS6yOX73K9vmdyczNJDV1O2Cg201FD8Qk3vI42m1H8/TwhUJGj1yUi6RxbjM1BBeblHEix3oDBqiadV1muxC+TvKiTfAEnIYkGKW3CIG8+kUyuH82o66GjHkez/aDCiBn/i1WBm52W05Bk0Zz1IPPP9Qj5q/qi5dQJ4QygPVPFKnvYC2TuPCY92fvV7yxaMBoDuiIz4c8B/OH2SUUGfXCQaTeQCF2bflW71p8v9mWRNZC6ZlW8uWT0HYAKIRLK3+bOgk8/ZV4JmrwQEv+Ift4o+jmwuQwHsr29GqrZm/JGdDSn+YO3J/VRJWSBDG+I0LowSdaRiy8GygXW69PdzXwY+KFmrtQNvj5fruk2jxzqZ3Tpl/3MRI4tAZT5GPAHiZO5wGRfjgSkDpYU4LVY5gw9FbtvlMcE0JAsMGfz/l2jTUf+PIKInjPxnEf4x8+SyZ8j0mfnLIUuadg1LLGr0ZXQAF0TIBFllgMGlgOlmxjPHkQ269kmRxy8PTeL6YZ7L32OwDXTqnWAUtkp3b4oGKYy9jtPUy7+vm2sVZd5qN7AtdagvNKAELWB5fLlGhDS7+XG9sivYHu5G29JZvLePPcgEjEG26Mq/hf22oTIoWraXxoBxWEIXoyBdklQ6XETvmM99Ja2hRGIX7va02mVL495uqo5WHLw7b9dYl9JRSYTBQwcKjfQmh9chukl2MaNlHN1WzBPHVDvAGXkwqwxxfeXMrXU6DfeY7bqdxvtqTrQHrkGVpXpD8751JrSMx9m81WnBnKGeu4thkxkWroRkOdaBzJZWWZeptCRXmVzXGAv8iej0zOWErffU6XEh6/3y8BUgydzJzqjyZ+fQ/H2HZFhq2oJ7JMSnWhr2vGNpSYC2W6bbYCi0eVYxY+AP4+YlruRm/2hRmiFUKk+hO/LF304IseYu0xtKUsbVZGRkzgpqcw27FcdJyXKoZOAU8Wk/IOC0CXOL0yKnzjRppT5v7MOrR13U3tZDEKtFDWQJ1ffS5EM0i9CXOw1Y+dxN14SC+KZ/cdnit9z5OSManE3RndzwAxavQJfPMxIpREgNa9a/F2eTy5v6LRZYh9dMwJ8zKZpXhWpCwuB4U/7Fe0tt//ivF9w5ENvazL/0bCHBHN0dc3wJwqQ5bofk9rUONvrm2DZFVkaOblxe2/yz05XbwPxo2JuVD0xQBT6jdL0ofOcZDrNKo4bOhvOHoLewQwjHFmPQKt8sDbViQWP9+X/ou1/WjoiTm4Sxta9HiiKZhZX4fvJw1mI/0/xhw0CxlOoilJwAhHQeRDhTYeqmzfRowNPpmKJ/CZSWJtOc5b+D6aTT85kkVPlD9K8yvOwrthnCTyjSk1XSwMqKxL8ChmSUJ2vlm/PVgBjUIsZKg3GACkr/zrMJq50onHLOPSuwTss+Wa0huwCEZaMttkYtoOFkcFV7JsP11IoCaJbw8HOEJPFQsKeVW6mQECrQIH1wbBDgwshdAY3YU5mDbChVixFSmugLjMJtFT/EbyLd82TP9nwb8jQh0Iz0deV5/mUb7objM/lYgyuOjeZAOyY/O/3M+gPn0HvMIR7r6H6pe6xAkjJmdjH/8Gv3EOfycvY/s7gyf6gNhbqj3ksRPQL3obs+y2vW/rTVNmahUECt2VOteeb2zBLDaJrQ+g13tNYtReFiFr4A2pV7kwrpcnyQfWtZmw8rYJ7OvZTpu+NUNiJ5Z0i930fQJKYL88j3h9UHgqUaBNZR3CMcSZV6Qyh+F2Aq1q3Q1xCbJlGKLFM1h3ncCwX51tPQ+B6XusD1gAt11PZRRCYE7mrFvJLAcucXnYMHQ6dHfy3qZ6qtmUB+nJv5Uh5ABAdJeaGf7b/8tvU70K1N9jh1OK3GL9DC7GDa9lsJnvXx8o3+bz7rUAulYxxTg1uiKTn3WJ4IurXcnGlpoNrGZP0utYV841SCUjUQetlfCBnhRZIL+PpcYejC5ZVf25v/ysP//1ylbVde/9Lnmxu/5//pZZ8VVVB0oSrIDr28fZj873wbQrSwe9eBH4EffyAAAAAAAA==';

    var LINK = (function () { try { return JSON.parse(localStorage.getItem('sentinel_raider') || 'null'); } catch (e) { return null; } })();
    var worldUnits = (game_data.units || UNITS).filter(function (u) { return UNITS.indexOf(u) >= 0; });
    if (!worldUnits.length) worldUnits = ['spear', 'sword', 'axe', 'light', 'heavy'];

    /* ================= Hilfen ================= */
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function fmt(n) { return Math.round(n).toLocaleString('de-DE'); }
    function nowMs() {   /* Serveruhr, nur wenn plausibel (manchmal kommt sie in Sekunden) */
        var d = Date.now();
        try { if (window.Timing && Timing.getCurrentServerTime) { var t = +Timing.getCurrentServerTime(); if (t > 1e9 && t < 1e11) t *= 1000; if (Math.abs(t - d) < 864e5) return t; } } catch (e) {}
        return d;
    }
    function hm(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function when(ms) {
        var d = new Date(ms), t = new Date(nowMs()), tm = new Date(t.getTime() + 864e5);
        if (d.toDateString() === t.toDateString()) return 'heute ' + hm(ms);
        if (d.toDateString() === tm.toDateString()) return 'morgen ' + hm(ms);
        return DAY_DE[(d.getDay() + 6) % 7] + ' ' + hm(ms);
    }
    function dur(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.round((s - h * 3600) / 60); if (m === 60) { h++; m = 0; } return h + ':' + ('0' + m).slice(-2) + ' h'; }
    function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
    function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    var base = 'game.php?' + (game_data.player && game_data.player.sitter > 0 ? 't=' + game_data.player.id + '&' : '');
    var origGroup = game_data.group_id != null ? String(game_data.group_id) : null, lastGroup = origGroup;

    /* Anfragen ans Spiel nacheinander, mit Abstand */
    var lastReq = 0, reqQueue = Promise.resolve();
    function gameGet(url) {
        var p = reqQueue.then(function () {
            return new Promise(function (res, rej) {
                setTimeout(function () {
                    lastReq = Date.now();
                    $.ajax({ url: url, dataType: 'text' }).done(res).fail(function () { rej(new Error('Seite nicht ladbar')); });
                }, Math.max(0, lastReq + GAP - Date.now()));
            });
        });
        reqQueue = p.catch(function () {});
        return p;
    }

    /* ================= Sentinel ================= */
    var cfg = null, ver = -1, lastInfo = {}, online = false, pollTimer = null, sdata = null;
    function sHeaders(json) {
        var h = {};
        if (json) h['Content-Type'] = 'application/json';
        if (LINK && LINK.t) h['X-DS-Token'] = LINK.t;
        try { var n = localStorage.getItem('dsn_player'); if (n) h['X-DS-Player'] = n; } catch (e) {}
        return h;
    }
    function sApi(path, body) {
        var url = LINK.url.replace(/\/$/, '') + '/api/raider/' + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'k=' + encodeURIComponent(LINK.k);
        return fetch(url, body ? { method: 'POST', headers: sHeaders(true), body: JSON.stringify(body) } : { headers: sHeaders(false) })
            .catch(function () { throw new Error('Server nicht erreichbar'); })
            .then(function (r) {
                if (r.status === 404) throw new Error('Sentinel kennt Raider nicht (alte Sentinel-Fassung?)');
                if (r.status === 403) throw new Error('Raider-Schlüssel passt nicht – Sentinel-Skript einmal neu laden');
                if (!r.ok) throw new Error('Sentinel antwortet mit Fehler ' + r.status);
                return r.json();
            });
    }
    function takeCfg(d) {
        if (!d || !d.ok || d.same) return '';
        var who = (ver >= 0 && d.v !== ver && d.last && d.last.v === d.v && !mine[d.v]) ? d.last.who : '';
        /* Änderungen an einem Profil, das jemand anderes inzwischen gelöscht hat, fallen weg (sonst käme es halb leer zurück) */
        var n0 = pend.length;
        pend = pend.filter(function (op) {
            var k = op.p.split('.');
            return k[0] !== 'profiles' || k.length < 3 || d.cfg.profiles[k[1]] || pend.some(function (y) { return y.p === 'profiles.' + k[1] && !y.del; });
        });
        if (pend.length !== n0) lsSet('raider_pend', pend);
        cfg = applyPend(d.cfg); ver = d.v; lastInfo = d.last || {};
        lsSet('raider_cfg', { v: ver, cfg: cfg, ts: Date.now() });
        return who;
    }
    var mine = {};    /* Fassungen, die dieses Fenster selbst erzeugt hat (keine „geändert von“-Meldung) */
    /* Änderungen: sofort merken (übersteht Neuladen und Funklöcher), dann an Sentinel schicken. Was noch nicht bestätigt ist, bleibt in der Liste. */
    var pend = lsGet('raider_pend', []), flushing = false, flushT = null;
    if (!Array.isArray(pend)) pend = [];
    function applyPend(c) {
        pend.forEach(function (op) {
            var k = op.p.split('.'), o = c;
            for (var i = 0; i < k.length - 1; i++) {
                if (!o[k[i]] || typeof o[k[i]] !== 'object') { if (k[0] === 'profiles' && i === 1) return; o[k[i]] = {}; }   /* Profil inzwischen gelöscht */
                o = o[k[i]];
            }
            if (op.del) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = op.v;
        });
        var ids = Object.keys(c.profiles);
        c.porder = (c.porder || []).filter(function (x) { return c.profiles[x]; });
        ids.forEach(function (x) { if (c.porder.indexOf(x) < 0) c.porder.push(x); });
        return c;
    }
    function queue(ops, wait) {
        ops.forEach(function (op) { pend = pend.filter(function (x) { return x.p !== op.p; }).concat([op]); });
        lsSet('raider_pend', pend);
        if (cfg) { applyPend(cfg); lsSet('raider_cfg', { v: ver, cfg: cfg, ts: Date.now() }); }
        clearTimeout(flushT);
        if (wait) { flushT = setTimeout(flush, wait); return Promise.resolve(); }
        return flush();
    }
    function flush() {
        clearTimeout(flushT);
        if (flushing || !pend.length || !LINK) return Promise.resolve();
        flushing = true;
        var batch = pend.slice();
        return sApi('cfg', { ops: batch }).then(function (d) {
            flushing = false;
            pend = pend.filter(function (x) { return batch.indexOf(x) < 0; }); lsSet('raider_pend', pend);
            if (d.v) mine[d.v] = 1;
            takeCfg(d); setOnline(true);
            if (d.errors) toast(d.errors.join(' · '));
            if (pend.length) return flush();
        }).catch(function (e) { flushing = false; setOnline(false, e); toast('Gemerkt – wird gesendet, sobald Sentinel erreichbar ist'); });
    }
    function sSet(ops) { return queue(ops); }
    function poll() {
        if (!LINK || !$('#rd').length) return;
        if (view === 'main' && phase === 'preview' && plan && !sending && nowMs() - plan.at > 60000 && packs().length) recalc();
        sApi('cfg?v=' + ver).then(function (d) {
            setOnline(true);
            var who = takeCfg(d);
            if (pend.length) flush();
            if (sentQ.length) flushSent();
            if (d && !d.same) {
                if (who) toast('Geändert von ' + who);
                if (!cfg.profiles[selP]) selP = cfg.porder[0];
                if (phase !== 'preview' || view === 'prof') render();
                else if (loadedAt && !sending && needGroups().some(function (g) { return !member[g]; })) loadAll(); else recalc();
            }
        }).catch(function (e) { setOnline(false, e); });
    }
    var lastErr = '';
    function setOnline(on, e) {
        var was = online; online = on; lastErr = on ? '' : String((e && e.message) || 'Server nicht erreichbar');
        $('#rd-live').toggleClass('off', !on).attr('title', on ? 'mit Sentinel verbunden' : lastErr);
        $('#rd-conn').text(on ? 'Sentinel' : 'offline – ' + lastErr + ' · antippen = neu verbinden').toggleClass('off', !on);
        if (on && !was && loadedAt === 0 && $('#rd').length) render();
    }

    /* ================= Spieldaten lesen ================= */
    var params = {};
    function objAround(txt, at) {
        var depth = 0, start = -1, i, j;
        for (i = at; i >= 0; i--) { var ch = txt[i]; if (ch === '}') depth++; else if (ch === '{') { if (depth === 0) { start = i; break; } depth--; } }
        if (start < 0) return null;
        var d = 0, inStr = false, bs = false;
        for (j = start; j < txt.length && j < start + 20000; j++) {
            var c = txt[j];
            if (inStr) { if (bs) bs = false; else if (c === '\\') bs = true; else if (c === '"') inStr = false; continue; }
            if (c === '"') inStr = true; else if (c === '{') d++;
            else if (c === '}') { d--; if (d === 0) { try { return JSON.parse(txt.slice(start, j + 1)); } catch (e) { return null; } } }
        }
        return null;
    }
    /* Stufen-Werte (Beutefaktor, Dauer-Formel): jedes Objekt mit "duration_exponent", egal wie tief, auch als escapter Text */
    function extractParams(html) {
        var found = [], seen = {};
        [String(html), String(html).replace(/\\"/g, '"').replace(/\\\\/g, '\\')].forEach(function (txt) {
            if (found.length >= 4) return;
            var re = /"duration_exponent"/g, m;
            while ((m = re.exec(txt)) && found.length < 8) {
                var o = objAround(txt, m.index);
                if (!o || o.duration_exponent == null) continue;
                var key = (o.id || o.option_id || '') + '|' + o.loot_factor + '|' + o.duration_factor;
                if (seen[key]) continue;
                seen[key] = 1; found.push(o);
            }
        });
        var n = 0;
        found.forEach(function (o) {
            var k = +(o.id || o.option_id || 0);
            if (!(k >= 1 && k <= 4)) k = ++n; else n = Math.max(n, k);
            if (k >= 1 && k <= 4 && !params[k]) params[k] = o;
        });
        if (params[1]) [2, 3, 4].forEach(function (k) { if (!params[k]) params[k] = $.extend({}, params[1], { loot_factor: LOOT_FACTOR[k], id: k }); });
    }
    function P(k) {
        var o = params[k] || params[1] || {};
        return { lf: o.loot_factor || LOOT_FACTOR[k], exp: o.duration_exponent, init: o.duration_initial_seconds || 0, fac: o.duration_factor };
    }
    function stageDur(k, cap) { var p = P(k), L = cap * p.lf; return (Math.pow(L * L * 100, p.exp) + p.init) * p.fac; }
    function capFor(k, T) { var p = P(k), b = T / p.fac - p.init; return b > 0 && p.lf ? Math.sqrt(Math.pow(b, 1 / p.exp) / 100) / p.lf : 0; }
    function extractVillages(html) {
        var i = html.indexOf('[{"village_id"');
        if (i < 0) return [];
        var depth = 0, inStr = false, e2 = false;
        for (var j = i; j < html.length; j++) {
            var c = html[j];
            if (inStr) { if (e2) e2 = false; else if (c === '\\') e2 = true; else if (c === '"') inStr = false; continue; }
            if (c === '"') inStr = true; else if (c === '[' || c === '{') depth++;
            else if (c === ']' || c === '}') { depth--; if (depth === 0) { try { return JSON.parse(html.slice(i, j + 1)); } catch (e) { return []; } } }
        }
        return [];
    }
    function pageCount(html) { var max = 0, re = /mode=scavenge_mass[^"']*?[?&]page=(\d+)/g, m; while ((m = re.exec(html))) max = Math.max(max, +m[1]); return max + 1; }

    var groups = null, allGroupId = '0';
    function loadGroups() {
        return gameGet(base + 'screen=groups&mode=overview&ajax=load_group_menu').then(function (d) {
            var r = typeof d === 'string' ? JSON.parse(d) : d, out = [];
            (r.result || []).forEach(function (g) {
                if (g.group_id == null || g.type === 'separator') return;
                out.push({ id: String(g.group_id), name: g.name });
                if (g.type === 'all' || String(g.name).trim().toLowerCase() === 'alle') allGroupId = String(g.group_id);
            });
            groups = out.length ? out : [{ id: '0', name: 'Alle' }];
            return groups;
        }).catch(function () { groups = [{ id: '0', name: 'Alle' }]; return groups; });
    }
    function gid(g) { return (!g || g === '0') ? allGroupId : String(g); }

    /* Alle Seiten einer Dorfgruppe. Die gerade offene Seite wird mitbenutzt, wenn sie passt. */
    function loadGroup(g, progress) {
        var all = [], pages = 1, p = 0;
        var here = game_data.screen === 'place' && /mode=scavenge_mass/.test(location.search) && String(game_data.group_id) === String(g) && !/[?&]page=[1-9]/.test(location.search);
        function next() {
            if (p >= pages) return Promise.resolve(all);
            var src;
            if (p === 0 && here) src = Promise.resolve(document.documentElement.innerHTML);
            else { lastGroup = g; src = gameGet(base + 'screen=place&mode=scavenge_mass&group=' + encodeURIComponent(g) + '&page=' + p); }
            return src.then(function (html) {
                if (p === 0) { pages = Math.min(pageCount(html), 50); extractParams(html); }
                all = all.concat(extractVillages(html));
                p++; progress && progress(p, pages);
                return next();
            });
        }
        return next();
    }
    function restoreGroup() {
        if (origGroup == null || lastGroup == null || String(lastGroup) === String(origGroup)) return;
        lastGroup = origGroup;
        gameGet(base + 'screen=place&mode=scavenge_mass&group=' + encodeURIComponent(origGroup) + '&page=0').catch(function () {});
    }

    /* ================= Daten-Zustand ================= */
    var V = {}, member = {}, loadedAt = 0, plan = null, skipped = {}, sendState = null;

    function scopeIds() { return scope !== 'all' && cfg.profiles[scope] ? [scope] : cfg.porder; }
    function needGroups(all) {
        var need = [];
        (all ? cfg.porder : scopeIds()).forEach(function (id) { var g = gid(cfg.profiles[id].group); if (need.indexOf(g) < 0) need.push(g); });
        return need;
    }
    function loadAll(all) {
        busy('Lade Dorfgruppen …');
        V = {}; member = {}; skipped = {}; sendState = null;
        return loadGroups().then(function () {
            var need = needGroups(all === true);
            /* die Gruppe „alle“ zuletzt: so ist jedes Dorf bekannt, auch wenn kein spezielles Profil passt */
            need.sort(function (a, b) { return (a === allGroupId) - (b === allGroupId); });
            var i = 0;
            function step() {
                if (i >= need.length) return Promise.resolve();
                var g = need[i], gname = (groups.filter(function (x) { return x.id === g; })[0] || { name: 'Gruppe ' + g }).name;
                return loadGroup(g, function (p, n) { busy('Lade „' + gname + '“ … Seite ' + p + ' / ' + n); }).then(function (list) {
                    member[g] = {};
                    list.forEach(function (v) { if (v && v.village_id != null) { V[v.village_id] = v; member[g][v.village_id] = 1; } });
                    i++; return step();
                });
            }
            return step();
        }).then(function () {
            if (!params[1] || params[1].duration_exponent == null) {
                busy('Lade Raubzug-Werte …');
                return gameGet(base + 'screen=place&mode=scavenge').then(extractParams).catch(function () {});
            }
        }).then(function () {
            restoreGroup();
            loadedAt = nowMs();
            if (!params[1] || params[1].duration_exponent == null) throw new Error('Raubzug-Werte (Dauer/Beute) nicht gefunden – bitte Maltox Bescheid geben.');
            saveSnapshot();
            reportKnown();
            return loadSentinelData();
        }).then(function () { recalc(); })
            .catch(function (e) { restoreGroup(); busy('<b>Fehler:</b> ' + esc(e.message || e)); });
    }
    function loadSentinelData() {
        if (!LINK || !online) { sdata = null; return Promise.resolve(); }
        return sApi('data?world=' + encodeURIComponent(game_data.world)).then(function (d) { sdata = d && d.ok ? d : null; }).catch(function () { sdata = null; });
    }
    /* Gruppen, Dorfnamen und Einheiten der Welt an Sentinel (für die Einstellungsseite) – nur wenn sich etwas geändert hat */
    function reportKnown() {
        if (!online) return;
        var ops = [], vn = {};
        Object.keys(V).forEach(function (id) { vn[id] = vName(V[id]); });
        var gs = (groups || []).map(function (g) { return { id: g.id === allGroupId ? '0' : g.id, name: g.name }; });
        if (JSON.stringify(gs) !== JSON.stringify(cfg.groups || [])) ops.push({ p: 'groups', v: gs });
        var merged = $.extend({}, cfg.vnames || {}, vn);
        if (JSON.stringify(merged) !== JSON.stringify(cfg.vnames || {})) ops.push({ p: 'vnames', v: merged });
        if (JSON.stringify(worldUnits) !== JSON.stringify(cfg.wunits || [])) ops.push({ p: 'wunits', v: worldUnits });
        if (ops.length) sSet(ops);
    }
    function vName(v) { var n = v.village_name || v.name || ('Dorf ' + v.village_id); return v.x && v.y && n.indexOf('(') < 0 ? n + ' (' + v.x + '|' + v.y + ')' : n; }
    function vShort(v) { return String(v.village_name || v.name || v.village_id).replace(/\s*\(\d+\|\d+\)\s*K?\d*\s*$/, ''); }

    /* Raubzug-Zeiten für Sentinel und die Raubzug-Leiste (localStorage „msReturns“, gleiches Format wie früher) */
    function retLoad() { var o = lsGet('msReturns', null); return o && o.s && String(o.p) === String(game_data.player.id) ? o : { p: game_data.player.id, s: {} }; }
    function saveSnapshot() {
        var o = retLoad(), now = nowMs();
        Object.keys(V).forEach(function (id) {
            var v = V[id]; if (!v.options) return;
            [1, 2, 3, 4].forEach(function (k) {
                var op = v.options[k], key = id + '_' + k;
                if (!op || op.is_locked) { delete o.s[key]; return; }
                var sq = op.scavenging_squad;
                o.s[key] = [vName(v), sq ? +(sq.return_time || 0) : 0, now];
            });
        });
        o.at = now; lsSet('msReturns', o);
    }

    /* ================= Rückkehrzeit je Profil ================= */
    function ownTimes(r) { return r.times && r.times.length ? r.times : null; }
    /* "8, 12:30 16 24" -> ['00:00','08:00','12:30','16:00'] */
    function parseTimes(str) {
        var out = [];
        String(str || '').split(/[\s,;]+/).forEach(function (t) {
            var m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(t); if (!m) return;
            var h = +m[1], mi = +(m[2] || 0); if (h === 24 && !mi) h = 0;
            if (h > 23 || mi > 59) return;
            var v = ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2); if (out.indexOf(v) < 0) out.push(v);
        });
        return out.sort();
    }
    /* Nachtmodus: alle Profile bis zur nächsten „Morgens“-Zeit, meiste Beute */
    var night = false, jump = false;   /* jump: nach dem Berechnen zur Vorschau springen */
    function nightTime() { return (cfg.opts || {}).night || '07:30'; }
    function nightMs() {
        var m = nightTime().split(':'), now = nowMs(), d = new Date(now); d.setHours(+m[0], +m[1], 0, 0);
        if (d.getTime() < now + 30 * 60000) d.setDate(d.getDate() + 1);
        return d.getTime();
    }
    function targetMs(p) {
        var r = p.ret || {}, now = nowMs(), gap = Math.max(0, +(ownTimes(r) && r.gap != null ? r.gap : (cfg.plan || {}).gap) || 0) * 60000, mode = r.mode || 'multi';
        if (mode === 'duration') return now + Math.max(1, Math.round(+r.hours || 0)) * 3600000;
        var list = [];
        if (mode === 'daily') list = [r.daily || '07:30'];
        else if (ownTimes(r)) list = r.times;
        for (var d = 0; d < 9; d++) {
            var day = new Date(now + d * 864e5), wd = String((day.getDay() + 6) % 7);
            var times = list.length ? list : ((cfg.plan || {}).days || {})[wd] || [];
            var cand = times.map(function (t) {
                var m = String(t).match(/^(\d{1,2}):(\d{2})$/); if (!m) return 0;
                var x = new Date(day); x.setHours(+m[1], +m[2], 0, 0); return x.getTime();
            }).filter(function (t) { return t > now + Math.max(gap, 60000); }).sort(function (a, b) { return a - b; });
            if (cand.length) return cand[0];
        }
        return now + 4 * 3600000;
    }
    function retLabel(p) {
        var r = p.ret || {};
        return r.mode === 'duration' ? (Math.max(1, Math.round(+r.hours || 0)) + ' h') : r.mode === 'daily' ? ('täglich ' + (r.daily || '')) : 'Wochenplan';
    }

    /* ================= Rechnen ================= */
    function profileOf(id) {
        var ids = scopeIds();   /* nur ein Profil gewählt: dessen ganze Dorfgruppe */
        for (var i = 0; i < ids.length; i++) {
            var pid = ids[i], g = gid(cfg.profiles[pid].group);
            if (member[g] && member[g][id]) return pid;
        }
        return null;
    }
    /* Ein Dorf: freie Stufen bestimmen, Laufzeit festlegen, Truppen so verteilen, dass die Beute pro Stunde am größten ist */
    function planVillage(v, p, T0) {
        var id = String(v.village_id), now = nowMs(), rule = (cfg.villages || {})[id] || {}, o = cfg.opts || {}, sd = sdata && sdata.villages ? sdata.villages[id] || {} : {};
        var res = { id: id, v: v, pid: p.id, sq: {}, notes: [], why: {}, loot: 0, end: 0, run: 0, at: now };
        if (v.has_rally_point === false) { res.notes.push('kein Versammlungsplatz'); return res; }
        if (rule.never) { res.notes.push('nie'); res.off = true; return res; }
        var running = [], free = [], scavUnits = {};
        [1, 2, 3, 4].forEach(function (k) {
            var op = v.options && v.options[k];
            if (!op || op.is_locked) return;
            if (op.scavenging_squad) {
                var rt = +(op.scavenging_squad.return_time || 0) * 1000;
                if (rt > now) running.push(rt);
                var uc = op.scavenging_squad.unit_counts || op.scavenging_squad.units || {};
                Object.keys(uc).forEach(function (u) { scavUnits[u] = (scavUnits[u] || 0) + (+uc[u] || 0); });
            } else free.push(k);
        });
        res.end = res.run = running.length ? Math.max.apply(null, running) : 0;
        if (!free.length) { res.notes.push(running.length ? 'alle Stufen unterwegs' : 'keine Stufe frei'); return res; }
        var T = (T0 - now) / 1000;
        /* Läuft im Dorf schon etwas: neue Trupps kommen mit dem letzten laufenden zurück – nicht später, dann ist das ganze Dorf auf einmal frei */
        var tied = o.align && !night && res.run > now;   /* nachts sendet niemand nach – dann lieber bis morgens durch */
        if (tied) {
            T = (res.run - now) / 1000 - 90;   /* kleiner Puffer: zwischen Berechnen und Abschicken vergeht etwas Zeit */
            if (T < (P(free[0]).init + 60) * P(free[0]).fac) { res.notes.push('wartet auf Stufe bis ' + hm(res.run)); return res; }   /* lohnt nicht mehr: danach alles zusammen schicken */
            res.notes.push('mit Stufe bis ' + hm(res.run));
        }
        if (o.plans && sd.plan && sd.plan * 1000 < now + T * 1000) { res.notes.push('Angriffsplan ' + hm(sd.plan * 1000)); res.off = true; return res; }
        if (!(T > 60)) { res.notes.push('Rückkehrzeit zu nah'); return res; }
        /* erlaubte Truppen */
        var home = v.unit_counts_home || {}, cf = v.unit_carry_factor || 1, allowed = {}, C = 0, only = rule.only && rule.only.length ? rule.only : null;
        var order = (cfg.order || UNITS).filter(function (u) { return worldUnits.indexOf(u) >= 0; });
        worldUnits.forEach(function (u) { if (order.indexOf(u) < 0) order.push(u); });
        order.forEach(function (u) {
            var pu = (p.units || {})[u] || {};
            if (!pu.on || !CARRY[u]) return;
            if (only && only.indexOf(u) < 0) return;
            if (u === 'light' && o.farm_lk && sd.farm) { if (+home[u] > 0) res.why.farm = 1; return; }
            var keep = rule.res && rule.res[u] != null ? +rule.res[u] : (+pu.res || 0);
            if (o.res_scav) keep = Math.max(0, keep - (scavUnits[u] || 0));
            var n = (+home[u] || 0) - keep;
            if (pu.max > 0) n = Math.min(n, +pu.max);
            if (n > 0) { allowed[u] = n; C += n * CARRY[u] * cf; }
        });
        if (C <= 0) { res.notes.push('keine Truppen'); return res; }
        var capMax = {}, maxLoot = night || p.goal !== 'rate';
        free.forEach(function (k) { capMax[k] = capFor(k, T); });
        function split(list) {
            var cap = {}, total = 0, wsum = 0;
            if (maxLoot) {
                /* meiste Beute bis zur Rückkehr: die Stufe mit dem höchsten Beuteanteil zuerst bis zur Laufzeit füllen, dann die nächste */
                var rest = C;
                list.slice().sort(function (a, b) { return P(b).lf - P(a).lf; }).forEach(function (k) { cap[k] = Math.min(capMax[k], rest); rest -= cap[k]; total += cap[k]; });
            } else {
                /* Beute pro Stunde: alle Stufen gleich lange */
                list.forEach(function (k) { wsum += 1 / P(k).lf; });
                list.forEach(function (k) { cap[k] = Math.min(C * (1 / P(k).lf) / wsum, capMax[k]); total += cap[k]; });
            }
            if (total <= 0) return null;
            var used = {}, rem = total;
            order.forEach(function (u) {
                if (rem <= 0 || !allowed[u]) return;
                var per = CARRY[u] * cf, take = Math.min(allowed[u], Math.floor(rem / per + 1e-9));   /* abrunden: nie später als die Rückkehrzeit */
                if (take > 0) { used[u] = take; rem -= take * per; }
            });
            var sq = {};
            list.forEach(function (k) { sq[k] = {}; });
            Object.keys(used).forEach(function (u) {
                var parts = list.map(function (k) { var x = used[u] * cap[k] / total; return { k: k, n: Math.floor(x), f: x - Math.floor(x) }; });
                var left = used[u] - parts.reduce(function (s, q) { return s + q.n; }, 0);
                parts.sort(function (a, b) { return b.f - a.f; }).forEach(function (q) { if (left > 0) { q.n++; left--; } if (q.n > 0) sq[q.k][u] = q.n; });
            });
            /* Rundung: kein Trupp darf über die Laufzeit hinaus tragen – kleinste Einheit wieder heraus */
            list.forEach(function (k) {
                var guard = 50;
                while (guard-- > 0 && capOf(sq[k]) > capMax[k] + 1e-6) {
                    var u = Object.keys(sq[k]).sort(function (a, b) { return CARRY[a] - CARRY[b]; })[0];
                    if (!u) break;
                    if (--sq[k][u] <= 0) delete sq[k][u];
                }
            });
            return sq;
        }
        function cnt(s) { var n = 0; Object.keys(s).forEach(function (u) { n += s[u]; }); return n; }
        function capOf(s) { var c = 0; Object.keys(s).forEach(function (u) { c += s[u] * CARRY[u] * cf; }); return c; }
        /* alle Stufen-Kombinationen: gleiche Dauer je Stufe, höchstens bis zur Rückkehrzeit, jeder Trupp ≥ 10 Einheiten */
        var best = null;
        for (var mask = 1; mask < (1 << free.length); mask++) {
            var cand = free.filter(function (k, i) { return mask & (1 << i); });
            var s = split(cand);
            if (!s || cand.some(function (k) { return cnt(s[k]) < MIN_UNITS; })) continue;
            var rate = 0, sumL = 0;
            cand.forEach(function (k) { var c = capOf(s[k]), d = stageDur(k, c); sumL += c * P(k).lf; if (d > 0) rate += c * P(k).lf / d; });
            var score = maxLoot ? sumL : rate;
            if (!best || score > best.score * (1 + 1e-9)) best = { score: score, rate: rate, list: cand, sq: s };
        }
        if (!best) { res.notes.push(tied ? 'wartet auf Stufe bis ' + hm(res.run) : 'zu wenig Truppen (unter ' + MIN_UNITS + ')'); if (tied) res.notes.shift(); return res; }
        best.list.forEach(function (k) {
            var s = best.sq[k]; if (!cnt(s)) return;
            var c = capOf(s), d = stageDur(k, c) * 1000;
            res.sq[k] = { units: s, loot: c * P(k).lf, ret: now + d };
            res.loot += c * P(k).lf;
            res.end = Math.max(res.end, now + d);
        });
        res.rate = best.rate * 3600;
        /* bleiben erlaubte Truppen übrig, reicht die Laufzeit nicht für alle */
        var usedCap = 0;
        Object.keys(res.sq).forEach(function (k) { usedCap += capOf(res.sq[k].units); });
        if (usedCap < C * 0.97) { if (tied) res.why.run = 1; else { res.why.time = 1; res.notes.push('Zeit zu kurz für alle Truppen'); } }
        return res;
    }
    function recalc() {
        if (!cfg || !loadedAt || sendState && sendState.running) return;
        var t0 = {}, list = [];
        cfg.porder.forEach(function (pid) { t0[pid] = night ? nightMs() : targetMs(cfg.profiles[pid]); });
        var prev = {};
        if (plan && sendState) plan.list.forEach(function (r) { if (sendState.done[r.id]) prev[r.id] = r; });
        Object.keys(V).forEach(function (id) {
            if (prev[id]) { list.push(prev[id]); return; }    /* schon abgeschickt: so lassen, wie es raus ging */
            var pid = profileOf(id);
            if (!pid) return;
            list.push(planVillage(V[id], cfg.profiles[pid], t0[pid]));
        });
        list.sort(function (a, b) { return vShort(a.v).localeCompare(vShort(b.v), 'de', { numeric: true }); });
        plan = { list: list, t0: t0, at: nowMs() };
        if (!sendState) sendState = { done: {}, failed: {}, sent: 0 };
        render();
    }
    function packs() {
        var todo = plan.list.filter(function (r) { return Object.keys(r.sq).length && !skipped[r.id] && !sendState.done[r.id]; });
        var out = [];
        for (var i = 0; i < todo.length; i += PACK) out.push(todo.slice(i, i + PACK));
        return out;
    }

    /* ================= Abschicken ================= */
    var sending = false;
    function sendNext() {
        if (sending || !plan) return;
        var ps = packs();
        if (!ps.length) return;
        var pack = ps[0], reqs = [];
        pack.forEach(function (r) {
            Object.keys(r.sq).forEach(function (k) {
                reqs.push({ village_id: +r.id, candidate_squad: { unit_counts: r.sq[k].units, carry_max: 9999999999 }, option_id: +k, use_premium: false });
            });
        });
        sending = true; sendState.running = true; render();
        setTimeout(function () {
            lastReq = Date.now();
            TribalWars.post('scavenge_api', { ajaxaction: 'send_squads' }, { squad_requests: reqs }, function (resp) {
                var bad = {};
                try {
                    var rs = resp && (resp.squad_responses || resp.responses);
                    if (Array.isArray(rs)) rs.forEach(function (x, i) {
                        if (x && x.success === false) { var vid = String(x.village_id || (reqs[i] && reqs[i].village_id)); bad[vid] = x.error || 'abgelehnt'; }
                    });
                } catch (e) {}
                pack.forEach(function (r) { if (bad[r.id]) sendState.failed[r.id] = bad[r.id]; else { sendState.done[r.id] = 1; delete sendState.failed[r.id]; } });
                afterSend(pack.filter(function (r) { return !bad[r.id]; }), resp);
            }, function () {
                pack.forEach(function (r) { sendState.failed[r.id] = 'Fehler beim Senden'; });
                skipFailed(pack);
                done();
            });
        }, Math.max(0, lastReq + GAP - Date.now()));
        function done() { sending = false; sendState.running = false; render(); }
        function afterSend(ok, resp) {
            if (ok.length) {
                sendState.sent += ok.length;
                markSent(ok, resp);
            }
            skipFailed(pack);
            done();
            if (!packs().length) UI.SuccessMessage('Raubzüge abgeschickt.');
        }
    }
    function skipFailed(pack) { pack.forEach(function (r) { if (sendState.failed[r.id]) skipped[r.id] = 'fail'; }); }
    function retryFailed() { Object.keys(sendState.failed).forEach(function (id) { delete skipped[id]; delete sendState.failed[id]; }); render(); }
    /* Rückkehrzeiten aus der Antwort des Spiels, falls sie dabei sind: { "dorf_stufe": ms } */
    function returnsFrom(resp) {
        var out = {}, n = 0;
        (function walk(o, d) {
            if (!o || typeof o !== 'object' || d > 8 || ++n > 20000) return;
            if (o.village_id != null && o.options && typeof o.options === 'object') {
                Object.keys(o.options).forEach(function (k) {
                    var sq = o.options[k] && o.options[k].scavenging_squad, t = sq && +sq.return_time * 1000;
                    if (t > nowMs()) out[o.village_id + '_' + k] = t;
                });
                return;
            }
            Object.keys(o).forEach(function (k) { walk(o[k], d + 1); });
        })(resp, 0);
        return out;
    }
    function markSent(rows, resp) {
        var o = retLoad(), now = nowMs(), out = [], real = {};
        try { real = returnsFrom(resp); } catch (e) {}
        rows.forEach(function (r) {
            /* die Laufzeit beginnt mit dem Abschicken, nicht mit dem Berechnen */
            var late = Math.max(0, now - r.at), ks = Object.keys(r.sq);
            r.end = r.run;
            ks.forEach(function (k) { r.sq[k].ret = real[r.id + '_' + k] || r.sq[k].ret + late; r.end = Math.max(r.end, r.sq[k].ret); });
            r.at = now;
            ks.forEach(function (k) {
                o.s[r.id + '_' + k] = [vName(r.v), Math.round(r.sq[k].ret / 1000), now];
                out.push({ vid: +r.id, opt: +k, ret: Math.round(r.sq[k].ret / 1000), end: Math.round(r.end / 1000), units: r.sq[k].units, name: vShort(r.v), coord: r.v.x ? r.v.x + '|' + r.v.y : '' });
            });
        });
        o.sent = now; lsSet('msReturns', o);
        try { document.dispatchEvent(new CustomEvent('sentinel:aktualisieren')); } catch (e) {}
        if (out.length) { sentQ.push({ world: game_data.world, returns: out }); lsSet('raider_sentq', sentQ); flushSent(); }
    }
    /* Meldung „abgeschickt“ an Sentinel: bleibt gemerkt, bis der Server sie bestätigt hat */
    var sentQ = lsGet('raider_sentq', []), sentBusy = false;
    if (!Array.isArray(sentQ)) sentQ = [];
    function flushSent() {
        var t = nowMs() / 1000, n = sentQ.length;
        sentQ = sentQ.filter(function (e) { return e && e.returns && e.returns.some(function (r) { return r.ret > t; }); });   /* schon zurück: nicht mehr nötig */
        if (sentQ.length !== n) lsSet('raider_sentq', sentQ);
        if (sentBusy || !sentQ.length || !LINK) return;
        sentBusy = true;
        var e = sentQ[0];
        sApi('sent', e).then(function () {
            sentBusy = false; sentQ = sentQ.filter(function (x) { return x !== e; }); lsSet('raider_sentq', sentQ);
            flushSent();
        }).catch(function (er) { sentBusy = false; setOnline(false, er); toast('Raubzüge sind raus – Sentinel erfährt es, sobald es erreichbar ist'); });
    }

    /* ================= Oberfläche ================= */
    var CSS = '#rd{--bg:#0B0B10;--bg2:#15151B;--paper:#1B1A20;--paper2:#232129;--gold:#D9A441;--goldhi:#FFD47A;--bronze:#A87537;--ink:#F7F1E7;--muted:#B8AA96;--line:rgba(217,164,65,.16);--line2:rgba(217,164,65,.30);--rule:rgba(247,241,231,.07);--soft:rgba(217,164,65,.13);--ok:#27C879;--bad:#D94B45;--badt:#F07B74;' +
        'position:fixed;inset:0;z-index:99999;background:rgba(5,4,3,.62);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 10px;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:var(--ink)}' +
        '#rd *{box-sizing:border-box}#rd :where(*){background:none;box-shadow:none;text-shadow:none;color:inherit;font-family:inherit;letter-spacing:normal;text-transform:none;float:none;min-width:0}#rd :where(div,span,b,i,em,small,label){border:0;padding:0;margin:0}' +
        '#rd .rd-w{position:relative;width:100%;max-width:800px;border-radius:18px;isolation:isolate;box-shadow:0 0 0 1px rgba(217,164,65,.10),0 24px 60px -18px rgba(0,0,0,.9);background:radial-gradient(900px 300px at 75% -12%,rgba(217,164,65,.16),transparent 60%),linear-gradient(180deg,#1A1410 0%,#0B0B10 42%)}' +
        '#rd .rd-w::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(145deg,rgba(255,212,122,.55),rgba(168,117,55,.25) 35%,rgba(73,50,31,.35) 65%,rgba(217,164,65,.45));pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}' +
        '#rd .rd-top{display:flex;align-items:center;gap:10px;padding:16px 18px 12px}' +
        '#rd h1{margin:0;font:700 22px/1 Cinzel,"Times New Roman",serif;letter-spacing:.06em;background:linear-gradient(180deg,var(--goldhi),var(--gold) 55%,var(--bronze));-webkit-background-clip:text;background-clip:text;color:transparent}' +
        '#rd .rd-crest{width:44px;height:44px;flex:none;display:block;filter:drop-shadow(0 0 8px rgba(217,164,65,.35))}' +
        '#rd .live{width:8px;height:8px;border-radius:50%;background:var(--ok);box-shadow:0 0 8px var(--ok);display:inline-block}#rd .live.off{background:var(--bad);box-shadow:0 0 8px var(--bad)}' +
        '#rd .rd-ico{margin-left:auto;display:flex;gap:6px}#rd .rd-ico b{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:var(--ink);cursor:pointer;font-weight:400;font-size:15px;border:1px solid var(--rule);background:rgba(0,0,0,.25);transition:border-color .15s,color .15s}' +
        '#rd .rd-ico b:hover{border-color:var(--gold);color:var(--goldhi)}#rd .rd-ico b.on{border-color:var(--gold);color:var(--goldhi);background:var(--soft)}' +
        '#rd .rd-body{padding:0 18px 18px}' +
        '#rd .rd-pp{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}#rd .rd-pp span{padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.25);color:var(--muted);cursor:pointer;white-space:nowrap;font-size:13px;border:1px solid var(--rule)}' +
        '#rd .rd-pp span:hover{border-color:var(--line2)}#rd .rd-pp span.on{background:linear-gradient(90deg,rgba(217,164,65,.24),rgba(217,164,65,.05));color:var(--ink);border-color:var(--line2);font-weight:600;box-shadow:0 0 14px -6px rgba(217,164,65,.6)}#rd .rd-pp small{color:var(--goldhi);margin-left:6px;font-weight:600}' +
        '#rd .rd-lbl{font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--gold);margin:16px 2px 7px}#rd .rd-lbl i{color:var(--muted);font-weight:400;font-style:normal}' +
        '#rd .rd-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
        '#rd .rd-seg{display:inline-flex;border:1px solid var(--line2);border-radius:10px;overflow:hidden;flex-wrap:wrap}#rd .rd-seg span{padding:7px 13px;cursor:pointer;color:var(--ink);font-size:13px;background:rgba(0,0,0,.25)}' +
        '#rd .rd-seg span+span{border-left:1px solid var(--line2)}#rd .rd-seg span:hover{background:rgba(217,164,65,.08)}#rd .rd-seg span.on{background:linear-gradient(180deg,var(--goldhi),var(--gold));color:#1A1206;font-weight:600}' +
        '#rd input.t{font:600 22px Inter,sans-serif;background:transparent;border:0;border-bottom:2px solid var(--line2);color:var(--ink);width:86px;padding:2px 0;outline:none}#rd input.t:focus{border-color:var(--gold)}' +
        '#rd input.n{width:72px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--ink);border-radius:9px;padding:6px 8px;font:14px Inter,sans-serif;text-align:right;outline:none}#rd input.n:focus{border-color:var(--gold);box-shadow:0 0 0 3px var(--soft)}' +
        '#rd .rd-hint{color:var(--muted);font-size:12.5px}#rd .rd-hint b{color:var(--ink);font-weight:600}' +
        '#rd .rd-chips{display:flex;gap:6px;flex-wrap:wrap}#rd .c{padding:6px 12px;border-radius:999px;background:rgba(0,0,0,.25);color:var(--muted);opacity:.55;cursor:pointer;font-size:13px;user-select:none;border:1px solid var(--rule);text-decoration:line-through;text-decoration-color:rgba(184,170,150,.5)}' +
        '#rd .c.on{opacity:1;color:var(--ink);background:rgba(217,164,65,.10);border-color:var(--line2);text-decoration:none}#rd .c:hover{border-color:var(--gold)}#rd .c small{color:var(--goldhi);margin-left:5px;font-size:11px;font-weight:600}#rd .c.sel{border-color:var(--gold);box-shadow:0 0 12px -3px rgba(217,164,65,.6)}' +
        '#rd .rd-prof{padding:12px 14px 14px;margin-bottom:10px;border-radius:14px;background:linear-gradient(160deg,var(--paper2),var(--paper) 60%,var(--bg2));box-shadow:0 0 0 1px var(--line)}#rd .rd-prof .rd-lbl{margin-top:12px}#rd .rd-ph{display:flex;align-items:baseline;gap:10px}#rd .rd-ph b{font:600 17px Cinzel,"Times New Roman",serif;letter-spacing:.03em;color:var(--ink)}#rd .rd-ttl{font:600 19px Cinzel,"Times New Roman",serif;letter-spacing:.03em;color:var(--goldhi)}#rd .rd-no{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:999px;font:700 12px Inter,sans-serif;color:#1A1206;background:linear-gradient(180deg,var(--goldhi),var(--gold))}#rd input.rd-name{flex:1;min-width:120px;font:600 17px Cinzel,"Times New Roman",serif;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:8px;padding:3px 6px;outline:none}#rd input.rd-name:hover,#rd input.rd-name:focus{border-color:var(--line2)}#rd .rd-tools{display:flex;gap:6px;margin-left:auto}#rd .rd-tools b{min-width:30px;height:30px;padding:0 8px;border-radius:999px;display:grid;place-items:center;cursor:pointer;color:var(--muted);font-weight:400;border:1px solid var(--rule);background:rgba(0,0,0,.25);font-size:12px}#rd .rd-tools b:hover{border-color:var(--gold);color:var(--goldhi)}#rd .rd-tools b.rd-del{color:var(--badt);border-color:rgba(217,75,69,.5);font-weight:600}#rd select.rd-sel{background:rgba(0,0,0,.35);color:var(--ink);border:1px solid var(--line);border-radius:9px;padding:6px 10px;font:14px Inter,sans-serif;color-scheme:dark;min-width:180px}#rd .rd-ph{align-items:center}#rd input.rd-times{width:210px;max-width:100%;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--ink);border-radius:9px;padding:8px 10px;font:14px Inter,sans-serif;outline:none}#rd input.rd-times:focus{border-color:var(--gold);box-shadow:0 0 0 3px var(--soft)}#rd .rd-calc{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}#rd .rd-calc .btn{font-size:15px;padding:11px 20px}#rd .rd-night{display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap;margin-bottom:14px;padding:10px 14px;border-radius:14px;border:1px solid var(--line2);background:linear-gradient(120deg,rgba(60,80,140,.28),rgba(27,26,32,.9) 60%)}#rd .rd-night>div{flex:1;min-width:170px}#rd .rd-night b{font-size:15px;color:var(--ink)}#rd .rd-moon{font-size:22px}#rd .rd-night .btn{font-size:15px;padding:10px 18px}#rd .rd-night input.t{width:70px;font-size:18px}#rd .rd-pvt{font:600 17px Cinzel,"Times New Roman",serif;letter-spacing:.03em;color:var(--goldhi);margin:20px 2px 0}#rd .rd-why{margin:0 2px 12px;line-height:1.6}#rd .rd-nav{display:flex;gap:4px;margin:0 18px 14px;padding:4px;border-radius:12px;background:rgba(0,0,0,.3);border:1px solid var(--line)}#rd .rd-nav span{flex:1;text-align:center;padding:8px 6px;border-radius:9px;cursor:pointer;color:var(--muted);font-size:13.5px;font-weight:500;white-space:nowrap}#rd .rd-nav span:hover{color:var(--ink)}#rd .rd-nav span.on{background:linear-gradient(180deg,var(--goldhi),var(--gold));color:#1A1206;font-weight:600}#rd .rd-conn{font-size:12px;color:var(--ok);cursor:pointer;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#rd .rd-conn.off{color:var(--badt)}#rd .rd-ed{margin-top:10px;background:rgba(0,0,0,.28);border:1px solid var(--line2);border-radius:12px;padding:10px 12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:13px}#rd .rd-ed b{color:var(--goldhi)}' +
        '#rd .btn{font:600 15px Inter,sans-serif;padding:11px 22px;border-radius:11px;border:1px solid var(--gold);color:#1A1206;background:linear-gradient(180deg,var(--goldhi),var(--gold) 60%,var(--bronze));box-shadow:inset 0 1px 0 rgba(255,255,255,.25);cursor:pointer;transition:filter .15s,box-shadow .15s,transform .12s}' +
        '#rd .btn:hover{filter:brightness(1.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 0 18px -4px rgba(217,164,65,.7)}#rd .btn:active{transform:translateY(1px)}#rd .btn:disabled{opacity:.5;cursor:default;filter:none}' +
        '#rd .btn.g{background:rgba(0,0,0,.25);color:var(--ink);border-color:var(--line2);box-shadow:none;font-size:13px;padding:7px 13px}#rd .btn.g:hover{border-color:var(--gold);color:var(--goldhi)}' +
        '#rd .rd-sum{display:flex;gap:18px;align-items:baseline;flex-wrap:wrap;margin:18px 0 12px;padding-top:16px;border-top:1px solid var(--line)}#rd .rd-sum .rd-big{font:700 28px Inter,sans-serif;color:var(--goldhi);text-shadow:0 0 18px rgba(217,164,65,.35)}#rd .rd-sum span{color:var(--muted);font-size:13px}#rd .rd-sum b{color:var(--ink);font-weight:600}' +
        '#rd .rd-list{position:relative;border-radius:14px;overflow:hidden;background:linear-gradient(160deg,var(--paper2),var(--paper) 60%,var(--bg2));box-shadow:0 0 0 1px var(--line)}' +
        '#rd .r{display:grid;grid-template-columns:minmax(0,1fr) repeat(4,72px) 62px 52px;gap:6px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--rule);cursor:pointer;transition:background .12s}#rd .r:last-child{border-bottom:0}#rd .r:not(.h):hover{background:rgba(217,164,65,.05)}' +
        '#rd .r.h{cursor:default;font-size:12px;font-weight:600;color:var(--gold);letter-spacing:.02em;padding:9px 14px;border-bottom:1px solid var(--line);background:rgba(0,0,0,.2)}' +
        '#rd .r .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rd .r .n i{font-style:normal;color:var(--muted);font-size:11.5px;margin-left:7px}#rd .r .n em{font-style:normal;font-size:11px;font-weight:600;margin-left:7px;padding:1px 8px;border-radius:999px;background:var(--soft);color:var(--goldhi);border:1px solid var(--line)}' +
        '#rd .r .s{font-size:12px;text-align:center;line-height:1.3}#rd .r .s.x{color:rgba(184,170,150,.35)}#rd .r .s.run{color:var(--muted);font-size:11px}#rd .r .l{text-align:right;color:var(--muted);font-size:12px}' +
        '#rd .r.off{opacity:.38}#rd .r.ok{opacity:.55}#rd .r.ok .n::before{content:"✓ ";color:var(--ok)}#rd .r.fail{background:rgba(217,75,69,.10);box-shadow:inset 3px 0 0 var(--bad)}#rd .r.fail .n::before{content:"✕ ";color:var(--badt)}#rd .r.fail .n em{background:rgba(217,75,69,.14);color:var(--badt);border-color:rgba(217,75,69,.35)}' +
        '#rd .rd-pk{font-size:12px;font-weight:600;color:var(--gold);letter-spacing:.02em;padding:7px 14px;background:rgba(0,0,0,.3);border-bottom:1px solid var(--line)}' +
        '#rd .rd-send{display:flex;align-items:center;gap:12px;margin-top:14px;flex-wrap:wrap;position:sticky;bottom:0;background:linear-gradient(180deg,rgba(11,11,16,0),#0B0B10 30%);padding:14px 0 2px}' +
        '#rd .rd-msg{padding:22px 4px;color:var(--muted)}#rd .rd-msg b{color:var(--ink)}#rd .rd-err{color:var(--badt)}' +
        '#rd .ov .r{grid-template-columns:14px minmax(0,1fr) repeat(4,56px) 76px;cursor:default}#rd .rd-dot{width:8px;height:8px;border-radius:50%}' +
        '#rd .rd-foot{font-size:11px;color:rgba(184,170,150,.6);text-align:center;padding:0 0 14px}' +
        '#rd-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:linear-gradient(160deg,#232129,#1B1A20);border:1px solid rgba(217,164,65,.30);color:#F7F1E7;padding:10px 16px;border-radius:12px;font:13px Inter,sans-serif;z-index:100000;opacity:0;transition:opacity .2s;pointer-events:none;box-shadow:0 18px 40px -18px rgba(0,0,0,.8)}#rd-toast.on{opacity:1}' +
        '@media(max-width:600px){#rd{padding:0}#rd .rd-send{bottom:100px}#rd .rd-send::after{content:"";position:absolute;left:0;right:0;top:100%;height:100px;background:#0B0B10}#rd-toast{bottom:112px}#rd .rd-w{border-radius:0;min-height:100%;padding-bottom:100px}#rd .r{grid-template-columns:minmax(0,1fr) repeat(4,46px);padding:8px 10px}#rd .r .l{display:none}#rd .ov .r{grid-template-columns:12px minmax(0,1fr) repeat(4,42px)}}';

    var scope = 'all';   /* was gerechnet wird: 'all' = alle Profile, sonst die ID des einen Profils */
    var view = 'main', phase = 'setup', edUnit = null, selP = null, delAsk = null;   /* edUnit = { p: Profil, u: Einheit } */
    function toast(t) { var el = $('#rd-toast'); if (!el.length) el = $('<div id="rd-toast">').appendTo('body'); el.text(t).addClass('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.removeClass('on'); }, 2800); }
    function busy(html) { $('#rd-body').html('<div class="rd-msg">' + html + '</div>'); }

    function open() {
        if ($('#rd').length) { $('#rd').show(); return; }
        if (!$('#rd-css').length) $('<style id="rd-css">').text(CSS).appendTo('head');
        if (!$('#rd-font').length) $('<link id="rd-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap">').appendTo('head');
        $('body').append('<div id="rd"><div class="rd-w"><div class="rd-top"><img class="rd-crest" alt="" src="' + LOGO + '"><h1>Raider</h1><span class="live off" id="rd-live"></span><span class="rd-conn off" id="rd-conn" data-a="retry">verbinde …</span>' +
            '<div class="rd-ico"><b data-a="reload" title="Spieldaten neu laden">↻</b><b data-a="cfg" title="Einstellungen in Sentinel">⚙</b><b data-a="close" title="Schließen">✕</b></div></div>' +
            '<div class="rd-nav"><span data-v="main" class="on">⚔\uFE0E Raubzug</span><span data-v="ov">◷ Übersicht</span><span data-v="prof">☰ Profile</span></div>' +
            '<div class="rd-body" id="rd-body"></div><div class="rd-foot">Raider ' + VERSION + ' by Maltox · Einstellungen gelten für alle über Sentinel</div></div></div>');
        bind();
        start();
    }
    function close() { flush(); $('#rd').remove(); clearInterval(pollTimer); pollTimer = null; restoreGroup(); }

    function start() {
        if (!LINK || !LINK.url || !LINK.k) {
            busy('<b>Sentinel nicht gefunden.</b><br><br>Raider holt sich Profile und Einstellungen aus Sentinel. Lade auf diesem Gerät einmal eine Spielseite mit dem ' +
                'Sentinel-Skript (Tampermonkey am PC) oder starte einmal die Sentinel-Schnellleiste (Handy) – danach Raider neu öffnen.');
            return;
        }
        busy('Verbinde mit Sentinel …');
        sApi('cfg').then(function (d) { setOnline(true); takeCfg(d); }).catch(function (e) {
            setOnline(false, e);
            var c = lsGet('raider_cfg', null);
            if (!c || !c.cfg) throw new Error('Sentinel nicht erreichbar und noch keine Einstellungen gespeichert.');
            cfg = c.cfg; ver = c.v; toast('Sentinel nicht erreichbar – rechne mit dem Stand vom ' + new Date(c.ts).toLocaleString('de-DE'));
        }).then(function () {
            pollTimer = setInterval(poll, POLL);
            return migrate().then(repairImported).catch(function () {});
        }).then(function () {
            selP = cfg.porder[0]; phase = 'setup'; render();
            if (pend.length) flush();
            if (sentQ.length) flushSent();
        }).catch(function (e) { busy('<b class="rd-err">' + esc(e.message || e) + '</b>'); });
    }

    function render() {
        if (!$('#rd').length || !cfg) return;
        $('#rd .rd-nav span').removeClass('on').filter('[data-v="' + view + '"]').addClass('on');
        var a = document.activeElement;
        if (a && $(a).closest('#rd').length && /INPUT/.test(a.tagName)) { render.pending = true; return; }
        render.pending = false;
        if (!cfg.profiles[selP]) selP = cfg.porder[0];
        $('#rd-body').html(view === 'ov' ? ovHtml() : view === 'prof' ? profHtml() : mainHtml());
        if (jump && view === 'main' && phase === 'preview' && plan) { jump = false; var pe = $('#rd .rd-pvt')[0] || $('#rd .rd-sum')[0]; if (pe && pe.scrollIntoView) pe.scrollIntoView({ block: 'start' }); }
    }
    function retInput(pid) {
        var p = cfg.profiles[pid], r = p.ret || {}, mode = r.mode || 'multi', t = targetMs(p);
        var input = mode === 'duration' ? '<input class="t" data-p="' + pid + '" data-k="hours" inputmode="numeric" value="' + Math.max(1, Math.round(+r.hours || 4)) + '"> <span class="rd-hint">Stunden · zurück <b>' + when(t) + '</b></span>'
            : mode === 'daily' ? '<input class="t" data-p="' + pid + '" data-k="daily" value="' + esc(r.daily || '07:30') + '"> <span class="rd-hint">zurück <b>' + when(t) + '</b> · in ' + dur((t - nowMs()) / 1000) + '</span>'
            : '<input class="rd-times" data-p="' + pid + '" placeholder="Wochenplan" title="eigene Zeiten, z. B. 8, 12:30, 22 – leer = Wochenplan aus Sentinel" value="' + esc((ownTimes(r) || []).join(', ')) + '"> <span class="rd-hint">' + (ownTimes(r) ? '' : 'aus dem Wochenplan · ') + 'zurück <b>' + when(t) + '</b> · in ' + dur((t - nowMs()) / 1000) + '</span>';
        return '<div class="rd-row"><div class="rd-seg">' + [['duration', 'Laufzeit'], ['daily', 'Täglich um'], ['multi', 'Mehrere Zeiten']].map(function (m) {
            return '<span data-p="' + pid + '" data-m="' + m[0] + '" class="' + (m[0] === mode ? 'on' : '') + '">' + m[1] + '</span>';
        }).join('') + '</div>' + input + '</div>' + goalHtml(pid);
    }
    function goalHtml(pid) {
        var rate = cfg.profiles[pid].goal === 'rate';
        return '<div class="rd-lbl">Ziel</div><div class="rd-row"><div class="rd-seg">' +
            '<span data-p="' + pid + '" data-g="max" class="' + (rate ? '' : 'on') + '">Meiste Beute</span><span data-p="' + pid + '" data-g="rate" class="' + (rate ? 'on' : '') + '">Beute pro Stunde</span></div>' +
            '<span class="rd-hint">' + (rate ? 'kürzer unterwegs – lohnt sich, wenn du gleich wieder losschickst' : 'obere Stufen zuerst, Truppen bleiben bis zur Rückkehr draußen') + '</span></div>';
    }
    function unitsHtml(pid) {
        var p = cfg.profiles[pid], eu = edUnit && edUnit.p === pid ? edUnit.u : null;
        var g = '<div class="rd-chips">' + worldUnits.map(function (u) {
            var x = (p.units || {})[u] || {}, tag = (x.res > 0 ? '−' + fmt(x.res) : '') + (x.max > 0 ? (x.res > 0 ? ' ' : '') + '≤' + fmt(x.max) : '');
            return '<span class="c' + (x.on ? ' on' : '') + (eu === u ? ' sel' : '') + '" data-p="' + pid + '" data-u="' + u + '">' + UNIT_DE[u] + (tag ? '<small>' + tag + '</small>' : '') + '</span>';
        }).join('') + '<span class="c on" data-p="' + pid + '" data-edit="1" title="Reserve/Max">✎</span></div>';
        if (eu) {
            var ex = (p.units || {})[eu] || {};
            g += '<div class="rd-ed"><b>' + UNIT_DE[eu] + '</b> Reserve <input class="n" data-p="' + pid + '" data-r="res" value="' + (ex.res || 0) + '"> Max <input class="n" data-p="' + pid + '" data-r="max" placeholder="∞" value="' + (ex.max || '') + '">' +
                '<span class="rd-hint">' + worldUnits.map(function (u) { return '<a href="#" data-p="' + pid + '" data-eu="' + u + '" style="color:' + (u === eu ? '#FFD47A' : '#B8AA96') + ';margin-right:6px">' + UNIT_SHORT[u] + '</a>'; }).join('') + '</span></div>';
        }
        return g;
    }
    /* Hauptansicht: Profil-Reiter, Rückkehr und Einheiten des gewählten Profils, darunter Berechnen bzw. die Vorschau */
    function mainHtml() {
        var cnt = {};
        if (phase === 'preview' && plan) plan.list.forEach(function (x) { cnt[x.pid] = (cnt[x.pid] || 0) + 1; });
        var h = '<div class="rd-night"><span class="rd-moon">🌙</span><div><b>Nachtmodus</b><div class="rd-hint">alle Profile, meiste Beute, zurück ' + when(nightMs()) + '</div></div>' +
            '<label class="rd-hint">bis <input class="t" data-k="night" value="' + esc(nightTime()) + '"></label><button class="btn' + (phase === 'preview' && plan && !night ? ' g' : '') + '" id="rd-nightgo">Nacht berechnen</button></div>';
        h += '<div class="rd-pp">' + cfg.porder.map(function (id) {
            return '<span data-p="' + id + '" class="' + (id === selP ? 'on' : '') + '">' + esc(cfg.profiles[id].name) + (cnt[id] != null ? '<small>' + cnt[id] + '</small>' : '') + '</span>';
        }).join('') + '</div>';
        h += '<div class="rd-lbl">Rückkehr · ' + esc(cfg.profiles[selP].name) + '</div>' + retInput(selP);
        h += '<div class="rd-lbl">Einheiten <i>· antippen = an/aus · ✎ = Reserve/Max</i></div>' + unitsHtml(selP);
        var pv = phase === 'preview' && plan, many = cfg.porder.length > 1, nm = esc(cfg.profiles[selP].name);
        /* zwei getrennte Knöpfe: nur das gewählte Profil oder alle */
        h += '<div class="rd-calc"><button class="btn' + (pv ? ' g' : '') + '" id="rd-calc">' + (many ? '„' + nm + '“ berechnen' : 'Berechnen') + '</button>' +
            (many ? '<button class="btn g" id="rd-calcall">Alle ' + cfg.porder.length + ' Profile berechnen</button>' : '') + '</div>';
        return pv ? h + previewHtml() : h;
    }
    /* Menü „Profile“: alle Profile bearbeiten, neue anlegen, Reihenfolge (oben = Vorrang), löschen */
    function profHtml() {
        if (!groups) { loadGroups().then(render); }
        var gs = (groups || []).map(function (g) { return { id: g.id === allGroupId ? '0' : g.id, name: g.name }; });
        if (!gs.some(function (g) { return g.id === '0'; })) gs.unshift({ id: '0', name: 'Alle' });
        var h = '<div class="rd-row" style="justify-content:space-between;margin-bottom:10px"><b class="rd-ttl">Profile</b><span class="rd-hint">oben = Vorrang, wenn ein Dorf in mehreren Gruppen ist</span></div>';
        h += cfg.porder.map(function (pid, i) {
            var p = cfg.profiles[pid], gsel = gs.slice();
            if (!gsel.some(function (g) { return g.id === String(p.group); })) gsel.push({ id: String(p.group), name: p.group_name || ('Gruppe ' + p.group) });
            return '<div class="rd-prof"><div class="rd-ph"><span class="rd-no">' + (i + 1) + '</span><input class="rd-name" data-p="' + pid + '" value="' + esc(p.name) + '">' +
                '<span class="rd-tools"><b data-up="' + i + '" title="höher">▲</b><b data-down="' + i + '" title="tiefer">▼</b>' +
                (delAsk === pid ? '<b class="rd-del" data-del="' + pid + '">wirklich löschen?</b>' : '<b data-ask="' + pid + '" title="löschen">🗑</b>') + '</span></div>' +
                '<div class="rd-lbl">Dorfgruppe</div><select class="rd-sel" data-p="' + pid + '">' + gsel.map(function (g) {
                    return '<option value="' + esc(g.id) + '"' + (String(p.group) === g.id ? ' selected' : '') + '>' + esc(g.name) + '</option>';
                }).join('') + '</select>' + (groups ? '' : ' <span class="rd-hint">lade Gruppen …</span>') +
                '<div class="rd-lbl">Rückkehr</div>' + retInput(pid) +
                '<div class="rd-lbl">Einheiten <i>· antippen = an/aus · ✎ = Reserve/Max</i></div>' + unitsHtml(pid) + '</div>';
        }).join('');
        return h + '<div class="rd-send"><button class="btn g" id="rd-new">＋ Neues Profil</button><button class="btn" id="rd-done">Fertig</button>' +
            '<span class="rd-hint">Änderungen gelten sofort für alle (Sentinel)</span></div>';
    }
    function previewHtml() {
        var h = '';

        var rows = plan.list, sq = 0, loot = 0, rate = 0, ends = [], vill = 0;
        rows.forEach(function (x) {
            var n = Object.keys(x.sq).length;
            if (!n || skipped[x.id] && skipped[x.id] !== 'fail') return;
            vill++; sq += n; loot += x.loot; rate += x.rate || 0; ends.push(x.end);
        });
        var ps = packs(), fails = Object.keys(sendState.failed).length;
        if (cfg.porder.length > 1 || night) h += '<div class="rd-pvt">Vorschau · ' + (night ? '🌙 Nacht, alle Profile bis ' + when(nightMs()) : scope === 'all' ? 'alle Profile' : esc((cfg.profiles[scope] || {}).name || '')) + '</div>';
        h += '<div class="rd-sum"><span class="rd-big">' + fmt(loot) + '</span><span><b>' + fmt(rate) + '</b>/h</span><span><b>' + vill + '</b> Dörfer · ' + sq + ' Trupps</span>' +
            (ends.length ? '<span>zurück <b>' + hm(Math.min.apply(null, ends)) + (Math.max.apply(null, ends) - Math.min.apply(null, ends) > 60000 ? '–' + hm(Math.max.apply(null, ends)) : '') + '</b></span>' : '') + '</div>';
        var wn = { time: 0, farm: 0, run: 0 };
        rows.forEach(function (x) { Object.keys(x.why || {}).forEach(function (k) { wn[k]++; }); });
        var why = [];
        if (wn.time) why.push('<b>' + wn.time + '×</b> Laufzeit zu kurz für alle Truppen – der Rest bleibt zu Hause, längere Rückkehr nimmt mehr mit');
        if (wn.run) why.push('<b>' + wn.run + '×</b> neue Trupps kürzer, damit sie mit der laufenden Stufe zurück sind – der Rest bleibt zu Hause');
        if (wn.farm) why.push('<b>' + wn.farm + '×</b> LKav bleibt fürs Farmen zu Hause (Farm-Gruppe)');
        if (why.length) h += '<div class="rd-hint rd-why">' + why.join('<br>') + '</div>';
        h += '<div class="rd-list"><div class="r h"><span>Dorf</span><span class="s">1</span><span class="s">2</span><span class="s">3</span><span class="s">4</span><span class="l">Beute</span><span class="l">zurück</span></div>';
        var packOf = {};
        ps.forEach(function (pk, i) { pk.forEach(function (x) { packOf[x.id] = i; }); });
        var showPk = ps.length > 1, lastPk = -1;
        rows.forEach(function (x) {
            var has = Object.keys(x.sq).length, st = sendState.done[x.id] ? 'ok' : sendState.failed[x.id] ? 'fail' : (!has || skipped[x.id] || x.off) ? 'off' : '';
            if (showPk && packOf[x.id] != null && packOf[x.id] !== lastPk) { lastPk = packOf[x.id]; h += '<div class="rd-pk">Paket ' + (lastPk + 1) + '</div>'; }
            var prof = cfg.porder.length > 1 && scope === 'all' ? '<i>' + esc(cfg.profiles[x.pid].name) + '</i>' : '';
            var note = x.notes.length ? '<em>' + esc(x.notes[0]) + '</em>' : '', fail = sendState.failed[x.id] ? '<em>' + esc(sendState.failed[x.id]) + '</em>' : '';
            h += '<div class="r ' + st + '" data-v="' + x.id + '"><span class="n">' + esc(vShort(x.v)) + prof + fail + note + '</span>' + [1, 2, 3, 4].map(function (k) {
                var s = x.sq[k], op = x.v.options && x.v.options[k];
                if (s) return '<span class="s">' + Object.keys(s.units).map(function (u) { return fmt(s.units[u]) + ' ' + UNIT_SHORT[u]; }).join('<br>') + '</span>';
                if (op && op.scavenging_squad) return '<span class="s run">bis ' + hm(op.scavenging_squad.return_time * 1000) + '</span>';
                return '<span class="s x">' + (op && op.is_locked ? '🔒' : '–') + '</span>';
            }).join('') + '<span class="l">' + (x.loot ? fmt(x.loot) : '–') + '</span><span class="l">' + (has ? hm(x.end) : '') + '</span></div>';
        });
        if (!rows.length) h += '<div class="rd-msg">Keine Dörfer in den Gruppen der Profile.</div>';
        h += '</div>';
        var left = ps.length, nx = ps[0] ? ps[0].length : 0;
        h += '<div class="rd-send">' + (left ? '<button class="btn" id="rd-send"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Sende …' : 'Abschicken · ' + nx + ' Dörfer') + '</button>' +
            '<span class="rd-hint">' + (left > 1 ? '<b>' + left + '</b> Pakete übrig · ' : '') + 'Enter = nächstes Paket · Zeile antippen = Dorf aus</span>'
            : '<span class="rd-hint"><b>' + (sendState.sent ? '✓ ' + sendState.sent + ' Dörfer abgeschickt.' : 'Nichts zu schicken.') + '</b> ' + (sendState.sent ? 'Fenster kann zu.' : '') + '</span>') +
            (fails ? '<button class="btn g" id="rd-retry">' + fails + ' fehlgeschlagen – nochmal</button>' : '') + '</div>';
        return h;
    }
    function ovHtml() {
        if (!loadedAt) return '<div class="rd-msg">Lade Raubzüge …</div>';
        var now = nowMs(), rows = Object.keys(V).map(function (id) { return V[id]; }).sort(function (a, b) { return vShort(a).localeCompare(vShort(b), 'de', { numeric: true }); });
        var away = 0, freeN = 0, h = '';
        var body = rows.map(function (v) {
            var last = 0, anyFree = false, cells = [1, 2, 3, 4].map(function (k) {
                var op = v.options && v.options[k];
                if (!op || op.is_locked) return '<span class="s x">🔒</span>';
                var rt = op.scavenging_squad ? op.scavenging_squad.return_time * 1000 : 0;
                if (rt > now) { last = Math.max(last, rt); return '<span class="s">' + hm(rt) + '</span>'; }
                anyFree = true; return '<span class="s x">frei</span>';
            }).join('');
            if (anyFree) freeN++; if (last) away++;
            var col = !last ? '#27C879' : anyFree ? '#D9A441' : '#D94B45';
            return '<div class="r"><span class="rd-dot" style="background:' + col + '"></span><span class="n">' + esc(vShort(v)) + '</span>' + cells + '<span class="l">' + (last ? when(last) : 'frei') + '</span></div>';
        }).join('');
        h += '<div class="rd-sum" style="border:0;margin-top:2px;padding-top:0"><span><b>' + away + '</b> mit Raubzug</span><span><b>' + freeN + '</b> mit freier Stufe</span><span class="rd-hint">Stand ' + hm(loadedAt) + ' · ↻ lädt neu</span></div>';
        return h + '<div class="rd-list ov"><div class="r h"><span></span><span>Dorf</span><span class="s">1</span><span class="s">2</span><span class="s">3</span><span class="s">4</span><span class="l">fertig</span></div>' + body + '</div>';
    }

    /* ---------- Einstellungen aus „Mass Scavenge Extended“ übernehmen ---------- */
    function oldProfiles() { var p = lsGet('msProfiles', null); return p && p.list && Object.keys(p.list).length ? p : null; }
    /* Läuft einmal je Gerät von selbst. Gibt es einen Namen in Sentinel schon (oder wurde er schon einmal übernommen und
       danach gelöscht), bleibt der Stand aus Sentinel – so entstehen auf mehreren Geräten keine doppelten Profile. */
    function migrate() {
        var old = oldProfiles();
        if (!old || !online || lsGet('raider_migrated', false)) return Promise.resolve();
        return loadGroups().then(function () {
            var key = function (n) { return String(n).trim().toLowerCase(); };
            var seen = ((cfg.opts || {}).migrated || []).map(key), p1 = cfg.porder.length === 1 ? cfg.profiles[cfg.porder[0]] : null;
            /* das unberührte Startprofil von Sentinel darf ersetzt werden */
            var fresh = p1 && p1.name === 'Standard' && !seen.length && (p1.ret || {}).mode === 'multi' && String(p1.group || '0') === '0' &&
                !Object.keys(p1.units || {}).some(function (u) { return p1.units[u].res > 0 || p1.units[u].max > 0; }) ? cfg.porder[0] : null;
            var have = cfg.porder.filter(function (x) { return x !== fresh; }).map(function (x) { return key(cfg.profiles[x].name); }).concat(seen);
            var names = Object.keys(old.list).filter(function (n) { return have.indexOf(key(n)) < 0; });
            if (names.length) {
                var ops = [], order = cfg.porder.slice(), std = names.filter(function (n) { return key(n) === 'standard'; })[0] || names[0];
                names.forEach(function (name, i) {
                    var s = old.list[name].settings || {}, j = function (k, d) { try { return JSON.parse(s[k]) || d; } catch (e) { return d; } };
                    var te = j('troopTypeEnabled', {}), kh = j('keepHome', {}), mx = j('maxSend', {});
                    var id = fresh && name === std ? fresh : 'm' + Date.now().toString(36) + i, units = {};
                    UNITS.forEach(function (u) { units[u] = { on: te[u] != null ? (te[u] === true || te[u] === 'true') : u !== 'knight', res: parseInt(kh[u], 10) || 0, max: parseInt(mx[u], 10) || 0 }; });
                    var g = String(old.list[name].group || '0'); if (g === allGroupId) g = '0';
                    var gn = g === '0' ? 'Alle' : ((groups || []).filter(function (x) { return x.id === g; })[0] || { name: 'Gruppe ' + g }).name;
                    ops.push({ p: 'profiles.' + id, v: { id: id, name: name, group: g, group_name: gn, ret: oldRet(s), goal: 'max', units: units } });
                    if (order.indexOf(id) < 0) order.push(id);
                });
                ops.push({ p: 'porder', v: order }, { p: 'opts.migrated', v: ((cfg.opts || {}).migrated || []).concat(names) });
                queue(ops);
                toast(names.length === 1 ? 'Altes Profil „' + names[0] + '“ übernommen' : names.length + ' alte Profile übernommen');
            }
            lsSet('raider_migrated', true); lsSet('raider_fix1', true);
        });
    }
    /* Rückkehr-Art aus dem alten Skript: feste Stunden, täglich um oder mehrere Zeiten (je Profil) */
    function oldRet(s) {
        var j = function (k, d) { try { return JSON.parse(s[k]) || d; } catch (e) { return d; } };
        var h = parseFloat(String((j('runTimes', {}).off) != null ? j('runTimes', {}).off : 4).replace(',', '.')) || 4;
        var r = { mode: 'duration', hours: Math.max(1, Math.round(h)), daily: '07:30' }, d = parseTimes(j('msDaily', { off: '08:00' }).off);
        if (s.msTimeMode === 'daily' && d.length) { r.mode = 'daily'; r.daily = d[0]; }
        if (s.msTimeMode === 'slots') {
            var sl = j('msSlots', {}), t = parseTimes(typeof sl.times === 'string' ? sl.times : '08:00, 12:00, 16:00, 20:00, 00:00');
            if (t.length) { r.mode = 'multi'; r.times = t; r.gap = sl.min != null ? +sl.min || 0 : 30; }
        }
        return r;
    }
    /* Einmal je Gerät: Frühere Fassungen haben „täglich um“ und „mehrere Zeiten“ als feste Stunden übernommen. Nachtragen,
       aber nur, wo seitdem niemand die Rückkehr geändert hat. */
    function repairImported() {
        var old = oldProfiles();
        if (!old || !online || !lsGet('raider_migrated', false) || lsGet('raider_fix1', false)) return Promise.resolve();
        return sApi('hist').then(function (d) {
            var ops = [], fixed = [], key = function (n) { return String(n).trim().toLowerCase(); };
            Object.keys(old.list).forEach(function (name) {
                var s = old.list[name].settings || {}, want = oldRet(s), pid = cfg.porder.filter(function (x) { return key(cfg.profiles[x].name) === key(name); })[0];
                if (!pid || want.mode === 'duration') return;
                var r = cfg.profiles[pid].ret || {};
                if (r.mode !== 'duration' || Math.abs((+r.hours || 0) - want.hours) > 0.6) return;
                if ((d.hist || []).some(function (e) { return String(e.p).indexOf('profiles.' + pid + '.ret') === 0; })) return;
                ops.push({ p: 'profiles.' + pid + '.ret', v: want }); fixed.push(name);
            });
            if (ops.length) { queue(ops); toast('Rückkehrzeit aus dem alten Skript nachgetragen: ' + fixed.join(', ')); }
            lsSet('raider_fix1', true);
        });
    }

    /* ---------- Bedienung ---------- */
    function profileSet(pid, path, value) {
        var key = 'profiles.' + pid + '.' + path;
        /* sofort lokal übernehmen, Sentinel bekommt es kurz danach (gilt dann für alle) */
        var parts = path.split('.'), o = cfg.profiles[pid];
        for (var i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] || {}; o = o[parts[i]]; }
        o[parts[parts.length - 1]] = value;
        if (phase === 'preview' && plan && !/^(name|group)/.test(path)) recalc(); else render();
        queue([{ p: key, v: value }], 500);
    }
    function calc(what, isNight) {
        if (sending) return;
        night = !!isNight;
        var sent = sendState && sendState.sent;
        scope = what; skipped = {}; sendState = null; plan = null;
        edUnit = null; phase = 'preview'; view = 'main'; jump = true;
        /* nach dem Abschicken frisch laden: Truppen und freie Stufen haben sich geändert */
        if (!loadedAt || sent || needGroups().some(function (g) { return !member[g]; })) return loadAll();
        recalc();
    }
    function bind() {
        var $r = $('#rd');
        $r.on('click', function (e) { if (e.target.id === 'rd') close(); });
        $r.on('click', '.rd-nav span', function () {
            view = $(this).data('v'); edUnit = null; delAsk = null;
            if (view === 'ov' && (!loadedAt || needGroups(true).some(function (g) { return !member[g]; }))) { render(); return loadAll(true); }
            if (view === 'main' && phase === 'preview' && plan && needGroups().some(function (g) { return !member[g]; })) { render(); return loadAll(); }
            render();
        });
        $r.on('click', '#rd-conn', function () { $('#rd-conn').text('verbinde …'); poll(); });
        $r.on('click', '.rd-ico b', function () {
            var v = $(this).data('v'), a = $(this).data('a');
            if (v) { view = v; render(); }
            if (a === 'close') close();
            if (a === 'reload') { params = {}; loadAll(); }
            if (a === 'cfg') window.open(LINK.url.replace(/\/$/, '') + '/raider', '_blank');
        });
        $r.on('click', '.rd-seg span', function () { if ($(this).data('g')) return profileSet(String($(this).data('p')), 'goal', $(this).data('g')); profileSet(String($(this).data('p')), 'ret.mode', $(this).data('m')); });
        $r.on('click', '.rd-chips .c', function () {
            var pid = String($(this).data('p')), pu = cfg.profiles[pid].units || {};
            if ($(this).data('edit')) { edUnit = edUnit && edUnit.p === pid ? null : { p: pid, u: worldUnits.filter(function (u) { return (pu[u] || {}).on; })[0] || worldUnits[0] }; render(); return; }
            var u = $(this).data('u');
            if (edUnit && edUnit.p === pid) { edUnit.u = u; render(); return; }
            profileSet(pid, 'units.' + u + '.on', !(pu[u] || {}).on);
        });
        $r.on('click', '[data-eu]', function (e) { e.preventDefault(); edUnit = { p: String($(this).data('p')), u: $(this).data('eu') }; render(); });
        $r.on('input', 'input.t', function () {
            var pid = String($(this).data('p')), k = $(this).data('k'), val = $(this).val();
            if (k === 'hours') { var n = parseInt(String(val).replace(/\D/g, ''), 10); if (String(val).replace(/\D/g, '') !== String(val)) $(this).val(isNaN(n) ? '' : n); if (n > 0 && n < 200) profileSet(pid, 'ret.hours', n); }
            if (k === 'night') {
                var q = String(val).match(/^(\d{1,2})[:.]?(\d{2})$/);
                if (q && +q[1] < 24 && +q[2] < 60) { queue([{ p: 'opts.night', v: ('0' + q[1]).slice(-2) + ':' + q[2] }], 500); if (night && phase === 'preview' && plan) recalc(); else render(); }
                return;
            }
            if (k === 'daily') { var m = String(val).match(/^(\d{1,2})[:.]?(\d{2})$/); if (m && +m[1] < 24 && +m[2] < 60) profileSet(pid, 'ret.daily', ('0' + m[1]).slice(-2) + ':' + m[2]); }
        });
        $r.on('input', 'input.n', function () { var n = parseInt($(this).val(), 10); profileSet(String($(this).data('p')), 'units.' + edUnit.u + '.' + $(this).data('r'), n > 0 ? n : 0); });
        $r.on('change', 'input.rd-times', function () { profileSet(String($(this).data('p')), 'ret.times', parseTimes($(this).val())); });
        $r.on('click', '#rd-calc', function () { calc(selP); });
        $r.on('click', '#rd-nightgo', function () { calc('all', true); });
        $r.on('click', '#rd-calcall', function () { calc('all'); });
        $r.on('click', '.rd-pp span', function () {
            if (sending) return;
            selP = String($(this).data('p')); edUnit = null;
            if (scope !== 'all' && scope !== selP) phase = 'setup';   /* Vorschau gehört zum anderen Profil */
            render();
        });
        $r.on('click', '#rd-done', function () { view = 'main'; edUnit = null; delAsk = null; if (phase === 'preview' && plan) { if (needGroups().some(function (g) { return !member[g]; })) loadAll(); else recalc(); } else render(); });
        $r.on('input', 'input.rd-name', function () { var v = $(this).val().trim(); if (v) profileSet(String($(this).data('p')), 'name', v.slice(0, 40)); });
        $r.on('change', 'select.rd-sel', function () {
            var pid = String($(this).data('p')), o = this.options[this.selectedIndex];
            profileSet(pid, 'group', o.value); profileSet(pid, 'group_name', o.text);
        });
        $r.on('click', '[data-up],[data-down]', function () {
            var i = +($(this).data('up') != null ? $(this).data('up') : $(this).data('down')), j = $(this).data('up') != null ? i - 1 : i + 1, o = cfg.porder.slice();
            if (j < 0 || j >= o.length) return;
            var t = o[i]; o[i] = o[j]; o[j] = t; cfg.porder = o; render(); sSet([{ p: 'porder', v: o }]);
        });
        $r.on('click', '[data-ask]', function () { if (cfg.porder.length < 2) return toast('Ein Profil muss bleiben'); delAsk = String($(this).data('ask')); render(); });
        $r.on('click', '[data-del]', function () {
            var pid = String($(this).data('del'));
            delete cfg.profiles[pid]; cfg.porder = cfg.porder.filter(function (x) { return x !== pid; }); delAsk = null;
            if (selP === pid) selP = cfg.porder[0];
            render(); sSet([{ p: 'profiles.' + pid, del: true }]);
        });
        $r.on('click', '#rd-new', function () {
            var id = 'p' + Date.now().toString(36), np = clone(cfg.profiles[selP] || cfg.profiles[cfg.porder[0]]);
            np.id = id; np.name = 'Neues Profil'; np.group = '0'; np.group_name = 'Alle';
            cfg.profiles[id] = np; cfg.porder = cfg.porder.concat([id]); selP = id;
            render(); sSet([{ p: 'profiles.' + id, v: np }, { p: 'porder', v: cfg.porder }]);
            setTimeout(function () { var el = $('#rd input.rd-name[data-p="' + id + '"]')[0]; if (el) { el.focus(); el.select(); } }, 50);
        });
        $r.on('focusout', 'input', function () { setTimeout(function () { if (render.pending) render(); }, 60); });
        $r.on('keydown', 'input', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.blur(); }   /* Enter im Feld nur übernehmen – nie berechnen oder abschicken */ });
        $r.on('click', '.rd-list:not(.ov) .r[data-v]', function () {
            var id = String($(this).data('v'));
            if (sendState.done[id] || sending) return;
            if (skipped[id]) delete skipped[id]; else skipped[id] = 'user';
            delete sendState.failed[id];
            render();
        });
        $r.on('click', '#rd-send', sendNext);
        $r.on('click', '#rd-retry', retryFailed);
        $(document).off('keydown.raider').on('keydown.raider', function (e) {
            if (!$('#rd').length || e.key !== 'Enter' || view !== 'main') return;
            var a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
            e.preventDefault(); if (phase === 'preview' && plan) sendNext(); else calc(selP);
        });
        $(document).off('keydown.raiderEsc').on('keydown.raiderEsc', function (e) { if (e.key === 'Escape' && $('#rd').length) close(); });
    }

    window.__raider = { open: open, version: VERSION };
    open();
})();
