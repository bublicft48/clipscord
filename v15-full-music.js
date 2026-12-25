(function () {
  const audiusBase = 'https://api.audius.co/v1/tracks/';
  const itunesSearch = 'https://itunes.apple.com/search';

  async function fetchJson(url) {
    const controller = new AbortController();
    const timeout = setTimeout(function () { controller.abort(); }, 9000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async function searchAudius(query) {
    const params = new URLSearchParams({ query, app_name: 'clipscord' });
    const response = await fetchJson(`${audiusBase}search?${params.toString()}`);
    return (Array.isArray(response.data) ? response.data : [])
      .filter(function (track) { return track && track.id && track.is_streamable !== false; })
      .slice(0, 5)
      .map(function (track) {
        return {
          id: String(track.id),
          title: `${track.user && track.user.name ? track.user.name : 'Artist'} — ${track.title || query}`,
          cover: track.artwork && (track.artwork['480x480'] || track.artwork['150x150']) || '',
          previewUrl: `${audiusBase}${encodeURIComponent(track.id)}/stream?app_name=clipscord`,
          query: `${track.user && track.user.name ? track.user.name : ''} ${track.title || query}`.trim()
        };
      });
  }

  async function searchITunes(query) {
    const params = new URLSearchParams({ term: query, media: 'music', limit: '5' });
    const response = await fetchJson(`${itunesSearch}?${params.toString()}`);
    return (Array.isArray(response.results) ? response.results : [])
      .filter(function (track) { return track && track.previewUrl; })
      .slice(0, 5)
      .map(function (track) {
        return {
          id: String(track.trackId || track.previewUrl),
          title: `${track.artistName || 'Artist'} — ${track.trackName || query}`,
          cover: String(track.artworkUrl100 || '').replace('100x100', '300x300'),
          previewUrl: track.previewUrl,
          query: `${track.artistName || ''} ${track.trackName || query}`.trim()
        };
      });
  }

  window.searchFullMusicTracks = async function (query) {
    const term = String(query || '').trim();
    if (!term) return [];
    const results = await Promise.allSettled([searchAudius(term), searchITunes(term)]);
    const successful = results.filter(function (result) { return result.status === 'fulfilled'; });
    const errors = results.filter(function (result) { return result.status === 'rejected'; })
      .map(function (result) { return result.reason; });
    if (!successful.length) {
      console.error('Music search providers failed:', errors);
      throw new Error('Пошук музики недоступний через помилку мережі.');
    }
    if (errors.length) console.error('Some music search providers failed:', errors);

    const tracks = [];
    const seen = new Set();
    successful.forEach(function (result) {
      result.value.forEach(function (track) {
        const key = `${track.title.toLowerCase()}|${track.previewUrl}`;
        if (!seen.has(key) && tracks.length < 5) {
          seen.add(key);
          tracks.push(track);
        }
      });
    });
    if (!tracks.length && errors.length) {
      throw new Error('Пошук музики тимчасово недоступний через помилку мережі.');
    }
    return tracks;
  };
})();
