import type { Room } from '@/types'

const STORAGE_KEY = 'party_topic_bag_rooms'
const IDENTITY_KEY = 'party_topic_bag_identity'

export function getRooms(): Room[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function saveRooms(rooms: Room[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms))
}

export function getRoomById(id: string): Room | undefined {
  return getRooms().find(room => room.id === id)
}

export function getRoomByCode(code: string): Room | undefined {
  return getRooms().find(room => room.code === code)
}

export function saveRoom(room: Room): void {
  const rooms = getRooms()
  const index = rooms.findIndex(r => r.id === room.id)
  if (index >= 0) {
    rooms[index] = room
  } else {
    rooms.push(room)
  }
  saveRooms(rooms)
}

export function deleteRoom(id: string): void {
  const rooms = getRooms().filter(room => room.id !== id)
  saveRooms(rooms)
}

function getIdentityMap(): Record<string, string> {
  try {
    const data = localStorage.getItem(IDENTITY_KEY)
    return data ? JSON.parse(data) : {}
  } catch {
    return {}
  }
}

function saveIdentityMap(map: Record<string, string>): void {
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(map))
}

export function saveCurrentMemberId(roomId: string, memberId: string): void {
  const map = getIdentityMap()
  map[roomId] = memberId
  saveIdentityMap(map)
}

export function getCurrentMemberId(roomId: string): string | undefined {
  const map = getIdentityMap()
  return map[roomId]
}

export function clearCurrentMemberId(roomId: string): void {
  const map = getIdentityMap()
  delete map[roomId]
  saveIdentityMap(map)
}
