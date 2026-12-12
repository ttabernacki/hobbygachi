# Hobbygachi as an iPhone app

The app is a Capacitor wrapper around the same web code. The Xcode project is in `ios/` and uses Swift Package Manager, so CocoaPods isn't needed.

## One-time setup on the Mac
1. Install **Xcode** from the App Store, open it once, and let it install its components.
2. Install **Node 24 or newer** from https://nodejs.org (the LTS installer).
3. Clone the repo and switch to this branch:
   ```bash
   git clone https://github.com/ttabernacki/hobbygachi.git
   cd hobbygachi
   git checkout claude/beautiful-euler-pa4pus
   npm install
   ```

## Build and open in Xcode
```bash
npm run ios
```
This copies the web files into `www/`, syncs them into the Xcode project, and opens Xcode.

In Xcode:
1. Click **App** in the left sidebar, then the **Signing & Capabilities** tab.
2. Set **Team** to your Apple ID (Xcode → Settings → Accounts → +).
3. If Xcode says the bundle identifier is taken, change `com.hobbygachi.app` to something unique, e.g. `com.yourname.hobbygachi`.
4. Plug in Lydia's iPhone (or pick it over Wi-Fi), choose it at the top, and press ▶︎.
5. On the phone, the first time: **Settings → General → VPN & Device Management → trust your developer profile**. On recent iOS you also need to turn on **Settings → Privacy & Security → Developer Mode**.

## Free vs. paid Apple account
- **Free Apple ID:** works, but the app **stops opening after 7 days**. Plug the phone in and press ▶︎ again to renew it. Their data is kept when you reinstall.
- **Apple Developer Program ($99/yr):** builds last a year, and you can send the app with **TestFlight** (Product → Archive → Distribute → TestFlight). Lydia installs it from the TestFlight app and gets updates without a cable.

## After changing the web code
```bash
npm run sync
```
Then press ▶︎ in Xcode again. The website on GitHub Pages keeps working as before.

## Moving their progress from the website/Home Screen version
Saves don't carry over between the website and the app on their own. In the old version, go to **More → Copy save code**. In the new app, go to **More → Paste save code**. Photos stay behind.

## How saving works in the app
Every save is written to three places: localStorage, IndexedDB (with 14 daily snapshots), and native iOS app storage (UserDefaults, via `@capacitor/preferences`), which iOS doesn't clear. On launch, the newest copy wins. Gift links open the website, so in the app paste them into **More → Gift link**.
