import { AppLayout } from '@/components/layout/AppLayout'
import { SettingsModal } from '@/components/settings/SettingsModal'
import { CommandPalette } from '@/components/command/CommandPalette'
import { GlobalSearch } from '@/components/search/GlobalSearch'
import { QuickFileSearch } from '@/components/search/QuickFileSearch'
import { ProjectWizard } from '@/components/project/ProjectWizard'
import { TaskPanel } from '@/components/task/TaskPanel'
import { ToastContainer } from '@/components/ui/ToastContainer'
import { useProjectStore } from '@/stores/useProjectStore'
import { useTaskStore } from '@/stores/useTaskStore'
import { usePersistence } from '@/hooks/usePersistence'
import { initTheme } from '@/stores/useThemeStore'
import { cn } from '@/lib/utils'
import { useEffect } from 'react'

export default function App() {
  const { wizardOpen, setWizardOpen } = useProjectStore()
  const { panelOpen: taskPanelOpen, togglePanel: toggleTaskPanel } = useTaskStore()
  usePersistence()

  useEffect(() => { initTheme() }, [])

  return (
    <>
      <AppLayout />
      <SettingsModal />
      <CommandPalette />
      <GlobalSearch />
      <QuickFileSearch />
      <ToastContainer />
      {wizardOpen && <ProjectWizard onClose={() => setWizardOpen(false)} />}

      {taskPanelOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div className="absolute inset-0 bg-black/20" onClick={toggleTaskPanel} />
          <div className={cn(
            'relative w-[360px] h-full glass-panel border-l border-border-subtle',
            'animate-slide-in-right'
          )}>
            <TaskPanel />
          </div>
        </div>
      )}
    </>
  )
}
