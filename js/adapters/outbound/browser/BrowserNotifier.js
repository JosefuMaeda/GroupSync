export class BrowserNotifier {
  showError(message) {
    if (window.GroupSync && window.GroupSync.UI && window.GroupSync.UI.showToast) {
      window.GroupSync.UI.showToast(message);
    } else {
      alert(message);
    }
  }

  showToast(message) {
    if (window.GroupSync && window.GroupSync.UI && window.GroupSync.UI.showToast) {
      window.GroupSync.UI.showToast(message);
    }
  }

  redirect(url) {
    window.location.replace(url);
  }
}