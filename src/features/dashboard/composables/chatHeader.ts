import { nextTick, ref } from 'vue'

/**
 * Estado do cabeçalho do dashboard no mobile.
 *
 * O scroll pode acontecer na janela ou em containers internos (histórico do
 * chat, listas curtas, tabelas etc.), então o estado é compartilhado e as
 * páginas usam `createHeaderScrollHandlers()` para controlá-lo.
 */
export const chatHeaderCollapsed = ref(false)
export const mobileKeyboardOpen = ref(false)
export const mobileKeyboardHeight = ref(0)
/** Deslocamento da visual viewport quando o iOS a panha para revelar o campo. */
export const mobileKeyboardOffset = ref(0)

let viewportHeightWithoutKeyboard = 0
let collapsedBeforeKeyboard = false
let offsetSyncFrame = 0

/**
 * O iOS anima o pan da visual viewport ao abrir o teclado e nem sempre dispara
 * `visualViewport.scroll` no fim. Um rAF curto garante que o offset final seja
 * aplicado mesmo se os eventos chegarem fora de ordem.
 */
function trackKeyboardOffset(durationMs: number) {
  cancelAnimationFrame(offsetSyncFrame)
  const until = performance.now() + durationMs
  const step = () => {
    if (!mobileKeyboardOpen.value) return
    const viewport = window.visualViewport
    if (viewport) mobileKeyboardOffset.value = viewport.offsetTop
    if (performance.now() < until) offsetSyncFrame = requestAnimationFrame(step)
  }
  offsetSyncFrame = requestAnimationFrame(step)
}

export function expandChatHeader() {
  if (mobileKeyboardOpen.value) return
  chatHeaderCollapsed.value = false
}

function setMobileKeyboardOpen(open: boolean, height: number, offset: number) {
  if (open === mobileKeyboardOpen.value) {
    if (open) {
      mobileKeyboardHeight.value = height
      mobileKeyboardOffset.value = offset
    }
    return
  }

  if (open) {
    collapsedBeforeKeyboard = chatHeaderCollapsed.value
    chatHeaderCollapsed.value = true
    mobileKeyboardHeight.value = height
    mobileKeyboardOffset.value = offset
    mobileKeyboardOpen.value = true
    // Depois do layout encolher (shell + página do chat), zera o scroll da
    // janela. Antes disso o iOS ainda pode deslocar a visual viewport.
    void nextTick(() => window.scrollTo(0, 0))
    trackKeyboardOffset(600)
    return
  }

  cancelAnimationFrame(offsetSyncFrame)
  chatHeaderCollapsed.value = collapsedBeforeKeyboard
  mobileKeyboardHeight.value = 0
  mobileKeyboardOffset.value = 0
  mobileKeyboardOpen.value = false
}

/** Impede que um gesto no cabeçalho ou no form rol a página com o teclado aberto. */
export function preventKeyboardScroll(event: TouchEvent) {
  if (mobileKeyboardOpen.value) event.preventDefault()
}

/**
 * Detecta o teclado pelo visualViewport e recolhe o header enquanto ele estiver
 * ativo. A queda de altura só conta como teclado quando o campo da mensagem está
 * focado: esconder a barra do navegador não pode travar o scroll nem mexer no header.
 */
export function setupMobileKeyboardDetection(isMessageInputFocused: () => boolean) {
  if (typeof window === 'undefined' || !window.visualViewport) return () => {}

  const viewport = window.visualViewport
  viewportHeightWithoutKeyboard = viewport.height || window.innerHeight

  const update = () => {
    if (!isMobileHeader()) {
      viewportHeightWithoutKeyboard = viewport.height || window.innerHeight
      if (mobileKeyboardOpen.value) setMobileKeyboardOpen(false, 0, 0)
      return
    }

    const height = viewport.height || window.innerHeight
    if (!isMessageInputFocused()) {
      viewportHeightWithoutKeyboard = height
      if (mobileKeyboardOpen.value) setMobileKeyboardOpen(false, 0, 0)
      return
    }

    if (height > viewportHeightWithoutKeyboard) viewportHeightWithoutKeyboard = height
    const open = viewportHeightWithoutKeyboard - height > 120
    // O iOS pode manter o layout e panhar a visual viewport para revelar o
    // campo; sem compensar `offsetTop` a tela mostra a região errada.
    setMobileKeyboardOpen(open, height, viewport.offsetTop)
  }

  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
  window.addEventListener('resize', update)
  update()

  return () => {
    viewport.removeEventListener('resize', update)
    viewport.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
    if (mobileKeyboardOpen.value) setMobileKeyboardOpen(false, 0, 0)
  }
}

