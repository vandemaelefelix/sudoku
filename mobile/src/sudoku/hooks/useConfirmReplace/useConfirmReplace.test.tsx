import { renderHook } from '@testing-library/react-native'
import { Alert, type AlertButton } from 'react-native'
import { useConfirmReplace } from './useConfirmReplace'

function answerAlert(text: string) {
  return jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === text)?.onPress?.()
  })
}

afterEach(() => jest.restoreAllMocks())

it('asks before the game in progress ends', async () => {
  const alert = answerAlert('New game')
  const { result } = renderHook(() => useConfirmReplace())
  await expect(result.current('sudoku')).resolves.toBe(true)
  expect(alert).toHaveBeenCalledWith('Start a new Sudoku game?', 'Your current Sudoku game ends.', expect.any(Array))
})

it('resolves false on Cancel', async () => {
  answerAlert('Cancel')
  const { result } = renderHook(() => useConfirmReplace())
  await expect(result.current('sudoku')).resolves.toBe(false)
})

it('names the game that the new game replaces', async () => {
  const alert = answerAlert('New game')
  const { result } = renderHook(() => useConfirmReplace())
  await result.current('tectonic')
  expect(alert).toHaveBeenCalledWith(
    'Start a new Tectonic game?',
    'Your current Tectonic game ends.',
    expect.any(Array),
  )
})
