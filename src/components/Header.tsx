import { Printer, FolderOpen } from 'lucide-react';

export function Header({ onOpenDatasetModal }: { onOpenDatasetModal: () => void }) {
  return <header className="mast">
    <div><img src="./filesure.png" width="135" height="20" alt="FileSure"/><span>Company story</span></div>
    <div className="no-print">
      <button onClick={onOpenDatasetModal}><FolderOpen size={16}/> Open JSON</button>
      <button onClick={()=>window.print()} aria-label="Print report"><Printer size={16}/></button>
    </div>
  </header>;
}
