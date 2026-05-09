import { create } from 'zustand'
import { builtinSkills, skillPrompts } from '@/agent/skills'
import type { SkillDefinition } from '@/types'

interface SkillState {
  skills: SkillDefinition[]
  activeSkills: string[]

  getSkill: (name: string) => SkillDefinition | undefined
  getSkillPrompt: (name: string) => string | undefined
  activateSkill: (name: string) => void
  deactivateSkill: (name: string) => void
  isActive: (name: string) => boolean
  getActiveSkillPrompts: () => string
}

export const useSkillStore = create<SkillState>((set, get) => ({
  skills: builtinSkills,
  activeSkills: [],

  getSkill: (name) => builtinSkills.find((s) => s.name === name),
  getSkillPrompt: (name) => skillPrompts[name],

  activateSkill: (name) =>
    set((s) => ({
      activeSkills: s.activeSkills.includes(name)
        ? s.activeSkills
        : [...s.activeSkills, name],
    })),

  deactivateSkill: (name) =>
    set((s) => ({
      activeSkills: s.activeSkills.filter((sk) => sk !== name),
    })),

  isActive: (name) => get().activeSkills.includes(name),

  getActiveSkillPrompts: () => {
    const { activeSkills } = get()
    return activeSkills
      .map((name) => skillPrompts[name])
      .filter(Boolean)
      .join('\n\n')
  },
}))
