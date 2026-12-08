/**
 * Getting the recording into the app without leaving it: either a file the
 * player has, or the sound of this tab while the record plays in the in-app
 * video (Chrome and Edge on a computer; the player must tick "share tab audio").
 */
export const canCaptureTab = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== 'undefined'

export type TabRecorder = { stop: () => Promise<Blob>; stream: MediaStream }

/** Start recording this tab's audio. Resolves once the player has agreed to share; rejects if they cancel or share without audio. */
export async function recordTab(): Promise<TabRecorder> {
  const opts = { video: true, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'exclude', surfaceSwitching: 'exclude' } as DisplayMediaStreamOptions
  const stream = await navigator.mediaDevices.getDisplayMedia(opts)
  const audio = stream.getAudioTracks()
  // We never wanted the picture; stop it so the "sharing" indicator is for audio only.
  for (const t of stream.getVideoTracks()) t.stop()
  if (!audio.length) {
    for (const t of stream.getTracks()) t.stop()
    throw new Error('No audio was shared. Choose this tab and tick "Also share tab audio".')
  }
  const audioOnly = new MediaStream(audio)
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m))
  const rec = new MediaRecorder(audioOnly, mime ? { mimeType: mime, audioBitsPerSecond: 160_000 } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const ended = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType }))
  })
  rec.start(1000)
  return {
    stream,
    stop: async () => {
      if (rec.state !== 'inactive') rec.stop()
      const blob = await ended
      for (const t of stream.getTracks()) t.stop()
      return blob
    },
  }
}
