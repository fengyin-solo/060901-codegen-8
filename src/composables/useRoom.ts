import { ref, computed, onMounted } from 'vue'
import type { Room, Topic, Member, TopicType, ForbiddenWord } from '@/types'
import { TOPIC_COLORS } from '@/types'
import { 
  getRooms, getRoomById, getRoomByCode, saveRoom, deleteRoom, saveCurrentMemberId, getCurrentMemberId
} from '@/utils/storage'
import { 
  generateId, generateRoomCode, addDays, getRandomItem, shuffleArray 
} from '@/utils/helpers'
import { AVATAR_EMOJIS } from '@/types'
import { getRandomPunishment } from '@/topics'

export function useRoom() {
  const rooms = ref<Room[]>([])
  const currentRoom = ref<Room | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const loadRooms = () => {
    rooms.value = getRooms()
  }

  const createRoom = (name: string, hostName: string): Room => {
    const now = new Date()
    const expiresAt = addDays(now, 7)
    const hostId = generateId()
    
    const room: Room = {
      id: generateId(),
      name,
      code: generateRoomCode(),
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      status: 'preparing',
      currentTurn: 0,
      members: [
        {
          id: hostId,
          roomId: '',
          name: hostName,
          avatar: getRandomItem(AVATAR_EMOJIS),
          isHost: true
        }
      ],
      topics: [],
      shuffledTopics: [],
      forbiddenWords: []
    }
    
    room.members.forEach(m => m.roomId = room.id)
    saveRoom(room)
    saveCurrentMemberId(room.id, hostId)
    loadRooms()
    return room
  }

  const joinRoomByCode = (code: string, memberName: string): Room | null => {
    const room = getRoomByCode(code.toUpperCase())
    if (!room) {
      error.value = '房间不存在'
      return null
    }
    
    const existingMember = room.members.find(m => m.name === memberName)
    if (existingMember) {
      saveCurrentMemberId(room.id, existingMember.id)
      currentRoom.value = room
      return room
    }
    
    const memberId = generateId()
    const newMember: Member = {
      id: memberId,
      roomId: room.id,
      name: memberName,
      avatar: getRandomItem(AVATAR_EMOJIS),
      isHost: false
    }
    
    room.members.push(newMember)
    saveRoom(room)
    saveCurrentMemberId(room.id, memberId)
    loadRooms()
    currentRoom.value = room
    return room
  }

  const loadRoom = (id: string): boolean => {
    const room = getRoomById(id)
    if (room) {
      currentRoom.value = room
      return true
    }
    error.value = '房间不存在'
    return false
  }

  const addTopic = (
    roomId: string, 
    content: string, 
    type: TopicType, 
    author: string,
    isAnonymous: boolean = false
  ): Topic | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const topic: Topic = {
      id: generateId(),
      roomId,
      content,
      type,
      author,
      isAnonymous,
      isFlipped: false,
      createdAt: new Date().toISOString(),
      color: TOPIC_COLORS[type]
    }

    room.topics.push(topic)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return topic
  }

  const removeTopic = (roomId: string, topicId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.topics = room.topics.filter(t => t.id !== topicId)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const startGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room || room.topics.length < 1) {
      error.value = '至少需要1个话题才能开始'
      return false
    }

    room.status = 'playing'
    room.currentTurn = 0
    room.shuffledTopics = shuffleArray(room.topics.map(t => t.id))
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const endGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'ended'
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const resetGame = (roomId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.status = 'preparing'
    room.currentTurn = 0
    room.shuffledTopics = []
    room.topics.forEach(t => t.isFlipped = false)
    saveRoom(room)
    
    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()
    
    return true
  }

  const removeRoom = (id: string): boolean => {
    deleteRoom(id)
    loadRooms()
    if (currentRoom.value?.id === id) {
      currentRoom.value = null
    }
    return true
  }

  const activeRooms = computed(() => 
    rooms.value.filter(r => r.status !== 'ended')
  )

  onMounted(() => {
    loadRooms()
  })

  const addForbiddenWord = (
    roomId: string,
    word: string,
    setBy: string
  ): ForbiddenWord | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const exists = room.forbiddenWords.some(
      (fw: ForbiddenWord) => fw.word.toLowerCase() === word.toLowerCase().trim()
    )
    if (exists) {
      error.value = '这个词已经被设为禁忌词了'
      return null
    }

    const forbiddenWord: ForbiddenWord = {
      id: generateId(),
      word: word.trim(),
      setBy,
      createdAt: new Date().toISOString(),
      triggeredCount: 0
    }

    room.forbiddenWords.push(forbiddenWord)
    saveRoom(room)

    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()

    return forbiddenWord
  }

  const removeForbiddenWord = (roomId: string, wordId: string): boolean => {
    const room = getRoomById(roomId)
    if (!room) return false

    room.forbiddenWords = room.forbiddenWords.filter(
      (fw: ForbiddenWord) => fw.id !== wordId
    )
    saveRoom(room)

    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()

    return true
  }

  const triggerForbiddenWord = (
    roomId: string,
    wordId: string
  ): { topic: Topic; word: ForbiddenWord } | null => {
    const room = getRoomById(roomId)
    if (!room) return null

    const forbiddenWord = room.forbiddenWords.find(
      (fw: ForbiddenWord) => fw.id === wordId
    )
    if (!forbiddenWord) return null

    forbiddenWord.triggeredCount++

    const punishmentContent = getRandomPunishment()
    const punishmentTopic: Topic = {
      id: generateId(),
      roomId,
      content: punishmentContent,
      type: 'punishment',
      author: '禁忌词触发',
      isAnonymous: true,
      isFlipped: false,
      createdAt: new Date().toISOString(),
      color: TOPIC_COLORS.punishment
    }

    room.topics.push(punishmentTopic)
    room.shuffledTopics.push(punishmentTopic.id)

    saveRoom(room)

    if (currentRoom.value?.id === roomId) {
      currentRoom.value = room
    }
    loadRooms()

    return { topic: punishmentTopic, word: forbiddenWord }
  }

  const getCurrentMember = (roomId: string): Member | undefined => {
    const memberId = getCurrentMemberId(roomId)
    if (!memberId) return undefined
    const room = getRoomById(roomId)
    if (!room) return undefined
    return room.members.find((m: Member) => m.id === memberId)
  }

  const isCurrentUserHost = (roomId: string): boolean => {
    const member = getCurrentMember(roomId)
    return member?.isHost || false
  }

  return {
    rooms,
    currentRoom,
    loading,
    error,
    activeRooms,
    loadRooms,
    createRoom,
    joinRoomByCode,
    loadRoom,
    addTopic,
    removeTopic,
    startGame,
    endGame,
    resetGame,
    removeRoom,
    addForbiddenWord,
    removeForbiddenWord,
    triggerForbiddenWord,
    getCurrentMember,
    isCurrentUserHost,
  }
}
