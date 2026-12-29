import { newId } from './id'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'

const reader = registerPlugin<{ recognize(args: { image: string }): Promise<{ lines: string[] }> }>('PlateReader')

export async function compressImage(file: File, edge = 1200) {
  const url = URL.createObjectURL(file)
  try {
    const photo = new Image()
    photo.src = url
    await photo.decode()
    const scale = Math.min(1, edge / Math.max(photo.naturalWidth, photo.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(photo.naturalWidth * scale)
    canvas.height = Math.round(photo.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx || !canvas.width || !canvas.height) throw Error('Imagem inválida.')
    ctx.drawImage(photo, 0, 0, canvas.width, canvas.height)
    const jpeg = canvas.toDataURL('image/jpeg', 0.85)
    if (!jpeg.startsWith('data:image/jpeg;base64,')) throw Error('Imagem inválida.')
    return jpeg
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[\s.\-]/g, '')
}

export function validPlate(value: string) {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(normalizePlate(value))
}

export async function recognizePlate(file: File) {
  const jpeg = await compressImage(file, 1600)
  const { lines } = await reader.recognize({ image: jpeg.split(',')[1] })
  return lines.map(normalizePlate).find(validPlate)
}

const directory = Directory.LibraryNoCloud
export async function storePhoto(photo?: string) {
  if (!photo?.startsWith('data:') || !Capacitor.isNativePlatform()) return photo
  const path = 'Application Support/Vigia/' + newId() + '.jpg'
  await Filesystem.writeFile({ path, data: photo.split(',')[1], directory, recursive: true })
  return path
}

export async function getPhotoUrl(photo: string) {
  if (photo.startsWith('data:')) return photo
  const { uri } = await Filesystem.getUri({ path: photo, directory })
  return Capacitor.convertFileSrc(uri)
}

export async function releasePhoto(photo?: string) {
  if (photo?.startsWith('Application Support/Vigia/')) {
    await Filesystem.deleteFile({ directory, path: photo }).catch(() => undefined)
  }
}
