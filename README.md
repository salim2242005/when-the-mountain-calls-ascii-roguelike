[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/salim2242005/when-the-mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/salim2242005/when-the-mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — The ASCII Roguelike

Roguelike ASCII orisinal untuk browser desktop, dibuat untuk bounty make.fun
[When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
Satu petualang `@` menyeberangi mountain pass dari sembilan region yang
di-seed, satu giliran per tombol keyboard. Setiap seed menetapkan satu quest:
merebut Sun Relic, mematahkan kutukan gunung, atau mengusir The Beast.

## Cara bermain

Buka `game/index.html` di desktop Chrome — tanpa build step, tanpa network —
atau jalankan server lokal:

```sh
node serve.ts
# lalu buka http://localhost:8080
```

`?seed=N` memainkan gunung yang sama berulang kali; `?shot=start|play|return|end`
memanggungkan satu adegan untuk screenshot.

## Aturan main

- **Sembilan region terhubung** (Trailhead, Pinewood, Frost Hollow, Goat Crag,
  Misty Shelf, Sunken Tarn, Old Shrine, Wind Gap, The Summit), digambar sebagai
  ruangan 3×3 yang dihubungkan koridor. Seed menentukan peta, quest, dan isi pass.
- **Satu quest per seed** — relic, kutukan, atau beast — dan **satu clue yang
  benar**: baca shrine (`S`) untuk tahu di region mana quest menunggu. Tanda
  tua (`?`) hanya tebakan seorang pengembara.
- **Gear membuka jalan**: Rope melewati jurang (`^`), Crampons melewati es
  (`=`), Warm Cloak melewati badai salju (`*`), Lantern melewati kabut (`~`).
  Setiap koridor menuju region quest dijaga satu bahaya, dan gear penawarnya
  menunggu di sisi yang aman.
- **Encounter biasa adalah pilihan taktis**: serang dengan menabrak musuh,
  `x` untuk feint (serangan berikutnya dua kali lipat), `t` untuk membakar
  obor (3 damage, musuh penakut lari), `r` untuk makan ransum (+8 HP),
  `.` untuk menunggu dan pulih (+1 HP), atau mundur. Setiap aksi adalah satu
  giliran — musuh bergerak setelahmu.
- **Pass berubah saat kembali**: setelah quest selesai, longsoran menutup
  jalan lama, jalan pintas baru terbuka, badai masuk, dan serigala segar
  berkeliaran. Pulang ke perapian (`H`) di Trailhead untuk menang.
- **Mati berarti run berakhir**, lengkap dengan laporan hasil: penyebab
  kematian, jumlah giliran, musuh yang dikalahkan, dan region yang sempat
  dikunjungi.

## Kontrol

| Tombol | Aksi |
| ------ | ---- |
| Panah / WASD / hjkl | Bergerak (satu giliran) |
| Menabrak musuh | Menyerang |
| `x` | Feint — serangan berikutnya berat |
| `t` | Obor — 3 damage ke musuh di sebelah, musuh penakut lari |
| `r` | Ransum — pulih 8 HP |
| `.` | Menunggu — pulih 1 HP |
| `p` | Jeda |
| `Enter` | Mulai / main lagi |
| `N` | Gunung baru (seed acak) |

## Struktur kode

- `main.ts` — program entri (Node 22): menyalin `game/` dan `screenshots/`
  ke `/output` lalu menulis `dossier.json` dengan library kit.
- `game/index.html` — halaman game, satu canvas.
- `game/src/config.js` — konstanta: ukuran peta, region, gear, musuh, warna.
- `game/src/random.js` — RNG ber-seed (mulberry32).
- `game/src/world.js` — generator pass, quest, gear, giliran, dan perubahan
  pass saat kembali. Logika murni, tanpa DOM — bisa diuji dengan Node.
- `game/src/input.js` — pemetaan keyboard ke aksi.
- `game/src/render.js` — renderer canvas ASCII: peta, panel (seed, region,
  quest, clue, gear), log, dan layar judul/akhir.
- `game/src/shots.js` — autopilot yang memainkan aturan sebenarnya untuk
  memanggungkan 4 adegan screenshot.
- `game/src/main.js` — boot dan loop giliran.
- `vendor/makefun-game.ts` — library dossier dari kit, tanpa perubahan.
- `shots.json` — 4 adegan screenshot pada seed 15.
- `serve.ts` — server statis lokal untuk `game/`.

## Kredit

Semua seni adalah ASCII orisinal yang digambar oleh kode — tanpa aset
eksternal, tanpa paket itch.io, tanpa library. Lisensi MIT.
