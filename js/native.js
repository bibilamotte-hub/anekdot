'use strict';
/* Native bridge: uses Capacitor plugins when Anekdot runs as an iOS/Android app, web fallbacks otherwise. */
(window.AKP = window.AKP || []).push(AK => {
  const C = window.Capacitor;
  const isNative = !!(C && C.isNativePlatform && C.isNativePlatform());
  const P = (isNative && C.Plugins) || {};

  const blobToBase64 = blob => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });

  AK.EXT.native = {
    isNative,
    canNotify: isNative && !!P.LocalNotifications,

    haptic(kind) {
      if (isNative && P.Haptics) {
        if (kind === 'success' || kind === 'error' || kind === 'warning') P.Haptics.notification({ type: kind.toUpperCase() }).catch(() => {});
        else P.Haptics.impact({ style: kind === 'heavy' ? 'HEAVY' : kind === 'medium' ? 'MEDIUM' : 'LIGHT' }).catch(() => {});
      } else if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(kind === 'success' ? [12, 40, 18] : kind === 'error' ? [30, 30, 30] : 8);
    },

    async shareText(data) {
      if (isNative && P.Share) { try { await P.Share.share({ title: data.title, text: data.text, url: data.url, dialogTitle: 'Share this fact' }); } catch {} return; }
      if (navigator.share) { try { await navigator.share(data); } catch {} }
    },

    // Shares (or saves) a generated file: video, image, backup.
    async shareFile(blob, name, title = 'Anekdot') {
      if (isNative && P.Filesystem && P.Share) {
        try {
          const data = await blobToBase64(blob);
          const w = await P.Filesystem.writeFile({ path: name, data, directory: 'CACHE' });
          await P.Share.share({ title, files: [w.uri], dialogTitle: title });
          return true;
        } catch (e) { if (!/cancel/i.test(String(e && e.message))) AK.toast('Couldn’t share the file'); return false; }
      }
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; }
      }
      AK.downloadBlob(blob, name);
      AK.toast('Saved to your downloads');
      return true;
    },

    // Daily local notification ("HH:MM", or '' to turn off).
    async setReminder(hhmm) {
      if (!this.canNotify) return false;
      const LN = P.LocalNotifications;
      try {
        await LN.cancel({ notifications: [{ id: 501 }] });
        if (!hhmm) return true;
        let perm = await LN.checkPermissions();
        if (perm.display !== 'granted') perm = await LN.requestPermissions();
        if (perm.display !== 'granted') return false;
        const [hour, minute] = hhmm.split(':').map(Number);
        const lines = ['Your Daily 5 is ready ✨', '5 new facts are waiting for you 🧠', 'Keep your streak alive 🔥', 'Did you know…? Tap to find out 👀'];
        await LN.schedule({ notifications: [{
          id: 501, title: 'Anekdot', body: lines[Math.floor(Math.random() * lines.length)],
          schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
        }] });
        return true;
      } catch { return false; }
    },
  };

  if (isNative) {
    document.documentElement.classList.add('native');
    AK.on('ready', () => {
      P.SplashScreen?.hide?.().catch?.(() => {});
      P.StatusBar?.setStyle?.({ style: 'DARK' }).catch?.(() => {});
      // keep the reminder schedule in sync after reinstall/updates
      if (AK.S.settings.reminder) AK.EXT.native.setReminder(AK.S.settings.reminder);
      // links to the outside world open in the system browser
      document.addEventListener('click', e => {
        const a = e.target.closest('a[target=_blank]');
        if (a && /^https?:/.test(a.href) && P.Browser) { e.preventDefault(); P.Browser.open({ url: a.href }); }
      }, true);
      // a tapped notification brings you to the Daily 5
      P.LocalNotifications?.addListener?.('localNotificationActionPerformed', () => AK.go('play'));
    });
  }
});
