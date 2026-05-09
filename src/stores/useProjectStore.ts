import { create } from 'zustand'
import type { ProjectConfig, VolumeInfo, ChapterInfo } from '@/types'

interface ProjectState {
  project: ProjectConfig | null
  volumes: VolumeInfo[]
  isContentPanelCollapsed: boolean
  contentPanelTab: string
  selectedChapter: ChapterInfo | null
  wizardOpen: boolean

  setProject: (project: ProjectConfig) => void
  setVolumes: (volumes: VolumeInfo[]) => void
  toggleContentPanel: () => void
  setContentPanelTab: (tab: string) => void
  setSelectedChapter: (chapter: ChapterInfo | null) => void
  setWizardOpen: (open: boolean) => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: null,
  volumes: [],
  isContentPanelCollapsed: false,
  contentPanelTab: 'directory',
  selectedChapter: null,
  wizardOpen: false,

  setProject: (project) => set({ project }),
  setVolumes: (volumes) => set({ volumes }),
  toggleContentPanel: () =>
    set((s) => ({ isContentPanelCollapsed: !s.isContentPanelCollapsed })),
  setContentPanelTab: (tab) => set({ contentPanelTab: tab }),
  setSelectedChapter: (chapter) => set({ selectedChapter: chapter }),
  setWizardOpen: (open) => set({ wizardOpen: open }),
}))
