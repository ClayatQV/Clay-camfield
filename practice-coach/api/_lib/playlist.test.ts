import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { cleanVideoTitle, confirmArtists, decideOrder, detect, parseApple, parseDeezer, parseSpotifyEmbed, parseYouTubeFeed, parseYouTubePlaylist } from './playlist'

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
    expect(cleanVideoTitle('Stevie Wonder – Isn’t She Lovely [Lyrics]', 'x')).toMatchObject({ title: 'Isn’t She Lovely', artist: 'Stevie Wonder', ambiguous: { a: 'Stevie Wonder', b: 'Isn’t She Lovely' } })
    expect(cleanVideoTitle('Stevie Wonder – Isn’t She Lovely', 'Stevie Wonder - Topic').ambiguous).toBeUndefined()
  })
  it('reads the 2025 YouTube playlist layout (lockupViewModel) from a captured page', () => {
    const html = readFileSync(new URL('./__fixtures__/youtube-playlist-lockup.html', import.meta.url), 'utf8')
    const r = parseYouTubePlaylist(html)!
    expect(r.name).toBe('100 Greatest Motown Songs')
    expect(r.tracks.length).toBe(2)
    expect(r.tracks[0]).toMatchObject({ title: 'Please Mr. Postman', artist: 'The Marvelettes', album: null, seconds: 148 })
  })
  it('reads the YouTube RSS feed as a fallback', () => {
    const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Soul Set</title><entry><id>1</id><title>Marvin Gaye - I Heard It Through The Grapevine</title><author><name>Luke Gibbons</name></author></entry><entry><title>Lovely Day</title><author><name>Bill Withers - Topic</name></author></entry></feed>`
    const r = parseYouTubeFeed(xml)!
    expect(r.name).toBe('Soul Set')
    expect(r.tracks.map((t) => [t.title, t.artist])).toEqual([
      ['I Heard It Through The Grapevine', 'Marvin Gaye'],
      ['Lovely Day', 'Bill Withers'],
    ])
    expect(parseYouTubeFeed('<html>nope</html>')).toBeNull()
  })
  it('cleans the common video-title shapes', () => {
    expect(cleanVideoTitle('The Marvelettes - Please Mr. Postman (1961)', 'ticktock70')).toMatchObject({ title: 'Please Mr. Postman', artist: 'The Marvelettes' })
    expect(cleanVideoTitle('Martha & The Vandellas "Dancing in the Streets"', 'Petr Wab')).toEqual({ title: 'Dancing in the Streets', artist: 'Martha & The Vandellas' })
    expect(cleanVideoTitle('I Want You Back - The Jackson 5', 'Jackson 5 Fans')).toEqual({ title: 'I Want You Back', artist: 'The Jackson 5' })
    expect(cleanVideoTitle('Superstition', 'Stevie Wonder - Topic')).toEqual({ title: 'Superstition', artist: 'Stevie Wonder' })
  })
  it('reads Deezer JSON', () => {
    const r = parseDeezer(JSON.stringify({ title: 'D', tracks: { data: [{ title: 'Sunny', artist: { name: 'Bobby Hebb' }, album: { title: 'Sunny' }, duration: 164 }] } }))!
    expect(r.tracks[0]).toEqual({ title: 'Sunny', artist: 'Bobby Hebb', album: 'Sunny', seconds: 164 })
  })
  it('settles "Title - Artist" fan-channel videos with a catalog lookup', async () => {
    const hits = [{ title: 'I Want You Back', artist: 'The Jackson 5' }]
    expect(decideOrder('I Want You Back', 'The Jackson 5', hits)).toBe('swap')
    expect(decideOrder('The Jackson 5', 'I Want You Back', hits)).toBe('keep')
    expect(decideOrder('Something', 'Else', hits)).toBeNull()
    expect(decideOrder('I Want You Back', 'Jackson 5', [{ title: 'I Want You Back (Remastered)', artist: 'The Jackson 5' }])).toBe('swap')
    const raw = cleanVideoTitle('I Want You Back - The Jackson 5', 'SoulClassicsFan')
    expect(raw).toMatchObject({ title: 'The Jackson 5', artist: 'I Want You Back' })
    const fixed = await confirmArtists([{ ...raw, album: null, seconds: 180 }, { title: 'Lovely Day', artist: 'Bill Withers', album: null, seconds: null }], async (q) => (q.startsWith('I Want') ? hits : []))
    expect(fixed).toEqual([
      { title: 'I Want You Back', artist: 'The Jackson 5', album: null, seconds: 180 },
      { title: 'Lovely Day', artist: 'Bill Withers', album: null, seconds: null },
    ])
    // a failed lookup leaves the track as it was, without the ambiguity flag
    const same = await confirmArtists([{ ...raw, album: null, seconds: null }], async () => { throw new Error('offline') })
    expect(same).toEqual([{ title: 'The Jackson 5', artist: 'I Want You Back', album: null, seconds: null }])
  })
})
