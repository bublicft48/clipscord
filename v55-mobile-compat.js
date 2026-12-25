window.__nodePathPoly = {
  join: function () {
    return Array.prototype.slice.call(arguments).filter(Boolean).join('/').replace(/\/+/g, '/');
  },
  resolve: function () {
    return Array.prototype.slice.call(arguments).filter(Boolean).join('/').replace(/\/+/g, '/');
  },
  dirname: function (p) {
    var s = String(p || '');
    var i = s.lastIndexOf('/');
    return i > 0 ? s.slice(0, i) : '.';
  },
  basename: function (p) {
    var s = String(p || '');
    var i = s.lastIndexOf('/');
    return i >= 0 ? s.slice(i + 1) : s;
  },
  extname: function (p) {
    var b = String(p || '');
    var i = b.lastIndexOf('.');
    return i > 0 ? b.slice(i) : '';
  }
};
window.__nodeFsPoly = {
  existsSync: function () { return false; },
  readFileSync: function () { return ''; },
  writeFileSync: function () {},
  mkdirSync: function () {},
  readdirSync: function () { return []; }
};
window.__nodeOsPoly = {
  platform: function () { return 'android'; },
  homedir: function () { return '/'; },
  tmpdir: function () { return '/tmp'; }
};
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
      if (mod === 'path') return window.__nodePathPoly; if (mod === 'fs') return window.__nodeFsPoly; if (mod === 'os') return window.__nodeOsPoly; if (mod === 'electron') {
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