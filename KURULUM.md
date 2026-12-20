# Wall Rumble · iPhone'a kurulum

Cape Cove ve Pack & Zip ile aynı yol: Capacitor + Codemagic, Mac gerekmez.

| Ayar | Değer |
|---|---|
| Bundle ID | `com.mematiii.wallrumble` |
| Sürüm | 1.0, iOS 16 ve üstü |
| Codemagic iş akışı | **Wall Rumble iOS** |

1. **Bundle ID:** developer.apple.com → Identifiers → + → App IDs → App → `com.mematiii.wallrumble` → Register. Ek yetki seçme.
2. **Uygulama:** appstoreconnect.apple.com → Apps → + → New App → iOS, ad `Wall Rumble`, bundle ID yukarıdaki, SKU `wallrumble001`. Ad alınmışsa sonuna kelime ekle.
3. **Codemagic:** Add application → GitHub → `wall-rumble`. Team settings → Code signing identities → Fetch profiles → `com.mematiii.wallrumble` App Store profili.
4. **Derle:** Start new build → Wall Rumble iOS. Sonra TestFlight'tan iki telefona da kur.

## İlk denemede bakılacaklar
- İki telefonda da "yerel ağ" iznine **İzin Ver** de. Wi-Fi ve Bluetooth açık olsun.
- Projeksiyon: Lightning/USB-C HDMI adaptörü, ya da Denetim Merkezi → Ekran Yansıtma. Duvarda telefonun kopyası değil, yalnız oyun görünmeli.
- Telefon oyunda yatay, menüde dik olmalı.