function isMobileHeader() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 620px)').matches
}

function scrollableAncestor(target: EventTarget | null): HTMLElement | null {
  let element = target instanceof HTMLElement ? target : null
  const chatPage = element?.closest('.chat-page') ?? null
  const stopAt = chatPage?.parentElement ?? document.body
  while (element && element !== stopAt && element !== document.body) {
    const overflowY = getComputedStyle(element).overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      element.scrollHeight > element.clientHeight + 1
    ) {
      return element
    }
    element = element.parentElement
  }
  return null
}

/** Distância (px) de arrasto extra no topo antes de revelar o header. */
const HEADER_OVERSCROLL_THRESHOLD = 48
const HEADER_COLLAPSE_THRESHOLD = 24

/**
 * Cria um conjunto independente de handlers para um container rolável.
 * Use uma instância por container para não misturar o `scrollTop` de um com o
 * outro quando o usuário troca de seção.
 *
 * Regra no mobile: rolar para baixo recolhe o header; chegar ao topo rolando
 * não revela. No topo, um arrasto excedente para baixo revela — assim dá para
 * ler desde o início sem o header abrir sozinho.
 */
export function createHeaderScrollHandlers() {
  let touchStartY = 0
  let touchLastY = 0
  let overscroll = 0
  let scrollTarget: HTMLElement | null = null

  function onScroll(event: Event) {
    if (!isMobileHeader()) return
    const target = event.target
    if (!(target instanceof HTMLElement)) return

    // Esconder a lista (ao abrir uma conversa) gera um scroll residual com
    // scrollTop 0; isso não é gesto do usuário e não deve recolher o header.
    if (target.offsetParent === null || target.clientHeight === 0) return

    if (target !== scrollTarget) {
      scrollTarget = target
      if (target.scrollTop <= HEADER_COLLAPSE_THRESHOLD) return
    }

    if (target.scrollTop > HEADER_COLLAPSE_THRESHOLD) {
      chatHeaderCollapsed.value = true
    }
  }

  function onTouchStart(event: Event) {
    const touchEvent = event as TouchEvent
    touchStartY = touchEvent.touches[0]?.clientY ?? 0
    touchLastY = touchStartY
    overscroll = 0
  }

  function onTouchMove(event: Event) {
    if (!isMobileHeader()) return

    const touchEvent = event as TouchEvent
    const y = touchEvent.touches[0]?.clientY ?? 0
    const delta = y - touchLastY
    if (Math.abs(delta) < 1) return
    touchLastY = y

    const scroller = scrollableAncestor(event.target)
    if (scroller) {
      // Já no topo: só o arrasto excedente para baixo revela o header.
      if (scroller.scrollTop <= 0 && delta > 0) {
        event.preventDefault()
        overscroll += delta
        if (!mobileKeyboardOpen.value && overscroll >= HEADER_OVERSCROLL_THRESHOLD) {
          chatHeaderCollapsed.value = false
        }
      } else {
        overscroll = 0
      }
      return
    }

    // A área não é rolável: o gesto é do header, não da página (nem pull-to-refresh).
    event.preventDefault()

    const total = y - touchStartY
    // Dedo para cima equivale a rolar para baixo na página.
    if (total < -HEADER_COLLAPSE_THRESHOLD) chatHeaderCollapsed.value = true
    else if (!mobileKeyboardOpen.value && total > HEADER_COLLAPSE_THRESHOLD) {
      chatHeaderCollapsed.value = false
    }
  }

  function onTouchEnd() {
    touchStartY = 0
    touchLastY = 0
    overscroll = 0
  }

  function reset() {
    onTouchEnd()
    scrollTarget = null
  }

  return { onScroll, onTouchStart, onTouchMove, onTouchEnd, reset }
}
