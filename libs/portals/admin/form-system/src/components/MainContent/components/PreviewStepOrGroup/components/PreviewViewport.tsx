import { ReactNode, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import * as styles from '../PreviewStepOrGroup.css'

interface Props {
  children: ReactNode
  mobile: boolean
  title: string
  lang: string
}

export const PreviewViewport = ({ children, mobile, title, lang }: Props) => {
  const [frameDocument, setFrameDocument] = useState<Document | null>(null)

  useEffect(() => {
    if (!frameDocument) return

    const source = document
    const base = frameDocument.createElement('base')
    base.href = source.baseURI
    frameDocument.head.appendChild(base)
    frameDocument.documentElement.className = source.documentElement.className
    frameDocument.body.className = source.body.className
    frameDocument.body.style.margin = '0'
    let styleNodes: Node[] = []
    let runtimeStyles: (() => void)[] = []
    let animationFrame: number | undefined

    // Production Emotion appends CSSOM rules without mutating the style tag.
    const syncRuntimeStyles = () => {
      runtimeStyles.forEach((sync) => sync())
      animationFrame = runtimeStyles.length
        ? requestAnimationFrame(syncRuntimeStyles)
        : undefined
    }

    const syncStyles = () => {
      if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
      styleNodes.forEach((node) => node.parentNode?.removeChild(node))
      runtimeStyles = []
      styleNodes = Array.from(
        source.head.querySelectorAll('style, link[rel="stylesheet"]'),
        (node) => {
          const clone = node.cloneNode(true)
          if (
            node instanceof HTMLStyleElement &&
            node.hasAttribute('data-emotion') &&
            !node.textContent
          ) {
            let ruleCount = 0
            runtimeStyles.push(() => {
              const rules = node.sheet?.cssRules
              const nextCount = rules?.length ?? 0
              if (nextCount === ruleCount) return
              ruleCount = nextCount
              clone.textContent = rules
                ? Array.from(rules, (rule) => rule.cssText).join('\n')
                : ''
            })
          }
          return clone
        },
      )
      frameDocument.head.append(...styleNodes)
      syncRuntimeStyles()
    }

    syncStyles()
    const observer = new MutationObserver(syncStyles)
    observer.observe(source.head, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    })

    return () => {
      observer.disconnect()
      if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
      styleNodes.forEach((node) => node.parentNode?.removeChild(node))
      base.remove()
    }
  }, [frameDocument])

  useEffect(() => {
    if (frameDocument) frameDocument.documentElement.lang = lang
  }, [frameDocument, lang])

  return (
    <div className={styles.viewportContainer}>
      <iframe
        title={title}
        className={mobile ? styles.mobileViewport : styles.viewport}
        srcDoc="<!DOCTYPE html><html><head></head><body></body></html>"
        onLoad={(event) =>
          setFrameDocument(event.currentTarget.contentDocument)
        }
      />
      {frameDocument && createPortal(children, frameDocument.body)}
    </div>
  )
}
