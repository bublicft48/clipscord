window.process = window.process || { env: {}, platform: 'browser', version: '', nextTick: function(fn){ setTimeout(fn, 0); } };
(function () {
  if (!String.prototype.replaceAll) {
    String.prototype.replaceAll = function (search, replacement) {
      return this.split(search).join(replacement);
    };
  }
  if (!Object.fromEntries) {
    Object.fromEntries = function (entries) {
      var obj = {};
      if (!entries) return obj;
      for (var i = 0; i < entries.length; i++) {
        obj[entries[i][0]] = entries[i][1];
      }
      return obj;
    };
  }
  if (!window.ipcRenderer) {
    window.ipcRenderer = {
      send: function () {},
      on: function () {},
      once: function () {},
      invoke: function () { return Promise.resolve(null); },
      removeListener: function () {}
    };
  }
  if (!window.require) {
    window.require = function (mod) {
      if (mod === 'electron') {
        return {
          ipcRenderer: window.ipcRenderer,
          desktopCapturer: { getSources: function () { return Promise.resolve([]); } },
          shell: { openExternal: function (u) { window.open(u, '_blank'); } }
        };
      }
      return {};
    };
  }
})();