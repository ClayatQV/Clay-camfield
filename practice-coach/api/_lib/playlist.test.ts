import { describe, expect, it } from 'vitest'
import { cleanVideoTitle, detect, parseApple, parseDeezer, parseSpotifyEmbed, parseYouTubePlaylist } from './playlist'

describe('playlist links', () => {
  it('detects providers', () => {
    expect(detect('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc')).toEqual({ source: 'spotify', kind: 'playlist', id: '37i9dQZF1DXcBWIGoYBM5M' })
    expect(detect('https://open.spotify.com/intl-de/album/2noRn2Aes5aoNVsU6iWThc')).toMatchObject({ source: 'spotify', kind: 'album' })
    expect(detect('https://music.apple.com/us/playlist/soul-set/pl.u-abc123DEF')).toEqual({ source: 'apple', kind: 'playlist', id: 'pl.u-abc123DEF' })
    expect(detect('https://music.youtube.com/playlist?list=PLxyz_123')).toEqual({ source: 'youtube', kind: 'playlist', id: 'PLxyz_123' })
    expect(detect('https://www.deezer.com/us/playlist/908622995')).toEqual({ source: 'deezer', kind: 'playlist', id: '908622995' })
    expect(detect('https://example.com/x')).toBeNull()
  })
  it('reads a Spotify embed page', () => {
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { state: { data: { entity: { name: 'Soul set', trackList: [{ title: 'My Girl', subtitle: 'The Temptations', duration: 165000 }, { title: 'Respect', subtitle: 'Aretha Franklin', duration: 147000 }] } } } } } })}</script></html>`
    const r = parseSpotifyEmbed(html)!
    expect(r.name).toBe('Soul set')
    expect(r.tracks).toEqual([
      { title: 'My Girl', artist: 'The Temptations', album: null, seconds: 165 },
      { title: 'Respect', artist: 'Aretha Franklin', album: null, seconds: 147 },
    ])
  })
  it('reads Apple Music JSON-LD', () => {
    const html = `<script id="schema:music-playlist" type="application/ld+json">${JSON.stringify({ '@type': 'MusicPlaylist', name: 'Gig', track: [{ '@type': 'MusicRecording', name: 'At Last', byArtist: { name: 'Etta James' }, duration: 'PT3M2S' }] })}</script>`
    const r = parseApple(html)!
    expect(r.name).toBe('Gig')
    expect(r.tracks[0]).toEqual({ title: 'At Last', artist: 'Etta James', album: null, seconds: 182 })
  })
  it('reads a YouTube playlist and cleans video titles', () => {
    const data = { metadata: { playlistMetadataRenderer: { title: 'Set' } }, contents: [{ playlistVideoRenderer: { videoId: 'a', title: { runs: [{ text: "Otis Redding - (Sittin' On) The Dock Of The Bay (Official Music Video)" }] }, shortBylineText: { runs: [{ text: 'OtisReddingVEVO' }] }, lengthSeconds: '160' } }, { playlistVideoRenderer: { videoId: 'b', title: { runs: [{ text: 'Lovely Day' }] }, shortBylineText: { runs: [{ text: 'Bill Withers - Topic' }] } } }] }
    const html = `<script>var ytInitialData = ${JSON.stringify(data)};</script>`
    const r = parseYouTubePlaylist(html)!
    expect(r.name).toBe('Set')
    expect(r.tracks[0]).toMatchObject({ title: "(Sittin' On) The Dock Of The Bay", artist: 'Otis Redding', seconds: 160 })
    expect(r.tracks[1]).toMatchObject({ title: 'Lovely Day', artist: 'Bill Withers' })
    expect(cleanVideoTitle('Stevie Wonder – Isn’t She Lovely [Lyrics]', 'x')).toEqual({ title: 'Isn’t She Lovely', artist: 'Stevie Wonder' })
  })
  it('reads Deezer JSON', () => {
    const r = parseDeezer(JSON.stringify({ title: 'D', tracks: { data: [{ title: 'Sunny', artist: { name: 'Bobby Hebb' }, album: { title: 'Sunny' }, duration: 164 }] } }))!
    expect(r.tracks[0]).toEqual({ title: 'Sunny', artist: 'Bobby Hebb', album: 'Sunny', seconds: 164 })
  })
})
