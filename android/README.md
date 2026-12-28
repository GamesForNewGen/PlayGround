# Gem Rush — Android / Google Play

## Αυτό το project περιλαμβάνει
- Offline WebView εφαρμογή
- Google Play Billing bridge
- AdMob interstitial bridge
- Release Gradle configuration
- Portrait orientation

## Προϊόντα Google Play που πρέπει να δημιουργηθούν
Πήγαινε στο Google Play Console → Monetization → Products → In-app products:

| Product ID | Τιμή | Coins |
|---|---:|---:|
| `coins_500` | €1.99 | 500 |
| `coins_1500` | €4.99 | 1500 |

Τα προϊόντα πρέπει να έχουν κατάσταση Active και να ανήκουν στο app.

## Δημιουργία AdMob εφαρμογής
1. Δημιουργία Android app στο AdMob.
2. Αντιγραφή του πραγματικού AdMob App ID.
3. Δημιουργία δύο Ad units: Banner και Interstitial.
4. Αντικατάσταση στο `AndroidManifest.xml` και `MainActivity.kt` των test IDs.

Το app έχει προσωρινά AdMob test IDs. Μην χρησιμοποιήσεις μόνο δική σου διαφήμιση σε live εφαρμογή.

## Build
Από τον φάκελο `android`:

```bash
./gradlew assembleRelease
```

Εάν λείπει Gradle wrapper:

```bash
gradle wrapper
./gradlew assembleRelease
```

Το APK βρίσκεται στο:
`app/build/outputs/apk/release/app-release.apk`

## Signing
Για Play Store χρειάζεσαι release signing. Δημιούργησε keystore:

```bash
keytool -genkeypair -v -keystore gemrush-release.jks -alias gemrush -keyalg RSA -keysize 2048 -validity 10000
```

Μην ανεβάσεις το keystore στο GitHub. Κράτησε αντίγραφο ασφαλισμένο.

## Αύριο Play Console
- Επιβεβαίωσε package name `com.gemrush.game`
- Ενεργοποίησε το app signing
- Συμπλήρωσε Store listing, icon, screenshots, age rating
- Πρόσθεσε Privacy Policy URL
- Όρισε target countries
- Βάλε signing SHA και δοκιμή με Internal testing
- Πρόσθεσε licensed testers για δοκιμή IAP
