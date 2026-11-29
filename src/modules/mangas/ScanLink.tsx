import { Icon } from '../../shared/components/Icon'
export function ScanLink({ url, title }: { url: string; name?: string; title: string }) {
  const label = new URL(url).hostname
  return <div className="scan-link"><span>Scan</span>
    <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label={`Ler ${title} em ${label} (abre em nova aba)`}>{label} <Icon name="external" /></a>
  </div>
}
