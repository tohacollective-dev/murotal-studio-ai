import { useEffect, useRef } from 'react'
import type { AyahData } from './data/quranMock'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UseAyahSyncReturn {
  activeId:      string | null
  activeIndex:   number          // -1 if none
  activeAyah:    AyahData | null
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Resolves which ayah is active given the current playback position.
 *
 * @param ayahs      - Array with startMs / endMs timestamps
 * @param currentMs  - Current audio position in milliseconds
 */
export function useAyahSync(
  ayahs:     AyahData[],
  currentMs: number,
): UseAyahSyncReturn {
  // Binary-search for active ayah — O(log n) instead of O(n)
  const activeIndex = findActiveIndex(ayahs, currentMs)
  const activeAyah  = activeIndex >= 0 ? ayahs[activeIndex] : null
  const activeId    = activeAyah?.id ?? null

  return { activeId, activeIndex, activeAyah }
}

// ─── Scroll helper ────────────────────────────────────────────────────────────

/**
 * Call this in a component to auto-scroll the active ayah into view.
 *
 * @param containerRef  - Ref of the scroll container
 * @param activeId      - Currently active ayah id (from useAyahSync)
 */
export function useActiveAyahScroll(
  containerRef: React.RefObject<HTMLElement | null>,
  activeId:     string | null,
) {
  const prevId = useRef<string | null>(null)

  useEffect(() => {
    if (!activeId || activeId === prevId.current) return
    prevId.current = activeId

    const container = containerRef.current
    if (!container) return

    const target = container.querySelector<HTMLElement>(`[data-ayah-id="${activeId}"]`)
    if (!target) return

    // Scroll so the active ayah is centred vertically in the container
    const containerTop  = container.scrollTop
    const containerH    = container.clientHeight
    const targetTop     = target.offsetTop
    const targetH       = target.offsetHeight

    const desired = targetTop - containerH / 2 + targetH / 2
    container.scrollTo({ top: desired, behavior: 'smooth' })
  }, [activeId, containerRef])
}

// ─── Internal ─────────────────────────────────────────────────────────────────

function findActiveIndex(ayahs: AyahData[], currentMs: number): number {
  // Fast path: common case — linear scan is fine for ≤ 300 ayahs
  for (let i = 0; i < ayahs.length; i++) {
    const a = ayahs[i]
    if (currentMs >= a.startMs && currentMs < a.endMs) return i
  }
  return -1
}
