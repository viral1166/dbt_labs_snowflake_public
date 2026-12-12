// Native glue for Vidya (Android). Bundled into www/native.js.
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Browser } from "@capacitor/browser";

const native = Capacitor.isNativePlatform();

window.VidyaNative = {
  onBack(handler) { if (native) App.addListener("backButton", handler); },
  exitApp() { if (native) App.exitApp(); },
  // Opens a source page in the phone's browser (a Chrome tab, not inside the app).
  async openLink(url) {
    if (!native) { window.open(url, "_blank"); return; }
    await Browser.open({ url });
  },
  // Saves a .txt file to the phone's cache and opens the share sheet (Drive, email, WhatsApp, Files...).
  async shareText(name, text) {
    if (!native) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
      a.download = name; a.click();
      return;
    }
    const r = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: "Vidya export", files: [r.uri], dialogTitle: "Save or share export" });
  }
};
