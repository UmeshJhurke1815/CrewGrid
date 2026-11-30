import { useEffect } from 'react'
import AppRoutes from './routes/AppRoutes.jsx'

// Keep technical implementation terms out of customer-facing copy, including
// text that is rendered later by dialogs and async page content.
function UserFacingTerminology() {
  useEffect(() => {
    const replaceTerminology = (node) => {
      if (node.nodeType !== Node.TEXT_NODE || !/\bbackend\b/i.test(node.nodeValue)) return
      if (node.parentElement?.closest('script, style')) return
      node.nodeValue = node.nodeValue.replace(/\bbackend\b/gi, 'system')
    }
    const replaceInTree = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) replaceTerminology(node)
    }
    replaceInTree(document.body)
    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === 'characterData') replaceTerminology(change.target)
        change.addedNodes.forEach(replaceInTree)
      }
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [])
  return null
}

export default function App() {
  return <><UserFacingTerminology /><AppRoutes /></>
}
