import { act, render, renderHook, screen } from '@testing-library/react-native'
import { DEFAULT_TECTONIC_ASSISTS, type TectonicAssistName } from '@/tectonic/constants/assists.constants'
import { useTectonicAssists } from '@/tectonic/hooks/useTectonicAssists'
import { AssistPreview } from './AssistPreview'

// VoiceOver skips the preview, so every query must include hidden elements.
const hidden = { includeHiddenElements: true }
const shaded = (kind: 'shade') => screen.queryAllByTestId(new RegExp(`^tectonic-cell-\\d+-${kind}$`), hidden)

// The store is one module value for the whole test file, so each test turns every assist on again.
afterEach(async () => {
  const { result, unmount } = renderHook(() => useTectonicAssists())
  await act(async () => {
    ;(Object.keys(DEFAULT_TECTONIC_ASSISTS) as TectonicAssistName[]).forEach((name) =>
      result.current.setAssist(name, true),
    )
  })
  unmount()
})

it('draws a small Tectonic grid with a selected cell and shaded cells', () => {
  render(<AssistPreview />)
  expect(screen.getAllByTestId(/^tectonic-cell-\d+$/, hidden)).toHaveLength(20)
  expect(screen.getAllByTestId(/^tectonic-cell-\d+-tile$/, hidden)).toHaveLength(1)
  expect(shaded('shade').length).toBeGreaterThan(0)
})

it('follows a switch at once', async () => {
  const { result } = renderHook(() => useTectonicAssists())
  render(<AssistPreview />)
  await act(async () => {
    result.current.setAssist('region', false)
    result.current.setAssist('neighbours', false)
    result.current.setAssist('sameNumbers', false)
  })
  expect(shaded('shade')).toHaveLength(0)
})

it('cannot be tapped and VoiceOver skips it', () => {
  render(<AssistPreview />)
  const preview = screen.getByTestId('tectonic-assist-preview', hidden)
  expect(preview.props.accessibilityElementsHidden).toBe(true)
  expect(preview.props.pointerEvents).toBe('none')
})

it('draws the walls and lines of the grid in one canvas over the cells', () => {
  render(<AssistPreview />)
  expect(screen.getAllByTestId('tectonic-board-lines', hidden)).toHaveLength(1)
})
