# Terminalo

VS Code benzeri workspace + [Claude Code](https://claude.com/claude-code) session yöneticisi. Terminal içinde (`supsf` komutu) veya macOS masaüstü uygulaması (Electron) olarak çalışır.

## İndir (kurulum gerektirmez)

[Releases](https://github.com/furkangndl/supsf-terminal/releases/latest) sayfasından işletim sistemine uygun tek dosyayı indir. Node.js, npm veya repo gerekmez; yalnızca [Claude Code CLI](https://claude.com/claude-code) kurulu olmalı (`claude` komutu).

| Sistem | Dosya | Nasıl açılır |
|---|---|---|
| Windows 10/11 (x64, ARM'da da çalışır) | `supsf-windows-x64.exe` | Çift tıkla. "Windows kişisel bilgisayarınızı korudu" uyarısı çıkarsa **Ek bilgi → Yine de çalıştır**. |
| macOS (Apple Silicon: M1 ve sonrası) | `supsf-macos-arm64.zip` | Zip'i aç, `supsf-macos-arm64` dosyasına çift tıkla (Terminal'de açılır). İlk seferde "açılamadı" uyarısı çıkarsa **Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç**. |

Uygulama imzasız olduğu için bu uyarılar yalnızca ilk açılışta çıkar. macOS'ta uyarıyı tek komutla da kaldırabilirsin: `xattr -d com.apple.quarantine ~/Downloads/supsf-macos-arm64`.

İlk açılışta terminal bileşeni (node-pty) bir önbellek klasörüne açılır: Windows'ta `%LOCALAPPDATA%\supsf-terminal`, macOS'ta `~/Library/Caches/supsf-terminal`.

### Yeni sürüm yayınlamak

`v` ile başlayan bir etiket gönder; GitHub Actions iki platformda derleyip test eder ve dosyaları Releases sayfasına ekler:

```sh
git tag v0.1.0 && git push origin v0.1.0
```

Kendi bilgisayarında, o bilgisayarın platformu için: `npm run build:exe` (çıktı: `dist/supsf-<sistem>-<mimari>`).

## Gereksinimler

- macOS veya Windows 10/11 (x64 / arm64)
- Node.js 22+ ve npm (geliştirme macOS'ta 22.x ile yapıldı)
- [Claude Code CLI](https://claude.com/claude-code) (`claude` komutu PATH'te olmalı)
- Windows'ta: PowerShell (`powershell.exe`, Windows ile gelir). Sekmeler PowerShell açar.

> Windows desteği eklendi ama Windows'ta test edilmedi. Sorun bulursan issue aç.

## Kurulum

### Terminal sürümü (macOS / Windows)

```sh
git clone https://github.com/furkangndl/supsf-terminal.git
cd supsf-terminal
npm install
npm link          # global `supsf` komutunu oluşturur
supsf [klasör]    # veya: npm start
```

Windows'ta Windows Terminal kullanman önerilir (mouse, renk ve Unicode desteği için).

### Masaüstü uygulaması (Terminalo)

macOS:

```sh
cd supsf-terminal/desktop
npm install
npm run install-app   # paketler ve ~/Applications/Terminalo.app olarak kopyalar
```

Windows: uygulama macOS'ta da paketlenebilir (Windows'ta PowerShell ile aynı komutlar):

```sh
cd supsf-terminal/desktop
npm install
npm run package:win         # dist/Terminalo-win32-x64/Terminalo.exe ve dist/Terminalo-win32-x64.zip
npm run package:win-arm64   # ARM Windows için
```

Zip'i Windows'ta bir klasöre aç, `Terminalo.exe`'ye çift tıkla. Uygulama supsf'yi kendi içinde taşır ve Electron'un Node'u ile çalıştırır: Windows'ta repo, Node.js veya npm gerekmez, yalnızca Claude Code CLI (`claude` PATH'te) gerekir. İmzasız olduğu için ilk açılışta SmartScreen uyarısı çıkarsa "Ek bilgi → Yine de çalıştır".

Geliştirme modunda çalıştırmak için: `cd desktop && npm start`.

Not: uygulama, repo klasörünü `bin/supsf.js` dosyasından bulur (paketlerken repo yolu kaydedilir, repo'yu taşırsan yeniden paketle). Repo başka yerdeyse `SUPSF_ROOT` ortam değişkenini repo yoluna ayarla.

## Config

`~/.config/supsf-terminal/config.json` (Windows: `%USERPROFILE%\.config\supsf-terminal\config.json`) — `workspaces`, `prefix`, `sidebarWidth`.

## Kısayollar (prefix: Ctrl+B)

| Tuş | İş |
|---|---|
| c / a | yeni shell / yeni Claude session |
| x | sekmeyi kapat (0 numaralı kalıcı shell sadece temizlenir) |
| n p 0-9 | sekme değiştir |
| e | kod split aç/kapat |
| s / b | sidebar odak / gizle |
| ← → | panel odağı |
| r / , | sekmeyi yeniden adlandır (Claude sekmesinde session adını değiştirir) |
| w | workspace ekle |
| f | ara (masaüstü uygulamasında Cmd+F, Windows'ta Ctrl+Shift+F): Enter / ↑ önceki, Shift+Enter / ↓ sonraki, Esc kapat |
| PgUp PgDn | scrollback |
| q | çık |
| Ctrl+B Ctrl+B | Ctrl+B'yi terminale gönder |

Sidebar'da workspace'in çalışan portları (macOS/Linux) ve kapatılanlar listelenir; satıra tıklayınca açılır, `×` durdurur. Sidebar: ↑↓ Enter, `n` session adlandır, `x` session sil / çalışan portu durdur / silinmiş session'ı veya kapatılan server'ı kalıcı sil, `u` geri getir (session ya da kapatılan server'ı yeniden başlat), `d` workspace sil, `r` yenile. Kod paneli: Tab ağaç/dosya, ↑↓, Enter.
Mouse: tıklama + scroll. Terminal sürümünde metin seçmek için Shift+sürükle. Masaüstü uygulamasında doğrudan sürükle; kopyala/tümünü seç: macOS'ta Cmd+C / Cmd+A, Windows'ta Ctrl+Shift+C / Ctrl+Shift+A.

## Geliştirme

```sh
npm run typecheck
```
