// ─── 花园类型 ──────────────────────────────────────────────────────────────────
export type PlantType = 'flower' | 'sunflower' | 'tree' | 'rose' | 'tulip' | 'cactus' | 'cherry'
export type BuildingType = 'building' | 'fountain' | 'landmark'
export type GrowthStage = 'seed' | 'sprout' | 'growing' | 'bloomed' | 'withered'

export interface PlantData {
  type: PlantType
  growth: number
  maxGrowth: number
  stage: GrowthStage
  plantedAt: number
  watered: boolean
}

export interface Plot {
  id: number
  unlocked: boolean
  plant: PlantData | null
  building: { type: BuildingType; placedAt: number } | null
  lastWatered: number | null
}

export interface PlantTypeDef {
  name: string
  icon: string
  growTime: number
  reward: number
  color: string
  isBuilding?: boolean
}

export interface InventoryItem {
  id: string
  name: string
  icon: string
  effect: ItemEffect
}

export interface InventoryEntry {
  id: string
  name: string
  icon: string
  effectType?: string
  effectValue?: number
  count: number
}

export interface ItemEffect {
  type: string
  value?: number
  duration?: number
  multiplier?: number
  reward?: number
  visual?: string
}

// ─── 任务类型 ──────────────────────────────────────────────────────────────────
export type Priority = 'low' | 'medium' | 'high'

export interface Task {
  id: number
  title: string
  description: string
  categoryId: string
  priority: Priority
  estimatedPomodoros: number
  completedPomodoros: number
  completed: boolean
  createdAt: number
  completedAt: number | null
}

export interface TaskCategory {
  id: string
  name: string
  icon: string
  color: string
}

// ─── 货币类型 ──────────────────────────────────────────────────────────────────
export interface Transaction {
  id: string
  amount: number
  type: 'earn' | 'spend'
  reason: string
  timestamp: string
}

// ─── 用户类型 ──────────────────────────────────────────────────────────────────
export interface UserProfile {
  name: string
  avatar: string
  level: number
  exp: number
  joinDate: string
  bio: string
}

// ─── 社交类型 ──────────────────────────────────────────────────────────────────
export interface SocialUser {
  id: number
  name: string
  avatar: string
  level: number
  gardenName: string
  lastActive: string
  status: 'online' | 'away' | 'offline'
}

export interface FeedItem {
  id: number
  user: string
  avatar: string
  action: string
  icon: string
  time: string
  likes: number
}

export interface FriendRequest {
  id: number
  from?: SocialUser
  to?: SocialUser
  message: string
  time: string
  status: 'pending' | 'accepted' | 'rejected'
}

export interface LeaderboardEntry {
  rank: number
  name: string
  avatar: string
  score: number
  label: string
}

export interface Challenge {
  id: number
  name: string
  desc: string
  reward: number
  participants: number
  icon: string
  status: 'active' | 'upcoming'
}

export interface GiftType {
  id: string
  name: string
  icon: string
  cost: number
}

export interface Comment {
  id: number
  user: string
  avatar: string
  text: string
  time: string
}

// ─── 商店类型 ──────────────────────────────────────────────────────────────────
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export interface ShopItem {
  id: string
  name: string
  icon: string
  category: string
  price: number
  desc: string
  effect: ItemEffect
  rarity: Rarity
}

export interface ShopCategory {
  id: string
  name: string
  icon: string
}

export interface PurchaseRecord {
  id: number
  itemId: string
  itemName: string
  itemIcon: string
  price: number
  timestamp: number
}

export interface RarityColor {
  bg: string
  text: string
  label: string
}

// ─── 番茄钟类型 ────────────────────────────────────────────────────────────────
export type TimerMode = 'work' | 'shortBreak' | 'longBreak'
