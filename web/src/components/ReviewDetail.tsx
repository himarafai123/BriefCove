import { useState, useEffect } from 'react'
import { dateLabel } from '../../../shared/dates'
import type { Review } from '../../../shared/contracts'
import { useSpace } from '../lib/workspace'
import { api } from '../lib/api'
import { Badge } from './Elements'
export function ReviewDetail({ item }: { item: Review }) {
  const { projects } = useSpace()
  const [image, set] = useState('')
  useEffect(() => {
    if (!item.hasFile) return
    const path = 'reviews/' + item.id + '/image'
    if (__PLAYGROUND__) api<string>(path).then(set)
    else set('/api/' + path)
  }, [item])
  return (
    <div className="reviewbody">
      <Badge>{item.status}</Badge>
      <h2>{item.name}</h2>
      <small>
        {projects.find((p) => p.id === item.projectId)?.name} / Version {item.round} /{' '}
        {dateLabel(item.createdAt, true)}
      </small>
      <p>{item.description}</p>
      {image && <img src={image} alt={'Submitted artwork for ' + item.name} />}
      {item.url && (
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          View submission on {new URL(item.url).hostname}
        </a>
      )}
      {item.decidedAt && (
        <div className="note">
          <strong>{item.decidedBy}</strong>
          <small> {dateLabel(item.decidedAt, true)}</small>
          <p>{item.feedback}</p>
        </div>
      )}
    </div>
  )
}
export function encodeImage(file: File) {
  if (file.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choose a JPEG, PNG or WebP image up to 3 MB.')
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(new Error('Unable to read the image.'))
    reader.readAsDataURL(file)
  })
}
